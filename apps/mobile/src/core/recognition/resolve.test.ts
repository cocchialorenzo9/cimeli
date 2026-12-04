import { padNumber, readFrame } from './resolve';
import sets from './jaSets.json';

describe('readFrame (real ja catalogue)', () => {
  it('exact set code', () => expect(readFrame('H\nsv8 031/106 U', sets)).toMatchObject({ setId: 'SV8', number: '31' }));
  it('misread set code still resolves among the sets with that total', () =>
    expect(readFrame('SVB 031/106', sets)?.setId).toBe('SV8'));
  it('number alone: single set with that total resolves by itself', () =>
    expect(readFrame('006/165', sets)).toMatchObject({ setId: 'SV2a', candidates: ['SV2a'] }));
  it('number alone, several sets: stays unresolved with candidates', () => {
    const r = readFrame('031/106', sets);
    expect(r?.setId).toBeNull();
    expect(r?.candidates).toEqual(expect.arrayContaining(['PCG4', 'SV8']));
  });
  it('ignores a pair whose total no set has', () => expect(readFrame('12/9999 foo 31/45', sets)?.total).not.toBe('999'));
  it('returns null with no number/total', () => expect(readFrame('Charizard ex', sets)).toBeNull());
  it('treats 009, 09 and 9 as the same card number', () => {
    for (const t of ['SV8 009/106', 'SV8 09/106', 'SV8 9/106']) expect(readFrame(t, sets)).toMatchObject({ setId: 'SV8', number: '9' });
    expect(padNumber('9', '106')).toBe('009');
  });
});
