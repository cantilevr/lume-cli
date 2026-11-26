# lume invite

Invites a customer's owner: creates the account and the person if they're new, turns on the products
given, and emails the owner a link that signs them in. Inviting again creates nothing new, turns on
any products given, and sends a new link that cancels the previous one, so a resend is another invite.

`POST /admin/invites`, through the admin client's `inviteOwner` (see `lume-api`'s `invite-owner.md`).

## Flags

| Flag | Sent as | Rule |
|---|---|---|
| `--email` | `person.email` | Required |
| `--owner-name` | `person.name` | Required when the person is new; ignored when they exist |
| `--language` | `person.language` | `pt` or `en`; `pt` when left out |
| `--account-name` | `account.name` | Required when the email owns no account; ignored when it does |
| `--products` | `account.products` | Product keys, with commas; none when left out |

## What it prints

```
$ lume invite --email ana@casa.pt --owner-name "Ana Ferreira" --account-name "Casa Ferreira" --products cellar,menu
Invited ana@casa.pt. Account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b (new). Products on: cellar, menu. The sign-in link was emailed.
```

`(existing)` instead of `(new)` when the email already owned the account. With `--json`, the API's
response: `{"account", "created", "products"}`.

## Refusals

| Code | Flag | Sentence |
|---|---|---|
| `email.invalid` | `--email` | Not a valid email address. |
| `identity.person.name_too_long` | `--owner-name` | Over 80 characters. |
| `identity.person.name_required` | `--owner-name` | Required, since this person is new to lume. |
| `language.invalid` | `--language` | Must be pt or en. |
| `account.name.too_long` | `--account-name` | Over 80 characters. |
| `account.name.required` | `--account-name` | Required, since this email owns no account yet. |
| `account.product.unknown` | `--products` | `<product>` isn't a product. |
| `account.invite.in_progress` | | Another invite for this email is running. Run this one again. |

## Examples

```
lume invite --email ana@casa.pt --owner-name "Ana Ferreira" --account-name "Casa Ferreira" --products cellar
lume invite --email ana@casa.pt
lume invite --email ana@casa.pt --products menu
```

The second resends the link; the third also turns on Menu.
