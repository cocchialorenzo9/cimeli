import { parseCodeLine } from './parseCodeLine';

describe('parseCodeLine', () => {
  it('reads a Japanese code line on one line', () => {
    expect(parseCodeLine('SV2a 006/165')).toMatchObject({ setCode: 'SV2a', number: '006', total: '165', lang: null });
  });
  it('reads a modern Italian code line', () => {
    expect(parseCodeLine('SVI IT 001/198')).toMatchObject({ setCode: 'SVI', lang: 'IT', number: '001', total: '198' });
  });
  it('finds set code on the neighbouring line', () => {
    expect(parseCodeLine('SV2a\n006/165 R\nPLANETA Mochizuki')).toMatchObject({ setCode: 'SV2a', number: '006', total: '165' });
  });
  it('tolerates spaces around the slash', () => {
    expect(parseCodeLine('SV2a 006 / 165')).toMatchObject({ number: '006', total: '165' });
  });
  it('returns the number even when no set code is visible', () => {
    expect(parseCodeLine('006/165')).toMatchObject({ setCode: null, number: '006', total: '165' });
  });
  it('returns null when there is no number/total pair', () => {
    expect(parseCodeLine('Charizard ex HP 330')).toBeNull();
  });
});
