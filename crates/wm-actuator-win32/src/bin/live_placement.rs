//! Manual live check: spawn Notepad, place it, read the rectangle back, close it.
//!
//! Run with `cargo run --bin live_placement`.

use std::process::{Child, Command};
use std::thread;
use std::time::Duration;

use wm_actuator_win32::{
    enable_per_monitor_v2_dpi_awareness, enumerate_top_level_windows, place_and_verify,
    rect_delta, RECT_TOLERANCE_PX,
};
use wm_brain::Rect;

struct Notepad(Child);

impl Drop for Notepad {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn main() {
    let dpi = enable_per_monitor_v2_dpi_awareness();
    println!("DPI_AWARENESS {}", dpi_summary(&dpi));

    let before = enumerate_top_level_windows().expect("enumerate windows");
    println!("ENUMERATION manageable={} unmanageable={}", before.windows.len(), before.unmanageable.len());
    for window in &before.unmanageable {
        println!(
            "UNMANAGEABLE hwnd={} title={:?} pid={}",
            window.hwnd, window.node.title, window.process_id
        );
    }

    let notepad = Notepad(Command::new("notepad.exe").spawn().expect("spawn notepad"));
    let handle = wait_for_notepad(&notepad);
    println!("TARGET hwnd={} pid={}", handle, notepad.0.id());

    let original = wm_actuator_win32::read_rect(handle).expect("read before rect");
    println!("BEFORE {:?}", original);
    let requested = Rect {
        x: 180,
        y: 120,
        width: 640,
        height: 480,
    };
    let result = place_and_verify(handle, &requested, RECT_TOLERANCE_PX).expect("place and verify");
    thread::sleep(Duration::from_millis(250));
    let settled = wm_actuator_win32::read_rect(handle).expect("read settled rect");
    println!("REQUESTED {:?}", requested);
    println!("READBACK_IMMEDIATE {:?} delta={}", result.read_back, rect_delta(&requested, &result.read_back));
    println!("READBACK_SETTLED {:?} delta={}", settled, rect_delta(&requested, &settled));
    if result.exceeds_tolerance(RECT_TOLERANCE_PX) || rect_delta(&requested, &settled) > RECT_TOLERANCE_PX {
        println!("KILL_RULE_TRIGGERED requested={:?} immediate={:?} settled={:?}", requested, result.read_back, settled);
    } else {
        println!("KILL_RULE_NOT_TRIGGERED");
    }
}

fn wait_for_notepad(child: &Notepad) -> usize {
    let pid = child.0.id();
    for _ in 0..40 {
        let result = enumerate_top_level_windows().expect("enumerate while waiting");
        if let Some(window) = result
            .windows
            .iter()
            .chain(result.unmanageable.iter())
            .find(|window| window.process_id == pid && window.node.app.eq_ignore_ascii_case("notepad.exe"))
        {
            return window.hwnd;
        }
        thread::sleep(Duration::from_millis(100));
    }
    panic!("notepad window did not appear within 4 seconds");
}

fn dpi_summary(dpi: &wm_actuator_win32::DpiAwarenessResult) -> String {
    match &dpi.error {
        Some(error) => format!("context={} succeeded={} error={}", dpi.context, dpi.succeeded, error),
        None => format!("context={} succeeded={}", dpi.context, dpi.succeeded),
    }
}
