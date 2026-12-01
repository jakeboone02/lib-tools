# @jakeboone02/lib-tools

Shared configs, reusable CI workflows, and check scripts for [numeric-quantity](https://github.com/jakeboone02/numeric-quantity), [format-quantity](https://github.com/jakeboone02/format-quantity), and [parse-ingredient](https://github.com/jakeboone02/parse-ingredient). Not published to npm. Install from GitHub:

```sh
bun add -d github:jakeboone02/lib-tools
```

It also owns auxiliary tool deps (`@arethetypeswrong/cli`, `publint`, `pkg-pr-new`). Consumers keep `oxfmt`, `oxlint`, `tsdown`, `typescript`, and `typedoc` as their own devDependencies.

## CLI

| Command                        | Does                                                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `lib-tools check`              | `fmt`, `lint`, `tsc -p` per configured project, `build`, `test`, attw, publint, `docs`                          |
| `lib-tools check --ci`         | Same, but `fmt --check`, `lint --format=github`, no `docs`; output grouped for GitHub Actions. Implied by `$CI` |
| `lib-tools attw` / `publint`   | Run the bundled tool (`attw --pack .`)                                                                          |
| `lib-tools preview`            | `pkg-pr-new publish --packageManager=bun,npm,pnpm --bun [--template=…]`                                         |
| `lib-tools verify-release-tag` | Fails unless `$GITHUB_REF_TYPE` is `tag` and `$GITHUB_REF_NAME` is `v<version>` or `<version>`                  |

Scripts (`fmt`, `lint`, `build`, `test`, `docs`) run via `bun run`, and are skipped if the consumer doesn't define them.

Per-repo config goes in `package.json`:

```json
{
  "lib-tools": {
    "tsc": [".", "ci"],
    "previewTemplate": "./ci"
  }
}
```

| Key               | Default | Meaning                     |
| ----------------- | ------- | --------------------------- |
| `tsc`             | `["."]` | Projects passed to `tsc -p` |
| `previewTemplate` | none    | `--template` for pkg.pr.new |

## Configs

- **TypeScript**: `"extends": "@jakeboone02/lib-tools/tsconfig.base.json"`. Set `target`, `lib`, and `include` per repo.
- **oxlint**: `"extends": ["./node_modules/@jakeboone02/lib-tools/configs/oxlint.json"]`
- **oxfmt**: `oxfmt.config.mts`:
  ```ts
  import base from '@jakeboone02/lib-tools/oxfmt';
  import type { OxfmtConfig } from 'oxfmt';

  const config: OxfmtConfig = { ...base, ignorePatterns: [] };

  export default config;
  ```
- **TypeDoc plugins**: `"plugin": ["@jakeboone02/lib-tools/typedoc-plugin-ga", "@jakeboone02/lib-tools/typedoc-plugin-strip-readme-h1"]`

## Renovate preset

`default.json` is a shared Renovate preset. Each repo's `renovate.json`:

```json
{ "extends": ["github>jakeboone02/lib-tools"] }
```

It runs weekly and bumps package.json ranges. It groups non-major devDeps, the oxc tools, and GitHub Actions into one PR each, pins action digests, and refreshes the lockfile weekly, which also picks up new `lib-tools` commits. `@typescript/native-preview` updates monthly. Runtime deps on the sibling libraries get their own PRs.

## Reusable workflows

```yaml
# .github/workflows/main.yml
name: Continuous Integration
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
jobs:
  ci:
    uses: jakeboone02/lib-tools/.github/workflows/ci.yml@<sha> # main
    permissions:
      contents: read
    secrets: inherit
```

```yaml
# .github/workflows/docs.yml
name: Documentation
on:
  push:
    branches: [main]
jobs:
  docs:
    uses: jakeboone02/lib-tools/.github/workflows/docs.yml@<sha> # main
    permissions:
      contents: read
      pages: write
      id-token: write
```

```yaml
# .github/workflows/publish.yml
name: Publish to npm
on:
  release:
    types: [published]
  workflow_dispatch:
jobs:
  publish:
    uses: jakeboone02/lib-tools/.github/workflows/publish.yml@<sha> # main
    permissions:
      contents: read
      id-token: write
```

Inputs:

- `ci.yml`: `codecov` (bool, default `true`) and `preview` (bool, default `true`)
- `docs.yml`: `docs-dir` (default `docs/`)

Notes:

- npm trusted publishing (OIDC) validates the **caller's** workflow filename. Keep the caller named `publish.yml` so existing npm trusted-publisher settings still match. Both caller and callee need `id-token: write`.
- A called workflow can only narrow permissions, so the caller job must grant everything the callee uses.
