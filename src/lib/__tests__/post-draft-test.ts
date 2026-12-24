import { upgradeDraft, type PostDraft } from '../post-draft';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../firebase', () => ({}));
jest.mock('../session', () => ({}));
jest.mock('../posts', () => ({ createPostId: () => 'nuevo' }));

describe('borradores guardados cuando había una sola foto', () => {
  const old = (changes: object) =>
    ({ id: 'uno', name: 'Milo', ...changes }) as unknown as PostDraft;

  it('conserva la foto y la copia que ya había subido', () => {
    const photo = { path: null, uri: 'file:///milo.jpg' };
    expect(upgradeDraft(old({ photo, uploadedPhoto: 'posts/ana/uno/1.jpg' }))).toEqual({
      id: 'uno',
      name: 'Milo',
      photos: [photo],
      uploadedPhotos: ['posts/ana/uno/1.jpg'],
    });
  });

  it('sin foto queda vacío', () => {
    const photo = { path: null, uri: null };
    expect(upgradeDraft(old({ photo, uploadedPhoto: null }))).toMatchObject({
      photos: [],
      uploadedPhotos: [],
    });
  });

  it('no cambia uno nuevo', () => {
    const draft = old({ photos: [{ path: null, uri: 'a' }], uploadedPhotos: [] });
    expect(upgradeDraft(draft)).toEqual(draft);
  });
});
