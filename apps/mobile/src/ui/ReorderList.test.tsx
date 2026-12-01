import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { moveItem, ReorderList } from './ReorderList';

it('moveItem moves one item and clamps the target', () => {
  expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  expect(moveItem(['a', 'b', 'c'], 1, 9)).toEqual(['a', 'c', 'b']);
});

it('offers move up / move down to VoiceOver and reports the new order', async () => {
  const onReorder = jest.fn();
  await render(
    <ReorderList items={['ja', 'it', 'en']} onReorder={onReorder} renderRow={(l) => <Text>{l}</Text>} labels={{ grip: (l) => `Reorder ${l}`, moveUp: 'Move up', moveDown: 'Move down' }} />,
  );
  const first = screen.getByTestId('reorder-ja');
  expect(first.props.accessibilityActions).toEqual([{ name: 'moveDown', label: 'Move down' }]);
  fireEvent(first, 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  expect(onReorder).toHaveBeenLastCalledWith(['it', 'ja', 'en']);
  fireEvent(screen.getByTestId('reorder-en'), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
  expect(onReorder).toHaveBeenLastCalledWith(['ja', 'en', 'it']);
});
