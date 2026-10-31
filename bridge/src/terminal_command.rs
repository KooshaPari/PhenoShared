//! Bounded Herdr queries. Drain stdout while waiting; inherited pipes share the deadline.
use rustix::{
    fs::{fcntl_getfl, fcntl_setfl, OFlags},
    process::{kill_process_group, Pid, Signal},
};
use serde_json::Value;
use std::{
    io::{self, Read},
    os::unix::process::CommandExt,
    path::Path,
    process::{Child, Command, Stdio},
    time::{Duration, Instant},
};

const OUTPUT_LIMIT: usize = 65536;

struct OwnedChild(Child);
impl Drop for OwnedChild {
    fn drop(&mut self) {
        // This process group was created exclusively for this bounded command.
        if let Some(pid) = Pid::from_raw(self.0.id() as i32) {
            let _ = kill_process_group(pid, Signal::KILL);
        }
        let _ = self.0.wait();
    }
}

pub(super) fn run(program: &Path, args: &[&str], deadline: Instant) -> io::Result<Value> {
    if Instant::now() >= deadline {
        return Err(io::Error::new(
            io::ErrorKind::TimedOut,
            "Herdr request timed out",
        ));
    }
    let mut command = Command::new(program);
    command
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .process_group(0);
    let mut child = OwnedChild(command.spawn()?);
    let mut stdout = child.0.stdout.take().unwrap();
    fcntl_setfl(&stdout, fcntl_getfl(&stdout)? | OFlags::NONBLOCK)?;
    let mut bytes = Vec::new();
    let mut exited = None;
    loop {
        if Instant::now() >= deadline {
            return Err(io::Error::new(
                io::ErrorKind::TimedOut,
                "Herdr request timed out",
            ));
        }
        let mut buffer = [0; 4096];
        let eof = match stdout.read(&mut buffer) {
            Ok(0) => true,
            Ok(count) => {
                bytes.extend_from_slice(&buffer[..count]);
                if bytes.len() > OUTPUT_LIMIT {
                    return Err(io::Error::other("Herdr response too large"));
                }
                false
            }
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => false,
            Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        };
        if exited.is_none() {
            exited = child.0.try_wait()?;
        }
        if let Some(status) = exited {
            if !status.success() {
                return Err(io::Error::other("Herdr request failed"));
            }
            if eof {
                break;
            }
        }
        std::thread::sleep(Duration::from_millis(2));
    }
    let body: Value = serde_json::from_slice(&bytes).map_err(io::Error::other)?;
    if body.get("error").is_some_and(|e| !e.is_null()) {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "Herdr rejected request",
        ));
    }
    Ok(body.get("result").cloned().unwrap_or(body))
}
