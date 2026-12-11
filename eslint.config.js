import js from "@eslint/js";
import vitest from "@vitest/eslint-plugin";
import importPlugin from "eslint-plugin-import-x";
import promise from "eslint-plugin-promise";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";
import { lumePlugin } from "./eslint/lume-plugin.ts";

export default tseslint.config(
  { ignores: ["dist", "oclif.manifest.json"] },
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["*.js", "*.mjs", "bin/*.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      import: importPlugin,
      promise,
      "simple-import-sort": simpleImportSort,
    },
    rules: {
      "simple-import-sort/imports": [
        "error",
        { groups: [["^\\u0000", "^node:", "^@?\\w", "^#/", "^\\."]] },
      ],
      "simple-import-sort/exports": "error",
      "import/no-default-export": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/no-deprecated": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "promise/prefer-await-to-then": "error",
      "no-empty": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "Use a union of strings, not an enum." },
      ],
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["../*"], message: "Import across folders with #/." }] },
      ],
    },
  },
  {
    files: ["src/commands/**/*.ts"],
    plugins: { lume: lumePlugin },
    rules: {
      "import/no-default-export": "off",
      "lume/extends-lume-command": "error",
      "lume/command-has-help": "error",
      "no-console": "error",
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "A command calls the API through the admin client." },
      ],
      "no-restricted-properties": [
        "error",
        { object: "process", property: "exit", message: "Only LumeCommand sets the exit code." },
        {
          object: "process",
          property: "exitCode",
          message: "Only LumeCommand sets the exit code.",
        },
        {
          object: "globalThis",
          property: "fetch",
          message: "A command calls the API through the admin client.",
        },
      ],
    },
  },
  {
    files: ["test/**/*.ts"],
    plugins: { vitest },
    rules: {
      "vitest/consistent-test-it": ["error", { fn: "it", withinDescribe: "it" }],
      "vitest/require-top-level-describe": "error",
    },
  },
  {
    files: ["*.config.*"],
    rules: { "import/no-default-export": "off" },
  },
  {
    files: ["*.js", "bin/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
