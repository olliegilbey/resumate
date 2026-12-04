"use client";

/**
 * Modal: a card above the page, on an `ink` 40% backdrop.
 *
 * Built on the native `<dialog>` opened with `showModal()`, so the browser
 * keeps focus inside it, makes the page behind it inert, and returns focus to
 * the element that opened it when it closes. The parent owns the state:
 * Escape, a click on the backdrop and the close button all ask `onClose`, and
 * the dialog closes when `open` turns false. If the browser closes it anyway
 * (a second Escape cannot be cancelled) and the parent keeps `open` true, it
 * shows itself again. Styles live in
 * `app/styles/frame.css` (`.modal`).
 *
 * @module components/ui/Modal
 */
import { useEffect, useId, useLayoutEffect, useReducer, useRef, type ReactNode } from "react";

/**
 * Props for {@link Modal}.
 *
 * @example
 * const props: ModalProps = { open: true, onClose: () => setOpen(false), title: "Verify", children: null };
 * <Modal {...props} />
 */
export interface ModalProps {
  /** Whether the dialog is shown. */
  open: boolean;
  /** Called on Escape, on a backdrop click and from the close button. */
  onClose: () => void;
  /** Heading of the dialog; also its accessible name. */
  title: string;
  children: ReactNode;
}

/**
 * Renders a modal dialog with a title, a close button and its children.
 *
 * @example
 * const [open, setOpen] = useState(false);
 * <Button onClick={() => setOpen(true)}>Get contact card</Button>
 * <Modal open={open} onClose={() => setOpen(false)} title="Verify you're human">
 *   <Turnstile … />
 * </Modal>
 */
export function Modal({ open, onClose, title, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // A press that starts inside and ends on the backdrop (selecting text) is not a backdrop click.
  const pressedBackdrop = useRef(false);
  // Re-renders after the browser closes the dialog, so the sync below runs even if the parent changes nothing.
  const [, recheck] = useReducer((n: number) => n + 1, 0);

  // Every render, not only when `open` changes: the browser can close the dialog on its own.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  });

  // Unmounting while open: close first, so focus still returns to the opener. A layout
  // effect, because its cleanup runs before React removes the node; a passive cleanup
  // runs after, when the dialog is no longer modal and focus has already left it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape: let the parent decide, so `open` stays the one source of truth.
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // The browser closed it anyway (a second Escape is not cancelable); tell the parent.
        // `close` fires late, so skip it if the dialog has been shown again since
        // (React's strict mode closes and reopens it on mount). If the parent keeps
        // `open` true (busy, say), the re-render shows the dialog again.
        if (open && !event.currentTarget.open) {
          onClose();
          recheck();
        }
      }}
      onPointerDown={(event) => {
        // eslint-disable-next-line functional/immutable-data -- a ref is React's mutable box for values that must not re-render
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // The dialog box itself has no padding, so only the backdrop targets it.
        if (event.target === event.currentTarget && pressedBackdrop.current) onClose();
        // eslint-disable-next-line functional/immutable-data -- as above: reset the ref for the next press
        pressedBackdrop.current = false;
      }}
    >
      <div className="modal-body">
        <div className="mb-4 flex items-start gap-4">
          <h2 id={titleId} className="t-h2 flex-1">
            {title}
          </h2>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
