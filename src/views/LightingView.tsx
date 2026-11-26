import React, { useState } from "react";
import {
  Sparkles,
  Power,
  PowerOff,
  Check,
  Sun,
  Gauge,
  Compass,
  Moon,
  Rainbow,
} from "lucide-react";
import {
  DIRECTION_KEYS,
  LIGHTING_MODES,
  SLEEP_OPTIONS,
} from "../data/ak820proLayout";
import { KeyboardVisualizer } from "../components/KeyboardVisualizer";
import type { KeyboardConfig } from "../types";

interface LightingViewProps {
  config: KeyboardConfig;
  tftPreviewUrl: string | null;
  applying: boolean;
  onChangeAndApply: (next: KeyboardConfig) => void;
  t: (key: string) => string;
}

const COLOR_SWATCHES = [
  "#38bdf8",
  "#818cf8",
  "#c084fc",
  "#f472b6",
  "#fb7185",
  "#fb923c",
  "#facc15",
  "#4ade80",
  "#2dd4bf",
  "#ffffff",
];

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
      .join("")
  );
}

function hexToRgb(hex: string): { r: number; g: number; b: number; a: number } {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
    a: 255,
  };
}

export const LightingView: React.FC<LightingViewProps> = ({
  config,
  tftPreviewUrl,
  applying,
  onChangeAndApply,
  t,
}) => {
  const [draft, setDraft] = useState<KeyboardConfig>(config);

  React.useEffect(() => {
    setDraft(config);
  }, [config]);

  const activeModeMeta = LIGHTING_MODES.find((m) => m.id === draft.mode);
  const currentHex = rgbToHex(
    draft.keyboard_rgb.r,
    draft.keyboard_rgb.g,
    draft.keyboard_rgb.b
  );

  const commit = (next: KeyboardConfig) => {
    setDraft(next);
    onChangeAndApply(next);
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            {t("mode_title")}
          </h2>
          <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("mode_subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() =>
              commit({
                ...draft,
                mode: 8,
                brightness: 5,
                speed: 3,
                rainbow: true,
              })
            }
            disabled={applying}
            className="ghost-btn flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-400"
          >
            <Power className="h-3.5 w-3.5" />
            {t("btn_turn_on_leds")}
          </button>

          <button
            onClick={() =>
              commit({
                ...draft,
                mode: 0,
                brightness: 0,
              })
            }
            disabled={applying}
            className="ghost-btn flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-rose-400"
          >
            <PowerOff className="h-3.5 w-3.5" />
            {t("btn_turn_off_leds")}
          </button>

          <button
            onClick={() => onChangeAndApply(draft)}
            disabled={applying}
            className="accent-btn flex items-center gap-2 px-4 py-2 text-xs"
          >
            <Check className="h-3.5 w-3.5" />
            {t("btn_apply_lighting")}
          </button>
        </div>
      </div>

      {/* Interactive Live Preview */}
      <KeyboardVisualizer
        mode="preview"
        lightingMode={draft.mode}
        staticColor={draft.keyboard_rgb}
        rainbow={draft.rainbow}
        brightness={draft.brightness}
        speed={draft.speed}
        direction={draft.direction}
        tftPreviewUrl={tftPreviewUrl}
      />

      {/* Effects Grid */}
      <section className="surface-card p-5">
        <div className="mb-3.5 flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h3 className="text-sm font-semibold">{t("mode_effects")}</h3>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {LIGHTING_MODES.map((m) => {
            const selected = draft.mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  const nextDir =
                    m.directions && !m.directions.includes(draft.direction)
                      ? m.directions[0]
                      : draft.direction;
                  commit({ ...draft, mode: m.id, direction: nextDir });
                }}
                className="flex items-center justify-between px-3 py-2.5 text-left text-xs font-medium transition-all"
                style={{
                  borderRadius: "calc(var(--radius) - 4px)",
                  backgroundColor: selected
                    ? "color-mix(in srgb, var(--accent) 18%, var(--bg-elevated))"
                    : "var(--bg-elevated)",
                  border: selected
                    ? "1px solid var(--accent)"
                    : "1px solid var(--border-subtle)",
                  color: selected ? "var(--accent)" : "var(--text-primary)",
                }}
              >
                <span className="truncate">{t(m.key)}</span>
                {selected && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Color & Spectrum Card */}
        <section className="surface-card flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Rainbow className="h-4 w-4" style={{ color: "var(--accent)" }} />
              <h3 className="text-sm font-semibold">{t("mode_color_section")}</h3>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium">
              <span style={{ color: "var(--text-secondary)" }}>{t("mode_rainbow")}</span>
              <input
                type="checkbox"
                checked={draft.rainbow}
                onChange={(e) => commit({ ...draft, rainbow: e.target.checked })}
                className="h-4 w-4 accent-sky-400"
              />
            </label>
          </div>

          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            {t("mode_rainbow_desc")}
          </p>

          <div
            className={`flex flex-col gap-3 transition-opacity ${
              draft.rainbow ? "pointer-events-none opacity-40" : "opacity-100"
            }`}
          >
            <div className="flex items-center gap-3">
              <label
                className="relative flex h-10 w-14 cursor-pointer overflow-hidden rounded-lg border"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <input
                  type="color"
                  value={currentHex}
                  onChange={(e) =>
                    setDraft({ ...draft, keyboard_rgb: hexToRgb(e.target.value) })
                  }
                  onBlur={(e) =>
                    commit({ ...draft, keyboard_rgb: hexToRgb(e.target.value) })
                  }
                  className="absolute -inset-2 h-16 w-20 cursor-pointer border-0 bg-transparent"
                />
              </label>
              <div className="font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                <div>{currentHex.toUpperCase()}</div>
                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  RGB({draft.keyboard_rgb.r}, {draft.keyboard_rgb.g}, {draft.keyboard_rgb.b})
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  onClick={() =>
                    commit({ ...draft, rainbow: false, keyboard_rgb: hexToRgb(hex) })
                  }
                  className="h-7 w-7 rounded-lg border transition-transform hover:scale-110"
                  style={{
                    backgroundColor: hex,
                    borderColor:
                      currentHex.toLowerCase() === hex.toLowerCase()
                        ? "#ffffff"
                        : "rgba(255,255,255,0.2)",
                  }}
                  title={hex}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Sliders, Direction, Sleep */}
        <section className="surface-card flex flex-col gap-4 p-5">
          {/* Brightness */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-semibold">
                <Sun className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                {t("mode_brightness")}
              </span>
              <span className="font-mono" style={{ color: "var(--accent)" }}>
                {draft.brightness} / 5
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={1}
              value={draft.brightness}
              onChange={(e) => setDraft({ ...draft, brightness: Number(e.target.value) })}
              onMouseUp={(e) =>
                commit({ ...draft, brightness: Number((e.target as HTMLInputElement).value) })
              }
              className="w-full cursor-pointer"
            />
          </div>

          {/* Speed */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-semibold">
                <Gauge className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                {t("mode_speed")}
              </span>
              <span className="font-mono" style={{ color: "var(--accent)" }}>
                {draft.speed} / 5
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={1}
              value={draft.speed}
              onChange={(e) => setDraft({ ...draft, speed: Number(e.target.value) })}
              onMouseUp={(e) =>
                commit({ ...draft, speed: Number((e.target as HTMLInputElement).value) })
              }
              className="w-full cursor-pointer"
            />
          </div>

          {/* Direction (shown for directional modes) */}
          {activeModeMeta?.directions && (
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
                <Compass className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                {t("mode_direction")}
              </div>
              <div className="flex gap-2">
                {activeModeMeta.directions.map((dir) => {
                  const active = draft.direction === dir;
                  return (
                    <button
                      key={dir}
                      onClick={() => commit({ ...draft, direction: dir })}
                      className="flex-1 py-1.5 text-xs font-medium transition-all"
                      style={{
                        borderRadius: "calc(var(--radius) - 4px)",
                        backgroundColor: active
                          ? "color-mix(in srgb, var(--accent) 18%, var(--bg-elevated))"
                          : "var(--bg-elevated)",
                        border: active
                          ? "1px solid var(--accent)"
                          : "1px solid var(--border-subtle)",
                        color: active ? "var(--accent)" : "var(--text-secondary)",
                      }}
                    >
                      {t(DIRECTION_KEYS[dir])}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Auto-sleep */}
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
              <Moon className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
              {t("mode_sleep_time")}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SLEEP_OPTIONS.map((opt) => {
                const active = draft.sleep_delay === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => commit({ ...draft, sleep_delay: opt.id })}
                    className="py-1.5 text-xs font-medium transition-all"
                    style={{
                      borderRadius: "calc(var(--radius) - 4px)",
                      backgroundColor: active
                        ? "color-mix(in srgb, var(--accent) 18%, var(--bg-elevated))"
                        : "var(--bg-elevated)",
                      border: active
                        ? "1px solid var(--accent)"
                        : "1px solid var(--border-subtle)",
                      color: active ? "var(--accent)" : "var(--text-secondary)",
                    }}
                  >
                    {t(opt.key)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
