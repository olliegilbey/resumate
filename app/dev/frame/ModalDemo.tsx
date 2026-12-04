"use client";

/**
 * Opens a {@link Modal} from a button, for the dev frame page.
 *
 * @module app/dev/frame/ModalDemo
 */
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";

const KEY =
  "h-10 cursor-pointer rounded-key border border-ink bg-ink px-4 text-sm font-medium text-paper";

/**
 * Two buttons and their modals. The first stays mounted and toggles `open`;
 * the second mounts the modal only while shown, so "Done" unmounts it open
 * (focus must still return to its button).
 *
 * @example
 * <ModalDemo />
 */
export function ModalDemo() {
  const [open, setOpen] = useState(false);
  const [flow, setFlow] = useState(false);
  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" className={KEY} onClick={() => setOpen(true)}>
        Open modal
      </button>
      <button type="button" className={KEY} onClick={() => setFlow(true)}>
        Open flow
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Verify you're human">
        <p className="t-body">Escape, the backdrop or the close button closes it.</p>
      </Modal>
      {flow && (
        <Modal open onClose={() => setFlow(false)} title="A flow">
          <button type="button" className={KEY} onClick={() => setFlow(false)}>
            Done
          </button>
        </Modal>
      )}
    </div>
  );
}
