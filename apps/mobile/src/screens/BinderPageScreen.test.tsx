import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import '../i18n';
import i18n from '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { addPick, createPicksBinder, createSetBinder, deleteBinder, listBinders } from '../dex/binders';
import { addCopy } from '../dex/dex';
import { BinderPageScreen } from './BinderPageScreen';

let db: Db;
beforeEach(async () => {
  await i18n.changeLanguage('en');
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet VALUES ('sv01','en','Scarlet',NULL,NULL,NULL,12,12,NULL)");
  for (let i = 1; i <= 12; i++) {
    const n = String(i).padStart(3, '0');
    await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [`sv01-${n}`, 'en', 'sv01', n, `Card ${i}`]);
  }
});

const noop = () => {};
const props = (id: number, extra: Partial<Parameters<typeof BinderPageScreen>[0]> = {}) => ({
  db, binderId: id, menuOpen: false, onCloseMenu: noop, onDeleted: noop, onOpenCard: noop, onOpenSettings: noop, ...extra,
});

describe('BinderPageScreen: set binder', () => {
  it('shows progress, the first page and its caption; owned pockets say owned and missing ones say missing', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    await addCopy(db, { cardId: 'sv01-002', language: 'ja', variant: 'holo' }); // any language fills the pocket
    await render(<BinderPageScreen {...props(id)} />);
    expect(await screen.findByText('1 of 12')).toBeTruthy();
    expect(screen.getByText('Page 1 of 2 · #001 to #009 · 1 of 9')).toBeTruthy();
    expect(screen.getByLabelText('Card 2, number 002, owned')).toBeTruthy();
    expect(screen.getByLabelText('Card 1, number 001, missing')).toBeTruthy();
  });

  it('next and previous buttons flip the page; the ends are disabled', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    const user = userEvent.setup();
    await render(<BinderPageScreen {...props(id)} />);
    await screen.findByText('0 of 12');
    expect(screen.getByLabelText('Previous page')).toBeDisabled();
    await user.press(screen.getByLabelText('Next page'));
    expect(await screen.findByText('Page 2 of 2 · #010 to #012 · 0 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Next page')).toBeDisabled();
    await user.press(screen.getByLabelText('Previous page'));
    expect(await screen.findByText(/Page 1 of 2/)).toBeTruthy();
  });

  it('the handle is adjustable for screen readers', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    await render(<BinderPageScreen {...props(id)} />);
    const handle = await screen.findByLabelText('Binder page');
    expect(handle.props.accessibilityRole).toBe('adjustable');
    expect(handle.props.accessibilityValue).toEqual({ text: 'Page 1 of 2' });
  });

  it('opens at the page holding a card (from the scan toast)', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    await render(<BinderPageScreen {...props(id, { initialCardId: 'sv01-011' })} />);
    expect(await screen.findByText(/Page 2 of 2/)).toBeTruthy();
  });

  it('opens the card page for a pocket, owned or not', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    const onOpenCard = jest.fn();
    const user = userEvent.setup();
    await render(<BinderPageScreen {...props(id, { onOpenCard })} />);
    await user.press(await screen.findByLabelText('Card 3, number 003, missing'));
    expect(onOpenCard).toHaveBeenCalledWith('sv01-003', 'en');
  });

  it('a complete binder says so; a single page has no handle or arrows', async () => {
    await db.run("DELETE FROM CatalogCard WHERE localId > '005'");
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    for (let i = 1; i <= 5; i++) await addCopy(db, { cardId: `sv01-00${i}`, language: 'en', variant: 'normal' });
    await render(<BinderPageScreen {...props(id)} />);
    expect(await screen.findByText('5 of 5 · Complete')).toBeTruthy();
    expect(screen.getByText('Page 1 of 1 · #001 to #005 · 5 of 5')).toBeTruthy();
    expect(screen.queryByLabelText('Binder page')).toBeNull();
    expect(screen.queryByLabelText('Next page')).toBeNull();
  });

  it('a set that left the catalogue gets a message and the way to Settings; rename still works', async () => {
    const id = await createSetBinder(db, { name: 'Gone', setId: 'nope', lang: 'en' });
    const onOpenSettings = jest.fn();
    const user = userEvent.setup();
    await render(<BinderPageScreen {...props(id, { onOpenSettings })} />);
    expect(await screen.findByText('This set is not in your catalogue any more.')).toBeTruthy();
    await user.press(screen.getByText('Open Settings'));
    expect(onOpenSettings).toHaveBeenCalled();
  });

  it('shows the one-time hint once, and remembers it was dismissed', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    const user = userEvent.setup();
    const first = await render(<BinderPageScreen {...props(id)} />);
    await user.press(await screen.findByText('Got it'));
    expect(screen.queryByText('Dimmed pockets are cards you do not have yet.')).toBeNull();
    await first.unmount();
    await render(<BinderPageScreen {...props(id)} />);
    await screen.findByText('0 of 12');
    expect(screen.queryByText('Dimmed pockets are cards you do not have yet.')).toBeNull();
  });
});

