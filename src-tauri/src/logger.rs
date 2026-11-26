use chrono::Local;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::Arc;
use tauri::{AppHandle, Emitter};

const MAX_LOG_ENTRIES: usize = 1000;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum LogLevel {
    Info,
    Success,
    Warning,
    Error,
}

impl LogLevel {
    pub fn as_tag(self) -> &'static str {
        match self {
            LogLevel::Info => "[INFO]",
            LogLevel::Success => "[SUCCESS]",
            LogLevel::Warning => "[WARNING]",
            LogLevel::Error => "[ERROR]",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LogEntry {
    pub id: u64,
    pub timestamp: String,
    pub level: LogLevel,
    pub message: String,
}

struct LoggerInner {
    next_id: u64,
    entries: VecDeque<LogEntry>,
    app_handle: Option<AppHandle>,
}

#[derive(Clone)]
pub struct AppLogger {
    inner: Arc<Mutex<LoggerInner>>,
}

impl Default for AppLogger {
    fn default() -> Self {
        Self::new()
    }
}

impl AppLogger {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(Mutex::new(LoggerInner {
                next_id: 1,
                entries: VecDeque::with_capacity(256),
                app_handle: None,
            })),
        }
    }

    pub fn attach_app(&self, handle: AppHandle) {
        self.inner.lock().app_handle = Some(handle);
    }

    pub fn log(&self, level: LogLevel, message: impl Into<String>) {
        let msg = message.into();
        let timestamp = Local::now().format("%H:%M:%S").to_string();
        let (entry, handle) = {
            let mut inner = self.inner.lock();
            let id = inner.next_id;
            inner.next_id += 1;
            let entry = LogEntry {
                id,
                timestamp,
                level,
                message: msg,
            };
            inner.entries.push_back(entry.clone());
            while inner.entries.len() > MAX_LOG_ENTRIES {
                inner.entries.pop_front();
            }
            (entry, inner.app_handle.clone())
        };

        if let Some(app) = handle {
            let _ = app.emit("app-log", &entry);
        }
    }

    pub fn info(&self, message: impl Into<String>) {
        self.log(LogLevel::Info, message);
    }

    pub fn success(&self, message: impl Into<String>) {
        self.log(LogLevel::Success, message);
    }

    pub fn warning(&self, message: impl Into<String>) {
        self.log(LogLevel::Warning, message);
    }

    pub fn error(&self, message: impl Into<String>) {
        self.log(LogLevel::Error, message);
    }

    pub fn get_entries(&self) -> Vec<LogEntry> {
        self.inner.lock().entries.iter().cloned().collect()
    }

    pub fn get_all_text(&self) -> String {
        let inner = self.inner.lock();
        let mut out = String::new();
        for entry in &inner.entries {
            out.push_str(&format!(
                "[{}] {} {}\n",
                entry.timestamp,
                entry.level.as_tag(),
                entry.message
            ));
        }
        out
    }

    pub fn clear(&self) {
        self.inner.lock().entries.clear();
    }
}
