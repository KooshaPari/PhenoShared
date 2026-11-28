//! Native Windows actuator primitives for wm-brain.
//!
//! The first slice is deliberately narrow: enumerate real top-level windows,
//! place one with `SetWindowPos`, and read the rectangle back so mismatches
//! are observed instead of assumed away.

use std::ffi::OsString;
use std::fmt;
use std::os::windows::ffi::OsStringExt;
use std::path::Path;

use wm_brain::{Rect, WindowNode};
use windows::Win32::Foundation::{CloseHandle, HANDLE, HWND, LPARAM, RECT};
use windows::Win32::Foundation::{ERROR_ACCESS_DENIED, WIN32_ERROR};
use windows::Win32::Graphics::Gdi::MonitorFromWindow;
use windows::Win32::System::Threading::{
    OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_NAME_WIN32, QueryFullProcessImageNameW,
};
use windows::Win32::UI::HiDpi::{
    DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2, SetProcessDpiAwarenessContext,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetWindowLongPtrW, GetWindowRect, GetWindowTextLengthW, GetWindowTextW,
    GetWindowThreadProcessId, GWL_EXSTYLE, IsWindowVisible, SWP_NOACTIVATE, SWP_NOZORDER,
    SetWindowPos, WS_EX_TOOLWINDOW,
};

/// Maximum read-back drift tolerated before a placement is considered a
/// mismatch. The kill rule uses one pixel, so this stays strictly below it.
pub const RECT_TOLERANCE_PX: i32 = 1;

/// A top-level window record plus the native handle needed for placement.
#[derive(Debug, Clone, PartialEq)]
pub struct Win32Window {
    pub node: WindowNode,
    pub hwnd: usize,
    pub process_id: u32,
    pub unmanageable: bool,
}

impl Win32Window {
    /// Stable identifier derived from the window handle.
    pub fn id(hwnd: HWND) -> String {
        format!("win32:{}", hwnd.0 as usize)
    }
}

/// Outcome of a placement attempt, including the verified read-back.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PlacementResult {
    pub requested: Rect,
    pub read_back: Rect,
    pub within_tolerance: bool,
}

impl PlacementResult {
    /// True when the read-back drift exceeds the kill-rule tolerance.
    pub fn exceeds_tolerance(&self, tolerance: i32) -> bool {
        rect_delta(&self.requested, &self.read_back) > tolerance
    }
}

impl fmt::Display for PlacementResult {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "requested={:?} read_back={:?} within_tolerance={}",
            self.requested, self.read_back, self.within_tolerance
        )
    }
}

/// Result of declaring process DPI awareness.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DpiAwarenessResult {
    pub context: &'static str,
    pub succeeded: bool,
    pub error: Option<String>,
}

/// Aggregate enumeration result with privileged windows separated out.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct EnumerationResult {
    pub windows: Vec<Win32Window>,
    pub unmanageable: Vec<Win32Window>,
}

/// Error text from a failed platform call.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ActuatorError(pub String);

impl fmt::Display for ActuatorError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for ActuatorError {}

/// Pure metadata used to decide whether a window is a manageable top-level
/// application window. Unit-testable without touching the desktop.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WindowCandidate {
    pub visible: bool,
    pub tool_window: bool,
    pub title: String,
}

impl WindowCandidate {
    /// Visible, non-tool windows with a non-empty title are enumerable.
    pub fn is_manageable(&self) -> bool {
        self.visible && !self.tool_window && !self.title.trim().is_empty()
    }
}

/// Largest absolute difference between two rectangles, per field.
pub fn rect_delta(a: &Rect, b: &Rect) -> i32 {
    [
        a.x.abs_diff(b.x),
        a.y.abs_diff(b.y),
        a.width.abs_diff(b.width),
        a.height.abs_diff(b.height),
    ]
    .into_iter()
    .max()
    .unwrap_or(0)
    .try_into()
    .unwrap_or(i32::MAX)
}

/// Convert a `RECT` with inclusive edges into the brain's x/y/width/height.
pub fn rect_from_native(rect: &RECT) -> Rect {
    Rect {
        x: rect.left,
        y: rect.top,
        width: (rect.right - rect.left).max(0),
        height: (rect.bottom - rect.top).max(0),
    }
}

/// Convert a brain rectangle into exclusive-right/bottom native edges.
pub fn rect_to_native(rect: &Rect) -> RECT {
    RECT {
        left: rect.x,
        top: rect.y,
        right: rect.x.saturating_add(rect.width),
        bottom: rect.y.saturating_add(rect.height),
    }
}