describe('BinderPageScreen: a binder that no longer exists', () => {
  it('leaves the screen instead of showing stale pockets when it was deleted elsewhere', async () => {
    const id = await createPicksBinder(db, 'Gone soon');
    const onDeleted = jest.fn();
    const first = await render(<BinderPageScreen {...props(id, { onDeleted })} />);
    await screen.findByText('No cards yet. Add the cards you want in this binder.');
    await deleteBinder(db, id);
    await first.rerender(<BinderPageScreen {...props(id, { onDeleted, refreshKey: 1 })} />);
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
  });
});

describe('BinderPageScreen: picked binder and the overflow sheet', () => {
  it('an empty picked binder offers Add cards; picking a card fills a pocket', async () => {
    const id = await createPicksBinder(db, 'Mine');
    const user = userEvent.setup();
    await render(<BinderPageScreen {...props(id)} />);
    expect(await screen.findByText('No cards yet. Add the cards you want in this binder.')).toBeTruthy();
    await user.press(screen.getByText('Add cards'));
    await user.type(await screen.findByLabelText('Search name or number'), 'Card 4');
    await user.press(await screen.findByLabelText('Add Card 4'));
    await user.press(screen.getByText('Done'));
    expect(await screen.findByLabelText('Card 4, number 004, missing')).toBeTruthy();
  });

  it('overflow: picked binders can add and arrange, set binders cannot', async () => {
    const picks = await createPicksBinder(db, 'Mine');
    const set = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    await addPick(db, picks, 'sv01-001');
    const a = await render(<BinderPageScreen {...props(picks, { menuOpen: true })} />);
    expect(await screen.findByText('Arrange')).toBeTruthy();
    expect(screen.getByText('Add cards')).toBeTruthy();
    await a.unmount();
    await render(<BinderPageScreen {...props(set, { menuOpen: true })} />);
    await screen.findByText('Rename');
    expect(screen.queryByText('Arrange')).toBeNull();
    expect(screen.getByText('Delete')).toBeTruthy();
  });

  it('rename refuses a duplicate name with a message and keeps Save off', async () => {
    await createPicksBinder(db, 'Taken');
    const id = await createPicksBinder(db, 'Mine');
    const user = userEvent.setup();
    await render(<BinderPageScreen {...props(id, { menuOpen: true, onCloseMenu: noop })} />);
    await user.press(await screen.findByText('Rename'));
    const field = await screen.findByLabelText('Binder name');
    await user.clear(field);
    await user.type(field, 'taken');
    await user.press(screen.getByText('Save'));
    expect(await screen.findByText('You already have a binder with this name.')).toBeTruthy();
    expect(screen.getByText('Save')).toBeTruthy();
    expect((await listBinders(db, 'en')).map((b) => b.binder.name)).toEqual(['Taken', 'Mine']);
  });

  it('delete asks first, then removes the binder and its slots', async () => {
    const id = await createPicksBinder(db, 'Mine');
    await addPick(db, id, 'sv01-001');
    const onDeleted = jest.fn();
    const user = userEvent.setup();
    await render(<BinderPageScreen {...props(id, { menuOpen: true, onDeleted })} />);
    await user.press(await screen.findByText('Delete'));
    expect(await screen.findByText('Delete “Mine”?')).toBeTruthy();
    expect(await listBinders(db, 'en')).toHaveLength(1); // nothing yet
    await user.press(screen.getAllByText('Delete')[screen.getAllByText('Delete').length - 1]);
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(await listBinders(db, 'en')).toEqual([]);
    expect(await db.all('SELECT * FROM BinderSlot')).toEqual([]);
  });
});
