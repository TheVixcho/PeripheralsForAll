import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  kind: "success" | "error" | "warning" | "info";
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const palette = {
    success: {
      border: "rgba(52, 211, 153, 0.45)",
      bg: "rgba(6, 78, 59, 0.92)",
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-300" />,
    },
    error: {
      border: "rgba(251, 113, 133, 0.45)",
      bg: "rgba(136, 19, 55, 0.92)",
      icon: <XCircle className="h-4 w-4 text-rose-300" />,
    },
    warning: {
      border: "rgba(251, 191, 36, 0.45)",
      bg: "rgba(120, 53, 15, 0.92)",
      icon: <AlertTriangle className="h-4 w-4 text-amber-300" />,
    },
    info: {
      border: "rgba(56, 189, 248, 0.45)",
      bg: "rgba(12, 74, 110, 0.92)",
      icon: <Info className="h-4 w-4 text-sky-300" />,
    },
  }[toast.kind];

  return (
    <div
      className="fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm text-white shadow-2xl backdrop-blur-md"
      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
    >
      {palette.icon}
      <span className="flex-1 leading-snug">{toast.text}</span>
      <button
        onClick={onDismiss}
        className="rounded p-0.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
