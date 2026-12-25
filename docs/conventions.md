# Conventions

The tools, the rules lint enforces, CI and Renovate. What every lume repo follows is in
`lume-backlog`'s Engineering conventions.

| Piece | Choice |
|---|---|
| Runtime and packages | Node 26 LTS, `26.x` in `package.json`'s `engines`, which every workflow that runs Node reads through setup-node's `node-version-file`; pnpm |
| Language | TypeScript, `strict` |
| Lint and format | ESLint, with typescript-eslint, and Prettier |
| Questions at a terminal | `@inquirer/prompts` |
| Tests | Vitest, with `@oclif/test` and MSW |

## Code style

| Rule | Enforced by |
|---|---|
| A command or function reads as a recipe: the steps it takes, each a well-named function that holds the work, when that reads better than the work written out | Review |
| Prettier's defaults, with a 100-character line | Prettier |
| Imports are one block with no blank lines; `#/` across folders (Node's subpath imports, mapped in `package.json`), `./` within one | `simple-import-sort`, and `no-restricted-imports` for `../` |
| Named exports only, except where the framework needs a default: oclif's commands export `default` | `import/no-default-export`, with those exceptions |
| `type`, never `interface`; no `enum`, a union of strings instead; no `any`; no `!` | typescript-eslint; `no-restricted-syntax` for `enum` |
| A choice between several cases is a `switch` over a union, checked to be exhaustive (`default: return state satisfies never`); early returns are fine | `switch-exhaustiveness-check` |
| No deprecated APIs: a dependency bump that deprecates one we use fails lint, so the migration comes with the upgrade | `@typescript-eslint/no-deprecated` |
| `async` and `await`, never `.then` chains | `promise/prefer-await-to-then` |
| A failure is never caught only to hide it; only `LumeCommand` turns errors into what's printed | `no-empty`, and review |
| Booleans read as questions (`isSaving`, `canEdit`) | Review |
| Tests sit in `describe` blocks and use `it`, never `test` | `vitest/require-top-level-describe`, `vitest/consistent-test-it` |
| Comments only for what the code doesn't already say (see the Engineering conventions): in practice, almost none | Review |
| Code a reader follows top to bottom on first read: plain types written out, not derived; one job per file | Review |

## Rules lint enforces

- Every command extends `LumeCommand`.
- A command never calls `process.exit`, `console.*` or `fetch`, nor sets `process.exitCode`.
- Every command has a `description` and at least one example.

The first and the last are lume's own rules, in `eslint/lume-plugin.ts`; the first also checks that
`LumeCommand` is imported from `#/lume-command.js`. The second is ESLint's `no-console`,
`no-restricted-properties` and `no-restricted-globals`, on `src/commands/` only.

## CI

| Workflow | Runs on | Does |
|---|---|---|
| `check` | Every pull request, and pushes to `main` | Build, the format check, lint, the type check and the tests; then packs the tool, installs the tarball globally and runs `lume --help`. `.githooks/pre-commit` runs `pnpm check`, the same format check, lint, type check and tests, before every commit |
| `commitlint` | Every pull request | Checks its commits and its title, with `commitlint.config.mjs`; `.githooks/commit-msg` runs the same locally |
| `version` | Pull requests into an integration branch | Comments the version that merging releases |
| `release` | A pull request merged into an integration branch, or run by hand on one | Publishes `@cantilevr/lume-cli` at that version to GitHub Packages, and creates its GitHub release with `oclif.manifest.json` and `package.json` attached. Nothing reaching `main` releases |
| `renovate config` | Pull requests that change `renovate.json` | `renovate-config-validator --strict` |
| `report task status` | Pull requests opened, ready for review and closed | Moves the task (see `lume-backlog`'s Development lifecycle) |

A rebased integration branch's latest release was built from its code before the rebase, so its
head is released again by hand, as a merge would release it:
`gh workflow run release.yml -f branch=<integration branch>`. The run versions the branch's head as a
merge would (see The next version). A major needs confirming: without `-f major=true` the run fails
before publishing anything, naming the version and why. Its release notes read
`Rebuild of <branch> at <short sha> (<bump>)`. The branch must be an integration branch that exists, named
`<a>/<b>` (not `main`, a task branch `lume-<n>/...`, a Renovate branch `renovate/...`, a tag, a SHA or a
`refs/` name) whose head carries no `v*` tag yet; the run checks it, and releases the commit at its head,
before building anything. A failed run is recovered with "Re-run failed jobs", not by dispatching again:
tagging is the release's last step, so a run that failed has not tagged, and the publish skips a version
already published.

Every pull request merges only when `check`, `commitlint` and `version` pass. The workflows read
`@cantilevr` packages, such as the admin client, from GitHub Packages with `PACKAGES_READ_TOKEN`, a
classic token with `read:packages`, as lume-console does.

### The next version

oclif writes `oclif.manifest.json`: every command and its flags. Only CI writes it: oclif reads a local one
in place of `dist/commands`, so it would hide every command added since. `scripts/version.ts`, through
`.github/actions/version`, compares it and `package.json` with the files stored on the release on the
branch's own history: the nearest `v*` tag reachable from the commit being released (for the `version`
comment, from the pull request's merge commit, so it shows what the merge releases). The latest release
can come from another integration branch, so it isn't compared with; with no `v*` tag reachable, it is.
The version number is one bump above the latest release, so it stays above every existing one. The bump
is the larger of two, and at least a patch:

| Compared | Major | Minor |
|---|---|---|
| The manifest | A name removed or renamed (a command, a command's alias, a flag, a flag's alias or short form), or a flag made required (a new required flag too) | A name added |
| `@cantilevr/lume-api-admin-client` in `package.json`, when the pull request upgrades it | Its major version changed | Its minor version changed |

With no release yet, the version is 0.1.0. Arguments, flag types and defaults aren't compared: every
input is a flag.

## Renovate

Renovate reads our `@cantilevr` packages from GitHub Packages with `PACKAGES_READ_TOKEN`, an org secret
in Mend's developer portal holding a `read:packages` token, named in `renovate.json`'s `hostRules`. A
new version of one of them gets a pull request of its own as soon as it's published, outside the weekly
group of minor and patch updates; `pnpm-workspace.yaml` exempts them from pnpm's release-age wait, so
that pull request can install it.
