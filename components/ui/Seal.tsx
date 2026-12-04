/**
 * Seal: the one small red mark carrying the owner's initials.
 *
 * Flat `seal` fill, 2px radius, Ledger. The font is half the size (14px at
 * the default 28px, 22px at 44px, as in the reference). Decorative, so hidden
 * from assistive tech (the name sits next to it). Appears once per page.
 *
 * @param initials - One or two letters, e.g. from `initialsOf(name)`.
 * @param size - Square edge in px. Defaults to 28.
 *
 * @example
 * <Seal initials={initialsOf("Juno Halloran")} />
 * <Seal initials="JH" size={44} />
 */
export function Seal({ initials, size = 28 }: { initials: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size / 2, letterSpacing: 0 }}
      className="inline-grid flex-none place-items-center rounded-[2px] bg-seal font-display font-normal leading-none text-on-seal"
    >
      {initials}
    </span>
  );
}