/// Declare PerMonitorV2 DPI awareness. Call once at process startup.
pub fn enable_per_monitor_v2_dpi_awareness() -> DpiAwarenessResult {
    let context = DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2;
    match unsafe { SetProcessDpiAwarenessContext(context) } {
        Ok(()) => DpiAwarenessResult {
            context: "PerMonitorV2",
            succeeded: true,
            error: None,
        },
        Err(error) => DpiAwarenessResult {
            context: "PerMonitorV2",
            succeeded: false,
            error: Some(error.to_string()),
        },
    }
}

fn title_for(hwnd: HWND) -> String {
    unsafe {
        let length = GetWindowTextLengthW(hwnd);
        if length <= 0 {
            return String::new();
        }
        let mut buffer = vec![0u16; length as usize + 1];
        let written = GetWindowTextW(hwnd, &mut buffer);
        if written <= 0 {
            return String::new();
        }
        OsString::from_wide(&buffer[..written as usize])
            .to_string_lossy()
            .into_owned()
    }
}

fn process_name_for(process_id: u32) -> String {
    let Ok(handle) = (unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process_id) })
    else {
        return format!("pid:{process_id}");
    };
    let name = query_process_name(&handle).unwrap_or_else(|| format!("pid:{process_id}"));
    unsafe {
        let _ = CloseHandle(handle);
    }
    name
}

fn query_process_name(handle: &HANDLE) -> Option<String> {
    let mut size = 32_768u32;
    let mut buffer = vec![0u16; size as usize];
    unsafe {
        QueryFullProcessImageNameW(
            *handle,
            PROCESS_NAME_WIN32,
            windows::core::PWSTR(buffer.as_mut_ptr()),
            &mut size,
        )
        .ok()?;
    }
    let path = OsString::from_wide(&buffer[..size as usize]).to_string_lossy().into_owned();
    Path::new(&path)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
}

fn is_access_denied(error: &windows::core::Error) -> bool {
    WIN32_ERROR(error.code().0 as u32) == ERROR_ACCESS_DENIED
}

fn target_access_denied(hwnd: HWND) -> bool {
    let mut process_id = 0u32;
    unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut process_id));
    }
    match unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process_id) } {
        Ok(handle) => {
            unsafe {
                let _ = CloseHandle(handle);
            }
            false
        }
        Err(error) => is_access_denied(&error),
    }
}

fn monitor_for(hwnd: HWND) -> String {
    let monitor = unsafe { MonitorFromWindow(hwnd, windows::Win32::Graphics::Gdi::MONITOR_DEFAULTTONEAREST) };
    format!("win32-monitor:{:?}", monitor.0)
}

/// Enumerate visible, titled, non-tool top-level windows.
///
/// Windows whose process denies `OpenProcess` are returned separately as
/// `unmanageable` rather than producing an error.
pub fn enumerate_top_level_windows() -> Result<EnumerationResult, ActuatorError> {
    let mut result = EnumerationResult::default();
    let result_ptr = &mut result as *mut EnumerationResult;
    unsafe {
        EnumWindows(Some(enum_callback), LPARAM(result_ptr as isize))
        .map_err(|error| ActuatorError(error.to_string()))?;
    }
    Ok(result)
}

unsafe extern "system" fn enum_callback(
    hwnd: HWND,
    lparam: LPARAM,
) -> windows::core::BOOL {
    let result = unsafe { &mut *(lparam.0 as *mut EnumerationResult) };
    let title = title_for(hwnd);
    let candidate = WindowCandidate {
        visible: unsafe { IsWindowVisible(hwnd) }.as_bool(),
        tool_window: unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) } & WS_EX_TOOLWINDOW.0 as isize != 0,
        title: title.clone(),
    };
    if !candidate.is_manageable() {
        return windows::core::BOOL(1);
    }

    let mut process_id = 0u32;
    unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut process_id));
    }
    let rect = match unsafe { read_native_rect(hwnd) } {
        Ok(rect) => rect,
        Err(_) => return windows::core::BOOL(1),
    };
    let handle_value = hwnd.0 as usize;
    let unmanageable = target_access_denied(hwnd);
    let app = process_name_for(process_id);
    let window = Win32Window {
        node: WindowNode {
            id: Win32Window::id(hwnd),
            title,
            app,
            rect: rect_from_native(&rect),
            workspace: "win32:default".to_string(),
            monitor: monitor_for(hwnd),
            floating: false,
            horizontal: wm_brain::AxisProfile::new(1, 1.0),
            vertical: wm_brain::AxisProfile::new(1, 1.0),
        },
        hwnd: handle_value,
        process_id,
        unmanageable,
    };
    if unmanageable {
        result.unmanageable.push(window);
    } else {
        result.windows.push(window);
    }
    windows::core::BOOL(1)
}

