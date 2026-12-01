// @ts-check
// Shared oxfmt options. Consumers spread into `oxfmt.config.mts` and add `ignorePatterns`.
// Plain JS: Node won't strip types from files under node_modules.

/** @type {import('oxfmt').OxfmtConfig} */
export const oxfmtConfig = {
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: true,
  trailingComma: 'es5',
  bracketSpacing: true,
  bracketSameLine: true,
  arrowParens: 'avoid',
  embeddedLanguageFormatting: 'auto',
  sortPackageJson: false,
  sortImports: { newlinesBetween: false },
};

export default oxfmtConfig;
