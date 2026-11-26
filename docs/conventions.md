# Conventions

The tools, the rules lint enforces, and CI. What every lume repo follows is in `lume-backlog`'s
Engineering conventions.

| Piece | Choice |
|---|---|
| Runtime and packages | Node 24 LTS, pnpm |
| Language | TypeScript, `strict` |
| Lint and format | ESLint, with typescript-eslint, and Prettier |
| Tests | Vitest, with `@oclif/test` and MSW |

## Rules lint enforces

- Every command extends `LumeCommand`.
- A command never calls `process.exit`, `console.*` or `fetch`.
- Every command has a `description` and at least one example.

## CI

- Every pull request runs the format check, lint, the type check, the tests and commitlint, and
  merges only when all pass.
- oclif writes `oclif.manifest.json`: every command and its flags. CI compares it with the one stored
  on the latest GitHub release, and shows the version that follows on the pull request: a command or
  flag removed, renamed or made required is major; one added is minor (see `lume-backlog`'s
  Development lifecycle).
