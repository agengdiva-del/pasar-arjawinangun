import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: ["dist/**/*", "build/**/*", "node_modules/**/*", "backend/**/*", "frontend/**/*"],
  },
  firebaseRulesPlugin.configs["flat/recommended"],
];
