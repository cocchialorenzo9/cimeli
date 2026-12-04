import { memoryDb } from '../../db/testDb';
import { migrate } from '../../db/schema';
import type { Db } from '../../db/types';
import { shouldAutoAccept } from './autoAccept';
import { chooseLang, identify } from './resolver';
import { finishToVariant, listedVariants, prefillVariant } from './variants';

let db: Db;
const set = (id: string, lang: string, official: number, abbreviation: string | null = null) =>
  db.run('INSERT INTO CatalogSet (id, lang, name, abbreviation, cardCountOfficial, cardCountTotal) VALUES (?,?,?,?,?,?)', [id, lang, id, abbreviation, official, official]);
const card = (id: string, lang: string, setId: string, localId: string, name: string, variants: object | null = null) =>
  db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name, variantsJson) VALUES (?,?,?,?,?,?)', [id, lang, setId, localId, name, variants && JSON.stringify(variants)]);

beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await set('SV2a', 'ja', 165);
  await card('SV2a-006', 'ja', 'SV2a', '006', 'リザードンex', { normal: false, holo: true, reverse: false });
  await set('SV8', 'ja', 106);
  await card('SV8-031', 'ja', 'SV8', '031', 'A');
  await set('PCG4', 'ja', 106); // same printed total as SV8
  await card('PCG4-031', 'ja', 'PCG4', '031', 'B');
  await set('sv01', 'it', 198, 'SVI'); await set('sv01', 'en', 198, 'SVI');
  await card('sv01-001', 'it', 'sv01', '001', 'Sprigatito'); await card('sv01-001', 'en', 'sv01', '001', 'Sprigatito EN');
  await set('swsh3.5', 'en', 73, 'CPA'); // English-only set
  await card('swsh3.5-1', 'en', 'swsh3.5', '1', 'Champion');
  await card('swsh3.5-TG01', 'en', 'swsh3.5', 'TG01', 'Trainer gallery');
});

describe('identify', () => {
  it.each([
    ['exact ja match by set id', { setCode: 'SV2a', lang: null, number: '006', total: '165' }, 'accepted', 'SV2a-006'],
    ['set code is case-insensitive, number padding irrelevant', { setCode: 'sv2A', lang: null, number: '6', total: '165' }, 'accepted', 'SV2a-006'],
    ['exact it match by printed abbreviation + language', { setCode: 'SVI', lang: 'IT', number: '001', total: '198' }, 'accepted', 'sv01-001'],
    ['number/total alone with a single set', { setCode: null, lang: null, number: '006', total: '165' }, 'accepted', 'SV2a-006'],
    ['local id "1" matches printed 001', { setCode: 'CPA', lang: null, number: '001', total: '73' }, 'accepted', 'swsh3.5-1'],
  ])('%s', async (_n, reading, kind, cardId) => {
    const r = await identify(db, reading);
    expect(r.kind).toBe(kind);
    if (r.kind === 'accepted') expect(r.match.cardId).toBe(cardId);
  });

  it('ambiguous: same number/total in two sets gives candidates', async () => {
    const r = await identify(db, { setCode: null, lang: null, number: '31', total: '106' });
    expect(r.kind).toBe('candidates');
    if (r.kind === 'candidates') expect(r.matches.map((m) => m.cardId)).toEqual(['PCG4-031', 'SV8-031']);
  });

  it.each([
    ['unknown set code', { setCode: 'ZZZ', lang: null, number: '1', total: '10' }],
    ['no set code and no set with that total', { setCode: null, lang: null, number: '1', total: '999' }],
    ['number not in the set', { setCode: 'SV2a', lang: null, number: '150', total: '165' }],
    ['number zero', { setCode: 'SV2a', lang: null, number: '0', total: '165' }],
    ['no code and no total', { setCode: null, lang: null, number: '6', total: null }],
  ])('no match: %s', async (_n, reading) => expect((await identify(db, reading)).kind).toBe('none'));

  it('does not treat a gallery id like TG01 as number 1', async () => {
    const r = await identify(db, { setCode: 'CPA', lang: null, number: '1', total: '73' });
    expect(r.kind === 'accepted' && r.match.cardId).toBe('swsh3.5-1');
  });

  it('EN-only set is shown from the English row with the tag', async () => {
    const r = await identify(db, { setCode: 'CPA', lang: null, number: '1', total: '73' });
    expect(r.kind === 'accepted' && r.match).toMatchObject({ displayLang: 'en', enOnly: true });
  });

  it('prefers the printed language row, falls back to preferred language, and stores the printed language', async () => {
    const it = await identify(db, { setCode: 'SVI', lang: 'IT', number: '1', total: '198' });
    expect(it.kind === 'accepted' && it.match).toMatchObject({ displayLang: 'it', language: 'it', enOnly: false, name: 'Sprigatito' });
    const en = await identify(db, { setCode: 'SVI', lang: 'EN', number: '1', total: '198' });
    expect(en.kind === 'accepted' && en.match).toMatchObject({ displayLang: 'en', language: 'en', enOnly: false });
    const none = await identify(db, { setCode: 'SVI', lang: null, number: '1', total: '198' });
    expect(none.kind === 'accepted' && none.match).toMatchObject({ displayLang: 'it', language: 'it' });
  });

  it('variant prefill uses the card’s listed variants', async () => {
    const r = await identify(db, { setCode: 'SV2a', lang: null, number: '6', total: '165' });
    expect(r.kind === 'accepted' && r.match.variant).toBe('holo'); // only holo is listed
  });

  it('caps candidates at 5', async () => {
    for (let i = 0; i < 6; i++) { await set(`X${i}`, 'ja', 50); await card(`X${i}-001`, 'ja', `X${i}`, '001', 'x'); }
    const r = await identify(db, { setCode: null, lang: null, number: '1', total: '50' });
    expect(r.kind === 'candidates' && r.matches).toHaveLength(5);
  });
});

