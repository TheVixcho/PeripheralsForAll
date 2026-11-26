import React from "react";
import {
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
} from "lucide-react";
import type { DeviceStatus, KeepaliveStatus, TabId } from "../types";

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  deviceStatus: DeviceStatus | null;
  keepaliveStatus: KeepaliveStatus | null;
  reconnecting: boolean;
  onReconnect: () => void;
  t: (key: string) => string;
}

const NAV_ITEMS: { id: TabId; labelKey: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "lighting", labelKey: "nav_lighting", icon: Sparkles },
  { id: "perkey", labelKey: "nav_perkey", icon: Grid3X3 },
  { id: "tft", labelKey: "nav_tft", icon: Monitor },
  { id: "macros", labelKey: "nav_macros", icon: Command },
  { id: "device", labelKey: "nav_device", icon: Usb },
  { id: "theme", labelKey: "nav_theme", icon: Palette },
  { id: "settings", labelKey: "nav_settings", icon: Settings },
  { id: "logs", labelKey: "nav_logs", icon: Terminal },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  deviceStatus,
  keepaliveStatus,
  reconnecting,
  onReconnect,
  t,
}) => {
  const connected = deviceStatus?.connected ?? false;
  const connLabel = !connected
    ? t("status_disconnected")
    : deviceStatus?.wired && deviceStatus?.wireless
      ? t("status_dual")
      : deviceStatus?.wired
        ? t("status_usb")
        : t("status_dongle");

  const kaState = keepaliveStatus?.state ?? "stopped";
  const kaLabel =
    kaState === "active"
      ? t("keepalive_pill_active")
      : kaState === "waiting_for_dongle"
        ? t("keepalive_pill_waiting")
        : kaState === "permission_denied"
          ? t("keepalive_pill_perm")
          : t("keepalive_pill_off");

  return (
    <aside
      className="flex h-full w-64 shrink-0 flex-col border-r px-3.5 py-4 select-none"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Brand header */}
      <div className="mb-4 flex items-center gap-3 px-2">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl shadow-lg"
          style={{
            background: "linear-gradient(135deg, var(--accent), #a855f7)",
          }}
        >
          <Keyboard className="h-5 w-5 text-slate-950" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            PeripheralsForAll
          </h1>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
            <span>AK820 Pro</span>
            <span>•</span>
            <span className="font-mono text-[10px]" style={{ color: "var(--accent)" }}>
              Rust v0.1.0
            </span>
          </div>
        </div>
      </div>

      {/* Live Device Card */}
      <div className="surface-card mb-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                connected
                  ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.75)]"
                  : "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]"
              }`}
            />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                {connLabel}
              </div>
              <div className="truncate font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                {connected ? `0c45:${deviceStatus?.pid_hex.replace("0x", "")}` : "VID 0x0c45"}
              </div>
            </div>
          </div>
          <button
            onClick={onReconnect}
            disabled={reconnecting}
            title={t("btn_reconnect")}
            className="ghost-btn flex h-7 w-7 items-center justify-center"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reconnecting ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Keepalive quick status */}
        <button
          onClick={() => onSelectTab("device")}
          className="mt-2.5 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors hover:brightness-110"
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
                  : "var(--text-secondary)",
          }}
        >
          {kaState === "active" ? (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          ) : kaState === "permission_denied" ? (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ShieldOff className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="truncate font-medium">{kaLabel}</span>
          {kaState === "active" && keepaliveStatus && keepaliveStatus.packets_drained > 0 && (
            <span className="ml-auto rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px]">
              {keepaliveStatus.packets_drained}
            </span>
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto pr-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className="group flex items-center gap-3 px-3 py-2.5 text-left text-[13px] font-medium transition-all"
              style={{
                borderRadius: "calc(var(--radius) - 3px)",
                backgroundColor: active
                  ? "color-mix(in srgb, var(--accent) 16%, transparent)"
                  : "transparent",
                color: active ? "var(--accent)" : "var(--text-secondary)",
                border: active
                  ? "1px solid color-mix(in srgb, var(--accent) 35%, transparent)"
                  : "1px solid transparent",
              }}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                  active ? "scale-105" : "group-hover:scale-105"
                }`}
              />
              <span className="truncate">{t(item.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer note */}
      <div className="mt-3 border-t pt-3 text-center text-[10px]" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
        Linux HID • Tauri v2 • MIT
      </div>
    </aside>
  );
};
