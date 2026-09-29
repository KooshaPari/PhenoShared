use std::{
    collections::VecDeque,
    io,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
use tokio::sync::{mpsc, Notify};

pub struct Runtime {
    pub input: mpsc::Sender<String>,
    state: Mutex<History>,
    pub changed: Notify,
    pub stop: Notify,
    attached: AtomicBool,
    detached_at: Mutex<std::time::Instant>,
}

struct History {
    frames: VecDeque<(u64, String)>,
    next: u64,
    ended: bool,
    bytes: usize,
}

pub struct Attachment(Arc<Runtime>);
impl Drop for Attachment {
    fn drop(&mut self) {
        self.0.attached.store(false, Ordering::Release);
        *self.0.detached_at.lock().unwrap() = std::time::Instant::now();
    }
}

impl Runtime {
    pub fn new(input: mpsc::Sender<String>) -> Arc<Self> {
        Arc::new(Self {
            input,
            state: Mutex::new(History {
                frames: VecDeque::new(),
                next: 1,
                ended: false,
                bytes: 0,
            }),
            changed: Notify::new(),
            stop: Notify::new(),
            attached: AtomicBool::new(false),
            detached_at: Mutex::new(std::time::Instant::now()),
        })
    }

    pub fn attach(self: &Arc<Self>, cursor: u64) -> io::Result<Attachment> {
        self.after(cursor)?;
        self.attached
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map_err(|_| {
                io::Error::new(io::ErrorKind::AlreadyExists, "connection already attached")
            })?;
        Ok(Attachment(self.clone()))
    }

    pub fn after(&self, cursor: u64) -> io::Result<(Vec<(u64, String)>, bool)> {
        let history = self.state.lock().unwrap();
        let first = history.frames.front().map(|f| f.0).unwrap_or(history.next);
        if cursor >= history.next || cursor.saturating_add(1) < first {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "cursor expired or invalid; resync required",
            ));
        }
        Ok((
            history
                .frames
                .iter()
                .filter(|f| f.0 > cursor)
                .cloned()
                .collect(),
            history.ended,
        ))
    }

    pub fn append(&self, raw: String) {
        let mut history = self.state.lock().unwrap();
        let sequence = history.next;
        history.next += 1;
        history.bytes += raw.len();
        history.frames.push_back((sequence, raw));
        while history.frames.len() > 2048 || history.bytes > 8 * 1024 * 1024 {
            if let Some((_, raw)) = history.frames.pop_front() {
                history.bytes -= raw.len();
            }
        }
        drop(history);
        self.changed.notify_one();
    }

    pub fn detached_expired(&self) -> bool {
        !self.attached.load(Ordering::Acquire)
            && self.detached_at.lock().unwrap().elapsed() > std::time::Duration::from_secs(1800)
    }

    pub fn end(&self) {
        self.state.lock().unwrap().ended = true;
        self.changed.notify_one();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reconnect_keeps_frames_and_exclusive_attachment() {
        let (tx, _) = mpsc::channel(4);
        let runtime = Runtime::new(tx);
        let first = runtime.attach(0).unwrap();
        assert!(runtime.attach(0).is_err());
        runtime.append("response-one".into());
        drop(first);
        runtime.append("response-two".into());
        let _next = runtime.attach(1).unwrap();
        assert_eq!(
            runtime.after(1).unwrap().0,
            vec![(2, "response-two".into())]
        );
        assert!(runtime.after(3).is_err());
    }
    #[test]
    fn expired_cursor_requires_resync() {
        let (tx, _) = mpsc::channel(4);
        let runtime = Runtime::new(tx);
        for _ in 0..2049 {
            runtime.append("frame".into());
        }
        assert!(runtime.after(0).is_err());
        assert_eq!(runtime.after(1).unwrap().0.len(), 2048);
    }
}
