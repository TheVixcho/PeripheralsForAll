import React from "react";
import {
  RefreshCw,
  ArrowRight,
  Keyboard,
  Mouse,
  BatteryCharging,
  Download,
  PlugZap,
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
  showAllDevices: boolean;
  scanning: boolean;
  busySystemAction: boolean;
  onToggleShowAll: (showAll: boolean) => void;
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
  showAllDevices,
  scanning,
  busySystemAction,
  onToggleShowAll,
  onScanAll,
  onOpenTab,
  onInstallUdev,
  t,
}) => {
  const akDetected = (deviceStatus?.detected || deviceStatus?.connected) ?? false;
  const akConnected = deviceStatus?.connected ?? false;
  const akNeedsUdev = deviceStatus?.needs_udev ?? false;

  const scyroxDetected = scyroxStatus?.detected ?? false;
  const scyroxOnline = scyroxStatus?.mouse_online ?? false;
  const scyroxNeedsUdev = scyroxStatus?.needs_udev ?? false;
  const scyroxBat = scyroxStatus?.battery_percent;

  const showAkCard = showAllDevices || akDetected;
  const showScyroxCard = showAllDevices || scyroxDetected;

  const needsAnyUdev =
    akNeedsUdev || scyroxNeedsUdev || keepaliveStatus?.state === "permission_denied";

  const catalog = [
    {
      id: "ak820pro",
      name: "Ajazz AK820 Pro",
      kind: "keyboard" as const,
      vidPid: "0c45:8009 / 800a / fdfd",
      status: akConnected
        ? deviceStatus?.connection_summary ?? t("status_connected")
        : akNeedsUdev
          ? t("scyrox_needs_udev_short")
          : t("status_disconnected"),
      tab: "lighting" as TabId,
    },
    {
      id: "scyrox-v8",
      name: "Scyrox V8 / V6",
      kind: "mouse" as const,
      vidPid: "3554:f5f7 / f5f4 / f5f6",
      status: scyroxOnline
        ? scyroxBat != null
          ? `${scyroxBat}%`
          : scyroxStatus?.connection_type_label ?? t("status_connected")
        : scyroxNeedsUdev
          ? t("scyrox_needs_udev_short")
          : scyroxDetected
            ? t("scyrox_sleeping_short")
            : t("status_disconnected"),
      tab: "scyrox" as TabId,
    },
  ];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      {/* Clean Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{t("home_title")}</h2>

        <div className="flex items-center gap-2">
          <div
            className="flex rounded-lg border p-0.5"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              onClick={() => onToggleShowAll(false)}
              className="rounded-md px-3 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: !showAllDevices ? "var(--bg-elevated)" : "transparent",
                color: !showAllDevices ? "var(--text-primary)" : "var(--text-muted)",
              }}
            >
              {t("home_filter_connected")}
            </button>
            <button
              onClick={() => onToggleShowAll(true)}
              className="rounded-md px-3 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: showAllDevices ? "var(--bg-elevated)" : "transparent",
                color: showAllDevices ? "var(--text-primary)" : "var(--text-muted)",
              }}
            >
              {t("home_filter_all")}
            </button>
          </div>

          <button
            onClick={onScanAll}
            disabled={scanning}
            className="ghost-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
            {t("home_rescan")}
          </button>
        </div>
      </div>

      {/* Minimal udev Banner (only when needed) */}
      {needsAnyUdev && (
        <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {t("home_udev_banner_title")}
          </span>
          <button
            onClick={onInstallUdev}
            disabled={busySystemAction}
            className="accent-btn flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {t("btn_install_udev")}
          </button>
        </div>
      )}

      {/* Device Cards */}
      {!showAkCard && !showScyroxCard ? (
        <div className="surface-card flex flex-col items-center justify-center gap-3 py-16 text-center">
          <PlugZap className="h-7 w-7" style={{ color: "var(--text-muted)" }} />
          <div className="text-sm font-medium">{t("home_empty_title")}</div>
          <div className="mt-1 flex gap-2">
            <button
              onClick={onScanAll}
              disabled={scanning}
              className="accent-btn px-4 py-1.5 text-xs"
            >
              {t("home_rescan")}
            </button>
            <button
              onClick={() => onToggleShowAll(true)}
              className="ghost-btn px-4 py-1.5 text-xs"
            >
              {t("home_filter_all")}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Ajazz AK820 Pro */}
          {showAkCard && (
            <button
              onClick={() => onOpenTab("lighting")}
              className="surface-card group flex flex-col gap-5 p-5 text-left transition-colors hover:border-white/20"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-primary)" }}
                  >
                    <Keyboard className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">Ajazz AK820 Pro</div>
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {akConnected
                        ? deviceStatus?.connection_summary
                        : akNeedsUdev
                          ? t("scyrox_needs_udev_short")
                          : t("status_disconnected")}
                    </div>
                  </div>
                </div>

                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  style={{ color: "var(--text-muted)" }}
                />
              </div>

              {/* Minimal keyboard bars */}
              <div className="flex flex-col gap-1.5 opacity-75">
                {[12, 13, 12, 9].map((cols, r) => (
                  <div key={r} className="flex gap-1">
                    {Array.from({ length: cols }).map((_, c) => (
                      <div
                        key={c}
                        className="h-2.5 flex-1 rounded-[2px]"
                        style={{
                          backgroundColor: akConnected
                            ? "var(--bg-elevated)"
                            : "rgba(255,255,255,0.03)",
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </button>
          )}

          {/* Scyrox V8 */}
          {showScyroxCard && (
            <button
              onClick={() => onOpenTab("scyrox")}
              className="surface-card group flex flex-col gap-5 p-5 text-left transition-colors hover:border-white/20"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-primary)" }}
                  >
                    <Mouse className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">
                      {scyroxStatus?.model_name || "Scyrox V8"}
                    </div>
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {scyroxOnline
                        ? scyroxStatus?.connection_type_label
                        : scyroxNeedsUdev
                          ? t("scyrox_needs_udev_short")
                          : scyroxDetected
                            ? t("scyrox_sleeping_short")
                            : t("status_disconnected")}
                    </div>
                  </div>
                </div>

                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  style={{ color: "var(--text-muted)" }}
                />
              </div>

              {/* Minimal Battery Bar */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
                    {scyroxStatus?.charging && <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />}
                    {t("scyrox_battery_label")}
                  </span>
                  <span className="font-mono text-lg font-semibold">
                    {scyroxBat !== null && scyroxBat !== undefined ? `${scyroxBat}%` : "—"}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${scyroxBat ?? 0}%`,
                      backgroundColor:
                        scyroxBat != null && scyroxBat <= 20 ? "#fb7185" : "var(--accent)",
                    }}
                  />
                </div>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Clean Minimal Compatibility Table (only when "All Compatible" is active) */}
      {showAllDevices && (
        <section className="surface-card overflow-hidden">
          <div
            className="border-b px-4 py-3 text-xs font-semibold"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
          >
            {t("home_catalog_title")}
          </div>
          <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {catalog.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-4 py-3 text-xs"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <div className="flex items-center gap-2.5">
                  {item.kind === "keyboard" ? (
                    <Keyboard className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                  ) : (
                    <Mouse className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                  )}
                  <span className="font-medium">{item.name}</span>
                  <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {item.vidPid}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span style={{ color: "var(--text-secondary)" }}>{item.status}</span>
                  <button
                    onClick={() => onOpenTab(item.tab)}
                    className="ghost-btn px-2.5 py-1 text-[11px]"
                  >
                    {t("home_open_device")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
