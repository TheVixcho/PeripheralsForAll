import React, { useEffect, useState } from "react";
import {
  Clock,
  FolderOpen,
  Upload,
  Trash2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Info,
  Image as ImageIcon,
  Film,
} from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { DeviceStatus, GalleryItem, UploadProgress } from "../types";

interface TftScreenViewProps {
  deviceStatus: DeviceStatus | null;
  uploadProgress: UploadProgress | null;
  gallery: GalleryItem[];
  selectedPath: string;
  previewDataUrl: string | null;
  onSelectFile: (path: string, dataUrl: string) => void;
  onUpload: (path: string) => void;
  onSyncClock: () => void;
  onRefreshGallery: () => void;
  onDeleteGallery: (path: string) => void;
  t: (key: string) => string;
}

export const TftScreenView: React.FC<TftScreenViewProps> = ({
  deviceStatus,
  uploadProgress,
  gallery,
  selectedPath,
  previewDataUrl,
  onSelectFile,
  onUpload,
  onSyncClock,
  onRefreshGallery,
  onDeleteGallery,
  t,
}) => {
  const [nowText, setNowText] = useState(() => new Date().toLocaleString());
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowText(new Date().toLocaleString()), 1000);
    return () => clearInterval(id);
  }, []);

  // Native Tauri drag-and-drop listener for image / GIF files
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
      // dialog cancelled
    }
  };

  const isUploading = uploadProgress?.uploading ?? false;
  const dispReady = deviceStatus?.display_available ?? false;
  const isWired = deviceStatus?.wired ?? false;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("tft_title")}</h2>
        <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
          {t("tft_subtitle")}
        </p>
      </div>

      {/* Top Row: RTC Clock + Hardware Channel Status */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* RTC Clock Card */}
        <section className="surface-card flex items-center justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Clock className="h-4 w-4" style={{ color: "var(--accent)" }} />
              {t("tft_clock_title")}
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              {t("tft_clock_desc")}
            </p>
            <div
              className="mt-2.5 inline-block rounded-lg px-3 py-1 font-mono text-xs font-semibold"
              style={{ backgroundColor: "var(--bg-elevated)", color: "var(--accent)" }}
            >
              {nowText}
            </div>
          </div>

          <button
            onClick={onSyncClock}
            className="accent-btn shrink-0 px-4 py-2.5 text-xs"
          >
            {t("btn_sync_clock")}
          </button>
        </section>

        {/* Hardware Channel Card */}
        <section
          className="surface-card flex items-start gap-3 p-5"
          style={{
            borderColor: dispReady
              ? "rgba(52, 211, 153, 0.35)"
              : "rgba(251, 191, 36, 0.35)",
          }}
        >
          {dispReady ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          )}
          <div className="text-xs leading-relaxed">
            <div
              className={`font-semibold ${
                dispReady ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              {dispReady ? t("tft_channel_ok") : t("tft_usb_warn_title")}
            </div>
            <p className="mt-1" style={{ color: "var(--text-secondary)" }}>
              {dispReady && isWired
                ? `Node: ${deviceStatus?.disp_path ?? "/dev/hidraw"}`
                : t("tft_usb_warn_msg")}
            </p>
          </div>
        </section>
      </div>

      {/* Main Upload Studio */}
      <section className="surface-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{t("tft_upload_title")}</h3>
          <span
            className="rounded-full px-2.5 py-0.5 font-mono text-[11px]"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            Slot 1 • 128×128 RGB565 LE
          </span>
        </div>

        <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
          {/* Realistic TFT Display Bezel Preview */}
          <div className="flex shrink-0 flex-col items-center gap-2">
            <div
              className={`relative flex h-44 w-44 items-center justify-center rounded-2xl border-4 p-2 shadow-2xl transition-all ${
                dragging ? "scale-105 border-sky-400" : "border-slate-700"
              }`}
              style={{
                background: "linear-gradient(145deg, #0b0e15, #182032)",
                boxShadow: previewDataUrl
                  ? "0 0 32px rgba(56, 189, 248, 0.22)"
                  : "none",
              }}
            >
              <div className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-lg border border-slate-600/40 bg-black">
                {previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt="TFT Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-center text-slate-500">
                    <ImageIcon className="h-8 w-8 opacity-50" />
                    <span className="font-mono text-[10px]">128 × 128 px</span>
                  </div>
                )}
              </div>
            </div>
            <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
              0.85&quot; TFT LIVE PREVIEW
            </span>
          </div>

          {/* Picker & Progress Controls */}
          <div className="flex flex-1 flex-col gap-4 self-stretch">
            <div
              onClick={handleBrowse}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors hover:border-sky-400/70"
              style={{
                borderColor: dragging ? "var(--accent)" : "var(--border-subtle)",
                backgroundColor: "var(--bg-elevated)",
              }}
            >
              <FolderOpen className="h-6 w-6" style={{ color: "var(--accent)" }} />
              <div className="text-xs font-medium">{t("tft_drop_hint")}</div>
              {selectedPath && (
                <div
                  className="mt-1 max-w-full truncate rounded px-2.5 py-1 font-mono text-[11px]"
                  style={{ backgroundColor: "var(--bg-card)", color: "var(--accent)" }}
                >
                  {selectedPath}
                </div>
              )}
            </div>

            {/* Progress bar during upload */}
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

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleBrowse}
                disabled={isUploading}
                className="ghost-btn flex items-center gap-2 px-4 py-2.5 text-xs font-medium"
              >
                <FolderOpen className="h-4 w-4" />
                {t("btn_browse")}
              </button>

              <button
                onClick={() => selectedPath && onUpload(selectedPath)}
                disabled={isUploading || !selectedPath}
                className="accent-btn flex items-center gap-2 px-5 py-2.5 text-xs"
              >
                <Upload className="h-4 w-4" />
                {t("btn_upload_tft")}
              </button>
            </div>

            {/* Shortcut tip */}
            <div
              className="mt-auto flex items-start gap-2.5 rounded-xl border p-3 text-xs"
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
                <span style={{ color: "var(--text-secondary)" }}>
                  {t("tft_guide_desc")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Local Gallery */}
      <section className="surface-card p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">{t("tft_gallery_title")}</h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              {t("tft_gallery_note")}
            </p>
          </div>
          <button
            onClick={onRefreshGallery}
            className="ghost-btn flex items-center gap-1.5 px-3 py-1.5 text-xs"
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
                      onUpload(item.path);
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
