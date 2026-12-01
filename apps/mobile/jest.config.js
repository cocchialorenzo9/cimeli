module.exports = {
  preset: 'jest-expo',
  // .maestro flows are YAML and never picked up; keep generated native folders out of the haste map
  testPathIgnorePatterns: ['/node_modules/', '/ios/', '/android/'],
};
