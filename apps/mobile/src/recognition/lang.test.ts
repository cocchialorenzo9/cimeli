import { detectPrintedLang } from './lang';

it.each([
  ['SVI IT 001/198', 'it'],
  ['SVI EN 001/198', 'en'],
  ['SV8 JA 031/106', 'ja'],
  ['SV8 JP 031/106', 'ja'],
  ['001/198 IT', 'it'],
  ['SV8 031/106', null],
  ['it is a card', null], // ordinary words never count
  ['WRITTEN 001/198', null],
  ['SVI IT001/198', null], // glued marker: not trusted
])('%s -> %s', (text, expected) => expect(detectPrintedLang(text)).toBe(expected));
