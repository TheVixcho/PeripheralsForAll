import React from "react";
import {
  RefreshCw,
  ArrowRight,
  Keyboard,
  Mouse,
  Battery,
  BatteryCharging,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Download,
  Monitor,
  Zap,
  Wifi,
  Usb,
  Layers,
} from "lucide-react";
import type {
  DeviceStatus,
  KeepaliveStatus,
  ScyroxStatus,
  TabId,
} from "../types";

interface HomeViewProps {
  deviceStatus: DeviceStatus | null;
  scyroxStatus: ScyroxStatus | null;
  keepaliveStatus: KeepaliveStatus | null;
  scanning: boolean;
  busySystemAction: boolean;
  onScanAll: () => void;
  onOpenTab: (tab: TabId) => void;
  onRefreshScyroxBattery: () => void;
  onInstallUdev: () => void;
  t: (key: string) => string;
}

export const HomeView: React.FC<HomeViewProps> = ({
  deviceStatus,
  scyroxStatus,
  keepaliveStatus,
  scanning,
  busySystemAction,
  onScanAll,
  onOpenTab,
  onRefreshScyroxBattery,
  onInstallUdev,
  t,
}) => {
  const akConnected = deviceStatus?.connected ?? false;
  const scyroxDetected = scyroxStatus?.detected ?? false;
  const scyroxOnline = scyroxStatus?.mouse_online ?? false;
  const scyroxNeedsUdev = scyroxStatus?.needs_udev ?? false;
  const scyroxBat = scyroxStatus?.battery_percent;

  const detectedCount = (akConnected ? 1 : 0) + (scyroxDetected ? 1 : 0);
  const needsAnyUdev = scyroxNeedsUdev || keepaliveStatus?.state === "permission_denied";

  const batColor =
    scyroxBat == null
      ? "#64748b"
      : scyroxStatus?.charging
        ? "#34d399"
        : scyroxBat <= 20
          ? "#fb7185"
          : scyroxBat <= 45
            ? "#fbbf24"
            : "#34d399";

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      {/* Hero Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold tracking-tight">{t("home_title")}</h2>
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
              style={{
                backgroundColor: "color-mix(in srgb, var(--accent) 16%, transparent)",
                color: "var(--accent)",
              }}
            >
              {detectedCount} / 2 {t("home_detected_badge")}
            </span>
          </div>
          <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("home_subtitle")}
          </p>
        </div>

        <button
          onClick={onScanAll}
          disabled={scanning}
          className="accent-btn flex items-center gap-2 px-4 py-2.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
          {t("home_rescan")}
        </button>
      </div>

      {/* Universal udev Permission Alert Banner */}
      {needsAnyUdev && (
        <div
          className="surface-card flex flex-wrap items-center justify-between gap-4 p-4"
          style={{
            borderColor: "rgba(251, 191, 36, 0.45)",
            background:
              "linear-gradient(135deg, rgba(251, 191, 36, 0.10), var(--bg-card))",
          }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <div className="text-sm font-bold text-amber-300">
                {t("home_udev_banner_title")}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {t("home_udev_banner_desc")}
              </p>
            </div>
          </div>
          <button
            onClick={onInstallUdev}
            disabled={busySystemAction}
            className="accent-btn flex shrink-0 items-center gap-2 px-4 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {t("btn_install_udev")}
          </button>
        </div>
      )}

      {/* Supported Devices Hub Grid */}
      <div>
        <div
          className="mb-3 text-xs font-bold tracking-wider uppercase"
          style={{ color: "var(--text-muted)" }}
        >
          {t("home_section_devices")}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: Ajazz AK820 Pro Keyboard */}
          <div
            onClick={() => onOpenTab("lighting")}
            className="surface-card group relative flex cursor-pointer flex-col overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5"
            style={{
              borderColor: akConnected
                ? "color-mix(in srgb, var(--accent) 40%, var(--border-subtle))"
                : "var(--border-subtle)",
            }}
          >
            {/* Top row */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                    color: akConnected ? "var(--accent)" : "var(--text-muted)",
                  }}
                >
                  <Keyboard className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold">Ajazz AK820 Pro</h3>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                      75% TFT
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    VID 0x0c45 • {akConnected ? deviceStatus?.pid_hex : "0x800a / 0xfdfd"}
                  </div>
                </div>
              </div>

              <span
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  akConnected
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-slate-500/15 text-slate-400"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    akConnected ? "bg-emerald-400" : "bg-slate-500"
                  }`}
                />
                {akConnected ? t("status_connected") : t("status_disconnected")}
              </span>
            </div>

            {/* Minimal stylized keyboard preview */}
            <div
              className="my-4 flex h-24 items-center justify-center rounded-xl border px-5"
              style={{
                background:
                  "linear-gradient(145deg, rgba(15,23,42,0.75), rgba(10,13,20,0.95))",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex w-full max-w-[300px] flex-col gap-1.5">
                {[12, 13, 12, 10].map((cols, r) => (
                  <div key={r} className="flex gap-1">
                    {Array.from({ length: cols }).map((_, c) => (
                      <div
                        key={c}
                        className="h-3 flex-1 rounded-[3px]"
                        style={{
                          background: akConnected
                            ? `hsl(${(c * 24 + r * 30) % 360} 85% 58% / 0.48)`
                            : "rgba(148,163,184,0.14)",
                          border: akConnected
                            ? `1px solid hsl(${(c * 24 + r * 30) % 360} 85% 65% / 0.55)`
                            : "1px solid rgba(148,163,184,0.12)",
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Capabilities / Live badges */}
            <div className="mb-4 flex flex-wrap gap-2 text-[11px]">
              <span
                className="flex items-center gap-1 rounded-lg px-2.5 py-1"
                style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
              >
                {deviceStatus?.wired ? (
                  <Usb className="h-3 w-3 text-sky-400" />
                ) : (
                  <Wifi className="h-3 w-3 text-sky-400" />
                )}
                {deviceStatus?.connection_summary ?? t("status_disconnected")}
              </span>

              {deviceStatus?.display_available && (
                <span className="flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-sky-300">
                  <Monitor className="h-3 w-3" />
                  TFT Ready
                </span>
              )}

              {keepaliveStatus && (
                <span
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                    keepaliveStatus.state === "active"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : keepaliveStatus.state === "permission_denied"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-white/5 text-slate-400"
                  }`}
                >
                  {keepaliveStatus.state === "active" ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
                  )}
                  2.4G Keepalive
                </span>
              )}
            </div>

            {/* Footer CTA */}
            <div className="mt-auto flex items-center justify-between border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                RGB • Per-Key • TFT GIF • Macros
              </span>
              <span
                className="flex items-center gap-1 text-xs font-semibold transition-transform group-hover:translate-x-1"
                style={{ color: "var(--accent)" }}
              >
                {t("home_open_device")}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          {/* Card 2: Scyrox V8 Mouse */}
          <div
            onClick={() => onOpenTab("scyrox")}
            className="surface-card group relative flex cursor-pointer flex-col overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5"
            style={{
              borderColor: scyroxOnline
                ? "rgba(52, 211, 153, 0.42)"
                : scyroxDetected
                  ? "rgba(251, 191, 36, 0.4)"
                  : "var(--border-subtle)",
            }}
          >
            {/* Top row */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                    color: scyroxOnline
                      ? "#34d399"
                      : scyroxDetected
                        ? "#fbbf24"
                        : "var(--text-muted)",
                  }}
                >
                  <Mouse className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold">
                      {scyroxStatus?.model_name || "Scyrox V8"}
                    </h3>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                      PAW3950 • 8K
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    VID 0x3554 • {scyroxDetected ? scyroxStatus?.pid_hex : "0xf5f7 / 0xf5f6"}
                  </div>
                </div>
              </div>

              <span
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  scyroxOnline
                    ? "bg-emerald-500/15 text-emerald-400"
                    : scyroxNeedsUdev
                      ? "bg-amber-500/15 text-amber-300"
                      : scyroxDetected
                        ? "bg-sky-500/15 text-sky-300"
                        : "bg-slate-500/15 text-slate-400"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    scyroxOnline
                      ? "bg-emerald-400"
                      : scyroxNeedsUdev
                        ? "bg-amber-400"
                        : scyroxDetected
                          ? "bg-sky-400"
                          : "bg-slate-500"
                  }`}
                />
                {scyroxOnline
                  ? t("status_connected")
                  : scyroxNeedsUdev
                    ? t("scyrox_needs_udev_short")
                    : scyroxDetected
                      ? t("scyrox_sleeping_short")
                      : t("status_disconnected")}
              </span>
            </div>

            {/* Live Battery Telemetry Strip right on Home card */}
            <div
              className="my-4 flex h-24 items-center justify-between gap-4 rounded-xl border px-5"
              style={{
                background:
                  "linear-gradient(145deg, rgba(15,23,42,0.75), rgba(10,13,20,0.95))",
                borderColor: "var(--border-subtle)",
              }}
            >
              {/* Stylized mouse SVG silhouette */}
              <svg
                viewBox="0 0 64 96"
                className="h-16 w-12 shrink-0"
                fill="none"
              >
                <rect
                  x="10"
                  y="6"
                  width="44"
                  height="84"
                  rx="22"
                  fill="rgba(30, 41, 59, 0.9)"
                  stroke={scyroxOnline ? batColor : "rgba(148,163,184,0.35)"}
                  strokeWidth="2.5"
                />
                <line
                  x1="32"
                  y1="7"
                  x2="32"
                  y2="38"
                  stroke="rgba(148,163,184,0.3)"
                  strokeWidth="1.5"
                />
                <rect
                  x="28.5"
                  y="16"
                  width="7"
                  height="15"
                  rx="3.5"
                  fill={scyroxOnline ? batColor : "#64748b"}
                />
                <circle
                  cx="32"
                  cy="62"
                  r="4"
                  fill={scyroxOnline ? batColor : "rgba(148,163,184,0.2)"}
                  opacity="0.7"
                />
              </svg>

              {/* Battery gauge */}
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    {scyroxStatus?.charging ? (
                      <BatteryCharging className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Battery className="h-4 w-4" style={{ color: batColor }} />
                    )}
                    {t("scyrox_battery_label")}
                  </span>
                  <span
                    className="font-mono text-xl font-bold"
                    style={{ color: batColor }}
                  >
                    {scyroxBat !== null && scyroxBat !== undefined
                      ? `${scyroxBat}%`
                      : "--%"}
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${scyroxBat ?? 0}%`,
                      backgroundColor: batColor,
                      boxShadow:
                        scyroxBat != null ? `0 0 12px ${batColor}` : "none",
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>
                    {scyroxNeedsUdev
                      ? t("scyrox_home_perm_hint")
                      : scyroxStatus?.charging
                        ? t("scyrox_charging")
                        : scyroxStatus?.voltage_mv
                          ? `${(scyroxStatus.voltage_mv / 1000).toFixed(2)} V (${scyroxStatus.voltage_mv} mV)`
                          : scyroxDetected && !scyroxOnline
                            ? t("scyrox_wake_hint")
                            : t("scyrox_not_connected")}
                  </span>
                  {scyroxOnline && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRefreshScyroxBattery();
                      }}
                      className="text-sky-400 hover:underline"
                    >
                      {t("scyrox_refresh_short")}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Capabilities badges */}
            <div className="mb-4 flex flex-wrap gap-2 text-[11px]">
              <span
                className="flex items-center gap-1 rounded-lg px-2.5 py-1"
                style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
              >
                <Zap className="h-3 w-3 text-amber-400" />
                {scyroxStatus?.connection_type_label || t("status_disconnected")}
              </span>
              {scyroxStatus?.mouse_fw && (
                <span
                  className="rounded-lg px-2.5 py-1 font-mono"
                  style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
                >
                  Mouse {scyroxStatus.mouse_fw}
                </span>
              )}
              {scyroxStatus?.dongle_fw && (
                <span
                  className="rounded-lg px-2.5 py-1 font-mono"
                  style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
                >
                  Dongle {scyroxStatus.dongle_fw}
                </span>
              )}
            </div>

            {/* Footer CTA */}
            <div className="mt-auto flex items-center justify-between border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                Battery • 8K Polling • DPI • PAW3950
              </span>
              <span
                className="flex items-center gap-1 text-xs font-semibold transition-transform group-hover:translate-x-1"
                style={{ color: "var(--accent)" }}
              >
                {t("home_open_device")}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Modular Driver Architecture Info Strip */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg"
            style={{
              backgroundColor: "color-mix(in srgb, var(--accent) 14%, transparent)",
              color: "var(--accent)",
            }}
          >
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-bold">{t("home_modular_title")}</div>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {t("home_modular_desc")}
            </p>
          </div>
        </div>

        <button
          onClick={() => onOpenTab("settings")}
          className="ghost-btn px-3 py-1.5 text-xs font-medium"
        >
          {t("nav_settings")}
        </button>
      </section>
    </div>
  );
};
