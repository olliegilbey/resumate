import { StrictMode, useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Modal } from "../ui/Modal";

describe("Modal", () => {
  it("shows a modal dialog named by its title when open", () => {
    render(
      <Modal open onClose={() => {}} title="Verify you're human">
        <p>Body</p>
      </Modal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Verify you're human" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveTextContent("Body");
  });

  it("is closed when not open", () => {
    render(
      <Modal open={false} onClose={() => {}} title="Hidden">
        <p>Body</p>
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("calls onClose on Escape", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Esc">
        <button type="button">Inside</button>
      </Modal>,
    );
    screen.getByRole("button", { name: "Inside" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose on a backdrop click, not on a click inside", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Backdrop">
        <p>Body</p>
      </Modal>,
    );
    const dialog = screen.getByRole("dialog");
    fireEvent.pointerDown(screen.getByText("Body"));
    fireEvent.click(screen.getByText("Body"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not close when a press starts inside and ends on the backdrop", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Drag">
        <p>Body</p>
      </Modal>,
    );
    fireEvent.pointerDown(screen.getByText("Body"));
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("calls onClose from its close button", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Button">
        <p>Body</p>
      </Modal>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the dialog when open turns false, without calling onClose", async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open onClose={onClose} title="Toggle">
        <p>Body</p>
      </Modal>,
    );
    rerender(
      <Modal open={false} onClose={onClose} title="Toggle">
        <p>Body</p>
      </Modal>,
    );
    await flushCloseEvents();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not call onClose on mount under strict mode", async () => {
    // Strict mode closes and reopens the dialog on mount; the late `close` event must be ignored.
    const onClose = vi.fn();
    render(
      <StrictMode>
        <Modal open onClose={onClose} title="Strict">
          <p>Body</p>
        </Modal>
      </StrictMode>,
    );
    await flushCloseEvents();
    expect(screen.getByRole("dialog", { name: "Strict" })).toHaveAttribute("open");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows itself again when the browser closes it and the parent keeps it open", async () => {
    // A parent busy verifying refuses to close: `open` stays true.
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Busy">
        <p>Body</p>
      </Modal>,
    );
    const dialog = screen.getByRole("dialog");
    // A second Escape is not cancelable: the browser closes the dialog anyway.
    act(() => (dialog as HTMLDialogElement).close());
    await flushCloseEvents();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveAttribute("open");
  });

  it("stays closed when the browser closes it and the parent agrees", async () => {
    render(<Opener />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog");
    act(() => (dialog as HTMLDialogElement).close());
    await flushCloseEvents();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("returns focus to the opener when it unmounts while open", async () => {
    render(<Opener />);
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    await userEvent.click(opener);
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    // "Done" unmounts the Modal while it is still open.
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });
});

/** Let queued `close` events fire inside React's act. */
async function flushCloseEvents() {
  await act(async () => {
    await Promise.resolve();
  });
}

/** Mounts the Modal only while shown, the way a flow that finishes on its own does. */
function Opener() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setShown(true)}>
        Open
      </button>
      {shown && (
        <Modal open onClose={() => setShown(false)} title="Flow">
          <button type="button" onClick={() => setShown(false)}>
            Done
          </button>
        </Modal>
      )}
    </>
  );
}
