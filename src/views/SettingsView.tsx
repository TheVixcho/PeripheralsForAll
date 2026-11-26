import React, { useState } from "react";
import {
  Globe,
  Save,
  Copy,
  Heart,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  History,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { AppConfig } from "../types";

interface SettingsViewProps {
  config: AppConfig;
  configPath: string;
  onUpdateConfig: (next: AppConfig) => void;
  onSaveConfig: (cfg: AppConfig) => void;
  onCopy: (text: string) => void;
  t: (key: string) => string;
}

interface PatchRelease {
  version: string;
  titleEn: string;
  titleEs: string;
  itemsEn: string[];
  itemsEs: string[];
}

const RELEASES: PatchRelease[] = [
  {
    version: "v0.2.0",
    titleEn: "v0.2.0 — Multi-Device Home Hub & Scyrox V8 Linux Driver (Latest)",
    titleEs: "v0.2.0 — Pantalla Home Multidispositivo y Driver Linux para Scyrox V8 (Actual)",
    itemsEn: [
      "Added a dedicated Home Device Hub startup screen displaying all detected supported peripherals with live status and battery telemetry.",
      "Implemented native Rust HID driver for Scyrox V8 / V6 (CompX VID 0x3554: 8K Dongle 0xF5F7, 1K Dongle 0xF5F4, Wired 0xF5F6) with live battery percentage, charging detection, cell voltage (mV), firmware versions, polling rate (125–8000 Hz), DPI stages, and PAW3950 sensor settings.",
      "Upgraded one-click udev installer to universal 99-peripherals-for-all.rules covering both Ajazz (0x0c45) and Scyrox/CompX (0x3554).",
      "Refactored sidebar into a context-aware multi-device navigator with live Scyrox battery badge.",
      "Home and Sidebar now display only connected peripherals by default, with a toggleable Compatible Peripherals Catalog.",
      "Upgraded Ajazz AK820 Pro TFT screen tab with manual date/time setter, auto-sync clock on startup, image fit/rotation/brightness/GIF-speed tuning, blank-black slot clear, and 0x17 hardware settings (Win/Alt+F4/Alt+Tab locks, Fn toggle, sleep timer, debounce response).",
    ],
    itemsEs: [
      "Se añadió una pantalla de Inicio (Home) que muestra solo los periféricos conectados por defecto, más un selector para explorar la lista completa de periféricos compatibles.",
      "Driver nativo en Rust para el mouse Scyrox V8 / V6 (CompX VID 0x3554: Dongle 8K 0xF5F7, Dongle 1K 0xF5F4, Cable 0xF5F6) con porcentaje de batería, estado de carga, voltaje (mV), firmware, polling rate (125–8000 Hz), etapas DPI y ajustes del sensor PAW3950.",
      "Pantalla TFT del AK820 Pro ampliada con cambio manual de fecha/hora, sincronización automática al iniciar, ajuste/rotación/brillo/velocidad de GIF, botón de pantalla negra y controles de hardware 0x17 (bloqueo Win/Alt+F4/Alt+Tab, modo Fn toggle, suspensión y respuesta).",
      "Regla udev universal 99-peripherals-for-all.rules instalable en un clic para Ajazz (0x0c45) y Scyrox/CompX (0x3554).",
      "Barra lateral multidispositivo con insignia de batería en tiempo real del Scyrox V8.",
    ],
  },
  {
    version: "v0.1.0",
    titleEn: "v0.1.0 — Full Rust + Tauri v2 Rewrite & 2.4GHz Dongle Linux Fix",
    titleEs: "v0.1.0 — Reescritura Completa en Rust + Tauri v2 y Fix Dongle 2.4GHz",
    itemsEn: [
      "Rewrote the entire C++ backend (HID driver, TFT RGB565/GIF encoder, config persistence, logger) in memory-safe Rust.",
      "Replaced Dear ImGui with a modern Tauri v2 + React + Tailwind interface featuring an interactive 75% AK820 Pro visualizer, live GIF previews, drag-and-drop uploads, and 6 theme presets.",
      "Integrated ak820-dongle-linux-fix by Luke (druby-luke) with BOTH a built-in Rust keepalive thread and a one-click persistent systemd/udev installer & live descriptor diagnostics.",
      "Fixed wireless-only per-key RGB support, corrected WASD/Arrows quick-select indices, and added persistent disk storage for macros and per-key layouts.",
      "Maintained full compatibility with existing ~/.config/ak820proLED/config.json and local gallery files.",
    ],
    itemsEs: [
      "Reescritura completa del backend C++ (driver HID, codificador TFT RGB565/GIF, configuración, logs) a Rust nativo.",
      "Reemplazo de Dear ImGui por una interfaz moderna con Tauri v2 + React + Tailwind, teclado AK820 Pro 75% interactivo, vista previa nativa de GIFs, arrastrar y soltar, y 6 temas.",
      "Integración de ak820-dongle-linux-fix de Luke (druby-luke) con AMBOS modos: keepalive integrado en Rust + instalador systemd/udev persistente y diagnóstico en vivo.",
      "Corregido el soporte de LEDs individuales en modo inalámbrico 2.4G, índices WASD/Flechas y persistencia en disco para macros y perfiles por tecla.",
      "Compatibilidad total con ~/.config/ak820proLED/config.json y la galería local existente.",
    ],
  },
  {
    version: "v0.0.2",
    titleEn: "v0.0.2 — TFT Reliability, GIF Timing & Quality of Life (Legacy C++)",
    titleEs: "v0.0.2 — Estabilidad TFT, Tiempos GIF y Mejoras de Calidad (C++ Anterior)",
    itemsEn: [
      "Added handshake() after START_PKT, cmdImage, and SAVE_PKT so flash memory commits transferred frames reliably.",
      "Normalized animated GIF frame delay calculation (delayMs / 2) to match the MCU's 2 ms timer units.",
      "Clamped display slot selector to Slot 1 and added FN + Del guidance + gallery delete support.",
    ],
    itemsEs: [
      "Se añadió handshake() tras START_PKT, cmdImage y SAVE_PKT para confirmar los fotogramas en memoria flash.",
      "Normalización de retardos GIF (delayMs / 2) acorde a las unidades de 2 ms del firmware.",
      "Selector fijado en Ranura 1, guía de FN + Del y botón de borrado en la galería local.",
    ],
  },
  {
    version: "v0.0.1",
    titleEn: "v0.0.1 — Initial Linux Port & Protocol Adaptations",
    titleEs: "v0.0.1 — Fork Inicial y Adaptaciones del Protocolo Linux",
    itemsEn: [
      "Initial fork from TaxMachine/ajazz-keyboard-software-linux with Arch Linux and modern kernel support.",
      "65-byte unnumbered HID feature report handling, dual USB + 2.4GHz detection, RGB565 TFT image/GIF streaming, and EN/ES i18n.",
    ],
    itemsEs: [
      "Fork inicial basado en TaxMachine/ajazz-keyboard-software-linux adaptado a Arch Linux y kernels modernos.",
      "Paquetes HID de 65 bytes sin numerar, detección dual USB + 2.4GHz, subida de imágenes/GIF RGB565 y soporte EN/ES.",
    ],
  },
];

const CREDITS = [
  {
    name: "Vixcho (TheVixcho)",
    roleEn: "PeripheralsForAll Author & Maintainer — Rust/Tauri rewrite, 2.4GHz dual-interface, TFT GIF uploader, i18n & modern UI",
    roleEs: "Autor y Mantenedor de PeripheralsForAll — Reescritura Rust/Tauri, soporte dual 2.4GHz, carga TFT/GIF, i18n e interfaz moderna",
    url: "https://github.com/TheVixcho/PeripheralsForAll",
    badge: "Maintainer",
  },
  {
    name: "Luke (druby-luke)",
    roleEn: "Creator of ak820-dongle-linux-fix (MIT) — Root-cause discovery of unpolled SONiX 0xFF60/0xFF59 vendor interfaces, 3-point descriptor verification, systemd/udev keepalive & kernel quirk documentation",
    roleEs: "Creador de ak820-dongle-linux-fix (MIT) — Descubrimiento de la causa raíz en interfaces SONiX 0xFF60/0xFF59, verificación de 3 puntos, servicio keepalive systemd/udev y documentación de quirks",
    url: "https://github.com/druby-luke/ak820-dongle-linux-fix",
    badge: "2.4G Dongle Fix • MIT",
  },
  {
    name: "Corentin Azais (azais-corentin)",
    roleEn: "Author of the Scyrox Mouse HID Communication Protocol Specification — Documented CompX 0x3554 Report ID 0x08 battery, voltage, DPI & PAW3950 flash map",
    roleEs: "Autor de la Especificación del Protocolo HID de Scyrox — Documentación de batería, voltaje, DPI y mapa flash PAW3950 (CompX 0x3554 Report ID 0x08)",
    url: "https://github.com/azais-corentin/scyrox",
    badge: "Scyrox HID Spec",
  },
  {
    name: "deddroid / Twyx22 (AK820 Protocol Docs)",
    roleEn: "Open-source reverse-engineering documentation of AK820 Pro 0x17 hardware settings (key locks, Fn toggle, debounce) and 0x28 clock packets",
    roleEs: "Documentación open-source del protocolo AK820 Pro para ajustes de hardware 0x17 (bloqueos, Fn toggle, debounce) y reloj 0x28",
    url: "https://github.com/deddroid/ak820-rs",
    badge: "AK820 Protocol",
  },
  {
    name: "TaxMachine",
    roleEn: "Original creator of ajazz-keyboard-software-linux — Initial AK820 Pro HID protocol reverse engineering and C++ Linux base",
    roleEs: "Creador original de ajazz-keyboard-software-linux — Ingeniería inversa inicial del protocolo HID del AK820 Pro y base original en C++",
    url: "https://github.com/TaxMachine/ajazz-keyboard-software-linux",
    badge: "Original Base",
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  configPath,
  onUpdateConfig,
  onSaveConfig,
  onCopy,
  t,
}) => {
  const [openRelease, setOpenRelease] = useState<string>("v0.2.0");
  const isEs = config.app.language === "es";

  const setAppPref = (patch: Partial<AppConfig["app"]>) => {
    const next: AppConfig = {
      ...config,
      app: { ...config.app, ...patch },
    };
    onUpdateConfig(next);
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{t("settings_title")}</h2>

        <button
          onClick={() => onSaveConfig(config)}
          className="accent-btn flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
        >
          <Save className="h-3.5 w-3.5" />
          {t("btn_save_settings")}
        </button>
      </div>

      {/* Preferences Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="surface-card flex flex-col gap-4 p-5">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Globe className="h-4 w-4" style={{ color: "var(--accent)" }} />
              {t("settings_lang")}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { code: "en", label: "English (Default)" },
                { code: "es", label: "Español" },
              ].map((lang) => {
                const active = config.app.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    onClick={() => setAppPref({ language: lang.code })}
                    className="py-2 text-xs font-semibold transition-all"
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
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold">{t("settings_config_path")}</div>
            <div className="flex items-center gap-2">
              <code
                className="surface-elevated flex-1 truncate px-3 py-2 font-mono text-[11px]"
                style={{ color: "var(--text-secondary)" }}
              >
                {configPath}
              </code>
              <button
                onClick={() => onCopy(configPath)}
                className="ghost-btn p-2"
                title={t("btn_copy_cmd")}
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        <section className="surface-card flex flex-col gap-3.5 p-5">
          <h3 className="text-sm font-semibold">{t("settings_startup")}</h3>

          <label className="surface-elevated flex cursor-pointer items-center justify-between gap-3 p-3">
            <span className="text-xs leading-snug">{t("settings_autoconnect")}</span>
            <input
              type="checkbox"
              checked={config.app.auto_connect}
              onChange={(e) => setAppPref({ auto_connect: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-sky-400"
            />
          </label>

          <label className="surface-elevated flex cursor-pointer items-center justify-between gap-3 p-3">
            <span className="text-xs leading-snug">{t("settings_autokeepalive")}</span>
            <input
              type="checkbox"
              checked={config.app.dongle_keepalive_auto}
              onChange={(e) => setAppPref({ dongle_keepalive_auto: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-sky-400"
            />
          </label>
        </section>
      </div>

      {/* Credits & Attribution */}
      <section className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Heart className="h-4 w-4 text-rose-400" />
          {t("credits_title")}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CREDITS.map((c) => (
            <div key={c.name} className="surface-elevated flex flex-col gap-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-bold">{c.name}</div>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: "color-mix(in srgb, var(--accent) 16%, transparent)",
                    color: "var(--accent)",
                  }}
                >
                  {c.badge}
                </span>
              </div>
              <p className="flex-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {isEs ? c.roleEs : c.roleEn}
              </p>
              <button
                onClick={() => openUrl(c.url)}
                className="ghost-btn mt-1 flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium"
              >
                <ExternalLink className="h-3 w-3" />
                GitHub
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Changelog */}
      <section className="surface-card p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4" style={{ color: "var(--accent)" }} />
          {t("changelog_title")}
        </div>

        <div className="flex flex-col gap-2">
          {RELEASES.map((rel) => {
            const open = openRelease === rel.version;
            const items = isEs ? rel.itemsEs : rel.itemsEn;
            return (
              <div key={rel.version} className="surface-elevated overflow-hidden">
                <button
                  onClick={() => setOpenRelease(open ? "" : rel.version)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-xs font-semibold"
                >
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0" style={{ color: "var(--text-muted)" }} />
                  )}
                  <span>{isEs ? rel.titleEs : rel.titleEn}</span>
                </button>
                {open && (
                  <ul
                    className="list-disc space-y-1.5 border-t px-8 py-3 text-xs leading-relaxed"
                    style={{
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {items.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
