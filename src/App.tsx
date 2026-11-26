import React, { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Sidebar } from "./components/Sidebar";
import { Toast, type ToastMessage } from "./components/Toast";
import { HomeView } from "./views/HomeView";
import { LightingView } from "./views/LightingView";
import { PerKeyView } from "./views/PerKeyView";
import { TftScreenView } from "./views/TftScreenView";
import { MacrosView } from "./views/MacrosView";
import { DeviceDongleView } from "./views/DeviceDongleView";
import { ScyroxView } from "./views/ScyroxView";
import { ThemeView } from "./views/ThemeView";
import { SettingsView } from "./views/SettingsView";
import { LogsView } from "./views/LogsView";
import { THEME_PRESETS } from "./data/ak820proLayout";
import { createTranslator } from "./i18n/translations";
import type {
  Ak820SystemSettings,
  AllDevicesSnapshot,
  AppConfig,
  CustomClockRequest,
  DeviceStatus,
  DongleDiagnostics,
  GalleryItem,
  KeepaliveStatus,
  KeyColor,
  KeyboardConfig,
  LogEntry,
  MacroItem,
  ScyroxSettings,
  ScyroxStatus,
  TabId,
  TftUploadOptions,
  UiThemeConfig,
  UploadProgress,
} from "./types";

