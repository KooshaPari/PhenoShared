//! Manual live check: launch a resizable app, place it with `place()`, read back twice.

use std::process::{Child, Command};
use std::thread;
use std::time::{Duration, Instant};

use wm_actuator_win32::{
    enable_per_monitor_v2_dpi_awareness, enumerate_top_level_windows, place, read_rect, rect_delta,
};
use wm_brain::Rect;

struct Target(Child);

impl Drop for Target {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn main() {
    let dpi = enable_per_monitor_v2_dpi_awareness();
    println!(
        "DPI_AWARENESS context={} succeeded={} error={:?}",
        dpi.context, dpi.succeeded, dpi.error
    );

    let app = std::env::args().nth(1).unwrap_or_else(|| "notepad.exe".into());
    let target = Target(Command::new(&app).spawn().unwrap_or_else(|e| panic!("spawn {}: {}", app, e)));
    let pid = target.0.id();
    let hwnd = wait_for_window(pid, &app);
    println!("TARGET app={} pid={} hwnd={}", app, pid, hwnd);

    let requested = Rect {
        x: 200,
        y: 150,
        width: 700,
        height: 500,
    };
    place(hwnd, &requested).expect("first place");
    thread::sleep(Duration::from_millis(300));
    let immediate = read_rect(hwnd).expect("read after first place");
    println!("REQUESTED {:?}", requested);
    println!(
        "READBACK_IMMEDIATE {:?} delta={}",
        immediate,
        rect_delta(&requested, &immediate)
    );

    place(hwnd, &requested).expect("second place");
    thread::sleep(Duration::from_millis(300));
    let second = read_rect(hwnd).expect("read after second place");
    println!(
        "READBACK_SECOND {:?} delta={}",
        second,
        rect_delta(&requested, &second)
    );
    println!(
        "DELTA immediate={} second={}",
        rect_delta(&requested, &immediate),
        rect_delta(&requested, &second)
    );

    let verdict = if rect_delta(&requested, &second) <= 1 {
        "PLACEMENT_OK"
    } else {
        "PLACEMENT_FAILED"
    };
    println!("VERDICT {}", verdict);

    drop(target);
}

fn wait_for_window(pid: u32, app: &str) -> usize {
    let deadline = Instant::now() + Duration::from_secs(5);
    while Instant::now() < deadline {
        let result = enumerate_top_level_windows().expect("enumerate windows");
        if let Some(window) = result
            .windows
            .iter()
            .chain(result.unmanageable.iter())
            .find(|window| window.process_id == pid)
        {
            return window.hwnd;
        }
        thread::sleep(Duration::from_millis(100));
    }
    panic!("window for {} pid {} did not appear within 5 seconds", app, pid);
}
