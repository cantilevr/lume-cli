# Conventions

The tools, the rules lint enforces, and CI. What every lume repo follows is in `lume-backlog`'s
Engineering conventions.

| Piece | Choice |
|---|---|
| Runtime and packages | Node 24 LTS, pnpm |
| Language | TypeScript, `strict` |
| Lint and format | ESLint, with typescript-eslint, and Prettier |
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

- Every pull request runs the format check, lint, the type check, the tests and commitlint, and
  merges only when all pass.
- oclif writes `oclif.manifest.json`: every command and its flags. CI compares it with the one stored
  on the latest GitHub release, and shows the version that follows on the pull request: a command or
  flag removed, renamed or made required is major; one added is minor (see `lume-backlog`'s
  Development lifecycle).
