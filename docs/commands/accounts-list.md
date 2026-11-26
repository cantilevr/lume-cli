# lume accounts list

Lists every account, sorted by name, with its owners' emails, its products and when it was opened.

`GET /admin/accounts`, through the admin client's `listAccounts` (see `lume-api`'s
`list-accounts.md`).

## Flags

| Flag | Rule |
|---|---|
| `--limit` | How many on the page; 50 when left out, at most 200 |
| `--after` | Continues after the cursor a previous page gave |
| `--all` | Follows the cursors to the end, 200 a page; can't be used with `--limit` or `--after` |

## What it prints

```
$ lume accounts list
ID                                    NAME           OWNERS        PRODUCTS      OPENED
0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b  Casa Ferreira  ana@casa.pt   cellar, menu  2026-12-02
More: --after eyJuYW1lIjoiQ2FzYSBGZXJyZWlyYSJ9
```

The `More:` line goes to stderr, only when there's another page. With `--json`, the page as the API
sends it, `{"items", "next"}`; with `--all`, every item in one page, with `next` null.

## Refusals

| Code | Flag | Sentence |
|---|---|---|
| `request.invalid` on `limit` | `--limit` | At most 200. |
| `request.invalid` on `after` | `--after` | Not a cursor this list gave. Start again without `--after`. |

## Examples

```
lume accounts list
lume accounts list --all --json
lume accounts list --after eyJuYW1lIjoiQ2FzYSBGZXJyZWlyYSJ9
```
