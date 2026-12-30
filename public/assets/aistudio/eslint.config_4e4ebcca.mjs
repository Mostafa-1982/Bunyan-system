import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['node_modules/**', 'dist/**', '_backup_*/**'],
  },
  {
    files: ['**/firestore.rules'],
    ...firebaseRulesPlugin.configs['flat/recommended'],
  },
];
