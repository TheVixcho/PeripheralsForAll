import React, { useState } from "react";
import { Paintbrush, Eraser, Pipette, Upload, Sparkles } from "lucide-react";
import {
  ARROW_INDICES,
  FROW_INDICES,
  NUMROW_INDICES,
  WASD_INDICES,
} from "../data/ak820proLayout";
import { KeyboardVisualizer } from "../components/KeyboardVisualizer";
import type { KeyColor } from "../types";

interface PerKeyViewProps {
  keyColors: KeyColor[];
  tftPreviewUrl: string | null;
  applying: boolean;
  onChangeKeys: (next: KeyColor[]) => void;
  onUploadPerKey: (keys: KeyColor[]) => void;
  t: (key: string) => string;
}

const BRUSH_SWATCHES = [
  "#38bdf8",
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#14b8a6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#ffffff",
];

function hexToTuple(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tupleToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")
  );
}

export const PerKeyView: React.FC<PerKeyViewProps> = ({
  keyColors,
  tftPreviewUrl,
  applying,
  onChangeKeys,
  onUploadPerKey,
  t,
}) => {
  const [tool, setTool] = useState<"brush" | "eraser" | "picker">("brush");
  const [brushHex, setBrushHex] = useState("#38bdf8");

  const paintKey = (idx: number) => {
    if (tool === "picker") {
      pickKey(idx);
      return;
    }
    const [r, g, b] = tool === "eraser" ? [0, 0, 0] : hexToTuple(brushHex);
    const next = keyColors.map((kc) =>
      kc.key_index === idx ? { ...kc, r, g, b } : kc
    );
    onChangeKeys(next);
  };

  const pickKey = (idx: number) => {
    const kc = keyColors[idx];
    if (kc) {
      setBrushHex(tupleToHex(kc.r, kc.g, kc.b));
      setTool("brush");
    }
  };

  const fillIndices = (indices: number[], color?: [number, number, number]) => {
    const [r, g, b] = color ?? hexToTuple(brushHex);
    const set = new Set(indices);
    onChangeKeys(
      keyColors.map((kc) => (set.has(kc.key_index) ? { ...kc, r, g, b } : kc))
    );
  };

  const fillAll = (color?: [number, number, number]) => {
    const [r, g, b] = color ?? hexToTuple(brushHex);
    onChangeKeys(keyColors.map((kc) => ({ ...kc, r, g, b })));
  };

  const applyPreset = (name: "fps" | "cyberpunk" | "ocean" | "sunset") => {
    const next = keyColors.map((kc) => {
      const i = kc.key_index;
      if (name === "fps") {
        if (WASD_INDICES.includes(i)) return { ...kc, r: 244, g: 63, b: 94 };
        if (ARROW_INDICES.includes(i)) return { ...kc, r: 251, g: 191, b: 36 };
        if (NUMROW_INDICES.includes(i)) return { ...kc, r: 56, g: 189, b: 248 };
        if (i === 75 || i === 59 || i === 72) return { ...kc, r: 52, g: 211, b: 153 };
        return { ...kc, r: 24, g: 38, b: 64 };
      }
      if (name === "cyberpunk") {
        const ratio = (i % 15) / 14;
        return {
          ...kc,
          r: Math.round(236 * (1 - ratio) + 56 * ratio),
          g: Math.round(72 * (1 - ratio) + 189 * ratio),
          b: Math.round(153 * (1 - ratio) + 248 * ratio),
        };
      }
      if (name === "ocean") {
        const ratio = Math.min(1, i / 80);
        return {
          ...kc,
          r: Math.round(14 * (1 - ratio) + 56 * ratio),
          g: Math.round(165 * (1 - ratio) + 235 * ratio),
          b: Math.round(233 * (1 - ratio) + 190 * ratio),
        };
      }
      // sunset
      const ratio = Math.min(1, i / 80);
      return {
        ...kc,
        r: Math.round(251 * (1 - ratio) + 168 * ratio),
        g: Math.round(146 * (1 - ratio) + 85 * ratio),
        b: Math.round(60 * (1 - ratio) + 247 * ratio),
      };
    });
    onChangeKeys(next);
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t("leds_title")}</h2>
          <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("leds_subtitle")}
          </p>
        </div>

        <button
          onClick={() => onUploadPerKey(keyColors)}
          disabled={applying}
          className="accent-btn flex items-center gap-2 px-4 py-2.5 text-xs"
        >
          <Upload className="h-4 w-4" />
          {t("btn_apply_individual_leds")}
        </button>
      </div>

      {/* Paint toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
        {/* Tools + Color picker */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-lg p-1" style={{ backgroundColor: "var(--bg-elevated)" }}>
            {[
              { id: "brush" as const, icon: Paintbrush, label: t("leds_brush") },
              { id: "eraser" as const, icon: Eraser, label: t("leds_eraser") },
              { id: "picker" as const, icon: Pipette, label: t("leds_eyedropper") },
            ].map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTool(item.id)}
                  className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all"
                  style={{
                    backgroundColor: active ? "var(--accent)" : "transparent",
                    color: active ? "#061018" : "var(--text-secondary)",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <label
            className="relative flex h-9 w-11 cursor-pointer overflow-hidden rounded-lg border"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <input
              type="color"
              value={brushHex}
              onChange={(e) => {
                setBrushHex(e.target.value);
                setTool("brush");
              }}
              className="absolute -inset-2 h-14 w-16 cursor-pointer border-0 bg-transparent"
            />
          </label>

          <div className="flex flex-wrap gap-1.5">
            {BRUSH_SWATCHES.map((hex) => (
              <button
                key={hex}
                onClick={() => {
                  setBrushHex(hex);
                  setTool("brush");
                }}
                className="h-6 w-6 rounded-md border transition-transform hover:scale-110"
                style={{
                  backgroundColor: hex,
                  borderColor:
                    brushHex.toLowerCase() === hex.toLowerCase()
                      ? "#fff"
                      : "rgba(255,255,255,0.2)",
                }}
              />
            ))}
          </div>
        </div>

        {/* Quick Groups */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => fillIndices(WASD_INDICES)}
            className="ghost-btn px-2.5 py-1.5 text-xs font-medium"
          >
            {t("leds_btn_wasd")}
          </button>
          <button
            onClick={() => fillIndices(ARROW_INDICES)}
            className="ghost-btn px-2.5 py-1.5 text-xs font-medium"
          >
            {t("leds_btn_arrows")}
          </button>
          <button
            onClick={() => fillIndices(FROW_INDICES)}
            className="ghost-btn px-2.5 py-1.5 text-xs font-medium"
          >
            {t("leds_btn_frow")}
          </button>
          <button
            onClick={() => fillAll()}
            className="ghost-btn px-2.5 py-1.5 text-xs font-medium"
          >
            {t("leds_btn_all")}
          </button>
          <button
            onClick={() => fillAll([0, 0, 0])}
            className="ghost-btn px-2.5 py-1.5 text-xs font-medium text-rose-400"
          >
            {t("leds_btn_off")}
          </button>
        </div>
      </div>

      {/* Paintable Interactive Keyboard */}
      <KeyboardVisualizer
        mode="paint"
        keyColors={keyColors}
        onPaintKey={paintKey}
        onPickKeyColor={pickKey}
        tftPreviewUrl={tftPreviewUrl}
      />

      {/* Quick Palettes */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
          {t("leds_presets")}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: "fps" as const, label: "FPS Gaming", grad: "from-rose-500 to-sky-400" },
            { id: "cyberpunk" as const, label: "Cyberpunk", grad: "from-pink-500 to-cyan-400" },
            { id: "ocean" as const, label: "Deep Ocean", grad: "from-sky-500 to-emerald-400" },
            { id: "sunset" as const, label: "Sunset Wave", grad: "from-orange-400 to-purple-500" },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className="ghost-btn flex items-center gap-2 px-3 py-1.5 text-xs font-medium"
            >
              <span className={`h-3 w-3 rounded-full bg-gradient-to-r ${p.grad}`} />
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
