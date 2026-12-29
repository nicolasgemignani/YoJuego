import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { globals: globals.node },
    rules: {
      // "next" y "_algo" se aceptan sin usar: Express reconoce el manejador de errores por sus 4 parámetros.
      'no-unused-vars': ['error', { argsIgnorePattern: '^(_|next$)' }],
    },
  },
  {
    // Este código corre en el navegador, no en Node.
    files: ['src/public/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, bootstrap: 'readonly' } },
  },
];
