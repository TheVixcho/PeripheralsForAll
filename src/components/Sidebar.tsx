import React from "react";
import {
  Home,
  Sparkles,
  Grid3X3,
  Monitor,
  Command,
  Usb,
  Palette,
  Settings,
  Terminal,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  ShieldOff,
  Keyboard,
  Mouse,
  BatteryCharging,
  Battery,
  ChevronRight,
  Cpu,
} from "lucide-react";
import type {
  DeviceStatus,
  KeepaliveStatus,
  ScyroxStatus,
  TabId,
} from "../types";

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  deviceStatus: DeviceStatus | null;
  scyroxStatus: ScyroxStatus | null;
  keepaliveStatus: KeepaliveStatus | null;
  scanning: boolean;
  onScanAll: () => void;
  t: (key: string) => string;
}

const AK820_SUBTABS: {
  id: TabId;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "lighting", labelKey: "nav_lighting", icon: Sparkles },
  { id: "perkey", labelKey: "nav_perkey", icon: Grid3X3 },
  { id: "tft", labelKey: "nav_tft", icon: Monitor },
  { id: "macros", labelKey: "nav_macros", icon: Command },
  { id: "device", labelKey: "nav_device", icon: Usb },
];

const SYSTEM_TABS: {
  id: TabId;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "theme", labelKey: "nav_theme", icon: Palette },
  { id: "settings", labelKey: "nav_settings", icon: Settings },
  { id: "logs", labelKey: "nav_logs", icon: Terminal },
];

