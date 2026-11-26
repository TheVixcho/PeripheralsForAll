import React, { useEffect, useState } from "react";
import {
  Battery,
  BatteryCharging,
  RefreshCw,
  Zap,
  Sliders,
  AlertTriangle,
  Download,
  Copy,
  Moon,
  Crosshair,
  Radio,
  Check,
  Cpu,
} from "lucide-react";
import type { ScyroxSettings, ScyroxStatus } from "../types";

interface ScyroxViewProps {
  status: ScyroxStatus | null;
  settings: ScyroxSettings | null;
  loadingSettings: boolean;
  busySystemAction: boolean;
  onRefreshBattery: () => void;
  onReadSettings: () => void;
  onSetPollingRate: (hz: number) => void;
  onSetActiveDpi: (index: number) => void;
  onSetDpiCount: (count: number) => void;
  onSetDpiStage: (stageIndex: number, dpi: number, color: [number, number, number]) => void;
  onSetSensorOption: (key: string, value: number) => void;
  onSetProfile: (profile: number) => void;
  onSetLongRange: (enabled: boolean) => void;
  onInstallUdev: () => void;
  onCopy: (text: string) => void;
  t: (key: string) => string;
}

const POLLING_RATES = [125, 250, 500, 1000, 2000, 4000, 8000];
const LOD_OPTIONS = [
  { value: 0.7, label: "0.7 mm" },
  { value: 1.0, label: "1.0 mm" },
  { value: 2.0, label: "2.0 mm" },
];
const SLEEP_OPTIONS = [
  { code: 1, label: "10s" },
  { code: 3, label: "30s" },
  { code: 6, label: "1 min" },
  { code: 30, label: "5 min" },
  { code: 60, label: "10 min" },
  { code: 180, label: "30 min" },
];

const SCYROX_UDEV_CMD =
  `printf 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="usb", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\n' | sudo tee /etc/udev/rules.d/99-scyrox-v8.rules && sudo udevadm control --reload-rules && sudo udevadm trigger`;

