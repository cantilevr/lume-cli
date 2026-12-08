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

## When it asks

Run with none of its flags, at a terminal and without `--json`, it asks for each, on stderr, in this
order:

| Flag | Asked as |
|---|---|
| `--email` | "Email". Required, and checked as an address before anything is sent |
| `--owner-name` | "Owner's name (blank if they're already in lume)" |
| `--language` | A choice of `pt` and `en`, with `pt` selected, that stops at its ends |
| `--account-name` | "Account name (blank if this email already owns an account)" |
| `--products` | A multi-select of the products the admin client knows (`AccountProduct`), with none selected, that stops at its ends |

A name over 80 characters is asked again. A blank name is sent as none; when it was needed, the API
refuses it with the sentence below, as with flags.

## What it prints

```
$ lume invite --email ana@casa.pt --owner-name "Ana Ferreira" --account-name "Casa Ferreira" --products cellar,menu
Invited ana@casa.pt. Account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b (new). Products on: cellar, menu. The sign-in link was emailed.
```

`(existing)` instead of `(new)` when the email already owned the account, and `Products on: none.`
when it has none. With `--json`, the API's response: `{"account", "created", "products"}`.

## Refusals

A field's refusal is `<flag>: <sentence>`, one line per field.

The flags are checked before anything is sent, against the admin client's schema for the endpoint
(`InviteOwnerBody`), as they would be sent: every flag trimmed, each product key too, so
`--products "cellar, menu"` is accepted, and a blank name left out. A flag that fails exits 2 as
`cli.flag.invalid`, with a line for each, in the order of the flags table, and a line for each bad
product key; nothing is sent. `--email` left out is `--email: required`, and a blank `--language` is
`--language: must be pt or en`, as the API would answer.

Found by the tool, before sending, as `cli.flag.invalid` (exit 2):

| Flag | Sentence |
|---|---|
| `--email` | `--email: required` |
| `--email` | `--email: over 254 characters` |
| `--email` | `--email: not a valid address` |
| `--owner-name` | `--owner-name: over 80 characters` |
| `--language` | `--language: must be pt or en` |
| `--account-name` | `--account-name: over 80 characters` |
| `--products` | `--products: a product's key can't be blank` |
| `--products` | `--products: <product> isn't a product` |

From the API only (exit 1), since only it knows whether the person or the account is new, or whether
another invite is running:

| Code | Flag | Sentence |
|---|---|---|
| `identity.person.name.required` | `--owner-name` | required, since this person is new to lume |
| `account.name.required` | `--account-name` | required, since this email owns no account yet |
| `account.invite.in_progress` | | Another invite for this email is running. Run this one again. |

## Examples

```
lume invite
lume invite --email ana@casa.pt --owner-name "Ana Ferreira" --account-name "Casa Ferreira" --products cellar
lume invite --email ana@casa.pt
lume invite --email ana@casa.pt --products menu
```

The first asks for each flag; the third resends the link; the fourth also turns on Menu.
