"use client";

/**
 * Opens a {@link Modal} from a button, for the dev frame page.
 *
 * @module app/dev/frame/ModalDemo
 */
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";

/**
 * A button and the modal it opens.
 *
 * @example
 * <ModalDemo />
 */
export function ModalDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="h-10 cursor-pointer rounded-key border border-ink bg-ink px-4 text-sm font-medium text-paper"
        onClick={() => setOpen(true)}
      >
        Open modal
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Verify you're human">
        <p className="t-body">Escape, the backdrop or the close button closes it.</p>
      </Modal>
    </>
  );
}
