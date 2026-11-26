import React from "react";
import {
  Usb,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  ShieldOff,
  Copy,
  Download,
  Trash2,
  Cpu,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Radio,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type {
  DeviceStatus,
  DongleDiagnostics,
  KeepaliveStatus,
} from "../types";

interface DeviceDongleViewProps {
  deviceStatus: DeviceStatus | null;
  keepaliveStatus: KeepaliveStatus | null;
  diagnostics: DongleDiagnostics | null;
  reconnecting: boolean;
  busySystemAction: boolean;
  onReconnect: () => void;
  onToggleKeepalive: (enabled: boolean) => void;
  onRefreshDiagnostics: () => void;
  onInstallSystemFix: () => void;
  onUninstallSystemFix: () => void;
  onInstallUdev: () => void;
  onCopy: (text: string) => void;
  t: (key: string) => string;
}

const UDEV_CMD =
  `printf 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="0c45", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="usb", ATTRS{idVendor}=="0c45", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="hidraw", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="usb", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\n' | sudo tee /etc/udev/rules.d/99-peripherals-for-all.rules && sudo udevadm control --reload-rules && sudo udevadm trigger`;

const KERNEL_QUIRK_FEDORA = `sudo grubby --update-kernel=ALL --args="usbhid.quirks=0x0c45:0xfdfd:0x00000400"`;
const KERNEL_QUIRK_ATOMIC = `rpm-ostree kargs --append=usbhid.quirks=0x0c45:0xfdfd:0x00000400`;
const KERNEL_QUIRK_GRUB = `usbhid.quirks=0x0c45:0xfdfd:0x00000400`;

export const DeviceDongleView: React.FC<DeviceDongleViewProps> = ({
  deviceStatus,
  keepaliveStatus,
  diagnostics,
  reconnecting,
  busySystemAction,
  onReconnect,
  onToggleKeepalive,
  onRefreshDiagnostics,
  onInstallSystemFix,
  onUninstallSystemFix,
  onInstallUdev,
  onCopy,
  t,
}) => {
  const connected = deviceStatus?.connected ?? false;
  const kaEnabled = keepaliveStatus?.enabled ?? false;
  const kaState = keepaliveStatus?.state ?? "stopped";

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{t("dev_title")}</h2>
        <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
          {t("dev_subtitle")}
        </p>
      </div>

      {/* Hardware Connection + udev Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Connection Status Card */}
        <section className="surface-card flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Usb className="h-4 w-4" style={{ color: "var(--accent)" }} />
              {t("dev_conn_card")}
            </div>
            <button
              onClick={onReconnect}
              disabled={reconnecting}
              className="ghost-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reconnecting ? "animate-spin" : ""}`} />
              {t("dev_rescan")}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {connected ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            ) : (
              <XCircle className="h-5 w-5 text-rose-400" />
            )}
            <span
              className={`text-sm font-semibold ${
                connected ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {deviceStatus?.connection_summary ?? t("status_disconnected")}
            </span>
          </div>

          <div className="surface-elevated space-y-1.5 p-3 font-mono text-[11px]">
            <div className="flex justify-between">
              <span style={{ color: "var(--text-muted)" }}>VID / PID</span>
              <span>
                0x0c45 / {connected ? deviceStatus?.pid_hex : "----"}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: "var(--text-muted)" }}>USB Cable</span>
              <span className={deviceStatus?.wired ? "text-emerald-400" : "text-slate-500"}>
                {deviceStatus?.wired_path ?? "Not connected"}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: "var(--text-muted)" }}>2.4GHz Dongle</span>
              <span className={deviceStatus?.wireless ? "text-emerald-400" : "text-slate-500"}>
                {deviceStatus?.wireless_path ?? "Not connected"}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: "var(--text-muted)" }}>TFT Channel (0xFF68)</span>
              <span
                className={
                  deviceStatus?.display_available ? "text-emerald-400" : "text-amber-400"
                }
              >
                {deviceStatus?.disp_path ?? "Unavailable"}
              </span>
            </div>
          </div>

          {!connected && deviceStatus?.last_error && (
            <p className="text-xs text-amber-400">{deviceStatus.last_error}</p>
          )}
        </section>

        {/* udev Permissions Card */}
        <section className="surface-card flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{t("dev_udev_card")}</h3>
            {diagnostics && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  diagnostics.udev_permissions_installed
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                {diagnostics.udev_permissions_installed ? "Installed" : "Not Installed"}
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {t("dev_udev_desc")}
          </p>
          <pre
            className="surface-elevated overflow-x-auto p-3 font-mono text-[10px] leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            {UDEV_CMD}
          </pre>
          <div className="mt-auto flex flex-wrap gap-2">
            <button
              onClick={onInstallUdev}
              disabled={busySystemAction}
              className="accent-btn flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {t("btn_install_udev")}
            </button>
            <button
              onClick={() => onCopy(UDEV_CMD)}
              className="ghost-btn flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              {t("btn_copy_cmd")}
            </button>
          </div>
        </section>
      </div>

      {/* Main Feature: AK820 Pro 2.4GHz Dongle Keepalive Fix (by druby-luke) */}
      <section
        className="surface-card flex flex-col gap-4 p-5"
        style={{ borderColor: "color-mix(in srgb, var(--accent) 35%, var(--border-subtle))" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "color-mix(in srgb, var(--accent) 16%, transparent)",
                color: "var(--accent)",
              }}
            >
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">{t("dongle_fix_title")}</h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {t("dongle_fix_why")}
              </p>
            </div>
          </div>

          <button
            onClick={() => openUrl("https://github.com/druby-luke/ak820-dongle-linux-fix")}
            className="ghost-btn flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            druby-luke/ak820-dongle-linux-fix
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Mode 1: In-app Rust Keepalive */}
          <div className="surface-elevated flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                {kaState === "active" ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                ) : kaState === "permission_denied" ? (
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                ) : (
                  <ShieldOff className="h-4 w-4 text-slate-400" />
                )}
                {t("dongle_inapp_title")}
              </div>

              <label className="relative inline-flex cursor-pointer items-center">
                <input
                  type="checkbox"
                  checked={kaEnabled}
                  onChange={(e) => onToggleKeepalive(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="h-5 w-10 rounded-full bg-slate-700 transition-colors peer-checked:bg-emerald-500 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {keepaliveStatus?.detail ?? "Idle"}
            </p>

            <div className="rounded-lg p-2.5 font-mono text-[11px]" style={{ backgroundColor: "var(--bg-card)" }}>
              <div className="flex justify-between">
                <span style={{ color: "var(--text-muted)" }}>Held Vendor Nodes</span>
                <span className="text-emerald-400">
                  {keepaliveStatus?.held_nodes.length
                    ? keepaliveStatus.held_nodes.join(", ")
                    : "None"}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span style={{ color: "var(--text-muted)" }}>Reports Drained</span>
                <span>{keepaliveStatus?.packets_drained ?? 0}</span>
              </div>
              {keepaliveStatus?.last_report_hex && (
                <div className="mt-1 flex justify-between gap-2">
                  <span style={{ color: "var(--text-muted)" }}>
                    Last ({keepaliveStatus.last_report_time})
                  </span>
                  <span className="truncate text-sky-400">
                    {keepaliveStatus.last_report_hex}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Mode 2: Systemd + udev Service */}
          <div className="surface-elevated flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">{t("dongle_system_title")}</span>
              {diagnostics && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    diagnostics.systemd_fix_installed
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-slate-500/20 text-slate-400"
                  }`}
                >
                  {diagnostics.systemd_fix_installed ? "Installed" : "Not Installed"}
                </span>
              )}
            </div>

            <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {t("dongle_system_desc")}
            </p>

            <div className="mt-auto flex flex-wrap gap-2">
              <button
                onClick={onInstallSystemFix}
                disabled={busySystemAction}
                className="accent-btn flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {t("btn_install_sysfix")}
              </button>

              {diagnostics?.systemd_fix_installed && (
                <button
                  onClick={onUninstallSystemFix}
                  disabled={busySystemAction}
                  className="ghost-btn flex items-center gap-1.5 px-3.5 py-2 text-xs text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("btn_uninstall_sysfix")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Hardware & Descriptor Diagnostics (matches diagnose.sh) */}
        <div className="surface-elevated flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Cpu className="h-4 w-4" style={{ color: "var(--accent)" }} />
              {t("dongle_diag_title")}
            </div>
            <div className="flex items-center gap-2">
              {diagnostics && (
                <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Kernel {diagnostics.kernel}
                  {diagnostics.kernel_quirk_active ? " • HID_QUIRK_ALWAYS_POLL active" : ""}
                </span>
              )}
              <button
                onClick={onRefreshDiagnostics}
                className="ghost-btn flex items-center gap-1.5 px-2.5 py-1 text-xs"
              >
                <RefreshCw className="h-3 w-3" />
                {t("btn_run_diag")}
              </button>
            </div>
          </div>

          {!diagnostics || diagnostics.devices.length === 0 ? (
            <div className="rounded-lg p-3 text-xs" style={{ backgroundColor: "var(--bg-card)", color: "var(--text-muted)" }}>
              No SONiX (0c45) USB devices currently detected in /sys/bus/usb/devices.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {diagnostics.devices.map((dev) => (
                <div
                  key={dev.usb_id}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: dev.is_target_dongle
                      ? "rgba(52, 211, 153, 0.35)"
                      : "var(--border-subtle)",
                  }}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                    <span className="font-semibold">
                      USB {dev.usb_id}: {dev.vid}:{dev.pid} &quot;{dev.product}&quot; (bcd {dev.bcd_device})
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        dev.is_target_dongle
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-slate-700/60 text-slate-300"
                      }`}
                    >
                      target check: {dev.target_check_reason}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead>
                        <tr style={{ color: "var(--text-muted)" }}>
                          <th className="py-1 pr-3">Interface</th>
                          <th className="py-1 pr-3">Node</th>
                          <th className="py-1 pr-3">Descriptor (5B)</th>
                          <th className="py-1 pr-3">Readable</th>
                          <th className="py-1">Systemd Keepalive</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dev.interfaces.map((iface) => (
                          <tr
                            key={iface.interface_id}
                            className="border-t"
                            style={{ borderColor: "var(--border-subtle)" }}
                          >
                            <td className="py-1.5 pr-3">{iface.interface_id}</td>
                            <td className="py-1.5 pr-3">{iface.hidraw_node ?? "—"}</td>
                            <td className="py-1.5 pr-3">
                              <span
                                className={
                                  iface.is_vendor_target
                                    ? "font-semibold text-sky-400"
                                    : ""
                                }
                              >
                                {iface.descriptor_hex}
                              </span>
                              {iface.is_vendor_target && (
                                <span className="ml-1.5 rounded bg-sky-500/15 px-1 text-[9px] text-sky-300">
                                  VENDOR
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 pr-3">
                              <span
                                className={
                                  iface.user_readable ? "text-emerald-400" : "text-amber-400"
                                }
                              >
                                {iface.user_readable ? "yes" : "no"}
                              </span>
                            </td>
                            <td className="py-1.5">
                              <span
                                className={
                                  iface.systemd_keepalive_state === "active"
                                    ? "text-emerald-400"
                                    : "text-slate-400"
                                }
                              >
                                {iface.systemd_keepalive_state}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alternative Kernel Quirk */}
        <div className="surface-elevated p-4">
          <div className="text-xs font-bold">{t("dongle_quirk_title")}</div>
          <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            {t("dongle_quirk_desc")}
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-3">
            {[
              { label: "GRUB_CMDLINE_LINUX", cmd: KERNEL_QUIRK_GRUB },
              { label: "Fedora (grubby)", cmd: KERNEL_QUIRK_FEDORA },
              { label: "Bazzite / Atomic", cmd: KERNEL_QUIRK_ATOMIC },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 rounded-lg p-2.5"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}>
                    {item.label}
                  </div>
                  <div className="truncate font-mono text-[10px]" style={{ color: "var(--accent)" }}>
                    {item.cmd}
                  </div>
                </div>
                <button
                  onClick={() => onCopy(item.cmd)}
                  className="ghost-btn shrink-0 p-1.5"
                  title={t("btn_copy_cmd")}
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