describe('chooseLang', () => {
  it.each([
    [['ja'], null, 'ja', false],
    [['it', 'en'], null, 'it', false],
    [['en'], null, 'en', true],
    [['it', 'en'], 'en', 'en', false],
  ] as const)('%j printed=%s', (avail, printed, lang, enOnly) =>
    expect(chooseLang([...avail] as never, printed as never)).toEqual({ lang, enOnly }));
});

describe('shouldAutoAccept', () => {
  const c = (tcgdexId: string | null, confidence: number | null) => ({ tcgdexId, confidence });
  it.each([
    ['lone candidate 0.95', [c('a', 0.95)], true],
    ['lone candidate exactly 0.90 leads by 0.90', [c('a', 0.9)], true],
    ['lone candidate below 0.90', [c('a', 0.89)], false],
    ['no confidence never accepts', [c('a', null)], false],
    ['no catalogue id never accepts', [c(null, 0.99)], false],
    ['lead of exactly 0.15', [c('a', 0.95), c('b', 0.8)], true],
    ['lead below 0.15', [c('a', 0.95), c('b', 0.81)], false],
    ['unmapped runner-up is ignored', [c('a', 0.95), c(null, 0.94)], true],
    ['unmapped runner-up skipped, next mapped one counts', [c('a', 0.95), c(null, 0.94), c('b', 0.9)], false],
    ['runner-up with null confidence counts as 0', [c('a', 0.92), c('b', null)], true],
    ['empty', [], false],
  ])('%s', (_n, cands, expected) => expect(shouldAutoAccept(cands)).toBe(expected));
});

describe('variant prefill', () => {
  it.each([
    ['vendor finish listed', ['normal', 'reverse'], 'reverse holo', 'reverse'],
    ['finish not listed falls back in order', ['holo', 'reverse'], 'normal', 'holo'],
    ['normal > holo > reverse', ['reverse', 'holo', 'normal'], null, 'normal'],
    ['never first edition', ['firstEdition', 'holo'], '1st Edition', 'holo'],
    ['only first edition listed', ['firstEdition'], null, 'normal'],
    ['unknown variants default to normal', [], null, 'normal'],
    ['unknown variants still honour finish', [], 'holofoil', 'holo'],
  ] as const)('%s', (_n, listed, finish, expected) => expect(prefillVariant([...listed] as never, finish)).toBe(expected));

  it('parses TCGdex variants JSON and finish words', () => {
    expect(listedVariants('{"normal":true,"reverse":true,"holo":false,"firstEdition":false}')).toEqual(['normal', 'reverse']);
    expect(listedVariants('not json')).toEqual([]);
    expect(listedVariants(null)).toEqual([]);
    expect(finishToVariant('Reverse Holofoil')).toBe('reverse');
    expect(finishToVariant('???')).toBeNull();
  });
});
