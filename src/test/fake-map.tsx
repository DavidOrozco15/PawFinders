import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';

type FakeProps = { ref?: Ref<unknown>; children?: ReactNode };

/** Movimientos que la app le pidió al mapa. */
export const animateToRegion = jest.fn();

function FakeMap({ ref, ...props }: FakeProps) {
  useImperativeHandle(ref, () => ({ animateToRegion }));
  return <View {...props} />;
}

const FakeMarker = ({ ref: _, ...props }: FakeProps) => <View testID="marcador" {...props} />;

/** Reemplaza el mapa de Google en las pruebas de pantallas. */
export const fakeMapsModule = {
  __esModule: true,
  default: FakeMap,
  Marker: FakeMarker,
  Circle: () => null,
  Polyline: () => null,
};
