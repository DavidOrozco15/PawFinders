module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/**/*-test.ts'],
  transform: { '\\.[jt]s$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
};
