import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import type { FetchJson } from '../catalog/tcgdex';
import type { Identification, Match } from '../core/recognition/resolver';
import { ConfirmSheet } from './ConfirmSheet';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet (id, lang, name, cardCountOfficial, cardCountTotal) VALUES ('SV8','ja','Super Electric Breaker',106,138)");
  await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name, imageUrl) VALUES ('SV8-031','ja','SV8','031','Pikachu ex','https://img/031'), ('SV8-032','ja','SV8','032','Raichu','https://img/032')");
});

const match = (over: Partial<Match> = {}): Match => ({
  cardId: 'SV8-031', setId: 'SV8', localId: '031', name: 'Pikachu ex', imageUrl: 'https://img/031', displayLang: 'ja', enOnly: false, language: 'ja', variant: 'normal', ...over,
});
const detail = (variants: Record<string, boolean>): FetchJson => async () => ({ illustrator: 'rika', rarity: 'Rare', variants, pricing: null });
const holoOnly = detail({ normal: false, holo: true, reverse: true });
const offline: FetchJson = () => Promise.reject(new Error('offline'));
const rows = <T,>(sql: string) => db.all<T>(sql);

async function setup(identification: Identification, fetchJson: FetchJson = holoOnly) {
  const onClose = jest.fn();
  const onAdded = jest.fn();
  const user = userEvent.setup();
  await render(<ConfirmSheet db={db} identification={identification} fetchJson={fetchJson} onClose={onClose} onAdded={onAdded} />);
  return { onClose, onAdded, user };
}

describe('one identified card', () => {
  it('asks "Is this:" with the card, set and number', async () => {
    await setup({ kind: 'accepted', match: match() });
    expect(screen.getByText('Is this:')).toBeTruthy();
    expect(screen.getByText('Pikachu ex')).toBeTruthy();
    expect(await screen.findByText('Super Electric Breaker')).toBeTruthy();
    expect(screen.getByText('SV8 · 031 · JA')).toBeTruthy();
  });

  it('Add stores the prefilled variant, records history and reports "not scan next"', async () => {
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() });
    await user.press(await screen.findByRole('button', { name: 'Holo' })); // wait for the listed variants
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(false, expect.objectContaining({ cardId: expect.any(String) }), { wasOwned: expect.any(Boolean) }));
    expect(await rows('SELECT cardId, language, variant, quantity FROM OwnedCopy')).toEqual([{ cardId: 'SV8-031', language: 'ja', variant: 'holo', quantity: 1 }]);
    expect(await rows('SELECT cardId, addedToDex FROM ScanEvent')).toEqual([{ cardId: 'SV8-031', addedToDex: 1 }]);
  });

  it('with no tap on the variant, the first listed variant is used (normal is not listed here)', async () => {
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Holo' }).props.accessibilityState.selected).toBe(true));
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect((await rows<{ variant: string }>('SELECT variant FROM OwnedCopy'))[0].variant).toBe('holo');
  });

  it('a variant the user picked is never overridden by the late detail', async () => {
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() }, async () => { await new Promise((r) => setTimeout(r, 30)); return { variants: { normal: true, holo: true, reverse: true } }; });
    await user.press(screen.getByRole('button', { name: 'Reverse holo' })); // offered before the detail arrives
    await new Promise((r) => setTimeout(r, 80));
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect((await rows<{ variant: string }>('SELECT variant FROM OwnedCopy'))[0].variant).toBe('reverse');
  });

  it('Add + scan next reports scanNext', async () => {
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() });
    await user.press(screen.getByRole('button', { name: 'Add + scan next' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(true, expect.objectContaining({ cardId: 'SV8-031' }), { wasOwned: expect.any(Boolean) }));
  });

  it('tells the caller whether the card was already owned (any copy, any variant)', async () => {
    await db.run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('SV8-031','ja','holo',1,1)");
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() }, offline); // normal is chosen, the owned copy is holo
    await user.press(screen.getByRole('button', { name: 'Add + scan next' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(true, expect.anything(), { wasOwned: true }));
  });

  it('works offline: variants default to normal / holo / reverse and Add still saves', async () => {
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() }, offline);
    expect(screen.getByRole('button', { name: 'Normal' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Holo' })).toBeTruthy();
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(false, expect.objectContaining({ cardId: expect.any(String) }), { wasOwned: expect.any(Boolean) }));
    expect((await rows<{ variant: string }>('SELECT variant FROM OwnedCopy'))[0].variant).toBe('normal');
  });

  it('closing writes nothing', async () => {
    const { user, onClose } = await setup({ kind: 'accepted', match: match() });
    await user.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
    expect(await rows('SELECT * FROM OwnedCopy')).toEqual([]);
    expect(await rows('SELECT * FROM ScanEvent')).toEqual([]);
  });
});

