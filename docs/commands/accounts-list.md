# lume accounts list

Lists every account, sorted by name, with its owners' emails, its products and when it was opened.

`GET /admin/accounts`, through the admin client's `listAccounts` (see `lume-api`'s
`list-accounts.md`).

## Flags

| Flag | Rule |
|---|---|
| `--limit` | How many on the page, from 1 to 200; 50 when left out |
| `--after` | Continues after the cursor a previous page gave |
| `--all` | Follows the cursors to the end, 200 a page; can't be used with `--limit` or `--after` |

`--limit` is checked before anything is sent, against the admin client's schema for the endpoint.

## What it prints

```
$ lume accounts list
ID                                    NAME           OWNERS        PRODUCTS      OPENED
0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b  Casa Ferreira  ana@casa.pt   cellar, menu  2026-12-02
More: --after eyJuYW1lIjoiQ2FzYSBGZXJyZWlyYSJ9
```

Several owners or products are joined with `, `; an account with no products has a blank cell. OPENED
is `openedAt`'s date in UTC. With no accounts, only the header prints.

The `More:` line goes to stderr, only when there's another page. With `--json`, the page's `{"items",
"next"}`, as the API sends them, and no `More:` line; with `--all`, every item in one page, with `next`
null. `--all` stops at the first page that fails, printing nothing to stdout.

## Refusals

Found by the tool, before sending, as `cli.flag.invalid` (exit 2):

| Flag | Sentence |
|---|---|
| `--limit` | `--limit: from 1 to 200` |
| `--all` with `--limit` or `--after` | oclif's own, such as `--limit=5 cannot also be provided when using --all` |

From the API (exit 1):

| Code | Flag | Sentence |
|---|---|---|
| `paging.limit.invalid` | `--limit` | `--limit: from <min> to <max>` |
| `paging.cursor.invalid` | `--after` | ``--after: not a cursor this list gave. Start again without `--after`.`` |

## Examples

```
lume accounts list
lume accounts list --all --json
lume accounts list --after eyJuYW1lIjoiQ2FzYSBGZXJyZWlyYSJ9
```
