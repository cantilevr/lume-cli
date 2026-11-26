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

## What it prints

```
$ lume products on --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products cellar,menu
cellar on for 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b
menu on for 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b
```

The API answers with no body, so `--json` prints what was done: `[{"product": "cellar", "on": true},
{"product": "menu", "on": true}]`, with `"on": false` for `off`. The products are sent one after the
other; at the first failure it stops, after printing the lines for the ones done.

## Refusals

| Code | Flag | Sentence |
|---|---|---|
| `account.account.not_found` | `--account` | No account has that id. Check it with `lume accounts list`. |
| `account.product.unknown` | `--products` | `<product>` isn't a product. |

## Examples

```
lume products on --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products cellar,menu
lume products off --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products menu
```
