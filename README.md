# lume-cli

lume's internal command-line tool: it invites customers and turns products on, through the API's admin
endpoints, in TypeScript and oclif. What it does is in `lume-backlog` (the lume-cli document); this repo
holds its code and its own docs, under `docs/`.

## Setup

After cloning, run `git config core.hooksPath .githooks` once, so commitlint checks every commit
message, and `pnpm install`. Installing `@cantilevr/lume-cli` (`npm i -g @cantilevr/lume-cli`) needs a
token with `read:packages` for `npm.pkg.github.com` in your `.npmrc`.
