/**
 * Seal: the one small red mark carrying the owner's initials.
 *
 * Flat `seal` fill, 2px radius, Ledger at 14px. Decorative, so hidden from
 * assistive tech (the name sits next to it). Appears once per page.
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
      style={{ width: size, height: size }}
      // `on-seal` is not a token yet: day #FBF8EF, night #16161D.
      className="inline-grid flex-none place-items-center rounded-[2px] bg-seal font-display text-[14px] font-normal leading-none text-[#FBF8EF] dark:text-[#16161D]"
    >
      {initials}
    </span>
  );
}
