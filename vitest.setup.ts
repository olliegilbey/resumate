import "@testing-library/jest-dom/vitest";

/*
 * jsdom (27) ships `HTMLDialogElement` without `show`, `showModal` or `close`.
 * This stand-in does what the components rely on, as browsers do it:
 * - `showModal()` sets `open`, remembers the focused element and moves focus
 *   to the first focusable element inside (or the dialog).
 * - `close()` clears `open`, returns focus to the remembered element if focus
 *   was inside the dialog, and fires `close` later (browsers queue it).
 * - Escape on an open modal fires a cancelable `cancel` and closes it unless
 *   the event is cancelled.
 * The top layer and inertness of the page are not modelled; check those in a browser.
 */
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  const modals = new Set<HTMLDialogElement>();
  const openers = new WeakMap<HTMLDialogElement, Element | null>();
  const FOCUSABLE = "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])";

  HTMLDialogElement.prototype.show = function show(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };

  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    openers.set(this, document.activeElement);
    this.setAttribute("open", "");
    modals.add(this);
    (this.querySelector<HTMLElement>(FOCUSABLE) ?? this).focus();
  };

  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement, value?: string) {
    if (!this.hasAttribute("open")) return;
    const focusInside = this.contains(document.activeElement);
    this.removeAttribute("open");
    modals.delete(this);
    const opener = openers.get(this);
    if (focusInside && opener instanceof HTMLElement && opener.isConnected) opener.focus();
    // Browsers set returnValue the same way; it is the dialog's own state, not shared data.
    // eslint-disable-next-line functional/immutable-data -- emulating the platform setter
    if (value !== undefined) this.returnValue = value;
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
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
