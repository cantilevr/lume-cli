# lume products on and off

Turns products on or off for an account. Turning on a product that's already on, or off one that's
already off, changes nothing and still succeeds. Turning a product on brings back the data it had
when it was last turned off.

| Command | Calls, once per product | In `lume-api` |
|---|---|---|
| `lume products on` | `PUT /admin/accounts/{accountId}/products/{product}`, through `turnProductOn` | `turn-product-on.md` |
| `lume products off` | `DELETE /admin/accounts/{accountId}/products/{product}`, through `turnProductOff` | `turn-product-off.md` |

## Flags

| Flag | Rule |
|---|---|
| `--account` | Required; the account's id |
| `--products` | Required; product keys, with commas |

Both are trimmed and checked before anything is sent, against the admin client's schema for the
endpoint: the account must be an id, and each key a product the client knows. A flag that fails, or is
left out, exits 2 with a line for each problem, and sends nothing.

## When it asks

Run with none of its flags, at a terminal and without `--json`, it asks for both, on stderr:

| Flag | Asked as |
|---|---|
| `--account` | "Account": a search over every account, loaded through `listAccounts` 200 a page to the end. Each reads as its name and its owners (`Casa Ferreira — ana@casa.pt`), and typing keeps those whose name, an owner's email or that line holds what's typed, case ignored, so Tab, which fills in the line, keeps it. It stops at its ends |
| `--products` | "Products": a multi-select of only the products that would change, with none selected, that stops at its ends and needs one. `on` offers the products the client knows (`AccountProduct`) that the account doesn't have; `off`, those it has |

Then it turns them on or off, and prints, as with flags. It sends nothing, says so on stderr and exits
0 when there's no account (`No account yet. Invite one with \`lume invite\`.`) or nothing to offer:
`<name> has every product on.` for `on`, `<name> has no product on.` for `off`. Only products this
lume-cli knows are offered, so `off` says the same for an account whose products are all newer than it.

## What it prints

```
$ lume products on --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products cellar,menu
cellar on for 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b
menu on for 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b
```

The API answers with no body, so `--json` prints what was done: `[{"product": "cellar", "on": true},
{"product": "menu", "on": true}]`, with `"on": false` for `off`. The products are sent one after the
other; at the first failure it stops, after printing the lines for the ones done. Under `--json`, a
failure prints only the problem, on stderr: running it again is safe.

## Refusals

Found by the tool, before sending, as `cli.flag.invalid` (exit 2):

| Flag | Sentence |
|---|---|
| `--account` | `--account: required` |
| `--account` | `--account: not an account id` |
| `--products` | `--products: required` |
| `--products` | `--products: a product's key can't be blank` |
| `--products` | `--products: <product> isn't a product` |

From the API (exit 1):

| Code | Flag | Sentence |
|---|---|---|
| `account.account.not_found` | `--account` | No account has that id. Check it with `lume accounts list`. |
| `account.product.invalid` | `--products` | `<product>` isn't a product |

## Examples

```
lume products on
lume products on --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products cellar,menu
lume products off
lume products off --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products menu
```

The first and third ask for the account and the products.
