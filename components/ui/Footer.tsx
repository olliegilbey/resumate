/**
 * Footer with the UK Companies Act disclosure line.
 *
 * One line of small `ink-3` text: the registered company name, jurisdiction,
 * number and office. {@link Page} renders it in the last card of every page,
 * so the lines pass in front of its foot.
 *
 * @example
 * ```tsx
 * <Card width={470} at={0.16} ink={3} over={4}>
 *   <Footer />
 * </Card>
 * ```
 *
 * @module components/ui/Footer
 */
export function Footer() {
  return (
    <footer className="text-[11.5px] leading-normal text-ink-3">
      OLLIE.GG LTD &middot; Registered in England &amp; Wales &middot; Company No. 17374210 &middot;
      Registered office: 71-75 Shelton Street, Covent Garden, London, WC2H 9JQ
    </footer>
  );
}
