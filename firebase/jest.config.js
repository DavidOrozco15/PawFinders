// Las reglas de fotos las carga el emulador desde `firebase.json`. Ninguna prueba debe volver a cargarlas:
// mientras lo hace, el emulador se queda sin reglas y falla la prueba que esté corriendo al lado.
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/**/*-test.ts'],
  transform: { '\\.[jt]s$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
};
