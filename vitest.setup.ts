import "@testing-library/jest-dom/vitest";

/*
 * jsdom (27) ships `HTMLDialogElement` without `show`, `showModal` or `close`.
 * This stand-in does what the components rely on: `open` toggles the
 * attribute, `close()` fires `close`, and Escape on an open modal fires a
 * cancelable `cancel` and closes unless it is cancelled, as browsers do.
 * Focus trapping and the top layer are not modelled; check those in a browser.
 */
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  const modals = new Set<HTMLDialogElement>();

  HTMLDialogElement.prototype.show = function show(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };

  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
    modals.add(this);
  };

  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement, value?: string) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    modals.delete(this);
    if (value !== undefined) this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };

  Object.defineProperty(HTMLDialogElement.prototype, "open", {
    configurable: true,
    get(this: HTMLDialogElement) {
      return this.hasAttribute("open");
    },
    set(this: HTMLDialogElement, value: boolean) {
      if (value) this.setAttribute("open", "");
      else this.removeAttribute("open");
    },
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const top = [...modals].filter((dialog) => dialog.isConnected).pop();
    if (!top) return;
    const cancel = new Event("cancel", { cancelable: true });
    if (top.dispatchEvent(cancel)) top.close();
  });
}
