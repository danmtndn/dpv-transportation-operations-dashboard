"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./button";

/**
 * Native <dialog> opened as a modal while mounted (focus trap, Esc and
 * backdrop from the browser). It is portalled to <body> so it never inherits
 * layout or `white-space` from where it is used, such as a table cell.
 * Mark the element that should get focus first with `data-autofocus`;
 * otherwise the browser focuses the first control.
 */
export function Modal({
  title,
  titleId,
  description,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  titleId: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    return () => dialog?.close();
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? `${titleId}-description` : undefined}
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> element itself.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] ${wide ? "w-[min(36rem,calc(100vw-2rem))]" : "w-[min(30rem,calc(100vw-2rem))]"} overflow-y-auto rounded-xl border border-border bg-surface p-0 text-left text-text whitespace-normal break-words shadow-xl`}
    >
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <h2 id={titleId} className="text-lg font-semibold text-balance">
              {title}
            </h2>
            {description && (
              <div id={`${titleId}-description`} className="text-sm text-muted text-pretty">
                {description}
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            className="-mr-2 -mt-1 h-10 w-10 shrink-0 px-0"
            onClick={() => ref.current?.close()}
            aria-label="Close"
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

/** Cancel / confirm row: stacked full-width on phones, right-aligned from `sm`. */
export function ModalActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">{children}</div>;
}

/**
 * A yes/no question. Focus starts on Cancel, so pressing Enter by reflex
 * never confirms a destructive or final action.
 */
export function ConfirmDialog({
  title,
  titleId,
  description,
  details,
  confirmLabel,
  pendingLabel,
  tone = "default",
  pending,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  titleId: string;
  description: ReactNode;
  details?: { label: string; value: string }[];
  confirmLabel: string;
  pendingLabel: string;
  tone?: "default" | "danger";
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} titleId={titleId} description={description} onClose={onClose}>
      {details && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-lg bg-bg px-4 py-3 text-sm">
          {details.map((item) => (
            <div key={item.label} className="contents">
              <dt className="text-muted">{item.label}</dt>
              <dd className="font-medium">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <ModalActions>
        <Button variant="secondary" data-autofocus onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
          Cancel
        </Button>
        <Button variant={tone === "danger" ? "danger" : "primary"} disabled={pending} onClick={onConfirm}>
          {pending ? pendingLabel : confirmLabel}
        </Button>
      </ModalActions>
    </Modal>
  );
}
