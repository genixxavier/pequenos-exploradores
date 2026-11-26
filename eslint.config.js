import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

/** Reglas de capas (ARCHITECTURE §2): las dependencias solo apuntan hacia dentro. */
const forbid = (layers, extra = []) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        ...layers.map((l) => ({
          group: [`@${l}/*`, `**/${l}/**`],
          message: `Capa prohibida: esta carpeta no puede importar de ${l}/ (ver ARCHITECTURE §2).`,
        })),
        ...extra,
      ],
    },
  ],
});

const noFramework = [
  {
    group: ['react', 'react-dom', 'react-dom/*', 'react/*'],
    message: 'El dominio no depende de React.',
  },
  { group: ['phaser'], message: 'El dominio no depende de Phaser.' },
  { group: ['zustand', 'zustand/*'], message: 'El dominio no depende de Zustand.' },
];

export default defineConfig(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', 'docs', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: forbid(['ui', 'game', 'state', 'infra', 'content'], noFramework),
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: forbid(['ui', 'game', 'state', 'infra', 'content', 'domain']),
  },
  { files: ['src/content/**/*.{ts,tsx}'], rules: forbid(['ui', 'game', 'state']) },
  { files: ['src/infra/**/*.{ts,tsx}'], rules: forbid(['ui', 'game', 'state']) },
  { files: ['src/state/**/*.{ts,tsx}'], rules: forbid(['ui', 'game']) },
  // Phaser no lee el store ni la UI: se comunica por el GameBridge.
  { files: ['src/game/**/*.{ts,tsx}'], rules: forbid(['ui', 'state']) },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  { files: ['**/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  prettier,
);
