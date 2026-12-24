import * as ImagePicker from 'expo-image-picker';
import { deleteObject, uploadBytes } from 'firebase/storage';

import { deleteUnused, openPicker, storePhotos } from '../photos';

jest.mock('../firebase', () => ({ storage: {} }));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('firebase/storage', () => ({
  ref: (_: unknown, path: string) => path,
  uploadBytes: jest.fn(async () => {}),
  deleteObject: jest.fn(async () => {}),
}));

const upload = uploadBytes as jest.Mock;
const local = (uri: string) => ({ path: null, uri });

beforeEach(() => {
  jest.clearAllMocks();
  global.XMLHttpRequest = class {
    response = { size: 10 };
    onload = () => {};
    open() {}
    send() {
      this.onload();
    }
  } as unknown as typeof XMLHttpRequest;
});

it('sube solo las nuevas y conserva el orden', async () => {
  const saved = { path: 'posts/ana/uno/vieja.jpg', uri: null };
  const paths = await storePhotos('posts/ana/uno', [local('a'), saved, local('b')]);
  expect(paths).toHaveLength(3);
  expect(paths[1]).toBe(saved.path);
  expect(new Set(paths).size).toBe(3);
  expect(upload).toHaveBeenCalledTimes(2);
});

it('si se corta a la mitad, el siguiente intento no repite las que ya subieron', async () => {
  let uploaded: string[] = [];
  const photos = [local('a'), local('b'), local('c')];
  const send = () => storePhotos('posts/ana/uno', photos, uploaded, (paths) => (uploaded = paths));
  upload.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('sin red'));
  await expect(send()).rejects.toThrow('sin red');
  expect(uploaded).toHaveLength(1);
  const [first] = uploaded;
  const paths = await send();
  expect(paths).toHaveLength(3);
  expect(paths[0]).toBe(first);
  expect(upload).toHaveBeenCalledTimes(4);
});

it('borra solo las que ya no se usan', () => {
  deleteUnused(['a', 'b', 'c'], ['c', 'a', 'd']);
  expect((deleteObject as jest.Mock).mock.calls).toEqual([['b']]);
});

it('no recibe más fotos de las que caben, aunque el teléfono no aplique el límite', async () => {
  (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
    canceled: false,
    assets: ['a', 'b', 'c'].map((uri) => ({ uri })),
  });
  expect(await openPicker('galeria', 2)).toEqual({ uris: ['a', 'b'] });
});
