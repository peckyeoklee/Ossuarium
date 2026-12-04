import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "coverage/**", "evals/**/out/**", ".demo-build/**", ".vercel/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
    // Registered so `react-hooks/*` disable comments resolve; its rules are opt-in per app.
    plugins: { "react-hooks": reactHooks },
    rules: {
      // A leading underscore marks an argument or variable as deliberately unused.
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
    },
  },
  {
    // The proxy rejects keys containing control characters on purpose.
    files: ["server/**/*.ts"],
    rules: { "no-control-regex": "off" },
  },
  {
    files: ["scripts/**/*.mjs", "mcp/**/*.ts", "*.config.{js,ts}"],
    languageOptions: { globals: { ...globals.node } },
  },
);
