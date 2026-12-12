export type PrintMode = 'invoice' | 'receipt';

/**
 * Page rules per print job. The A4 invoice keeps a real page margin; the thermal receipt is sized to
 * a 58-80mm roll (width follows the paper chosen in the print dialog) and uses no page margin (padding lives inside the receipt).
 * No `size` is set for receipts: Chrome ignores `size: 48mm auto` (auto height is unsupported) and
 * the paper size picked in the print dialog (e.g. 48mm x 210mm) is what should apply.
 */
const PAGE_CSS: Record<PrintMode, string> = {
  invoice: '@page { size: A4 portrait; margin: 10mm; }',
  receipt: '@page { margin: 0; }',
};

export function printDocument(mode: PrintMode) {
  const html = document.documentElement;
  html.dataset.printMode = mode;

  const pageStyle = document.createElement('style');
  pageStyle.id = 'print-page-style';
  pageStyle.textContent = PAGE_CSS[mode];
  document.head.appendChild(pageStyle);

  const cleanup = () => {
    delete html.dataset.printMode;
    pageStyle.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1500);
}
