import parser from "@typescript-eslint/parser"

const sources = ["src/**/*.{ts,tsx,js,jsx}"]
const quiet = "JSXOpeningElement[name.name='QuietButton'] > JSXAttribute"

export default [
  {
    files: sources,
    languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "no-debugger": "error",
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["@fontsource*", "@fontsource*/*"], message: "Use the bundled Allo font." }],
      }],
    },
  },
  {
    files: sources,
    ignores: ["src/Buttons.tsx"],
    rules: {
      "no-restricted-syntax": ["error",
        {
          selector: "JSXOpeningElement[name.name='button']",
          message: "Use ActionButton from Buttons.tsx, or QuietButton for a secondary control. See STYLES.md.",
        },
        {
          selector: [
            quiet + "[name.name='className'][value.value=/\\b(info|primary)\\b/]",
            quiet + "[name.name='aria-label'][value.value='Map controls']",
            quiet + "[name.name='aria-current'][value.value='page']",
          ].join(", "),
          message: "Info and primary actions must use ActionButton for the shared glass border and motion.",
        },
        {
          selector: "ImportDeclaration[source.value='@paper-design/shaders-react']",
          message: "Keep the Paper shader in Buttons.tsx. Use ActionButton for animated borders.",
        },
      ],
    },
  },
]