const DEFAULT_CONFIG: AppConfig = {
  keyboard: {
    mode: 1,
    sleep_delay: 0,
    direction: 2,
    keyboard_rgb: { r: 56, g: 189, b: 248, a: 255 },
    brightness: 5,
    speed: 3,
    rainbow: true,
  },
  ak820_system: {
    block_win: false,
    block_alt_f4: false,
    block_alt_tab: false,
    fn_toggle: false,
    sleep_delay: 2,
    response_level: 2,
  },
  app: {
    language: "en",
    auto_connect: true,
    dongle_keepalive_auto: true,
    show_all_devices: false,
    auto_sync_clock: false,
  },
  ui_theme: {
    preset: "midnight",
    accent: "#38bdf8",
    border_radius: 12,
    density: "comfortable",
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [configPath, setConfigPath] = useState("~/.config/ak820proLED/config.json");
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [scyroxStatus, setScyroxStatus] = useState<ScyroxStatus | null>(null);
  const [scyroxSettings, setScyroxSettings] = useState<ScyroxSettings | null>(null);
  const [loadingScyroxSettings, setLoadingScyroxSettings] = useState(false);
  const [keepaliveStatus, setKeepaliveStatus] = useState<KeepaliveStatus | null>(null);
  const [diagnostics, setDiagnostics] = useState<DongleDiagnostics | null>(null);
  const [keyColors, setKeyColors] = useState<KeyColor[]>(() =>
    Array.from({ length: 144 }, (_, i) => ({ key_index: i, r: 51, g: 128, b: 204 }))
  );
  const [macros, setMacros] = useState<MacroItem[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedTftPath, setSelectedTftPath] = useState("");
  const [tftPreviewUrl, setTftPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [scanningAll, setScanningAll] = useState(false);
  const [applying, setApplying] = useState(false);
  const [busySystemAction, setBusySystemAction] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const t = useMemo(() => createTranslator(config.app.language), [config.app.language]);

  const showToast = useCallback(
    (kind: ToastMessage["kind"], text: string) => {
      const id = Date.now();
      setToast({ id, kind, text });
      setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 4200);
    },
    []
  );

  // Apply CSS variables whenever theme changes
  useEffect(() => {
    const preset =
      THEME_PRESETS.find((p) => p.id === config.ui_theme.preset) ?? THEME_PRESETS[0];
    const root = document.documentElement;
    root.style.setProperty("--bg-base", preset.bgBase);
    root.style.setProperty("--bg-sidebar", preset.bgSidebar);
    root.style.setProperty("--bg-card", preset.bgCard);
    root.style.setProperty("--bg-elevated", preset.bgElevated);
    root.style.setProperty("--border-subtle", preset.border);
    root.style.setProperty("--text-primary", preset.textPrimary);
    root.style.setProperty("--text-secondary", preset.textSecondary);
    root.style.setProperty("--text-muted", preset.textMuted);
    root.style.setProperty("--accent", config.ui_theme.accent || preset.defaultAccent);
    root.style.setProperty("--radius", `${config.ui_theme.border_radius}px`);
  }, [config.ui_theme]);

  const handleRefreshScyroxBattery = useCallback(async () => {
    try {
      const st = await invoke<ScyroxStatus>("refresh_scyrox_battery");
      setScyroxStatus(st);
    } catch {
      // handled silently on background poll
    }
  }, []);

  const handleReadScyroxSettings = useCallback(
    async (silent = false) => {
      setLoadingScyroxSettings(true);
      try {
        const st = await invoke<ScyroxStatus>("refresh_scyrox_battery");
        setScyroxStatus(st);
        if (st.mouse_online) {
          const settings = await invoke<ScyroxSettings>("read_scyrox_settings");
          setScyroxSettings(settings);
          if (!silent) {
            showToast("success", t("scyrox_flash_loaded"));
          }
        }
      } catch (e) {
        if (!silent) {
          showToast("error", String(e));
        }
      } finally {
        setLoadingScyroxSettings(false);
      }
    },
    [showToast, t]
  );

  // Initial state hydration & real-time Tauri event listeners
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const [cfg, cfgPath, dev, mouse, ka, perKey, macs, gal, initialLogs, diag] =
          await Promise.all([
            invoke<AppConfig>("get_config"),
            invoke<string>("get_config_path"),
            invoke<DeviceStatus>("get_device_status"),
            invoke<ScyroxStatus>("get_scyrox_status"),
            invoke<KeepaliveStatus>("get_dongle_keepalive_status"),
            invoke<KeyColor[]>("get_per_key_colors"),
            invoke<MacroItem[]>("get_macros"),
            invoke<GalleryItem[]>("list_gallery"),
            invoke<LogEntry[]>("get_logs"),
            invoke<DongleDiagnostics>("run_dongle_diagnostics"),
          ]);
        if (!active) return;
        setConfig(cfg);
        setConfigPath(cfgPath);
        setDeviceStatus(dev);
        setScyroxStatus(mouse);
        setKeyColors(perKey);
        setMacros(macs);
        setGallery(gal);
        setLogs(initialLogs);
        setDiagnostics(diag);
        if (gal.length > 0 && !tftPreviewUrl) {
          setTftPreviewUrl(gal[0].data_url);
          setSelectedTftPath(gal[0].path);
        }
      } catch (err) {
        console.error("Bootstrap error:", err);
      }
    };
    bootstrap();

    const unsubs: (() => void)[] = [];
    listen<LogEntry>("app-log", (e) => {
      setLogs((prev) => [...prev.slice(-999), e.payload]);
    }).then((u) => unsubs.push(u));

    listen<KeepaliveStatus>("dongle-keepalive-status", (e) => {
      setKeepaliveStatus(e.payload);
    }).then((u) => unsubs.push(u));

    listen<UploadProgress>("tft-upload-progress", (e) => {
      setUploadProgress(e.payload);
      if (e.payload.completed) {
        invoke<GalleryItem[]>("list_gallery").then(setGallery).catch(() => {});
      }
    }).then((u) => unsubs.push(u));

    // Refresh device statuses shortly after auto-connect completes
    const timer = setTimeout(() => {
      invoke<DeviceStatus>("get_device_status").then(setDeviceStatus).catch(() => {});
      invoke<ScyroxStatus>("refresh_scyrox_battery").then(setScyroxStatus).catch(() => {});
    }, 1500);

    // Keep Scyrox battery fresh globally every 30s so Home & Sidebar stay live
    const batInterval = setInterval(() => {
      invoke<ScyroxStatus>("refresh_scyrox_battery").then(setScyroxStatus).catch(() => {});
    }, 30000);

    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(batInterval);
      unsubs.forEach((u) => u());
    };
  }, []);

  // Automatically read Scyrox settings the first time the user enters the Scyrox tab
  useEffect(() => {
    if (activeTab === "scyrox" && !scyroxSettings && scyroxStatus?.detected && !scyroxStatus?.needs_udev) {
      handleReadScyroxSettings(true);
    }
  }, [activeTab, scyroxSettings, scyroxStatus?.detected, scyroxStatus?.needs_udev, handleReadScyroxSettings]);

  const handleScanAll = async () => {
    setScanningAll(true);
    try {
      const snap = await invoke<AllDevicesSnapshot>("scan_all_devices");
      setDeviceStatus(snap.ak820pro);
      setScyroxStatus(snap.scyrox_v8);
      const diag = await invoke<DongleDiagnostics>("run_dongle_diagnostics");
      setDiagnostics(diag);
      showToast(
        "info",
        `AK820 Pro: ${snap.ak820pro.connection_summary} | ${snap.scyrox_v8.model_name}: ${
          snap.scyrox_v8.battery_percent != null
            ? `${snap.scyrox_v8.battery_percent}%`
            : snap.scyrox_v8.connection_type_label
        }`
      );
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setScanningAll(false);
    }
  };

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      const status = await invoke<DeviceStatus>("reconnect_device");
      setDeviceStatus(status);
      if (status.connected) {
        showToast("success", `${t("status_connected")}: ${status.connection_summary}`);
      } else {
        showToast("warning", status.last_error || t("status_disconnected"));
      }
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setReconnecting(false);
    }
  };

  const handleApplyLighting = async (kb: KeyboardConfig) => {
    setConfig((prev) => ({ ...prev, keyboard: kb }));
    setApplying(true);
    try {
      const status = await invoke<DeviceStatus>("apply_lighting", {
        req: {
          mode: kb.mode,
          r: kb.keyboard_rgb.r,
          g: kb.keyboard_rgb.g,
          b: kb.keyboard_rgb.b,
          rainbow: kb.rainbow,
          brightness: kb.brightness,
          speed: kb.speed,
          direction: kb.direction,
          sleep_delay: kb.sleep_delay,
        },
      });
      setDeviceStatus(status);
      showToast("success", t("mode_applied_success"));
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setApplying(false);
    }
  };

  const handleUploadPerKey = async (keys: KeyColor[]) => {
    setApplying(true);
    try {
      await invoke("apply_per_key_rgb", { keyColors: keys });
      showToast("success", t("leds_success"));
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setApplying(false);
    }
  };

  const handleSyncClock = async () => {
    try {
      await invoke("sync_clock");
      showToast("success", t("tft_clock_success"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleSetCustomClock = async (clock: CustomClockRequest) => {
    try {
      await invoke("set_custom_clock", { clock });
      showToast("success", t("tft_clock_success"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleToggleShowAllDevices = (showAll: boolean) => {
    const next: AppConfig = {
      ...config,
      app: { ...config.app, show_all_devices: showAll },
    };
    setConfig(next);
    invoke("save_config", { config: next }).catch(() => {});
  };

  const handleToggleAutoSyncClock = (enabled: boolean) => {
    const next: AppConfig = {
      ...config,
      app: { ...config.app, auto_sync_clock: enabled },
    };
    setConfig(next);
    invoke("save_config", { config: next }).catch(() => {});
  };

  const handleApplyAk820SystemSettings = async (settings: Ak820SystemSettings) => {
    try {
      await invoke("apply_ak820_system_settings", { settings });
      setConfig((prev) => ({ ...prev, ak820_system: settings }));
      showToast("success", t("ak_hw_saved"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleUploadTft = async (path: string, options: TftUploadOptions) => {
    try {
      await invoke("upload_tft_image", { path, options });
      showToast("success", t("tft_upload_success"));
      const gal = await invoke<GalleryItem[]>("list_gallery");
      setGallery(gal);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleClearTftScreen = async () => {
    try {
      await invoke("clear_tft_screen", { r: 0, g: 0, b: 0 });
      showToast("success", t("tft_cleared_success"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleRefreshGallery = async () => {
    const gal = await invoke<GalleryItem[]>("list_gallery");
    setGallery(gal);
  };

  const handleDeleteGallery = async (path: string) => {
    try {
      await invoke("delete_gallery_item", { path });
      const gal = await invoke<GalleryItem[]>("list_gallery");
      setGallery(gal);
      if (selectedTftPath === path) {
        setSelectedTftPath("");
        setTftPreviewUrl(null);
      }
      showToast("info", "Gallery item removed.");
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleSaveMacros = async (next: MacroItem[]) => {
    try {
      await invoke("save_macros_list", { macros: next });
      setMacros(next);
      showToast("success", t("macros_saved_toast"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleToggleKeepalive = async (enabled: boolean) => {
    try {
      const st = await invoke<KeepaliveStatus>("set_dongle_keepalive", { enabled });
      setKeepaliveStatus(st);
      setConfig((prev) => ({
        ...prev,
        app: { ...prev.app, dongle_keepalive_auto: enabled },
      }));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleRefreshDiagnostics = async () => {
    try {
      const diag = await invoke<DongleDiagnostics>("run_dongle_diagnostics");
      setDiagnostics(diag);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleInstallSystemFix = async () => {
    setBusySystemAction(true);
    try {
      const msg = await invoke<string>("install_dongle_system_fix");
      showToast("success", msg);
      await handleRefreshDiagnostics();
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusySystemAction(false);
    }
  };

  const handleUninstallSystemFix = async () => {
    setBusySystemAction(true);
    try {
      const msg = await invoke<string>("uninstall_dongle_system_fix");
      showToast("info", msg);
      await handleRefreshDiagnostics();
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusySystemAction(false);
    }
  };

  const handleInstallUdev = async () => {
    setBusySystemAction(true);
    try {
      const msg = await invoke<string>("install_udev_rules");
      showToast("success", msg);
      await handleScanAll();
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusySystemAction(false);
    }
  };

  // Scyrox mouse writers
  const handleScyroxPollingRate = async (hz: number) => {
    try {
      await invoke("set_scyrox_polling_rate", { hz });
      setScyroxSettings((prev) => (prev ? { ...prev, polling_rate_hz: hz } : prev));
      showToast("success", `${t("scyrox_setting_saved")} (${hz} Hz)`);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleScyroxActiveDpi = async (index: number) => {
    try {
      await invoke("set_scyrox_active_dpi", { index });
      setScyroxSettings((prev) => (prev ? { ...prev, current_dpi_index: index } : prev));
      showToast("success", `${t("scyrox_setting_saved")} (DPI #${index + 1})`);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleScyroxDpiCount = async (count: number) => {
    try {
      await invoke("set_scyrox_dpi_count", { count });
      setScyroxSettings((prev) => (prev ? { ...prev, dpi_count: count } : prev));
      showToast("success", t("scyrox_setting_saved"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleScyroxDpiStage = async (
    stageIndex: number,
    dpi: number,
    color: [number, number, number]
  ) => {
    try {
      await invoke("set_scyrox_dpi_stage", { stageIndex, dpi, color });
      setScyroxSettings((prev) => {
        if (!prev) return prev;
        const stages = prev.dpi_stages.map((s, idx) =>
          idx === stageIndex ? { value: dpi, color } : s
        );
        return { ...prev, dpi_stages: stages };
      });
      showToast("success", `${t("scyrox_setting_saved")} (${dpi} DPI)`);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleScyroxSensorOption = async (key: string, value: number) => {
    try {
      await invoke("set_scyrox_sensor_option", { key, value });
      setScyroxSettings((prev) => {
        if (!prev) return prev;
        switch (key) {
          case "lod":
            return { ...prev, lod_mm: value };
          case "debounce":
            return { ...prev, debounce_ms: Math.round(value) };
          case "motion_sync":
            return { ...prev, motion_sync: value > 0.5 };
          case "angle_snap":
            return { ...prev, angle_snap: value > 0.5 };
          case "ripple_control":
            return { ...prev, ripple_control: value > 0.5 };
          case "sensor_20k":
            return { ...prev, sensor_20k: value > 0.5 };
          case "performance_mode":
            return { ...prev, performance_mode: value > 0.5 };
          case "sensor_mode_hp":
            return { ...prev, sensor_mode_hp: value > 0.5 };
          case "sleep_time":
            return { ...prev, sleep_time_code: Math.round(value) };
          default:
            return prev;
        }
      });
      showToast("success", t("scyrox_setting_saved"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleScyroxProfile = async (profile: number) => {
    try {
      await invoke("set_scyrox_profile", { profile });
      await handleReadScyroxSettings(true);
      showToast("success", `${t("scyrox_setting_saved")} (P${profile + 1})`);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleScyroxLongRange = async (enabled: boolean) => {
    try {
      await invoke("set_scyrox_long_range", { enabled });
      setScyroxSettings((prev) => (prev ? { ...prev, long_range_mode: enabled } : prev));
      showToast("success", t("scyrox_setting_saved"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleThemeChange = (nextTheme: UiThemeConfig) => {
    const next = { ...config, ui_theme: nextTheme };
    setConfig(next);
    invoke("save_config", { config: next }).catch(() => {});
  };

  const handleSaveConfig = async (cfg: AppConfig) => {
    try {
      await invoke("save_config", { config: cfg });
      setConfig(cfg);
      showToast("success", t("settings_saved"));
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", t("copied"));
    } catch {
      showToast("error", "Clipboard write failed");
    }
  };

  const handleCopyAllLogs = async () => {
    const txt = await invoke<string>("get_logs_text");
    await handleCopy(txt);
  };

  const handleClearLogs = async () => {
    await invoke("clear_logs");
    setLogs([]);
  };

  const padClass = config.ui_theme.density === "compact" ? "p-4" : "p-6";

  return (
    <div
      className="flex h-screen w-screen overflow-hidden"
      style={{ backgroundColor: "var(--bg-base)" }}
    >
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        deviceStatus={deviceStatus}
        scyroxStatus={scyroxStatus}
        keepaliveStatus={keepaliveStatus}
        showAllDevices={config.app.show_all_devices}
        scanning={scanningAll}
        onScanAll={handleScanAll}
        t={t}
      />

      <main className={`flex-1 overflow-y-auto ${padClass}`}>
        {activeTab === "home" && (
          <HomeView
            deviceStatus={deviceStatus}
            scyroxStatus={scyroxStatus}
            keepaliveStatus={keepaliveStatus}
            showAllDevices={config.app.show_all_devices}
            scanning={scanningAll}
            busySystemAction={busySystemAction}
            onToggleShowAll={handleToggleShowAllDevices}
            onScanAll={handleScanAll}
            onOpenTab={setActiveTab}
            onRefreshScyroxBattery={handleRefreshScyroxBattery}
            onInstallUdev={handleInstallUdev}
            t={t}
          />
        )}

        {activeTab === "lighting" && (
          <LightingView
            config={config.keyboard}
            tftPreviewUrl={tftPreviewUrl}
            applying={applying}
            onChangeAndApply={handleApplyLighting}
            t={t}
          />
        )}

        {activeTab === "perkey" && (
          <PerKeyView
            keyColors={keyColors}
            tftPreviewUrl={tftPreviewUrl}
            applying={applying}
            onChangeKeys={setKeyColors}
            onUploadPerKey={handleUploadPerKey}
            t={t}
          />
        )}

        {activeTab === "tft" && (
          <TftScreenView
            deviceStatus={deviceStatus}
            uploadProgress={uploadProgress}
            gallery={gallery}
            selectedPath={selectedTftPath}
            previewDataUrl={tftPreviewUrl}
            autoSyncClock={config.app.auto_sync_clock}
            systemSettings={config.ak820_system}
            onSelectFile={(path, url) => {
              setSelectedTftPath(path);
              setTftPreviewUrl(url);
            }}
            onUpload={handleUploadTft}
            onClearScreen={handleClearTftScreen}
            onSyncClock={handleSyncClock}
            onSetCustomClock={handleSetCustomClock}
            onToggleAutoSyncClock={handleToggleAutoSyncClock}
            onApplySystemSettings={handleApplyAk820SystemSettings}
            onRefreshGallery={handleRefreshGallery}
            onDeleteGallery={handleDeleteGallery}
            t={t}
          />
        )}

        {activeTab === "macros" && (
          <MacrosView macros={macros} onSaveMacros={handleSaveMacros} t={t} />
        )}

        {activeTab === "device" && (
          <DeviceDongleView
            deviceStatus={deviceStatus}
            keepaliveStatus={keepaliveStatus}
            diagnostics={diagnostics}
            reconnecting={reconnecting}
            busySystemAction={busySystemAction}
            onReconnect={handleReconnect}
            onToggleKeepalive={handleToggleKeepalive}
            onRefreshDiagnostics={handleRefreshDiagnostics}
            onInstallSystemFix={handleInstallSystemFix}
            onUninstallSystemFix={handleUninstallSystemFix}
            onInstallUdev={handleInstallUdev}
            onCopy={handleCopy}
            t={t}
          />
        )}

        {activeTab === "scyrox" && (
          <ScyroxView
            status={scyroxStatus}
            settings={scyroxSettings}
            loadingSettings={loadingScyroxSettings}
            busySystemAction={busySystemAction}
            onRefreshBattery={handleRefreshScyroxBattery}
            onReadSettings={() => handleReadScyroxSettings(false)}
            onSetPollingRate={handleScyroxPollingRate}
            onSetActiveDpi={handleScyroxActiveDpi}
            onSetDpiCount={handleScyroxDpiCount}
            onSetDpiStage={handleScyroxDpiStage}
            onSetSensorOption={handleScyroxSensorOption}
            onSetProfile={handleScyroxProfile}
            onSetLongRange={handleScyroxLongRange}
            onInstallUdev={handleInstallUdev}
            onCopy={handleCopy}
            t={t}
          />
        )}

        {activeTab === "theme" && (
          <ThemeView
            theme={config.ui_theme}
            onChangeTheme={handleThemeChange}
            t={t}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            config={config}
            configPath={configPath}
            onUpdateConfig={setConfig}
            onSaveConfig={handleSaveConfig}
            onCopy={handleCopy}
            t={t}
          />
        )}

        {activeTab === "logs" && (
          <LogsView
            logs={logs}
            onCopyAll={handleCopyAllLogs}
            onClear={handleClearLogs}
            t={t}
          />
        )}
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
