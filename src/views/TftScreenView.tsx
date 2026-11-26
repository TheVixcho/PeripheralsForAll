import React, { useEffect, useState } from "react";
import {
  Clock,
  FolderOpen,
  Upload,
  Trash2,
  RefreshCw,
  Info,
  Image as ImageIcon,
  Film,
  CalendarClock,
  SunMedium,
  RotateCw,
  Gauge,
  Square,
  Sliders,
  Shield,
  Check,
} from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type {
  Ak820SystemSettings,
  CustomClockRequest,
  DeviceStatus,
  GalleryItem,
  TftFitMode,
  TftUploadOptions,
  UploadProgress,
} from "../types";

interface TftScreenViewProps {
  deviceStatus: DeviceStatus | null;
  uploadProgress: UploadProgress | null;
  gallery: GalleryItem[];
  selectedPath: string;
  previewDataUrl: string | null;
  autoSyncClock: boolean;
  systemSettings: Ak820SystemSettings;
  onSelectFile: (path: string, dataUrl: string) => void;
  onUpload: (path: string, options: TftUploadOptions) => void;
  onClearScreen: () => void;
  onSyncClock: () => void;
  onSetCustomClock: (clock: CustomClockRequest) => void;
  onToggleAutoSyncClock: (enabled: boolean) => void;
  onApplySystemSettings: (settings: Ak820SystemSettings) => void;
  onRefreshGallery: () => void;
  onDeleteGallery: (path: string) => void;
  t: (key: string) => string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatTimeInput(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.5, 2.0];
const ROTATION_OPTIONS = [0, 90, 180, 270];

export const TftScreenView: React.FC<TftScreenViewProps> = ({
  deviceStatus,
  uploadProgress,
  gallery,
  selectedPath,
  previewDataUrl,
  autoSyncClock,
  systemSettings,
  onSelectFile,
  onUpload,
  onClearScreen,
  onSyncClock,
  onSetCustomClock,
  onToggleAutoSyncClock,
  onApplySystemSettings,
  onRefreshGallery,
  onDeleteGallery,
  t,
}) => {
  const [nowText, setNowText] = useState(() => new Date().toLocaleString());
  const [dragging, setDragging] = useState(false);

  // Manual clock editor state
  const [customDate, setCustomDate] = useState(() => formatDateInput(new Date()));
  const [customTime, setCustomTime] = useState(() => formatTimeInput(new Date()));

  // TFT image/GIF processing options
  const [uploadOpts, setUploadOpts] = useState<TftUploadOptions>({
    fit_mode: "crop",
    brightness_pct: 100,
    speed_multiplier: 1.0,
    rotation_deg: 0,
  });

  // AK820 hardware settings draft
  const [sysDraft, setSysDraft] = useState<Ak820SystemSettings>(systemSettings);

  useEffect(() => {
    setSysDraft(systemSettings);
  }, [systemSettings]);

  useEffect(() => {
    const id = setInterval(() => setNowText(new Date().toLocaleString()), 1000);
    return () => clearInterval(id);
  }, []);

  // Native Tauri drag-and-drop listener
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent(async (event) => {
        if (event.payload.type === "over") {
          setDragging(true);
        } else if (event.payload.type === "leave") {
          setDragging(false);
        } else if (event.payload.type === "drop") {
          setDragging(false);
          const dropped = event.payload.paths?.[0];
          if (dropped) {
            try {
              const url = await invoke<string>("read_image_preview", { path: dropped });
              onSelectFile(dropped, url);
            } catch {
              // ignore unsupported file
            }
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [onSelectFile]);

  const handleBrowse = async () => {
    try {
      const picked = await open({
        multiple: false,
        filters: [
          {
            name: "Images & Animated GIFs",
            extensions: ["gif", "png", "jpg", "jpeg", "webp", "bmp"],
          },
        ],
      });
      if (typeof picked === "string") {
        const dataUrl = await invoke<string>("read_image_preview", { path: picked });
        onSelectFile(picked, dataUrl);
      }
    } catch {
      // cancelled
    }
  };

  const nudgeCustomHours = (deltaHours: number) => {
    const [y, m, d] = customDate.split("-").map(Number);
    const [hh, mm, ss] = customTime.split(":").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1, (hh || 0) + deltaHours, mm || 0, ss || 0);
    setCustomDate(formatDateInput(dt));
    setCustomTime(formatTimeInput(dt));
  };

  const resetCustomToNow = () => {
    const now = new Date();
    setCustomDate(formatDateInput(now));
    setCustomTime(formatTimeInput(now));
  };

  const applyManualClock = () => {
    const [y, m, d] = customDate.split("-").map(Number);
    const parts = customTime.split(":").map(Number);
    const clock: CustomClockRequest = {
      year: y || new Date().getFullYear(),
      month: m || 1,
      day: d || 1,
      hour: parts[0] || 0,
      minute: parts[1] || 0,
      second: parts[2] || 0,
    };
    onSetCustomClock(clock);
  };

  const isUploading = uploadProgress?.uploading ?? false;
  const dispReady = deviceStatus?.display_available ?? false;
  const isWired = deviceStatus?.wired ?? false;

  const previewObjectFit =
    uploadOpts.fit_mode === "crop"
      ? "object-cover"
      : uploadOpts.fit_mode === "contain"
        ? "object-contain"
        : "object-fill";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{t("tft_title")}</h2>
        <span className="text-xs" style={{ color: dispReady && isWired ? "var(--text-muted)" : "#fbbf24" }}>
          {dispReady && isWired ? "USB TFT Ready" : t("tft_usb_warn_title")}
        </span>
      </div>

      {/* Section 1: RTC Clock Sync & Custom Manual Date/Time */}
      <section className="surface-card flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Clock className="h-4 w-4" style={{ color: "var(--accent)" }} />
            {t("tft_clock_title")}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <span style={{ color: "var(--text-muted)" }}>
              {t("tft_auto_sync_startup")}
            </span>
            <input
              type="checkbox"
              checked={autoSyncClock}
              onChange={(e) => onToggleAutoSyncClock(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Quick Sync PC Time */}
          <div className="surface-elevated flex flex-col justify-between gap-3 p-4">
            <div className="font-mono text-base font-semibold">
              {nowText}
            </div>

            <button
              onClick={onSyncClock}
              className="accent-btn flex items-center justify-center gap-2 py-2 text-xs"
            >
              <Clock className="h-3.5 w-3.5" />
              {t("btn_sync_clock")}
            </button>
          </div>

          {/* Custom Date & Time Picker */}
          <div className="surface-elevated flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold">
                <CalendarClock className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                {t("tft_custom_clock_title")}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => nudgeCustomHours(-1)}
                  className="ghost-btn px-2 py-0.5 font-mono text-[10px]"
                >
                  -1h
                </button>
                <button
                  onClick={() => nudgeCustomHours(1)}
                  className="ghost-btn px-2 py-0.5 font-mono text-[10px]"
                >
                  +1h
                </button>
                <button
                  onClick={resetCustomToNow}
                  className="ghost-btn px-2 py-0.5 text-[10px]"
                >
                  {t("tft_btn_now")}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
                  {t("tft_date_label")}
                </label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="surface-card w-full px-2.5 py-2 font-mono text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
                  {t("tft_time_label")}
                </label>
                <input
                  type="time"
                  step={1}
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="surface-card w-full px-2.5 py-2 font-mono text-xs outline-none"
                />
              </div>
            </div>

            <button
              onClick={applyManualClock}
              className="ghost-btn flex items-center justify-center gap-2 py-2 text-xs font-semibold"
              style={{ borderColor: "color-mix(in srgb, var(--accent) 45%, var(--border-subtle))" }}
            >
              <Check className="h-3.5 w-3.5" />
              {t("tft_btn_apply_custom_clock")}
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: Custom Artwork Upload + Image/GIF Tuning */}
      <section className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t("tft_upload_title")}</h3>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono text-[11px]"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            Slot 1 • 128×128 RGB565 LE
          </span>
        </div>

        <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
          {/* Minimal TFT Preview */}
          <div className="flex shrink-0 flex-col items-center">
            <div
              className={`flex h-40 w-40 items-center justify-center overflow-hidden rounded-xl border bg-black ${
                dragging ? "border-sky-400" : "border-white/10"
              }`}
            >
              {previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt="TFT Preview"
                  className={`h-full w-full ${previewObjectFit}`}
                  style={{
                    filter: `brightness(${uploadOpts.brightness_pct}%)`,
                    transform: `rotate(${uploadOpts.rotation_deg}deg)`,
                  }}
                />
              ) : (
                <div className="flex flex-col items-center gap-1 text-slate-600">
                  <ImageIcon className="h-7 w-7" />
                  <span className="font-mono text-[10px]">128×128</span>
                </div>
              )}
            </div>
          </div>

