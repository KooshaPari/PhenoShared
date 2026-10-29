use std::{
    collections::VecDeque,
    io,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
use tokio::sync::{mpsc, Notify};
use tokio::task::JoinHandle;

pub struct Runtime {
    storage: Option<std::path::PathBuf>,
    pub input: mpsc::Sender<String>,
    state: Mutex<History>,
    pub changed: Notify,
    pub stop: Notify,
    supervisor: Mutex<Option<JoinHandle<()>>>,
    attached: AtomicBool,
    detached_at: Mutex<std::time::Instant>,
}

#[derive(serde::Serialize, serde::Deserialize)]
struct History {
    #[serde(default)]
    hello: Option<serde_json::Value>,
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
            storage: None,
            input,
            state: Mutex::new(History {
                hello: None,
                frames: VecDeque::new(),
                next: 1,
                ended: false,
                bytes: 0,
            }),
            changed: Notify::new(),
            stop: Notify::new(),
            supervisor: Mutex::new(None),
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

    pub fn hello(&self) -> Option<serde_json::Value> {
        self.state.lock().unwrap().hello.clone()
    }
    pub fn set_hello(&self, hello: serde_json::Value) {
        self.state.lock().unwrap().hello = Some(hello);
    }
    pub fn ended(&self) -> bool {
        self.state.lock().unwrap().ended
    }

    pub fn persistent(input: mpsc::Sender<String>, path: std::path::PathBuf) -> Arc<Self> {
        let mut runtime = Self::new(input);
        Arc::get_mut(&mut runtime).unwrap().storage = Some(path);
        runtime
    }

    pub fn restore(path: std::path::PathBuf) -> io::Result<Arc<Self>> {
        let (input, _) = mpsc::channel(1);
        let runtime = Self::persistent(input, path.clone());
        if path.exists() {
            let data = std::fs::read(&path)?;
            let mut history: History = serde_json::from_slice(&data).map_err(io::Error::other)?;
            history.ended = true;
            *runtime.state.lock().unwrap() = history;
        } else {
            runtime.end();
        }
        Ok(runtime)
    }

    pub fn append(&self, raw: String) -> io::Result<()> {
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
        if let Some(path) = &self.storage {
            let temp = path.with_extension(format!("{}.tmp", uuid::Uuid::new_v4()));
            let mut file = crate::auth::private_file(&temp)?;
            use std::io::Write;
            file.write_all(&serde_json::to_vec(&*history).map_err(io::Error::other)?)?;
            file.sync_all()?;
            std::fs::rename(temp, path)?;
        }
        drop(history);
        self.changed.notify_one();
        Ok(())
    }

    pub fn detached_expired(&self) -> bool {
        !self.attached.load(Ordering::Acquire)
            && self.detached_at.lock().unwrap().elapsed() > std::time::Duration::from_secs(1800)
    }

    pub fn end(&self) {
        self.state.lock().unwrap().ended = true;
        self.changed.notify_one();
    }

    pub fn set_supervisor(&self, supervisor: JoinHandle<()>) {
        *self.supervisor.lock().unwrap() = Some(supervisor);
    }

    pub fn take_supervisor(&self) -> Option<JoinHandle<()>> {
        self.supervisor.lock().unwrap().take()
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
        runtime.append("response-one".into()).unwrap();
        drop(first);
        runtime.append("response-two".into()).unwrap();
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
            runtime.append("frame".into()).unwrap();
        }
        assert!(runtime.after(0).is_err());
        assert_eq!(runtime.after(1).unwrap().0.len(), 2048);
    }
    #[test]
    fn restart_preserves_cursor_and_ends_runtime() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("frames");
        let (tx, _) = mpsc::channel(1);
        let runtime = Runtime::persistent(tx, path.clone());
        runtime.append("first".into()).unwrap();
        runtime.append("second".into()).unwrap();
        drop(runtime);
        let restored = Runtime::restore(path).unwrap();
        let (frames, ended) = restored.after(1).unwrap();
        assert_eq!(frames, vec![(2, "second".into())]);
        assert!(ended);
    }
}
