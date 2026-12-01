import { guideRect, viewToImage, roiOf, linesInside } from './roi';

describe('roi', () => {
  it('guide is centred and card-shaped', () => {
    const g = guideRect({ w: 400, h: 800 });
    expect((g.left + g.right) / 2).toBeCloseTo(200);
    expect((g.right - g.left) / (g.bottom - g.top)).toBeCloseTo(63 / 88);
  });
  it('view<->image mapping round-trips', () => {
    const m = viewToImage({ w: 400, h: 800 }, { w: 3000, h: 4000 });
    const b = { left: 50, top: 100, right: 300, bottom: 500 };
    const r = m.toView(m.toImage(b));
    expect(r.left).toBeCloseTo(50); expect(r.bottom).toBeCloseTo(500);
  });
  it('keeps only lines in the bottom-left strip, ordered top to bottom', () => {
    const card = { left: 0, top: 0, right: 100, bottom: 140 };
    const strip = roiOf(card);
    const mk = (t: string, l: number, tp: number) => ({ text: t, box: { left: l, right: l + 20, top: tp, bottom: tp + 4 } });
    const got = linesInside([mk('code', 5, 134), mk('illus', 5, 128), mk('attack', 40, 70), mk('right', 90, 134)], strip);
    expect(got.map((l) => l.text)).toEqual(['illus', 'code']);
  });
});