unsafe fn read_native_rect(hwnd: HWND) -> Result<RECT, ActuatorError> {
    let mut rect = RECT::default();
    unsafe { GetWindowRect(hwnd, &mut rect) }
        .map_err(|error| ActuatorError(error.to_string()))?;
    Ok(rect)
}

/// Place a window from a brain `Rect` without changing z-order or focus.
pub fn place(hwnd_value: usize, rect: &Rect) -> Result<(), ActuatorError> {
    let hwnd = HWND(hwnd_value as *mut core::ffi::c_void);
    let native = rect_to_native(rect);
    unsafe {
        SetWindowPos(
            hwnd,
            None,
            native.left,
            native.top,
            native.right - native.left,
            native.bottom - native.top,
            SWP_NOZORDER | SWP_NOACTIVATE,
        )
    }
    .map_err(|error| ActuatorError(error.to_string()))
}

/// Read a window rectangle back from Win32.
pub fn read_rect(hwnd_value: usize) -> Result<Rect, ActuatorError> {
    let hwnd = HWND(hwnd_value as *mut core::ffi::c_void);
    let native = unsafe { read_native_rect(hwnd) }?;
    Ok(rect_from_native(&native))
}

/// Place a window, then verify the actual rectangle.
pub fn place_and_verify(
    hwnd: usize,
    rect: &Rect,
    tolerance: i32,
) -> Result<PlacementResult, ActuatorError> {
    place(hwnd, rect)?;
    let read_back = read_rect(hwnd)?;
    let within_tolerance = rect_delta(rect, &read_back) <= tolerance;
    Ok(PlacementResult {
        requested: rect.clone(),
        read_back,
        within_tolerance,
    })
}

/// Report whether the target window's process denies privileged access.
pub fn is_unmanageable(hwnd_value: usize) -> bool {
    target_access_denied(HWND(hwnd_value as *mut core::ffi::c_void))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn filters_visible_titled_non_tool_windows() {
        assert!(WindowCandidate {
            visible: true,
            tool_window: false,
            title: "Notepad".into(),
        }
        .is_manageable());
        assert!(!WindowCandidate {
            visible: false,
            tool_window: false,
            title: "Hidden".into(),
        }
        .is_manageable());
        assert!(!WindowCandidate {
            visible: true,
            tool_window: true,
            title: "Tool".into(),
        }
        .is_manageable());
        assert!(!WindowCandidate {
            visible: true,
            tool_window: false,
            title: "   ".into(),
        }
        .is_manageable());
    }

    #[test]
    fn native_rect_round_trip_preserves_pixels() {
        let rect = Rect {
            x: 120,
            y: 80,
            width: 640,
            height: 480,
        };
        let native = rect_to_native(&rect);
        assert_eq!(native.left, 120);
        assert_eq!(native.top, 80);
        assert_eq!(native.right, 760);
        assert_eq!(native.bottom, 560);
        assert_eq!(rect_from_native(&native), rect);
    }

    #[test]
    fn rect_delta_reports_largest_axis_drift() {
        let requested = Rect {
            x: 10,
            y: 20,
            width: 300,
            height: 200,
        };
        let actual = Rect {
            x: 11,
            y: 23,
            width: 300,
            height: 200,
        };
        assert_eq!(rect_delta(&requested, &actual), 3);
    }

    #[test]
    fn placement_result_kill_rule_uses_strict_one_pixel_tolerance() {
        let result = PlacementResult {
            requested: Rect {
                x: 10,
                y: 20,
                width: 300,
                height: 200,
            },
            read_back: Rect {
                x: 10,
                y: 20,
                width: 301,
                height: 200,
            },
            within_tolerance: true,
        };
        assert!(!result.exceeds_tolerance(1));
        let killed = PlacementResult {
            read_back: Rect {
                x: 10,
                y: 20,
                width: 304,
                height: 200,
            },
            ..result
        };
        assert!(killed.exceeds_tolerance(1));
    }
}
