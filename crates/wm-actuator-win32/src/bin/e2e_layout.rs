//! End-to-end proof: enumerate live windows, solve a layout, place the windows.

use std::mem;
use std::process::{Child, Command};
use std::thread;
use std::time::{Duration, Instant};

use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromWindow, MONITOR_DEFAULTTONEAREST, MONITORINFO,
};
use wm_actuator_win32::{
    enable_per_monitor_v2_dpi_awareness, enumerate_top_level_windows, place, read_rect,
    rect_delta, rect_from_native, Win32Window,
};
use wm_brain::{solve, Rect, RuleSet, WindowNode};

struct Notepad(Child);

impl Drop for Notepad {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn main() {
    let mut notepads: Vec<Notepad> = Vec::new();
    let verdict = run(&mut notepads);

    for notepad in &mut notepads {
        let _ = notepad.0.kill();
        let _ = notepad.0.wait();
    }
    println!("CLEANUP closed_notepads={}", notepads.len());

    match verdict {
        Ok(()) => println!("E2E_RESULT PASS"),
        Err(failures) => println!("E2E_RESULT FAIL {failures}"),
    }
}

fn run(notepads: &mut Vec<Notepad>) -> Result<(), String> {
    let dpi = enable_per_monitor_v2_dpi_awareness();
    println!(
        "DPI_AWARENESS context={} succeeded={} error={:?}",
        dpi.context, dpi.succeeded, dpi.error
    );

    for index in 0..3 {
        let child = Command::new("notepad.exe")
            .spawn()
            .map_err(|error| format!("spawn notepad {index}: {error}"))?;
        println!("LAUNCH index={index} pid={}", child.id());
        notepads.push(Notepad(child));
    }

    let pids: Vec<u32> = notepads.iter().map(|notepad| notepad.0.id()).collect();
    let targets = wait_for_windows(&pids)?;
    let workspace = monitor_work_area(targets[0].hwnd)?;
    println!("WORKSPACE {:?}", workspace);

    let nodes: Vec<WindowNode> = targets
        .iter()
        .map(|target| {
            let mut node = target.node.clone();
            node.workspace = "win32:workarea".into();
            node
        })
        .collect();

    let solved = solve(workspace, &nodes, &RuleSet::defaults(), &[])
        .map_err(|error| format!("solve failed: {error:?}"))?;
    println!(
        "SOLVED geometries={} clamped={} iterations={}",
        solved.geometries.len(),
        solved.clamped.len(),
        solved.iterations
    );
    if solved.geometries.len() != targets.len() {
        return Err(format!(
            "geometry count {} != target count {}",
            solved.geometries.len(),
            targets.len()
        ));
    }

    for (id, rect) in &solved.geometries {
        let target = targets
            .iter()
            .find(|target| target.node.id == *id)
            .ok_or_else(|| format!("no target window for geometry {id}"))?;
        place(target.hwnd, rect)
            .map_err(|error| format!("place pid={} error={error}", target.process_id))?;
    }

    thread::sleep(Duration::from_millis(400));

    let mut failures = Vec::new();
    let mut actual_rects: Vec<Rect> = Vec::with_capacity(solved.geometries.len());
    let mut requested_rects: Vec<Rect> = Vec::with_capacity(solved.geometries.len());
    for (id, requested) in &solved.geometries {
        let target = targets
            .iter()
            .find(|target| target.node.id == *id)
            .ok_or_else(|| format!("no target window for geometry {id}"))?;
        let actual = read_rect(target.hwnd)
            .map_err(|error| format!("read pid={} error={error}", target.process_id))?;
        let delta = rect_delta(requested, &actual);
        println!(
            "WINDOW pid={} hwnd={} title={:?} requested={:?} actual={:?} delta={}",
            target.process_id, target.hwnd, target.node.title, requested, actual, delta
        );
        if delta > 1 {
            failures.push(format!(
                "delta pid={} was {delta}px",
                target.process_id
            ));
        }
        requested_rects.push(requested.clone());
        actual_rects.push(actual);
    }

    for i in 0..actual_rects.len() {
        for j in (i + 1)..actual_rects.len() {
            if rects_overlap(&actual_rects[i], &actual_rects[j]) {
                failures.push(format!("actual rects {i} and {j} overlap"));
            }
            if rects_overlap(&requested_rects[i], &requested_rects[j]) {
                failures.push(format!("requested rects {i} and {j} overlap"));
            }
        }
    }
    println!("OVERLAP_CHECK failures={}", failures.len());

    if failures.is_empty() {
        Ok(())
    } else {
        Err(failures.join("; "))
    }
}

fn wait_for_windows(pids: &[u32]) -> Result<Vec<Win32Window>, String> {
    let deadline = Instant::now() + Duration::from_secs(10);
    let mut found: Vec<Option<Win32Window>> = vec![None; pids.len()];
    while Instant::now() < deadline {
        let enumeration =
            enumerate_top_level_windows().map_err(|error| format!("enumerate failed: {error}"))?;
        for (index, pid) in pids.iter().enumerate() {
            if found[index].is_some() {
                continue;
            }
            if let Some(window) = enumeration
                .windows
                .iter()
                .chain(enumeration.unmanageable.iter())
                .find(|window| window.process_id == *pid)
            {
                println!(
                    "WINDOW_FOUND index={index} pid={pid} hwnd={} title={:?}",
                    window.hwnd, window.node.title
                );
                found[index] = Some(window.clone());
            }
        }
        if found.iter().all(Option::is_some) {
            break;
        }
        thread::sleep(Duration::from_millis(100));
    }

    found
        .into_iter()
        .enumerate()
        .map(|(index, window)| {
            window.ok_or_else(|| format!("pid {} window did not appear within 10s", pids[index]))
        })
        .collect()
}

fn monitor_work_area(hwnd_value: usize) -> Result<Rect, String> {
    let hwnd = HWND(hwnd_value as *mut core::ffi::c_void);
    let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST) };
    let mut info = MONITORINFO {
        cbSize: mem::size_of::<MONITORINFO>() as u32,
        ..Default::default()
    };
    unsafe { GetMonitorInfoW(monitor, &mut info) }
        .as_bool()
        .then(|| rect_from_native(&info.rcWork))
        .ok_or_else(|| format!("GetMonitorInfoW failed for monitor {:?}", monitor.0))
}

fn rects_overlap(a: &Rect, b: &Rect) -> bool {
    let a_right = a.x as i64 + a.width as i64;
    let a_bottom = a.y as i64 + a.height as i64;
    let b_right = b.x as i64 + b.width as i64;
    let b_bottom = b.y as i64 + b.height as i64;
    let ax = a.x as i64;
    let ay = a.y as i64;
    let bx = b.x as i64;
    let by = b.y as i64;
    ax < b_right && bx < a_right && ay < b_bottom && by < a_bottom
}
