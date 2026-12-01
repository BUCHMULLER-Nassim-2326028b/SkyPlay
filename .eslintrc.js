module.exports = {
  root: true,
  extends: '@react-native',
  rules: {'react-native/no-inline-styles': 'off'},
  overrides: [
    {
      files: ['scripts/*.cjs'],
      env: {node: true},
      parserOptions: {ecmaVersion: 2022, sourceType: 'script'},
    },
  ],
};
