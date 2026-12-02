import { render, screen, userEvent } from '@testing-library/react-native';
import i18n from '../i18n';
import type { Pocket } from '../dex/binders';
import { PocketPage, pocketWidth, POCKET_RATIO } from './PocketPage';
import { pageAt } from './ProgressHandle';

const pocket = (n: number, owned: boolean): Pocket => ({ cardId: `c${n}`, lang: 'en', localId: String(n).padStart(3, '0'), name: `Card ${n}`, imageUrl: `https://img/${n}`, quantity: owned ? 1 : 0, owned });

beforeEach(() => i18n.changeLanguage('en'));

describe('PocketPage', () => {
  it('labels owned and missing pockets in words, not only by dimming', async () => {
    await render(<PocketPage pockets={[pocket(1, true), pocket(2, false)]} width={360} onOpen={() => {}} />);
    expect(screen.getByLabelText('Card 1, number 001, owned')).toBeTruthy();
    expect(screen.getByLabelText('Card 2, number 002, missing')).toBeTruthy();
  });

  it('a missing pocket keeps its number visible; the ghost art is desaturated at 25%', async () => {
    await render(<PocketPage pockets={[pocket(7, false)]} width={360} onOpen={() => {}} />);
    expect(screen.getAllByText('007').length).toBeGreaterThan(0);
    const ghost = screen.getByTestId('ghost');
    expect(JSON.stringify(ghost.props.style)).toMatch(/"opacity":0.25/);
    expect(screen.getByTestId('desaturate').props.style).toMatchObject({ mixBlendMode: 'saturation' });
  });

  it('opens the pocket that was pressed', async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await render(<PocketPage pockets={[pocket(1, true), pocket(2, false)]} width={360} onOpen={onOpen} />);
    await user.press(screen.getByLabelText('Card 2, number 002, missing'));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ cardId: 'c2' }));
  });

  it('unused pockets on a last page are inert, except the first one in a picked binder', async () => {
    const onEmptyPress = jest.fn();
    const user = userEvent.setup();
    const { unmount } = await render(<PocketPage pockets={[pocket(1, true)]} width={360} onOpen={() => {}} />);
    expect(screen.queryByLabelText('Empty pocket. Add cards')).toBeNull();
    await unmount();
    await render(<PocketPage pockets={[pocket(1, true)]} width={360} onOpen={() => {}} onEmptyPress={onEmptyPress} />);
    expect(screen.getAllByLabelText('Empty pocket. Add cards')).toHaveLength(1);
    await user.press(screen.getByLabelText('Empty pocket. Add cards'));
    expect(onEmptyPress).toHaveBeenCalled();
  });

  it('sizes pockets by width at the card ratio', () => {
    expect(pocketWidth(360)).toBe(106); // (360 - 24 - 16) / 3 = 106.67, floored
    expect(POCKET_RATIO).toBeCloseTo(88 / 63);
    expect(pocketWidth(351)).toBeGreaterThanOrEqual(88); // 375 wide phone minus screen padding: min pocket width
  });
});

describe('pageAt (handle position to page)', () => {
  it('maps the track ends to the first and last page and the middle to the middle', () => {
    expect([22, 200 - 22].map((x) => pageAt(x, 200, 23))).toEqual([0, 22]);
    expect(pageAt(100, 200, 23)).toBe(11);
  });
  it('clamps a drag past either end', () => {
    expect([pageAt(-50, 200, 5), pageAt(900, 200, 5)]).toEqual([0, 4]);
  });
});
