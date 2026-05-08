"use client";
import Modal from "./Modal";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "primary";
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_STYLES = {
  danger:  "bg-error text-on-error hover:opacity-90",
  warning: "bg-amber-600 text-white hover:opacity-90",
  primary: "bg-primary text-on-primary hover:opacity-90",
};

const VARIANT_ICONS = {
  danger:  "delete_forever",
  warning: "warning",
  primary: "check_circle",
};

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  variant = "danger",
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onCancel} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className={`p-2.5 rounded-full flex-shrink-0 ${
            variant === "danger"  ? "bg-error/10 text-error" :
            variant === "warning" ? "bg-amber-100 text-amber-700" :
            "bg-primary/10 text-primary"
          }`}>
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {VARIANT_ICONS[variant]}
            </span>
          </div>
          <p className="text-body-sm text-on-surface leading-relaxed flex-1">{message}</p>
        </div>

        <div className="flex gap-3 pt-1">
          <button
            onClick={onCancel}
            className="flex-1 py-3 border border-outline-variant rounded-xl text-label-md font-semibold text-on-surface hover:bg-surface-container transition-all"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 py-3 rounded-xl text-label-md font-semibold transition-all ${VARIANT_STYLES[variant]}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
