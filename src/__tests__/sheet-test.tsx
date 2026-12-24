import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Prepara los gestos y las animaciones para las pruebas.
import 'expo-router/testing-library';
import { useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Sheet } from '@/components/sheet';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 800 },
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
};

function Example() {
  const [visible, setVisible] = useState(true);
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <Text onPress={() => setVisible(true)}>Abrir</Text>
      <Sheet visible={visible} onClose={() => setVisible(false)} closeLabel="Cerrar la hoja">
        <Text>Contenido</Text>
      </Sheet>
    </SafeAreaProvider>
  );
}

test('al tocar el fondo se cierra, y se puede abrir otra vez', async () => {
  await render(<Example />);
  expect(screen.getByText('Contenido')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar la hoja' }));
  await waitFor(() => expect(screen.queryByText('Contenido')).toBeNull());

  await fireEvent.press(screen.getByText('Abrir'));
  expect(screen.getByText('Contenido')).toBeOnTheScreen();
  await act(async () => {});
});
