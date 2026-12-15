/** Artboard widths in CSS pixels. Page height stays free to grow with content. */
export const PHONE_WIDTHS = [
  { portrait: 320, landscape: 568 },
  { portrait: 360, landscape: 800 },
  { portrait: 375, landscape: 667 },
  { portrait: 390, landscape: 844 },
  { portrait: 412, landscape: 915 },
  { portrait: 430, landscape: 932 },
] as const;

export function rotatedPhoneWidth(width: number): number | undefined {
  const phone = PHONE_WIDTHS.find(({ portrait, landscape }) => width === portrait || width === landscape);
  if (phone) return width === phone.portrait ? phone.landscape : phone.portrait;
}

type Bounds = Pick<DOMRect, 'left' | 'right'>;

/** DOM rectangles include workspace zoom, but diagnostics use page pixels. */
export function horizontalOverflow(canvas: Bounds, layer: Bounds, width: number) {
  const renderedWidth = canvas.right - canvas.left;
  if (renderedWidth <= 0 || layer.right <= layer.left) return 0;
  const distance = Math.max(canvas.left - layer.left, layer.right - canvas.right, 0);
  return Math.round(distance * width / renderedWidth);
}
