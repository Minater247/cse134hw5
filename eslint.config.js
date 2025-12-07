module.exports = [
  {
    files: ["scripts/**/*.js"],
    ignores: ["**/node_modules/**"],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "module",
      globals: {
        window: "readonly",
        document: "readonly",
        console: "readonly",
        localStorage: "readonly",
        fetch: "readonly",
        CustomEvent: "readonly",
        customElements: "readonly",
        HTMLElement: "readonly"
      }
    },
    rules: {
      "no-unused-vars": ["warn", { "args": "none", "ignoreRestSiblings": true }],
      "no-undef": "error",
      "eqeqeq": "error",
      "no-console": "off",
      "no-var": "error",
      "prefer-const": ["warn", { "destructuring": "all" }]
    }
  }
];
