import React from "react";
import { Check, Palette } from "lucide-react";
import { THEME_PRESETS } from "../data/ak820proLayout";
import type { UiThemeConfig } from "../types";

interface ThemeViewProps {
  theme: UiThemeConfig;
  onChangeTheme: (next: UiThemeConfig) => void;
  t: (key: string) => string;
}

const ACCENT_SWATCHES = [
  "#38bdf8",
  "#818cf8",
  "#a78bfa",
  "#f472b6",
  "#fb7185",
  "#fb923c",
  "#34d399",
  "#2dd4bf",
  "#facc15",
];

export const ThemeView: React.FC<ThemeViewProps> = ({
  theme,
  onChangeTheme,
  t,
}) => {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("theme_title")}</h2>
        <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
          {t("theme_subtitle")}
        </p>
      </div>

      {/* Theme Preset Cards */}
      <section className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Palette className="h-4 w-4" style={{ color: "var(--accent)" }} />
          {t("theme_presets")}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_PRESETS.map((preset) => {
            const active = theme.preset === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() =>
                  onChangeTheme({
                    ...theme,
                    preset: preset.id,
                    accent: preset.defaultAccent,
                  })
                }
                className="flex flex-col overflow-hidden border p-3.5 text-left transition-all hover:scale-[1.01]"
                style={{
                  borderRadius: "var(--radius)",
                  backgroundColor: preset.bgCard,
                  borderColor: active ? preset.defaultAccent : preset.border,
                  boxShadow: active
                    ? `0 0 0 1px ${preset.defaultAccent}, 0 8px 24px rgba(0,0,0,0.25)`
                    : "none",
                }}
              >
                {/* Mini preview bar */}
                <div
                  className="mb-3 flex h-12 w-full overflow-hidden rounded-lg border"
                  style={{ borderColor: preset.border, backgroundColor: preset.bgBase }}
                >
                  <div className="w-1/4 p-1.5" style={{ backgroundColor: preset.bgSidebar }}>
                    <div
                      className="h-2 w-full rounded"
                      style={{ backgroundColor: preset.defaultAccent }}
                    />
                    <div
                      className="mt-1.5 h-1.5 w-3/4 rounded opacity-40"
                      style={{ backgroundColor: preset.textSecondary }}
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-2">
                    <div
                      className="h-2.5 w-1/2 rounded"
                      style={{ backgroundColor: preset.bgElevated }}
                    />
                    <div className="flex gap-1.5">
                      <div
                        className="h-4 flex-1 rounded"
                        style={{ backgroundColor: preset.bgCard }}
                      />
                      <div
                        className="h-4 w-8 rounded"
                        style={{ backgroundColor: preset.defaultAccent }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold" style={{ color: preset.textPrimary }}>
                    {preset.name}
                  </span>
                  {active && (
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-full"
                      style={{ backgroundColor: preset.defaultAccent, color: "#061018" }}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs" style={{ color: preset.textSecondary }}>
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Accent & Geometry */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="surface-card flex flex-col gap-3 p-5">
          <h3 className="text-sm font-semibold">{t("theme_accent")}</h3>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                onClick={() => onChangeTheme({ ...theme, accent: hex })}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-110"
                style={{
                  backgroundColor: hex,
                  borderColor:
                    theme.accent.toLowerCase() === hex.toLowerCase()
                      ? "#ffffff"
                      : "transparent",
                }}
              >
                {theme.accent.toLowerCase() === hex.toLowerCase() && (
                  <Check className="h-4 w-4 text-slate-950" />
                )}
              </button>
            ))}
            <label
              className="relative flex h-8 w-10 cursor-pointer overflow-hidden rounded-lg border"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <input
                type="color"
                value={theme.accent}
                onChange={(e) => onChangeTheme({ ...theme, accent: e.target.value })}
                className="absolute -inset-2 h-14 w-16 cursor-pointer border-0 bg-transparent"
              />
            </label>
          </div>
        </section>

        <section className="surface-card flex flex-col gap-4 p-5">
          <div>
            <div className="mb-1.5 flex justify-between text-xs font-semibold">
              <span>{t("theme_radius")}</span>
              <span className="font-mono" style={{ color: "var(--accent)" }}>
                {theme.border_radius}px
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={18}
              value={theme.border_radius}
              onChange={(e) =>
                onChangeTheme({ ...theme, border_radius: Number(e.target.value) })
              }
              className="w-full cursor-pointer"
            />
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold">{t("theme_density")}</div>
            <div className="grid grid-cols-2 gap-2">
              {["compact", "comfortable"].map((d) => {
                const active = theme.density === d;
                return (
                  <button
                    key={d}
                    onClick={() => onChangeTheme({ ...theme, density: d })}
                    className="py-2 text-xs font-medium capitalize transition-all"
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
                    {d}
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
