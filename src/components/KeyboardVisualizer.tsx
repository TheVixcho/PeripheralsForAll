import React, { useEffect, useState } from "react";
import { AK820_LAYOUT } from "../data/ak820proLayout";
import type { KeyColor, RgbaColor } from "../types";

interface KeyboardVisualizerProps {
  mode: "preview" | "paint";
  // Preview props
  lightingMode?: number;
  staticColor?: RgbaColor;
  rainbow?: boolean;
  brightness?: number;
  speed?: number;
  direction?: number;
  // Per-key paint props
  keyColors?: KeyColor[];
  onPaintKey?: (keyIndex: number) => void;
  onPickKeyColor?: (keyIndex: number) => void;
  // Optional TFT mini-preview image inside the keyboard chassis
  tftPreviewUrl?: string | null;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export const KeyboardVisualizer: React.FC<KeyboardVisualizerProps> = ({
  mode,
  lightingMode = 1,
  staticColor = { r: 56, g: 189, b: 248, a: 255 },
  rainbow = true,
  brightness = 5,
  speed = 3,
  direction = 0,
  keyColors,
  onPaintKey,
  onPickKeyColor,
  tftPreviewUrl,
}) => {
  const [phase, setPhase] = useState(0);
  const [isPointerDown, setIsPointerDown] = useState(false);

  useEffect(() => {
    const handleUp = () => setIsPointerDown(false);
    window.addEventListener("mouseup", handleUp);
    return () => window.removeEventListener("mouseup", handleUp);
  }, []);

  // Gentle live animation loop when in lighting preview mode
  useEffect(() => {
    if (mode !== "preview" || lightingMode === 0) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const rate = 0.4 + speed * 0.42;
      setPhase((p) => (p + dt * rate) % 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, lightingMode, speed]);

  const getKeyRgb = (
    keyIndex: number,
    rowIdx: number,
    colIdx: number
  ): [number, number, number] => {
    if (mode === "paint" && keyColors) {
      const kc = keyColors[keyIndex];
      return kc ? [kc.r, kc.g, kc.b] : [0, 0, 0];
    }

    // Preview mode simulation
    if (lightingMode === 0 || brightness === 0) {
      return [0, 0, 0];
    }

    const bFactor = Math.max(0.18, brightness / 5);
    const dirSign = direction === 3 || direction === 1 ? -1 : 1;

    let r = staticColor.r;
    let g = staticColor.g;
    let b = staticColor.b;
    let intensity = 1;

    if (lightingMode === 1) {
      // Static
      if (rainbow) {
        [r, g, b] = hslToRgb(((colIdx * 24 + rowIdx * 18) % 360 + 360) % 360, 0.92, 0.55);
      }
    } else if (lightingMode === 7 || lightingMode === 17) {
      // Breathing / Pulsating
      intensity = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(phase * 2.2));
      if (rainbow) {
        [r, g, b] = hslToRgb((phase * 45) % 360, 0.92, 0.55);
      }
    } else if (lightingMode === 8) {
      // Spectrum cycle
      [r, g, b] = hslToRgb((phase * 70) % 360, 0.92, 0.55);
    } else if (lightingMode === 9 || lightingMode === 13 || lightingMode === 15) {
      // Outward / Explode / Ripples from center
      const dist = Math.hypot(colIdx - 7, (rowIdx - 2.5) * 1.4);
      const wave = 0.5 + 0.5 * Math.sin(dist * 0.95 - phase * 3.8);
      if (rainbow) {
        [r, g, b] = hslToRgb(((dist * 28 - phase * 110) % 360 + 360) % 360, 0.94, 0.55);
      } else {
        intensity = 0.2 + 0.8 * wave;
      }
    } else if (lightingMode === 4 || lightingMode === 5 || lightingMode === 6) {
      // Glittering / Falling / Colourful
      const hash = Math.sin(keyIndex * 12.9898 + Math.floor(phase * 2.5) * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      intensity = 0.25 + 0.75 * frac;
      if (rainbow || lightingMode === 6) {
        [r, g, b] = hslToRgb(((keyIndex * 31 + phase * 65) % 360 + 360) % 360, 0.92, 0.56);
      }
    } else {
      // Scrolling / Rolling / Flowing / Tilt / Rotating / Launch / Shuttle / Single
      const axis =
        lightingMode === 10
          ? rowIdx * 42 * dirSign
          : lightingMode === 18
            ? (colIdx * 18 + rowIdx * 28) * dirSign
            : colIdx * 24 * dirSign;
      if (rainbow) {
        [r, g, b] = hslToRgb(((axis + phase * 120) % 360 + 360) % 360, 0.92, 0.56);
      } else {
        intensity = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin((axis * 0.04) + phase * 3.2));
      }
    }

    return [
      Math.round(r * intensity * bFactor),
      Math.round(g * intensity * bFactor),
      Math.round(b * intensity * bFactor),
    ];
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[820px] select-none rounded-2xl border p-4 shadow-2xl"
      style={{
        background: "linear-gradient(160deg, #161b26 0%, #0d1119 100%)",
        borderColor: "rgba(148, 163, 184, 0.2)",
      }}
    >
      {/* Top metal accent bar */}
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-8 rounded-full bg-slate-700" />
          <span className="font-mono text-[10px] tracking-[0.2em] text-slate-400 uppercase">
            AJAZZ AK820 PRO • 75% TFT
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400/80" />
        </div>
      </div>

      {/* Keycap grid */}
      <div className="relative flex flex-col gap-1.5">
        {AK820_LAYOUT.map((row, rowIdx) => (
          <div key={rowIdx} className="flex items-center gap-1.5">
            {row.map((keyDef, colIdx) => {
              const [r, g, b] = getKeyRgb(keyDef.index, rowIdx, colIdx);
              const isLit = r + g + b > 18;
              const rgbCss = `rgb(${r}, ${g}, ${b})`;
              const glowCss = isLit
                ? `0 0 12px rgba(${r}, ${g}, ${b}, 0.55), inset 0 0 8px rgba(${r}, ${g}, ${b}, 0.28)`
                : "none";

              if (keyDef.isKnob) {
                return (
                  <div
                    key={keyDef.index}
                    style={{
                      flex: `${keyDef.units} 1 0%`,
                      marginLeft: keyDef.gapBefore ? `${keyDef.gapBefore * 16}px` : undefined,
                    }}
                    className="flex items-center justify-center"
                  >
                    <div
                      title="Rotary Volume / TFT Knob"
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-500/70 bg-gradient-to-br from-slate-600 via-slate-800 to-slate-950 shadow-inner"
                    >
                      <div className="h-5 w-5 rounded-full border border-slate-400/40 bg-slate-900/80" />
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={keyDef.index}
                  type="button"
                  onMouseDown={(e) => {
                    if (mode !== "paint") return;
                    if (e.button === 2) {
                      e.preventDefault();
                      onPickKeyColor?.(keyDef.index);
                      return;
                    }
                    setIsPointerDown(true);
                    onPaintKey?.(keyDef.index);
                  }}
                  onMouseEnter={() => {
                    if (mode === "paint" && isPointerDown) {
                      onPaintKey?.(keyDef.index);
                    }
                  }}
                  onContextMenu={(e) => {
                    if (mode === "paint") {
                      e.preventDefault();
                      onPickKeyColor?.(keyDef.index);
                    }
                  }}
                  style={{
                    flex: `${keyDef.units} 1 0%`,
                    marginLeft: keyDef.gapBefore ? `${keyDef.gapBefore * 16}px` : undefined,
                    borderColor: isLit ? `rgba(${r}, ${g}, ${b}, 0.85)` : "rgba(148, 163, 184, 0.16)",
                    boxShadow: glowCss,
                    background: isLit
                      ? `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0.34) 0%, rgba(15, 20, 30, 0.92) 100%)`
                      : "linear-gradient(180deg, #1d2330 0%, #121620 100%)",
                  }}
                  className={`relative flex h-10 flex-col items-center justify-center rounded-md border text-[10px] font-semibold transition-transform duration-75 ${
                    mode === "paint"
                      ? "cursor-crosshair hover:scale-[1.06] hover:z-10"
                      : "cursor-default"
                  }`}
                >
                  <span
                    className="leading-none"
                    style={{
                      color: isLit ? "#ffffff" : "#94a3b8",
                      textShadow: isLit ? `0 0 8px ${rgbCss}` : "none",
                    }}
                  >
                    {keyDef.label}
                  </span>
                  {isLit && (
                    <span
                      className="mt-1 h-[2px] w-3/5 rounded-full opacity-90"
                      style={{ backgroundColor: rgbCss }}
                    />
                  )}
                </button>
              );
            })}

            {/* Row 4 right corner: mini 0.85" TFT LCD Bezel on the AK820 Pro */}
            {rowIdx === 4 && (
              <div
                className="ml-1 flex h-10 w-[58px] shrink-0 items-center justify-center overflow-hidden rounded-md border border-sky-400/40 bg-black shadow-[0_0_12px_rgba(56,189,248,0.22)]"
                title="0.85'' TFT LCD Screen"
              >
                {tftPreviewUrl ? (
                  <img
                    src={tftPreviewUrl}
                    alt="TFT"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center font-mono text-[8px] leading-tight text-sky-300">
                    <span>TFT</span>
                    <span className="text-[7px] text-slate-400">128²</span>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
