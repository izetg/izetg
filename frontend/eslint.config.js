// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // Prevent Fragment from receiving style props
      'react/jsx-no-useless-fragment': ['warn', { allowExpressions: true }],
      // Additional React Native specific rules
      'react-native/no-inline-styles': 'off', // We allow inline styles for prototyping
      'react-native/no-unused-styles': 'warn',
    },
  },
]);
