import React, { useEffect, useRef, useState } from "react";
import { Plus, Trash2, Circle, Square, Save, ArrowDown, ArrowUp } from "lucide-react";
import type { MacroItem } from "../types";

interface MacrosViewProps {
  macros: MacroItem[];
  onSaveMacros: (macros: MacroItem[]) => void;
  t: (key: string) => string;
}

export const MacrosView: React.FC<MacrosViewProps> = ({
  macros,
  onSaveMacros,
  t,
}) => {
  const [list, setList] = useState<MacroItem[]>(macros);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [newKey, setNewKey] = useState("");
  const [newDelay, setNewDelay] = useState(40);
  const [recording, setRecording] = useState(false);
  const lastEventTimeRef = useRef<number>(0);

  useEffect(() => {
    setList(macros);
  }, [macros]);

  const current = list[selectedIdx] ?? null;

  // Live keyboard recorder
  useEffect(() => {
    if (!recording || !current) return;
    lastEventTimeRef.current = performance.now();

    const record = (e: KeyboardEvent, isDown: boolean) => {
      if (e.repeat) return;
      e.preventDefault();
      const now = performance.now();
      const delay = Math.max(5, Math.min(5000, Math.round(now - lastEventTimeRef.current)));
      lastEventTimeRef.current = now;
      const keyName = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;

      setList((prev) =>
        prev.map((m, idx) =>
          idx === selectedIdx
            ? {
                ...m,
                actions: [...m.actions, { key: keyName, is_down: isDown, delay_ms: delay }],
              }
            : m
        )
      );
    };

    const onDown = (e: KeyboardEvent) => record(e, true);
    const onUp = (e: KeyboardEvent) => record(e, false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [recording, selectedIdx, current]);

  const updateCurrent = (patch: Partial<MacroItem>) => {
    setList((prev) =>
      prev.map((m, idx) => (idx === selectedIdx ? { ...m, ...patch } : m))
    );
  };

  const addNewMacro = () => {
    const id = `macro-${Date.now()}`;
    const item: MacroItem = {
      id,
      name: `Macro ${list.length + 1}`,
      trigger_key: `F${13 + list.length}`,
      actions: [],
    };
    const next = [...list, item];
    setList(next);
    setSelectedIdx(next.length - 1);
  };

  const deleteCurrent = () => {
    if (list.length === 0) return;
    const next = list.filter((_, i) => i !== selectedIdx);
    setList(next);
    setSelectedIdx(Math.max(0, selectedIdx - 1));
  };

  const addPulse = () => {
    const k = newKey.trim();
    if (!k || !current) return;
    updateCurrent({
      actions: [
        ...current.actions,
        { key: k, is_down: true, delay_ms: newDelay },
        { key: k, is_down: false, delay_ms: newDelay },
      ],
    });
    setNewKey("");
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t("macros_title")}</h2>
          <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("macros_subtitle")}
          </p>
        </div>

        <button
          onClick={() => onSaveMacros(list)}
          className="accent-btn flex items-center gap-2 px-4 py-2 text-xs"
        >
          <Save className="h-3.5 w-3.5" />
          {t("macros_save_all")}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left List */}
        <section className="surface-card flex flex-col gap-2.5 p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wider uppercase" style={{ color: "var(--text-muted)" }}>
              {t("macros_saved")}
            </h3>
            <div className="flex gap-1.5">
              <button
                onClick={addNewMacro}
                className="ghost-btn flex items-center gap-1 px-2.5 py-1 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("macros_new")}
              </button>
              <button
                onClick={deleteCurrent}
                disabled={list.length === 0}
                className="ghost-btn px-2 py-1 text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            {list.map((m, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setRecording(false);
                    setSelectedIdx(idx);
                  }}
                  className="flex items-center justify-between px-3 py-2.5 text-left transition-all"
                  style={{
                    borderRadius: "calc(var(--radius) - 4px)",
                    backgroundColor: active
                      ? "color-mix(in srgb, var(--accent) 16%, var(--bg-elevated))"
                      : "var(--bg-elevated)",
                    border: active
                      ? "1px solid var(--accent)"
                      : "1px solid var(--border-subtle)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{m.name}</div>
                    <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {m.actions.length} steps
                    </div>
                  </div>
                  <span
                    className="rounded px-2 py-0.5 font-mono text-[10px] font-semibold"
                    style={{ backgroundColor: "var(--bg-card)", color: "var(--accent)" }}
                  >
                    {m.trigger_key}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Editor */}
        <section className="surface-card flex flex-col gap-4 p-5 lg:col-span-8">
          {current ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    {t("macros_name")}
                  </label>
                  <input
                    value={current.name}
                    onChange={(e) => updateCurrent({ name: e.target.value })}
                    className="surface-elevated w-full px-3 py-2 text-xs outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    {t("macros_trigger")}
                  </label>
                  <input
                    value={current.trigger_key}
                    onChange={(e) => updateCurrent({ trigger_key: e.target.value })}
                    className="surface-elevated w-full px-3 py-2 font-mono text-xs outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Recording banner */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => setRecording((r) => !r)}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                    recording
                      ? "bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.5)]"
                      : "ghost-btn"
                  }`}
                >
                  {recording ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      {t("macros_record_stop")}
                    </>
                  ) : (
                    <>
                      <Circle className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                      {t("macros_record_start")}
                    </>
                  )}
                </button>

                <button
                  onClick={() => updateCurrent({ actions: [] })}
                  className="ghost-btn px-3 py-2 text-xs text-rose-400"
                >
                  {t("macros_clear_steps")}
                </button>
              </div>

              {recording && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                  {t("macros_recording_hint")}
                </div>
              )}

              {/* Actions Timeline */}
              <div
                className="surface-elevated flex max-h-64 flex-col gap-1.5 overflow-y-auto p-3"
              >
                {current.actions.length === 0 ? (
                  <div className="py-8 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                    No steps yet — click Record Keys or add a pulse below.
                  </div>
                ) : (
                  current.actions.map((act, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg px-3 py-1.5 text-xs"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                          #{idx + 1}
                        </span>
                        <span
                          className={`flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            act.is_down
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {act.is_down ? (
                            <ArrowDown className="h-2.5 w-2.5" />
                          ) : (
                            <ArrowUp className="h-2.5 w-2.5" />
                          )}
                          {act.is_down ? t("macros_press") : t("macros_release")}
                        </span>
                        <span className="rounded border border-slate-600/40 bg-slate-800/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                          {act.key}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
                          {act.delay_ms} ms
                        </span>
                        <button
                          onClick={() =>
                            updateCurrent({
                              actions: current.actions.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Manual Add Step */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  placeholder="Key (e.g. W, Space, F1)"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addPulse()}
                  className="surface-elevated flex-1 px-3 py-2 text-xs outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={newDelay}
                  onChange={(e) => setNewDelay(Math.max(1, Number(e.target.value)))}
                  className="surface-elevated w-24 px-3 py-2 font-mono text-xs outline-none"
                />
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>ms</span>
                <button onClick={addPulse} className="ghost-btn px-3.5 py-2 text-xs font-semibold">
                  {t("macros_add_step")}
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs" style={{ color: "var(--text-muted)" }}>
              Create a macro to get started.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
