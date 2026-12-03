const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

module.exports = [
  ...expo,
  prettier,
  { ignores: ['dist/*', 'coverage/*', 'node_modules/*', '.expo/*'] },
  {
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: 'error',
    },
  },
  {
    // nos testes, os globais do Jest (describe, it, expect, jest...) são permitidos
    files: ['**/__tests__/**', '**/*.test.js', 'jest.setup.js'],
    languageOptions: {
      globals: {
        describe: 'readonly', it: 'readonly', test: 'readonly', expect: 'readonly',
        beforeEach: 'readonly', afterEach: 'readonly', beforeAll: 'readonly',
        afterAll: 'readonly', jest: 'readonly',
      },
    },
  },
];
