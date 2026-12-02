import { render, screen, userEvent } from '@testing-library/react-native';
import i18n from '../i18n';
import type { Binder } from '../dex/binders';
import { JoinedToast } from './JoinedToast';

const b = (id: number, name: string): Binder => ({ id, name, kind: 'picks', setId: null, lang: null, createdAt: id });

beforeEach(() => i18n.changeLanguage('en'));

describe('JoinedToast', () => {
  it('names the first binder and counts the rest', async () => {
    await render(<JoinedToast binders={[b(1, 'Gengar'), b(2, 'Arita'), b(3, '151')]} wasOwned={false} onOpen={() => {}} />);
    expect(screen.getByText('Joined: Gengar +2')).toBeTruthy();
  });

  it('says "Already in" for a card that was owned before', async () => {
    await render(<JoinedToast binders={[b(1, 'Gengar')]} wasOwned onOpen={() => {}} />);
    expect(screen.getByText('Already in: Gengar')).toBeTruthy();
  });

  it('tapping opens the first binder', async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await render(<JoinedToast binders={[b(7, 'Gengar'), b(8, 'X')]} wasOwned={false} onOpen={onOpen} />);
    await user.press(screen.getByLabelText('Open Gengar'));
    expect(onOpen).toHaveBeenCalledWith(b(7, 'Gengar'));
  });

  it('renders nothing when no binder matches', async () => {
    await render(<JoinedToast binders={[]} wasOwned={false} onOpen={() => {}} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('speaks Italian', async () => {
    await i18n.changeLanguage('it');
    await render(<JoinedToast binders={[b(1, 'Gengar')]} wasOwned={false} onOpen={() => {}} />);
    expect(screen.getByText('Aggiunta a: Gengar')).toBeTruthy();
  });
});
