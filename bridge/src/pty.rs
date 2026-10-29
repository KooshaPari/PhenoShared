use base64::Engine;
use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::{
    collections::VecDeque,
    io::{self, Read, Write},
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tokio::sync::Notify;

#[derive(Clone, Serialize)]
pub struct Frame {
    pub sequence: u64,
    pub data: String,
}

pub struct Pty {
    master: Mutex<Box<dyn MasterPty + Send>>,
    child: Mutex<Box<dyn ChildKiller + Send + Sync>>,
    input: mpsc::SyncSender<Vec<u8>>,
    history: Mutex<(u64, usize, VecDeque<Frame>)>,
    pub changed: Notify,
    pub ended: AtomicBool,
    attached: AtomicBool,
    detached: Mutex<Instant>,
}

pub struct Attachment(Arc<Pty>);
impl Drop for Attachment {
    fn drop(&mut self) {
        self.0.attached.store(false, Ordering::Release);
        *self.0.detached.lock().unwrap() = Instant::now();
    }
}

impl Pty {
    pub fn start(
        program: &Path,
        args: &[String],
        cwd: &Path,
        cols: u16,
        rows: u16,
    ) -> io::Result<Arc<Self>> {
        let pair = native_pty_system()
            .openpty(PtySize {
                cols,
                rows,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(io::Error::other)?;
        let mut command = CommandBuilder::new(program);
        command.args(args);
        command.cwd(cwd);
        command.env("TERM", "xterm-256color");
        let mut reader = pair.master.try_clone_reader().map_err(io::Error::other)?;
        let mut writer = pair.master.take_writer().map_err(io::Error::other)?;
        let mut child = pair
            .slave
            .spawn_command(command)
            .map_err(io::Error::other)?;
        let killer = child.clone_killer();
        std::thread::spawn(move || {
            let _ = child.wait();
        });
        let (input, rx) = mpsc::sync_channel::<Vec<u8>>(64);
        let terminal = Arc::new(Self {
            master: Mutex::new(pair.master),
            child: Mutex::new(killer),
            input,
            history: Mutex::new((1, 0, VecDeque::new())),
            changed: Notify::new(),
            ended: AtomicBool::new(false),
            attached: AtomicBool::new(false),
            detached: Mutex::new(Instant::now()),
        });
        drop(pair.slave);
        std::thread::spawn(move || {
            while let Ok(bytes) = rx.recv() {
                if writer.write_all(&bytes).is_err() {
                    break;
                }
            }
        });
        let output = terminal.clone();
        std::thread::spawn(move || {
            let mut buffer = [0; 8192];
            while let Ok(count) = reader.read(&mut buffer) {
                if count == 0 {
                    break;
                }
                let data = base64::engine::general_purpose::STANDARD.encode(&buffer[..count]);
                let mut history = output.history.lock().unwrap();
                let sequence = history.0;
                history.0 += 1;
                history.1 += data.len();
                history.2.push_back(Frame { sequence, data });
                while history.2.len() > 2048 || history.1 > 4 * 1024 * 1024 {
                    if let Some(frame) = history.2.pop_front() {
                        history.1 -= frame.data.len();
                    }
                }
                drop(history);
                output.changed.notify_one();
            }
            output.ended.store(true, Ordering::Release);
            output.changed.notify_one();
        });
        Ok(terminal)
    }

    pub fn attach(self: &Arc<Self>, cursor: u64) -> io::Result<Attachment> {
        self.frames(cursor)?;
        self.attached
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map_err(|_| {
                io::Error::new(io::ErrorKind::AlreadyExists, "terminal already attached")
            })?;
        Ok(Attachment(self.clone()))
    }

    pub fn frames(&self, cursor: u64) -> io::Result<Vec<Frame>> {
        let history = self.history.lock().unwrap();
        let first = history.2.front().map(|f| f.sequence).unwrap_or(history.0);
        if cursor >= history.0 || cursor.saturating_add(1) < first {
            return Err(io::Error::other(
                "terminal replay expired; reattach required",
            ));
        }
        Ok(history
            .2
            .iter()
            .filter(|f| f.sequence > cursor)
            .cloned()
            .collect())
    }

    pub fn input(&self, bytes: Vec<u8>) -> io::Result<()> {
        if bytes.len() > 4096 {
            return Err(io::Error::other("input too large"));
        }
        self.input.try_send(bytes).map_err(io::Error::other)
    }

    pub fn resize(&self, cols: u16, rows: u16) -> io::Result<()> {
        if !(2..=500).contains(&cols) || !(2..=200).contains(&rows) {
            return Err(io::Error::other("invalid terminal dimensions"));
        }
        self.master
            .lock()
            .unwrap()
            .resize(PtySize {
                cols,
                rows,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(io::Error::other)
    }

    pub fn expired(&self) -> bool {
        !self.attached.load(Ordering::Acquire)
            && self.detached.lock().unwrap().elapsed() > Duration::from_secs(1800)
    }

    pub fn stop(&self) {
        let _ = self.child.lock().unwrap().kill();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn real_pty_keeps_output_while_detached_and_resizes() {
        let temp = tempfile::tempdir().unwrap();
        let terminal=Pty::start(Path::new("/bin/sh"),&["-c".into(),r#"printf '\033[31mPTY_READY\033[0m\n'; read answer; printf 'ANSWER:%s\n' "$answer"; stty size"#.into()],temp.path(),80,24).unwrap();
        struct Cleanup(Arc<Pty>);
        impl Drop for Cleanup {
            fn drop(&mut self) {
                self.0.stop();
            }
        }
        let _cleanup = Cleanup(terminal.clone());
        let attachment = terminal.attach(0).unwrap();
        assert!(terminal.attach(0).is_err());
        drop(attachment);
        terminal.resize(103, 37).unwrap();
        terminal.input(b"synthetic-witness\n".to_vec()).unwrap();
        tokio::time::timeout(Duration::from_secs(10), async {
            loop {
                let wake = terminal.changed.notified();
                if terminal.ended.load(Ordering::Acquire) {
                    break;
                }
                wake.await;
            }
        })
        .await
        .unwrap();
        let _reattached = terminal.attach(0).unwrap();
        let output: Vec<u8> = terminal
            .frames(0)
            .unwrap()
            .iter()
            .flat_map(|frame| {
                base64::engine::general_purpose::STANDARD
                    .decode(&frame.data)
                    .unwrap()
            })
            .collect();
        let output = String::from_utf8_lossy(&output);
        assert!(output.contains("PTY_READY"));
        assert!(output.contains("ANSWER:synthetic-witness"));
        assert!(output.contains("37 103"));
        assert!(terminal.resize(0, 37).is_err());
    }
}