function rgbToHex(rgb: [number, number, number]): string {
  return (
    "#" +
    rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const ScyroxView: React.FC<ScyroxViewProps> = ({
  status,
  settings,
  loadingSettings,
  busySystemAction,
  onRefreshBattery,
  onReadSettings,
  onSetPollingRate,
  onSetActiveDpi,
  onSetDpiCount,
  onSetDpiStage,
  onSetSensorOption,
  onSetProfile,
  onSetLongRange,
  onInstallUdev,
  onCopy,
  t,
}) => {
  const [selectedDpiSlot, setSelectedDpiSlot] = useState(0);
  const [draftDpi, setDraftDpi] = useState(800);
  const [draftColor, setDraftColor] = useState("#38bdf8");
  const [draftDebounce, setDraftDebounce] = useState(4);

  useEffect(() => {
    if (!settings) return;
    setDraftDebounce(settings.debounce_ms);
    const active = Math.min(settings.current_dpi_index, settings.dpi_stages.length - 1);
    setSelectedDpiSlot(active);
    const st = settings.dpi_stages[active];
    if (st) {
      setDraftDpi(st.value);
      setDraftColor(rgbToHex(st.color));
    }
  }, [settings]);

  // Auto-poll battery every 10 seconds while user is viewing Scyrox V8
  useEffect(() => {
    const id = setInterval(() => {
      onRefreshBattery();
    }, 10000);
    return () => clearInterval(id);
  }, [onRefreshBattery]);

  const selectSlot = (idx: number) => {
    setSelectedDpiSlot(idx);
    const st = settings?.dpi_stages[idx];
    if (st) {
      setDraftDpi(st.value);
      setDraftColor(rgbToHex(st.color));
    }
  };

  const online = status?.mouse_online ?? false;
  const detected = status?.detected ?? false;
  const needsUdev = status?.needs_udev ?? false;
  const bat = status?.battery_percent;
  const charging = status?.charging ?? false;
  const mv = status?.voltage_mv;
  const maxHz = status?.max_polling_hz ?? 8000;

  const batColor =
    bat == null
      ? "#64748b"
      : charging
        ? "#34d399"
        : bat <= 20
          ? "#fb7185"
          : bat <= 45
            ? "#fbbf24"
            : "#34d399";

  // SVG ring geometry
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - ((bat ?? 0) / 100) * ringCircumference;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold tracking-tight">
              {status?.model_name || "Scyrox V8"} — {t("scyrox_suite_title")}
            </h2>
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-[11px]"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-secondary)",
              }}
            >
              0x3554:{status?.pid_hex.replace("0x", "") || "f5f7"}
            </span>
          </div>
          <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("scyrox_subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefreshBattery}
            className="ghost-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t("scyrox_btn_refresh_bat")}
          </button>

          <button
            onClick={onReadSettings}
            disabled={loadingSettings || !online}
            className="accent-btn flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Sliders className={`h-3.5 w-3.5 ${loadingSettings ? "animate-spin" : ""}`} />
            {t("scyrox_btn_read_flash")}
          </button>
        </div>
      </div>

      {/* udev Permissions Callout if needed */}
      {needsUdev && (
        <section
          className="surface-card flex flex-col gap-3 p-5"
          style={{
            borderColor: "rgba(251, 191, 36, 0.5)",
            background:
              "linear-gradient(135deg, rgba(251, 191, 36, 0.11), var(--bg-card))",
          }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-amber-300">
                {t("scyrox_udev_title")}
              </h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {t("scyrox_udev_desc")}
              </p>
            </div>
          </div>
          <pre
            className="surface-elevated overflow-x-auto p-3 font-mono text-[10px]"
            style={{ color: "var(--text-secondary)" }}
          >
            {SCYROX_UDEV_CMD}
          </pre>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onInstallUdev}
              disabled={busySystemAction}
              className="accent-btn flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {t("btn_install_udev")}
            </button>
            <button
              onClick={() => onCopy(SCYROX_UDEV_CMD)}
              className="ghost-btn flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              {t("btn_copy_cmd")}
            </button>
          </div>
        </section>
      )}

      {/* Mouse sleeping callout */}
      {detected && !needsUdev && !online && (
        <section
          className="surface-card flex items-center justify-between gap-4 p-4"
          style={{ borderColor: "rgba(56, 189, 248, 0.4)" }}
        >
          <div className="flex items-center gap-3">
            <Moon className="h-5 w-5 shrink-0 text-sky-400" />
            <div>
              <div className="text-sm font-semibold text-sky-300">
                {t("scyrox_sleeping_title")}
              </div>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                {t("scyrox_sleeping_desc")}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              onRefreshBattery();
              onReadSettings();
            }}
            className="ghost-btn shrink-0 px-3.5 py-2 text-xs font-semibold"
          >
            {t("scyrox_btn_refresh_bat")}
          </button>
        </section>
      )}

      {/* Hero Battery & Hardware Telemetry Card */}
      <section className="surface-card grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
        {/* Radial Battery Gauge */}
        <div className="flex items-center gap-5 md:col-span-5">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                stroke={batColor}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                style={{
                  transition: "stroke-dashoffset 400ms ease, stroke 300ms ease",
                  filter: bat != null ? `drop-shadow(0 0 6px ${batColor})` : "none",
                }}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              {charging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-400" />
              ) : (
                <Battery className="h-4 w-4" style={{ color: batColor }} />
              )}
              <span className="font-mono text-2xl font-extrabold" style={{ color: batColor }}>
                {bat !== null && bat !== undefined ? `${bat}%` : "--%"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="text-sm font-bold">{t("scyrox_battery_label")}</div>
            <div
              className="text-xs font-semibold"
              style={{ color: charging ? "#34d399" : "var(--text-secondary)" }}
            >
              {charging
                ? t("scyrox_charging")
                : online
                  ? t("scyrox_discharging")
                  : status?.connection_type_label || t("status_disconnected")}
            </div>
            {mv != null && (
              <div className="font-mono text-xs" style={{ color: "var(--accent)" }}>
                {(mv / 1000).toFixed(3)} V ({mv} mV)
              </div>
            )}
            {status?.last_updated && (
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {t("scyrox_last_poll")}: {status.last_updated}
              </div>
            )}
          </div>
        </div>

        {/* Device Hardware Metadata */}
        <div className="grid grid-cols-2 gap-3 md:col-span-7">
          <div className="surface-elevated p-3">
            <div className="text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
              {t("scyrox_conn_mode")}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-bold">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              {status?.connection_type_label || t("status_disconnected")}
            </div>
          </div>

          <div className="surface-elevated p-3">
            <div className="text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
              {t("scyrox_hid_node")}
            </div>
            <div className="mt-1 truncate font-mono text-xs font-semibold">
              {status?.device_path || "—"}
            </div>
          </div>

          <div className="surface-elevated p-3">
            <div className="text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
              {t("scyrox_mouse_fw")}
            </div>
            <div className="mt-1 font-mono text-xs font-bold" style={{ color: "var(--accent)" }}>
              {status?.mouse_fw || "—"}
            </div>
          </div>

          <div className="surface-elevated p-3">
            <div className="text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
              {t("scyrox_dongle_fw")}
            </div>
            <div className="mt-1 font-mono text-xs font-bold" style={{ color: "var(--accent)" }}>
              {status?.dongle_fw || (status?.is_wired ? "Wired" : "—")}
            </div>
          </div>
        </div>
      </section>

      {/* Settings Panels (Interactive when mouse is online & flash loaded) */}
      <div
        className={`flex flex-col gap-5 transition-opacity ${
          online ? "opacity-100" : "pointer-events-none opacity-45"
        }`}
      >
        {/* Profile & Polling Rate */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Profile */}
          <section className="surface-card p-5 lg:col-span-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Cpu className="h-4 w-4" style={{ color: "var(--accent)" }} />
              {t("scyrox_profile")}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((p) => {
                const active = (settings?.profile_index ?? 0) === p;
                return (
                  <button
                    key={p}
                    onClick={() => onSetProfile(p)}
                    className="py-2 font-mono text-xs font-bold transition-all"
                    style={{
                      borderRadius: "calc(var(--radius) - 4px)",
                      backgroundColor: active
                        ? "color-mix(in srgb, var(--accent) 20%, var(--bg-elevated))"
                        : "var(--bg-elevated)",
                      border: active
                        ? "1px solid var(--accent)"
                        : "1px solid var(--border-subtle)",
                      color: active ? "var(--accent)" : "var(--text-secondary)",
                    }}
                  >
                    P{p + 1}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Polling Rate */}
          <section className="surface-card p-5 lg:col-span-8">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Zap className="h-4 w-4" style={{ color: "var(--accent)" }} />
                {t("scyrox_polling_rate")}
              </div>
              <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                Max {maxHz} Hz
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {POLLING_RATES.map((hz) => {
                const active = (settings?.polling_rate_hz ?? 1000) === hz;
                const exceeds = hz > maxHz;
                return (
                  <button
                    key={hz}
                    onClick={() => onSetPollingRate(hz)}
                    disabled={exceeds}
                    className="py-2 font-mono text-xs font-bold transition-all disabled:opacity-35"
                    style={{
                      borderRadius: "calc(var(--radius) - 4px)",
                      backgroundColor: active
                        ? "color-mix(in srgb, var(--accent) 20%, var(--bg-elevated))"
                        : "var(--bg-elevated)",
                      border: active
                        ? "1px solid var(--accent)"
                        : "1px solid var(--border-subtle)",
                      color: active ? "var(--accent)" : "var(--text-primary)",
                    }}
                  >
                    {hz >= 1000 ? `${hz / 1000}K` : hz}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* DPI Stages Studio */}
        <section className="surface-card flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Crosshair className="h-4 w-4" style={{ color: "var(--accent)" }} />
              {t("scyrox_dpi_title")}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span style={{ color: "var(--text-secondary)" }}>{t("scyrox_dpi_stages_count")}:</span>
              <select
                value={settings?.dpi_count ?? 4}
                onChange={(e) => onSetDpiCount(Number(e.target.value))}
                className="surface-elevated px-2.5 py-1 font-mono text-xs outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-8">
            {(settings?.dpi_stages ?? []).slice(0, settings?.dpi_count ?? 4).map((stage, idx) => {
              const isActive = (settings?.current_dpi_index ?? 0) === idx;
              const isSelected = selectedDpiSlot === idx;
              const hex = rgbToHex(stage.color);
              return (
                <button
                  key={idx}
                  onClick={() => {
                    selectSlot(idx);
                    onSetActiveDpi(idx);
                  }}
                  className="flex flex-col items-center gap-1 p-2.5 transition-all"
                  style={{
                    borderRadius: "calc(var(--radius) - 4px)",
                    backgroundColor: isSelected
                      ? "color-mix(in srgb, var(--accent) 16%, var(--bg-elevated))"
                      : "var(--bg-elevated)",
                    border: isActive
                      ? `1.5px solid ${hex}`
                      : isSelected
                        ? "1px solid var(--accent)"
                        : "1px solid var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="text-[10px] font-bold" style={{ color: "var(--text-muted)" }}>
                      #{idx + 1}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-extrabold">{stage.value}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Stage Editor */}
          <div className="surface-elevated flex flex-wrap items-center gap-4 p-4">
            <div className="flex-1 min-w-[200px]">
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span>
                  {t("scyrox_edit_stage")} #{selectedDpiSlot + 1}
                </span>
                <span className="font-mono" style={{ color: "var(--accent)" }}>
                  {draftDpi} DPI
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={26000}
                step={50}
                value={draftDpi}
                onChange={(e) => setDraftDpi(Number(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>

            <input
              type="number"
              min={50}
              max={26000}
              step={50}
              value={draftDpi}
              onChange={(e) => setDraftDpi(Number(e.target.value))}
              className="surface-card w-24 px-2.5 py-2 font-mono text-xs outline-none"
            />

            <label
              className="relative flex h-9 w-11 cursor-pointer overflow-hidden rounded-lg border"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <input
                type="color"
                value={draftColor}
                onChange={(e) => setDraftColor(e.target.value)}
                className="absolute -inset-2 h-14 w-16 cursor-pointer border-0 bg-transparent"
              />
            </label>

            <button
              onClick={() =>
                onSetDpiStage(selectedDpiSlot, draftDpi, hexToRgb(draftColor))
              }
              className="accent-btn flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Check className="h-3.5 w-3.5" />
              {t("scyrox_apply_dpi")}
            </button>
          </div>
        </section>

        {/* PAW3950 Sensor & Power Controls */}
        <section className="surface-card flex flex-col gap-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sliders className="h-4 w-4" style={{ color: "var(--accent)" }} />
            {t("scyrox_sensor_title")}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* LOD */}
            <div className="surface-elevated p-3.5">
              <div className="mb-2 text-xs font-semibold">Lift-Off Distance (LOD)</div>
              <div className="grid grid-cols-3 gap-1.5">
                {LOD_OPTIONS.map((opt) => {
                  const active = Math.abs((settings?.lod_mm ?? 1.0) - opt.value) < 0.1;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => onSetSensorOption("lod", opt.value)}
                      className="py-1.5 font-mono text-xs font-bold transition-all"
                      style={{
                        borderRadius: "calc(var(--radius) - 5px)",
                        backgroundColor: active
                          ? "color-mix(in srgb, var(--accent) 20%, var(--bg-card))"
                          : "var(--bg-card)",
                        border: active
                          ? "1px solid var(--accent)"
                          : "1px solid var(--border-subtle)",
                        color: active ? "var(--accent)" : "var(--text-secondary)",
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Debounce */}
            <div className="surface-elevated p-3.5">
              <div className="mb-2 flex justify-between text-xs font-semibold">
                <span>{t("scyrox_debounce")}</span>
                <span className="font-mono" style={{ color: "var(--accent)" }}>
                  {draftDebounce} ms
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={draftDebounce}
                onChange={(e) => setDraftDebounce(Number(e.target.value))}
                onMouseUp={(e) =>
                  onSetSensorOption("debounce", Number((e.target as HTMLInputElement).value))
                }
                className="w-full cursor-pointer"
              />
            </div>

            {/* Sleep Timeout */}
            <div className="surface-elevated p-3.5">
              <div className="mb-2 text-xs font-semibold">{t("scyrox_sleep_timeout")}</div>
              <select
                value={settings?.sleep_time_code ?? 6}
                onChange={(e) =>
                  onSetSensorOption("sleep_time", Number(e.target.value))
                }
                className="surface-card w-full px-3 py-1.5 text-xs outline-none"
              >
                {SLEEP_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Toggle Matrix */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { key: "motion_sync", label: "Motion Sync", checked: settings?.motion_sync ?? false },
              { key: "angle_snap", label: "Angle Snapping", checked: settings?.angle_snap ?? false },
              { key: "ripple_control", label: "Ripple Control", checked: settings?.ripple_control ?? false },
              { key: "sensor_20k", label: "20K FPS Sensor Mode", checked: settings?.sensor_20k ?? false },
              { key: "performance_mode", label: "Competitive Mode", checked: settings?.performance_mode ?? false },
              {
                key: "sensor_mode_hp",
                label: "High-Performance Sensor (HP)",
                checked: settings?.sensor_mode_hp ?? true,
              },
            ].map((item) => (
              <label
                key={item.key}
                className="surface-elevated flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-medium"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) =>
                    onSetSensorOption(item.key, e.target.checked ? 1 : 0)
                  }
                  className="h-4 w-4 accent-sky-400"
                />
              </label>
            ))}

            {settings?.long_range_mode !== null &&
              settings?.long_range_mode !== undefined && (
                <label className="surface-elevated flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-medium">
                  <span className="flex items-center gap-1.5">
                    <Radio className="h-3.5 w-3.5 text-sky-400" />
                    Long Range RF Mode
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.long_range_mode}
                    onChange={(e) => onSetLongRange(e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
              )}
          </div>
        </section>
      </div>
    </div>
  );
};
