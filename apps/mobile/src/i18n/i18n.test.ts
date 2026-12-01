import i18next from 'i18next';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import { en } from './en';
import { it as itStrings } from './it';
import { applyLanguagePreference, getLanguagePreference, resolveLanguage, setLanguagePreference } from './index';

describe('resolveLanguage', () => {
  it.each([
    ['system', 'it', 'it'],
    ['system', 'it-IT', 'it'],
    ['system', 'IT_it', 'it'],
    ['system', 'en', 'en'],
    ['system', 'fr', 'en'], // unsupported phone language falls back to English
    ['system', null, 'en'],
    ['en', 'it', 'en'], // an explicit choice beats the phone
    ['it', 'en', 'it'],
  ] as const)('%s + phone %s -> %s', (pref, device, expected) => expect(resolveLanguage(pref, device)).toBe(expected));
});

describe('language preference', () => {
  it('defaults to following the phone and applies it at startup', async () => {
    const db = memoryDb();
    await migrate(db);
    expect(await getLanguagePreference(db)).toBe('system');
    await applyLanguagePreference(db, 'it');
    expect(i18next.language).toBe('it');
    await applyLanguagePreference(db, 'de');
    expect(i18next.language).toBe('en');
  });

  it('remembers an explicit choice and switches at once', async () => {
    const db = memoryDb();
    await migrate(db);
    await setLanguagePreference(db, 'it', 'en');
    expect(i18next.language).toBe('it');
    expect(await getLanguagePreference(db)).toBe('it');
    await applyLanguagePreference(db, 'en'); // a restart: saved choice wins over the phone
    expect(i18next.language).toBe('it');
    await setLanguagePreference(db, 'system', 'en');
    expect(i18next.language).toBe('en');
  });
});

it('Italian has every English key', () => {
  const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, p + k + '.') : [p + k]));
  expect(keys(itStrings).sort()).toEqual(keys(en).sort());
});

afterAll(() => i18next.changeLanguage('en'));
