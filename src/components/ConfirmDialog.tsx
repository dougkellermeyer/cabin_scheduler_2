"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  keepLabel: string;
  confirmLabel: string;
  busyLabel: string;
  danger?: boolean;
  busy: boolean;
  onKeep: () => void;
  onConfirm: () => void;
  onDismiss?: () => void; // Escape key. Defaults to onKeep.
};

// The "keep" button has focus first, so pressing Enter right away is always safe.
const ConfirmDialog = ({
  title,
  children,
  keepLabel,
  confirmLabel,
  busyLabel,
  danger = false,
  busy,
  onKeep,
  onConfirm,
  onDismiss = onKeep,
}: ConfirmDialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const keep = (
    <button
      key="keep"
      className={danger ? "btn" : "btn btn--secondary"}
      type="button"
      onClick={onKeep}
      disabled={busy}
      autoFocus
    >
      {keepLabel}
    </button>
  );
  const confirm = (
    <button
      key="confirm"
      className={danger ? "btn btn--danger" : "btn"}
      type="button"
      onClick={onConfirm}
      disabled={busy}
    >
      {busy ? busyLabel : confirmLabel}
    </button>
  );

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onDismiss();
      }}
    >
      <h2 id="confirm-dialog-title">{title}</h2>
      {children}
      <div className="confirm-dialog-actions">{danger ? [keep, confirm] : [confirm, keep]}</div>
    </dialog>
  );
};

export default ConfirmDialog;
