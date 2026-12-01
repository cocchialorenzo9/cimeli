import { render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

// Proves Jest + React Native Testing Library are wired up (real screens get their own tests).
function Counter() {
  const [n, setN] = useState(0);
  return (
    <Pressable onPress={() => setN(n + 1)}>
      <Text>{`taps: ${n}`}</Text>
    </Pressable>
  );
}

it('renders and handles a press', async () => {
  const user = userEvent.setup();
  await render(<Counter />);
  await user.press(screen.getByText('taps: 0'));
  expect(screen.getByText('taps: 1')).toBeTruthy();
});