          {/* Picker, Tuning Controls & Progress */}
          <div className="flex flex-1 flex-col gap-3.5 self-stretch">
            <div
              onClick={handleBrowse}
              className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-4 text-center transition-colors hover:border-sky-400/70"
              style={{
                borderColor: dragging ? "var(--accent)" : "var(--border-subtle)",
                backgroundColor: "var(--bg-elevated)",
              }}
            >
              <FolderOpen className="h-5 w-5" style={{ color: "var(--accent)" }} />
              <div className="text-xs font-medium">{t("tft_drop_hint")}</div>
              {selectedPath && (
                <div
                  className="mt-1 max-w-full truncate rounded px-2.5 py-0.5 font-mono text-[11px]"
                  style={{ backgroundColor: "var(--bg-card)", color: "var(--accent)" }}
                >
                  {selectedPath}
                </div>
              )}
            </div>

            {/* Image / GIF Tuning Bar */}
            <div className="surface-elevated grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2">
              {/* Fit Mode */}
              <div>
                <div className="mb-1.5 text-[11px] font-semibold">{t("tft_fit_mode")}</div>
                <div className="grid grid-cols-3 gap-1">
                  {(["crop", "contain", "stretch"] as TftFitMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setUploadOpts((o) => ({ ...o, fit_mode: m }))}
                      className="rounded py-1 text-[11px] font-semibold capitalize"
                      style={{
                        backgroundColor:
                          uploadOpts.fit_mode === m ? "var(--accent)" : "var(--bg-card)",
                        color:
                          uploadOpts.fit_mode === m ? "#061018" : "var(--text-secondary)",
                      }}
                    >
                      {t(`tft_fit_${m}`)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rotation */}
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold">
                  <RotateCw className="h-3 w-3" style={{ color: "var(--accent)" }} />
                  {t("tft_rotation")}
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {ROTATION_OPTIONS.map((deg) => (
                    <button
                      key={deg}
                      onClick={() => setUploadOpts((o) => ({ ...o, rotation_deg: deg }))}
                      className="rounded py-1 font-mono text-[11px] font-semibold"
                      style={{
                        backgroundColor:
                          uploadOpts.rotation_deg === deg ? "var(--accent)" : "var(--bg-card)",
                        color:
                          uploadOpts.rotation_deg === deg ? "#061018" : "var(--text-secondary)",
                      }}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              {/* Screen Brightness pre-scale */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
                  <span className="flex items-center gap-1">
                    <SunMedium className="h-3 w-3" style={{ color: "var(--accent)" }} />
                    {t("tft_img_brightness")}
                  </span>
                  <span className="font-mono" style={{ color: "var(--accent)" }}>
                    {uploadOpts.brightness_pct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={150}
                  step={5}
                  value={uploadOpts.brightness_pct}
                  onChange={(e) =>
                    setUploadOpts((o) => ({
                      ...o,
                      brightness_pct: Number(e.target.value),
                    }))
                  }
                  className="w-full cursor-pointer"
                />
              </div>

              {/* GIF Speed Multiplier */}
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold">
                  <Gauge className="h-3 w-3" style={{ color: "var(--accent)" }} />
                  {t("tft_gif_speed")}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      onClick={() => setUploadOpts((o) => ({ ...o, speed_multiplier: sp }))}
                      className="rounded py-1 font-mono text-[10px] font-semibold"
                      style={{
                        backgroundColor:
                          uploadOpts.speed_multiplier === sp ? "var(--accent)" : "var(--bg-card)",
                        color:
                          uploadOpts.speed_multiplier === sp ? "#061018" : "var(--text-secondary)",
                      }}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {isUploading && uploadProgress && (
              <div className="surface-elevated p-3.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium" style={{ color: "var(--accent)" }}>
                    {t("tft_uploading")}
                  </span>
                  <span className="font-mono text-[11px]">
                    {uploadProgress.current_chunk} / {uploadProgress.total_chunks} (
                    {Math.round(uploadProgress.progress * 100)}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${Math.round(uploadProgress.progress * 100)}%`,
                      background: "linear-gradient(90deg, var(--accent), #a855f7)",
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleBrowse}
                disabled={isUploading}
                className="ghost-btn flex items-center gap-2 px-3.5 py-2 text-xs font-medium"
              >
                <FolderOpen className="h-4 w-4" />
                {t("btn_browse")}
              </button>

              <button
                onClick={() => selectedPath && onUpload(selectedPath, uploadOpts)}
                disabled={isUploading || !selectedPath}
                className="accent-btn flex items-center gap-2 px-5 py-2 text-xs"
              >
                <Upload className="h-4 w-4" />
                {t("btn_upload_tft")}
              </button>

              <button
                onClick={onClearScreen}
                disabled={isUploading || !dispReady}
                className="ghost-btn flex items-center gap-1.5 px-3.5 py-2 text-xs text-slate-300"
                title={t("tft_clear_black_hint")}
              >
                <Square className="h-3.5 w-3.5 fill-black text-slate-400" />
                {t("tft_btn_blank_screen")}
              </button>
            </div>

            <div
              className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
              style={{
                borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
                backgroundColor: "color-mix(in srgb, var(--accent) 8%, transparent)",
              }}
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
              <div>
                <span className="font-semibold" style={{ color: "var(--accent)" }}>
                  {t("tft_guide_title")}:{" "}
                </span>
                <span style={{ color: "var(--text-secondary)" }}>{t("tft_guide_desc")}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: AK820 Pro Hardware & System Settings (cmd 0x17) */}
      <section className="surface-card flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sliders className="h-4 w-4" style={{ color: "var(--accent)" }} />
            {t("ak_hw_title")}
          </div>

          <button
            onClick={() => onApplySystemSettings(sysDraft)}
            className="accent-btn flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
          >
            <Check className="h-3.5 w-3.5" />
            {t("ak_hw_apply")}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: "block_win" as const, label: t("ak_hw_block_win") },
            { key: "block_alt_f4" as const, label: t("ak_hw_block_altf4") },
            { key: "block_alt_tab" as const, label: t("ak_hw_block_alttab") },
            { key: "fn_toggle" as const, label: t("ak_hw_fn_toggle") },
          ].map((item) => (
            <label
              key={item.key}
              className="surface-elevated flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-medium"
            >
              <span className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-sky-400" />
                {item.label}
              </span>
              <input
                type="checkbox"
                checked={sysDraft[item.key]}
                onChange={(e) =>
                  setSysDraft((s) => ({ ...s, [item.key]: e.target.checked }))
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="surface-elevated p-3.5">
            <div className="mb-2 text-xs font-semibold">{t("mode_sleep_time")}</div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 0, label: t("sleep_none") },
                { id: 1, label: t("sleep_1m") },
                { id: 2, label: t("sleep_5m") },
                { id: 3, label: t("sleep_30m") },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSysDraft((s) => ({ ...s, sleep_delay: opt.id }))}
                  className="rounded py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor:
                      sysDraft.sleep_delay === opt.id ? "var(--accent)" : "var(--bg-card)",
                    color:
                      sysDraft.sleep_delay === opt.id ? "#061018" : "var(--text-secondary)",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="surface-elevated p-3.5">
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span>{t("ak_hw_response")}</span>
              <span className="font-mono" style={{ color: "var(--accent)" }}>
                {sysDraft.response_level} / 5 ({sysDraft.response_level === 1 ? t("ak_hw_fastest") : sysDraft.response_level === 5 ? t("ak_hw_safest") : t("ak_hw_balanced")})
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={sysDraft.response_level}
              onChange={(e) =>
                setSysDraft((s) => ({ ...s, response_level: Number(e.target.value) }))
              }
              className="w-full cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* Section 4: Local Gallery */}
      <section className="surface-card p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">{t("tft_gallery_title")}</h3>
          <button
            onClick={onRefreshGallery}
            className="ghost-btn flex items-center gap-1.5 px-2.5 py-1 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {gallery.length === 0 ? (
          <div
            className="rounded-xl border border-dashed p-8 text-center text-xs"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
          >
            {t("tft_gallery_empty")}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {gallery.map((item) => (
              <div
                key={item.path}
                className="surface-elevated group flex flex-col overflow-hidden p-2.5 transition-all hover:border-sky-400/50"
              >
                <div className="relative mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-black">
                  <img
                    src={item.data_url}
                    alt={item.filename}
                    className="h-full w-full object-cover"
                  />
                  {item.is_gif && (
                    <span className="absolute top-1.5 right-1.5 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300">
                      <Film className="h-2.5 w-2.5" /> GIF
                    </span>
                  )}
                </div>
                <div
                  className="truncate text-xs font-medium"
                  title={item.filename}
                  style={{ color: "var(--text-primary)" }}
                >
                  {item.filename}
                </div>
                <div className="mb-2 text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {(item.size_bytes / 1024).toFixed(1)} KB
                </div>
                <div className="mt-auto flex gap-1.5">
                  <button
                    onClick={() => onSelectFile(item.path, item.data_url)}
                    className="ghost-btn flex-1 py-1 text-[11px] font-medium"
                  >
                    {t("btn_select_preset")}
                  </button>
                  <button
                    onClick={() => {
                      onSelectFile(item.path, item.data_url);
                      onUpload(item.path, uploadOpts);
                    }}
                    disabled={isUploading}
                    className="accent-btn flex-1 py-1 text-[11px]"
                  >
                    {t("btn_flash_preset")}
                  </button>
                  <button
                    onClick={() => onDeleteGallery(item.path)}
                    title={t("btn_delete")}
                    className="ghost-btn flex items-center justify-center px-2 text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
