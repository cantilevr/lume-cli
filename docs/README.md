# lume-cli docs

What concerns only the tool. What concerns more than one repo is in `lume-backlog`; what each command
is for, and in which order they come, is in its lume-cli document.

| Doc | Holds |
|---|---|
| [Conventions](conventions.md) | The tools, the rules lint enforces, and CI |
| Patterns, under `patterns/` | How every command behaves |
| Commands, under `commands/` | What you type, the endpoint it calls, what it prints, its refusals, and examples |

## Patterns

| Pattern | Covers |
|---|---|
| [Commands](patterns/commands.md) | Names and flags, `LumeCommand`, and where each part of the code lives |
| [Configuration](patterns/configuration.md) | The key, the API's address, and the override |
| [Calling the API](patterns/calling-the-api.md) | The admin client, keys and retries |
| [Output and errors](patterns/output.md) | Tables and JSON, sentences for codes, the trace, exit codes |
| [Testing](patterns/testing.md) | Kinds of tests, faking the API, and the sentence for every code |

## Commands

| Command | Does |
|---|---|
| [`lume invite`](commands/invite.md) | Invites an owner, creating their account if it's new, and emails them a sign-in link |
| [`lume products on` and `off`](commands/products.md) | Turns products on or off for an account |
| [`lume accounts list`](commands/accounts-list.md) | Lists every account, with its owners and products |
