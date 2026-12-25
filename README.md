# lume-cli

lume's internal command-line tool: it invites customers and turns products on, through the API's admin
endpoints, in TypeScript and oclif. What it does is in `lume-backlog` (the lume-cli document); this repo
holds its code and its own docs, under `docs/`.

## Setup

After cloning, run `git config core.hooksPath .githooks` once, so `pnpm check` (format, lint, types and
tests) runs before every commit and commitlint checks its message, and `pnpm install`. Don't keep an
`oclif.manifest.json`: only CI writes it, and a local one hides every command added since.

The `@cantilevr` packages come from GitHub Packages: `.npmrc` names the registry, and a token with
`read:packages` goes in your own `~/.npmrc` as `//npm.pkg.github.com/:_authToken=<token>`.

Installing the tool (`npm i -g @cantilevr/lume-cli`) needs a token with `read:packages` in your
`.npmrc`:

```
@cantilevr:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=<token>
```
