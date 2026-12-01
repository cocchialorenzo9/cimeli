export type Box = { left: number; top: number; right: number; bottom: number };
export type OcrLine = { text: string; box: Box };
export type Size = { w: number; h: number };

/** Where the card sits in the preview and which part of it we read. All card-relative numbers are 0..1. */
export const CARD_RATIO = 63 / 88; // width / height of a Pokémon card
export const CARD_WIDTH_FRACTION = 0.84; // card width as a share of the view width
export const ROI = { x0: 0, x1: 0.4, y0: 0.91, y1: 1.0 }; // bottom-left strip of the card

/** The guide rectangle in view pixels, centred. */
export function guideRect(view: Size): Box {
  const w = view.w * CARD_WIDTH_FRACTION;
  const h = w / CARD_RATIO;
  const left = (view.w - w) / 2;
  const top = (view.h - h) / 2;
  return { left, top, right: left + w, bottom: top + h };
}

/** Maps view pixels to image pixels, assuming the preview fills the view with "cover" scaling. */
export function viewToImage(view: Size, image: Size) {
  const scale = Math.max(view.w / image.w, view.h / image.h);
  const offX = (image.w * scale - view.w) / 2;
  const offY = (image.h * scale - view.h) / 2;
  return {
    toImage: (b: Box): Box => ({
      left: (b.left + offX) / scale, right: (b.right + offX) / scale,
      top: (b.top + offY) / scale, bottom: (b.bottom + offY) / scale,
    }),
    toView: (b: Box): Box => ({
      left: b.left * scale - offX, right: b.right * scale - offX,
      top: b.top * scale - offY, bottom: b.bottom * scale - offY,
    }),
  };
}

/** The corner strip, in the same coordinate space as `card`. */
export function roiOf(card: Box): Box {
  const w = card.right - card.left;
  const h = card.bottom - card.top;
  return {
    left: card.left + ROI.x0 * w, right: card.left + ROI.x1 * w,
    top: card.top + ROI.y0 * h, bottom: card.top + ROI.y1 * h,
  };
}

/** Lines whose centre is inside the strip, top to bottom. */
export function linesInside(lines: OcrLine[], area: Box, pad = 0): OcrLine[] {
  return lines
    .filter((l) => {
      const cx = (l.box.left + l.box.right) / 2;
      const cy = (l.box.top + l.box.bottom) / 2;
      return cx >= area.left - pad && cx <= area.right + pad && cy >= area.top - pad && cy <= area.bottom + pad;
    })
    .sort((a, b) => a.box.top - b.box.top);
}
