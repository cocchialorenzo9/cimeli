import { createStabilizer } from './stabilizer';
import { readFrame } from './resolve';
import sets from './jaSets.json';

const r = (t: string) => readFrame(t, sets);

describe('stabilizer', () => {
  it('shows nothing until the same number/total is seen enough times', () => {
    const s = createStabilizer();
    expect(s.push(r('031/106'), 0)).toBeNull();
    expect(s.push(r('031/106'), 100)).toBeNull();
    expect(s.push(r('031/106'), 200)?.number).toBe('31');
  });
  it('resolves the set from the frames that did read it, even if most did not', () => {
    const s = createStabilizer();
    let out = null;
    for (const t of ['031/106', '031/106', 'sv8 031/106', '031/106', 'SVB 031/106']) out = s.push(r(t), 0);
    expect(out).toMatchObject({ number: '31', total: '106', setId: 'SV8' });
  });
  it('ignores a one-off misread of the number', () => {
    const s = createStabilizer();
    for (let i = 0; i < 3; i++) s.push(r('sv8 031/106'), i);
    expect(s.push(r('sv8 081/106'), 10)?.number).toBe('31');
  });
  it('holds the last reading when frames find nothing, then clears it', () => {
    const s = createStabilizer({ holdMs: 3000 });
    for (let i = 0; i < 3; i++) s.push(r('006/165'), i);
    expect(s.push(null, 1000)?.number).toBe('6');
    expect(s.push(null, 4000)).toBeNull();
  });
  it('keeps the set steady once found, even when later frames lose the set code', () => {
    const s = createStabilizer();
    for (const t of ['sv8 031/106', 'sv8 031/106', 'sv8 031/106']) s.push(r(t), 0);
    let out = null;
    for (let i = 0; i < 10; i++) out = s.push(r('031/106'), 100 + i);
    expect(out?.setId).toBe('SV8');
  });
  it('does not flip the set on a couple of odd reads', () => {
    const s = createStabilizer();
    for (let i = 0; i < 4; i++) s.push(r('sv8 031/106'), i);
    s.push(r('PCG4 031/106'), 10);
    expect(s.push(r('PCG4 031/106'), 11)?.setId).toBe('SV8');
  });
  it('votes 009, 09 and 9 together', () => {
    const s = createStabilizer();
    let out = null;
    for (const t of ['SV8 009/106', 'SV8 09/106', 'SV8 9/106']) out = s.push(r(t), 0);
    expect(out).toMatchObject({ number: '9', setId: 'SV8', votes: 3 });
  });
});
