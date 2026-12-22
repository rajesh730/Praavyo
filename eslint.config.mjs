import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import { defineConfig, globalIgnores } from 'eslint/config';

// Next.js rules remain in the app config; packages and tooling are checked here.
export default defineConfig([
  globalIgnores(['**/node_modules/**', '**/.next/**', '.artifacts/**', 'docs/**', '**/.tools/**', '**/.jetro/**']),
  {
    ...js.configs.recommended,
    files: ['packages/**/*.{js,mjs,cjs}', 'scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.node, ...globals.browser },
    },
    plugins: { react },
    rules: {
      'react/jsx-uses-vars': 'error',
      'react/jsx-no-undef': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
  {
    files: ['packages/**/*.js'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['@/*', '**/apps/pravyo/**'], message: 'A workspace package must not depend on application internals.' }],
      }],
    },
  },
  {
    files: ['packages/core/**/*.js'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['@/*', '**/apps/pravyo/**', '@pravyo/db', '@pravyo/db/*', '@pravyo/auth', '@pravyo/auth/*', '@pravyo/platform/*', 'next', 'next/*', 'mongoose'], message: 'core contains browser-safe domain rules. Shared server I/O belongs in @pravyo/platform.' }],
      }],
    },
  },
]);
