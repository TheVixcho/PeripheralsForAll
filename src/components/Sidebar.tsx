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
  Keyboard,
  Mouse,
  ChevronRight,
  BatteryCharging,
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
  showAllDevices: boolean;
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
  showAllDevices,
  scanning,
  onScanAll,
  t,
}) => {
  const akDetected = (deviceStatus?.detected || deviceStatus?.connected) ?? false;
  const inAkSection = AK820_TAB_SET.has(activeTab);
  const inScyroxSection = activeTab === "scyrox";

  const scyroxDetected = scyroxStatus?.detected ?? false;
  const scyroxBat = scyroxStatus?.battery_percent;

  const showAkItem = showAllDevices || akDetected || inAkSection;
  const showScyroxItem = showAllDevices || scyroxDetected || inScyroxSection;

  const navStyle = (active: boolean): React.CSSProperties => ({
    borderRadius: "calc(var(--radius) - 3px)",
    backgroundColor: active ? "var(--bg-elevated)" : "transparent",
    color: active ? "var(--text-primary)" : "var(--text-secondary)",
  });

  return (
    <aside
      className="flex h-full w-56 shrink-0 flex-col border-r px-3 py-4 select-none"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Minimal Header */}
      <div className="mb-5 flex items-center justify-between px-2">
        <button
          onClick={() => onSelectTab("home")}
          className="text-sm font-semibold tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          PeripheralsForAll
        </button>

        <button
          onClick={onScanAll}
          disabled={scanning}
          title={t("home_rescan")}
          className="rounded-md p-1.5 transition-colors hover:bg-white/5"
          style={{ color: "var(--text-muted)" }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto">
        <button
          onClick={() => onSelectTab("home")}
          className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-[13px] font-medium transition-colors hover:bg-white/[0.03]"
          style={navStyle(activeTab === "home")}
        >
          <Home className="h-4 w-4 shrink-0" />
          <span>{t("nav_home")}</span>
        </button>

        {/* Devices */}
        <div className="flex flex-col gap-1">
          <div
            className="mb-1 px-2.5 text-[11px] font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            {showAllDevices ? t("sidebar_all_devices") : t("sidebar_connected_devices")}
          </div>

          {!showAkItem && !showScyroxItem && (
            <div className="px-2.5 py-2 text-xs" style={{ color: "var(--text-muted)" }}>
              {t("sidebar_none_connected")}
            </div>
          )}

          {showAkItem && (
            <div className="flex flex-col">
              <button
                onClick={() => onSelectTab(inAkSection ? activeTab : "lighting")}
                className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-[13px] font-medium transition-colors hover:bg-white/[0.03]"
                style={navStyle(inAkSection)}
              >
                <Keyboard className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">AK820 Pro</span>
                <ChevronRight
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                    inAkSection ? "rotate-90" : ""
                  }`}
                  style={{ color: "var(--text-muted)" }}
                />
              </button>

              {inAkSection && (
                <div className="mt-1 ml-3 flex flex-col gap-0.5 border-l pl-2.5" style={{ borderColor: "var(--border-subtle)" }}>
                  {AK820_SUBTABS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onSelectTab(item.id)}
                        className="flex items-center gap-2 px-2 py-1.5 text-left text-xs font-medium transition-colors hover:bg-white/[0.03]"
                        style={{
                          borderRadius: "calc(var(--radius) - 4px)",
                          color: active ? "var(--accent)" : "var(--text-secondary)",
                          backgroundColor: active ? "rgba(255,255,255,0.04)" : "transparent",
                        }}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{t(item.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {showScyroxItem && (
            <button
              onClick={() => onSelectTab("scyrox")}
              className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-[13px] font-medium transition-colors hover:bg-white/[0.03]"
              style={navStyle(inScyroxSection)}
            >
              <Mouse className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">
                {scyroxStatus?.model_name || "Scyrox V8"}
              </span>
              {scyroxBat !== null && scyroxBat !== undefined && (
                <span
                  className="flex shrink-0 items-center gap-0.5 font-mono text-[11px]"
                  style={{
                    color:
                      scyroxBat <= 20
                        ? "#fb7185"
                        : scyroxStatus?.charging
                          ? "#34d399"
                          : "var(--text-muted)",
                  }}
                >
                  {scyroxStatus?.charging && <BatteryCharging className="h-3 w-3" />}
                  {scyroxBat}%
                </span>
              )}
            </button>
          )}
        </div>

        {/* System */}
        <div className="mt-auto flex flex-col gap-0.5 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
          {SYSTEM_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className="flex items-center gap-2.5 px-2.5 py-2 text-left text-[13px] font-medium transition-colors hover:bg-white/[0.03]"
                style={navStyle(active)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