describe('duplicates', () => {
  it('asks once, adds nothing until confirmed, then increments', async () => {
    await db.run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('SV8-031','ja','normal',1,0)");
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() }, offline);
    await user.press(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('You already have this card (1).')).toBeTruthy();
    expect(onAdded).not.toHaveBeenCalled();
    expect((await rows<{ quantity: number }>('SELECT quantity FROM OwnedCopy'))[0].quantity).toBe(1);
    await user.press(screen.getByRole('button', { name: 'Add another' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect((await rows<{ quantity: number }>('SELECT quantity FROM OwnedCopy'))[0].quantity).toBe(2);
  });

  it('"Add another" after "Add + scan next" keeps scanning', async () => {
    await db.run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('SV8-031','ja','normal',1,0)");
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() }, offline);
    await user.press(screen.getByRole('button', { name: 'Add + scan next' }));
    await user.press(await screen.findByRole('button', { name: 'Add another' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(true, expect.objectContaining({ cardId: 'SV8-031' }), { wasOwned: expect.any(Boolean) }));
  });

  it('Cancel goes back without adding; another variant is not a duplicate', async () => {
    await db.run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('SV8-031','ja','normal',1,0)");
    const { user, onAdded } = await setup({ kind: 'accepted', match: match() }, offline);
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await user.press(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/You already have/)).toBeNull();
    await user.press(screen.getByRole('button', { name: 'Holo' }));
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(await rows('SELECT variant, quantity FROM OwnedCopy ORDER BY variant')).toEqual([{ variant: 'holo', quantity: 1 }, { variant: 'normal', quantity: 1 }]);
  });
});

describe('candidates and manual search', () => {
  it('several candidates are listed; tapping one asks "Is this:"', async () => {
    const { user } = await setup({ kind: 'candidates', matches: [match(), match({ cardId: 'SV8-032', localId: '032', name: 'Raichu' })] });
    expect(screen.getByText('Which one is it?')).toBeTruthy();
    await user.press(screen.getByRole('button', { name: /Raichu/ }));
    expect(screen.getByText('Is this:')).toBeTruthy();
    expect(screen.getByText('Raichu')).toBeTruthy();
  });

  it('not identified: search by name, pick a result, add it', async () => {
    const { user, onAdded } = await setup({ kind: 'none' }, offline);
    expect(screen.getByText('Not identified')).toBeTruthy();
    await user.type(screen.getByPlaceholderText('Search by name or number'), 'raich');
    await user.press(await screen.findByRole('button', { name: /Raichu/ }));
    await user.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(false, expect.objectContaining({ cardId: expect.any(String) }), { wasOwned: expect.any(Boolean) }));
    expect((await rows<{ cardId: string; language: string }>('SELECT cardId, language FROM OwnedCopy'))).toEqual([{ cardId: 'SV8-032', language: 'ja' }]);
  });

  it('says so when a search finds nothing, and "Not this one" returns to search', async () => {
    const { user } = await setup({ kind: 'accepted', match: match() }, offline);
    await user.press(screen.getByRole('button', { name: 'Not this one' }));
    expect(screen.getByText('Not identified')).toBeTruthy();
    await user.type(screen.getByPlaceholderText('Search by name or number'), 'zzzz');
    expect(await screen.findByText('No cards found.')).toBeTruthy();
  });
});
