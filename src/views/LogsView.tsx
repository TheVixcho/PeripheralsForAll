import React, { useEffect, useRef, useState } from "react";
import { Copy, Trash2, Search } from "lucide-react";
import type { LogEntry, LogLevel } from "../types";

interface LogsViewProps {
  logs: LogEntry[];
  onCopyAll: () => void;
  onClear: () => void;
  t: (key: string) => string;
}

const LEVEL_STYLES: Record<LogLevel, { badge: string; text: string }> = {
  info: { badge: "bg-sky-500/15 text-sky-300", text: "INFO" },
  success: { badge: "bg-emerald-500/15 text-emerald-300", text: "OK" },
  warning: { badge: "bg-amber-500/15 text-amber-300", text: "WARN" },
  error: { badge: "bg-rose-500/15 text-rose-300", text: "ERR" },
};

export const LogsView: React.FC<LogsViewProps> = ({
  logs,
  onCopyAll,
  onClear,
  t,
}) => {
  const [filter, setFilter] = useState<LogLevel | "all">("all");
  const [query, setQuery] = useState("");
  const [autoScroll, setAutoScroll] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  const visible = logs.filter((entry) => {
    if (filter !== "all" && entry.level !== filter) return false;
    if (query.trim() && !entry.message.toLowerCase().includes(query.toLowerCase())) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [visible.length, autoScroll]);

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t("logs_title")}</h2>
          <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("logs_subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onCopyAll}
            className="ghost-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <Copy className="h-3.5 w-3.5" />
            {t("btn_copy_logs")}
          </button>
          <button
            onClick={onClear}
            className="ghost-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("btn_clear_logs")}
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "info", "success", "warning", "error"] as const).map((lvl) => {
            const active = filter === lvl;
            return (
              <button
                key={lvl}
                onClick={() => setFilter(lvl)}
                className="rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase transition-all"
                style={{
                  backgroundColor: active ? "var(--accent)" : "var(--bg-elevated)",
                  color: active ? "#061018" : "var(--text-secondary)",
                }}
              >
                {lvl}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="surface-elevated flex items-center gap-2 px-2.5 py-1">
            <Search className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter logs..."
              className="w-40 bg-transparent text-xs outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="accent-sky-400"
            />
            <span style={{ color: "var(--text-secondary)" }}>{t("logs_autoscroll")}</span>
          </label>
        </div>
      </div>

      {/* Console Box */}
      <div
        className="surface-card flex-1 overflow-y-auto p-4 font-mono text-xs"
        style={{ backgroundColor: "color-mix(in srgb, var(--bg-base) 80%, #000)" }}
      >
        {visible.length === 0 ? (
          <div className="py-12 text-center" style={{ color: "var(--text-muted)" }}>
            {t("logs_empty")}
          </div>
        ) : (
          <div className="space-y-1.5">
            {visible.map((entry) => {
              const st = LEVEL_STYLES[entry.level];
              return (
                <div key={entry.id} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="shrink-0 text-[11px]" style={{ color: "var(--text-muted)" }}>
                    [{entry.timestamp}]
                  </span>
                  <span className={`w-12 shrink-0 rounded px-1.5 text-center text-[10px] font-bold ${st.badge}`}>
                    {st.text}
                  </span>
                  <span className="break-all" style={{ color: "var(--text-primary)" }}>
                    {entry.message}
                  </span>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
    </div>
  );
};
