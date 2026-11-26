import React, { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Sidebar } from "./components/Sidebar";
import { Toast, type ToastMessage } from "./components/Toast";
import { LightingView } from "./views/LightingView";
import { PerKeyView } from "./views/PerKeyView";
import { TftScreenView } from "./views/TftScreenView";
import { MacrosView } from "./views/MacrosView";
import { DeviceDongleView } from "./views/DeviceDongleView";
import { ThemeView } from "./views/ThemeView";
import { SettingsView } from "./views/SettingsView";
import { LogsView } from "./views/LogsView";
import { THEME_PRESETS } from "./data/ak820proLayout";
import { createTranslator } from "./i18n/translations";
import type {
  AppConfig,
  DeviceStatus,
  DongleDiagnostics,
  GalleryItem,
  KeepaliveStatus,
  KeyColor,
  KeyboardConfig,
  LogEntry,
  MacroItem,
  TabId,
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
  app: {
    language: "en",
    auto_connect: true,
    dongle_keepalive_auto: true,
  },
  ui_theme: {
    preset: "midnight",
    accent: "#38bdf8",
    border_radius: 12,
    density: "comfortable",
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>("lighting");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [configPath, setConfigPath] = useState("~/.config/ak820proLED/config.json");
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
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

  // Initial state hydration & real-time Tauri event listeners
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const [cfg, cfgPath, dev, ka, perKey, macs, gal, initialLogs, diag] =
          await Promise.all([
            invoke<AppConfig>("get_config"),
            invoke<string>("get_config_path"),
            invoke<DeviceStatus>("get_device_status"),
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
        setKeepaliveStatus(ka);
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

    // Refresh device status briefly after auto-connect finishes
    const timer = setTimeout(() => {
      invoke<DeviceStatus>("get_device_status").then(setDeviceStatus).catch(() => {});
    }, 1500);

    return () => {
      active = false;
      clearTimeout(timer);
      unsubs.forEach((u) => u());
    };
  }, []);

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

  const handleUploadTft = async (path: string) => {
    try {
      await invoke("upload_tft_image", { path });
      showToast("success", t("tft_upload_success"));
      const gal = await invoke<GalleryItem[]>("list_gallery");
      setGallery(gal);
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
      await handleRefreshDiagnostics();
      await handleReconnect();
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setBusySystemAction(false);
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
    <div className="flex h-screen w-screen overflow-hidden" style={{ backgroundColor: "var(--bg-base)" }}>
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        deviceStatus={deviceStatus}
        keepaliveStatus={keepaliveStatus}
        reconnecting={reconnecting}
        onReconnect={handleReconnect}
        t={t}
      />

      <main className={`flex-1 overflow-y-auto ${padClass}`}>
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
            onSelectFile={(path, url) => {
              setSelectedTftPath(path);
              setTftPreviewUrl(url);
            }}
            onUpload={handleUploadTft}
            onSyncClock={handleSyncClock}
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