const AK820_TAB_SET = new Set<TabId>([
  "lighting",
  "perkey",
  "tft",
  "macros",
  "device",
]);

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  deviceStatus,
  scyroxStatus,
  keepaliveStatus,
  scanning,
  onScanAll,
  t,
}) => {
  const akConnected = deviceStatus?.connected ?? false;
  const inAkSection = AK820_TAB_SET.has(activeTab);
  const inScyroxSection = activeTab === "scyrox";

  const scyroxDetected = scyroxStatus?.detected ?? false;
  const scyroxOnline = scyroxStatus?.mouse_online ?? false;
  const scyroxNeedsUdev = scyroxStatus?.needs_udev ?? false;
  const scyroxBat = scyroxStatus?.battery_percent;

  const kaState = keepaliveStatus?.state ?? "stopped";

  const navBtnStyle = (active: boolean): React.CSSProperties => ({
    borderRadius: "calc(var(--radius) - 3px)",
    backgroundColor: active
      ? "color-mix(in srgb, var(--accent) 16%, transparent)"
      : "transparent",
    color: active ? "var(--accent)" : "var(--text-secondary)",
    border: active
      ? "1px solid color-mix(in srgb, var(--accent) 35%, transparent)"
      : "1px solid transparent",
  });

  return (
    <aside
      className="flex h-full w-64 shrink-0 flex-col border-r px-3.5 py-4 select-none"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Brand header */}
      <div className="mb-4 flex items-center justify-between gap-2 px-1.5">
        <button
          onClick={() => onSelectTab("home")}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-lg"
            style={{
              background: "linear-gradient(135deg, var(--accent), #a855f7)",
            }}
          >
            <Cpu className="h-5 w-5 text-slate-950" />
          </div>
          <div className="min-w-0">
            <h1
              className="truncate text-[14px] font-bold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              PeripheralsForAll
            </h1>
            <div
              className="flex items-center gap-1.5 text-[10px]"
              style={{ color: "var(--text-muted)" }}
            >
              <span className="font-mono" style={{ color: "var(--accent)" }}>
                Rust v0.2.0
              </span>
              <span>•</span>
              <span>Linux Hub</span>
            </div>
          </div>
        </button>

        <button
          onClick={onScanAll}
          disabled={scanning}
          title={t("home_rescan")}
          className="ghost-btn flex h-7 w-7 shrink-0 items-center justify-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Main Navigation Scroll Area */}
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
        {/* Home Button */}
        <div>
          <button
            onClick={() => onSelectTab("home")}
            className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] font-semibold transition-all"
            style={navBtnStyle(activeTab === "home")}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>{t("nav_home")}</span>
          </button>
        </div>

        {/* Supported Devices Section */}
        <div className="flex flex-col gap-1.5">
          <div
            className="px-2 text-[10px] font-bold tracking-wider uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            {t("sidebar_devices")}
          </div>

          {/* Device 1: Ajazz AK820 Pro */}
          <div
            className="overflow-hidden border transition-all"
            style={{
              borderRadius: "calc(var(--radius) - 2px)",
              backgroundColor: inAkSection ? "var(--bg-card)" : "transparent",
              borderColor: inAkSection
                ? "color-mix(in srgb, var(--accent) 40%, var(--border-subtle))"
                : "var(--border-subtle)",
            }}
          >
            <button
              onClick={() => onSelectTab(inAkSection ? activeTab : "lighting")}
              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  akConnected
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                    : "bg-slate-600"
                }`}
              />
              <Keyboard
                className="h-4 w-4 shrink-0"
                style={{ color: inAkSection ? "var(--accent)" : "var(--text-secondary)" }}
              />
              <div className="min-w-0 flex-1">
                <div
                  className="truncate text-xs font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Ajazz AK820 Pro
                </div>
                <div
                  className="truncate text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {akConnected
                    ? deviceStatus?.wired && deviceStatus?.wireless
                      ? t("status_dual")
                      : deviceStatus?.wired
                        ? t("status_usb")
                        : t("status_dongle")
                    : t("status_disconnected")}
                </div>
              </div>
              <ChevronRight
                className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                  inAkSection ? "rotate-90" : ""
                }`}
                style={{ color: "var(--text-muted)" }}
              />
            </button>

            {/* AK820 Pro Sub-navigation */}
            {inAkSection && (
              <div
                className="flex flex-col gap-0.5 border-t px-2 py-2"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {AK820_SUBTABS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectTab(item.id)}
                      className="flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium transition-all"
                      style={navBtnStyle(active)}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </button>
                  );
                })}

                {/* Keepalive mini indicator */}
                <button
                  onClick={() => onSelectTab("device")}
                  className="mt-1 flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-medium"
                  style={{
                    backgroundColor:
                      kaState === "active"
                        ? "rgba(16, 185, 129, 0.14)"
                        : kaState === "permission_denied"
                          ? "rgba(245, 158, 11, 0.15)"
                          : "var(--bg-elevated)",
                    color:
                      kaState === "active"
                        ? "#34d399"
                        : kaState === "permission_denied"
                          ? "#fbbf24"
                          : "var(--text-muted)",
                  }}
                >
                  {kaState === "active" ? (
                    <ShieldCheck className="h-3 w-3 shrink-0" />
                  ) : kaState === "permission_denied" ? (
                    <ShieldAlert className="h-3 w-3 shrink-0" />
                  ) : (
                    <ShieldOff className="h-3 w-3 shrink-0" />
                  )}
                  <span className="truncate">
                    {kaState === "active"
                      ? t("keepalive_pill_active")
                      : kaState === "waiting_for_dongle"
                        ? t("keepalive_pill_waiting")
                        : kaState === "permission_denied"
                          ? t("keepalive_pill_perm")
                          : t("keepalive_pill_off")}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Device 2: Scyrox V8 Mouse */}
          <button
            onClick={() => onSelectTab("scyrox")}
            className="flex w-full items-center gap-2.5 border px-3 py-2.5 text-left transition-all hover:bg-white/[0.03]"
            style={{
              borderRadius: "calc(var(--radius) - 2px)",
              backgroundColor: inScyroxSection
                ? "color-mix(in srgb, var(--accent) 14%, var(--bg-card))"
                : "transparent",
              borderColor: inScyroxSection
                ? "color-mix(in srgb, var(--accent) 45%, var(--border-subtle))"
                : "var(--border-subtle)",
            }}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                scyroxOnline
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                  : scyroxDetected
                    ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                    : "bg-slate-600"
              }`}
            />
            <Mouse
              className="h-4 w-4 shrink-0"
              style={{
                color: inScyroxSection ? "var(--accent)" : "var(--text-secondary)",
              }}
            />
            <div className="min-w-0 flex-1">
              <div
                className="truncate text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {scyroxStatus?.model_name || "Scyrox V8"}
              </div>
              <div
                className="truncate text-[10px]"
                style={{ color: "var(--text-muted)" }}
              >
                {scyroxNeedsUdev
                  ? t("scyrox_needs_udev_short")
                  : scyroxOnline
                    ? scyroxStatus?.connection_type_label
                    : scyroxDetected
                      ? t("scyrox_sleeping_short")
                      : t("status_disconnected")}
              </div>
            </div>

            {/* Live Battery Badge */}
            {scyroxBat !== null && scyroxBat !== undefined && (
              <span
                className={`flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  scyroxStatus?.charging
                    ? "bg-emerald-500/20 text-emerald-300"
                    : scyroxBat <= 20
                      ? "bg-rose-500/20 text-rose-300"
                      : scyroxBat <= 45
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                {scyroxStatus?.charging ? (
                  <BatteryCharging className="h-3 w-3" />
                ) : (
                  <Battery className="h-3 w-3" />
                )}
                {scyroxBat}%
              </span>
            )}
          </button>
        </div>

        {/* System Navigation */}
        <div className="flex flex-col gap-1">
          <div
            className="px-2 text-[10px] font-bold tracking-wider uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            {t("sidebar_system")}
          </div>
          {SYSTEM_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className="flex items-center gap-3 px-3 py-2 text-left text-[13px] font-medium transition-all"
                style={navBtnStyle(active)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer note */}
      <div
        className="mt-3 border-t pt-3 text-center text-[10px]"
        style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
      >
        Linux HID • Tauri v2 • MIT
      </div>
    </aside>
  );
};
