/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/android',
  setupFiles: ['<rootDir>/jest.setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
  // .ogg (nhạc/hiệu ứng) → stub số giống asset khác.
  moduleNameMapper: { '\\.ogg$': '<rootDir>/jest.assetStub.js' },
};
