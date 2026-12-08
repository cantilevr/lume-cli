# Output and errors

What a command prints when it works, when it doesn't, and the exit code that says which.

## When it works

- By default, short sentences or a table, on stdout, in English.
- With `--json`, the API's response, passed through. A command the API answers with no body prints
  what it did instead, with stable field names, such as `products on`'s `[{"product": "cellar",
  "on": true}]`.
- Anything that isn't the result, such as `Using <address>` or `More: --after <cursor>`, goes to
  stderr, so stdout stays only the result.
- Ids are printed in full, since commands take them.

## When it doesn't

- Every failure goes to stderr.
- A code becomes an English sentence that says what to do next, from one map in `output/errors.ts`.
  Each command's doc lists the codes it can meet and their sentences.
- A field error names the flag that was typed, not the API's field: `--owner-name: over 80
  characters`. A field no flag sends, which only a newer API can name, keeps the API's name.
- Every code the admin client lists has a sentence, which a test checks (see `testing.md`). Only an
  API newer than the tool can answer a code the map lacks; that one is printed as "The API refused it
  with `<code>`, which this lume-cli doesn't know. Upgrade it: `npm i -g @cantilevr/lume-cli`."; a
  field's, as `<flag>: the API refused it with ...`.
- An error from the API ends with `Trace: <Lume-Trace-Id>`, to find it in Grafana.
- With `--json`, the API's refusal goes to stderr as the client gives it: `{"status", "code",
  "params", "errors"}`. A failure the tool finds itself goes there as `{"code", "title"}`, with a
  code starting `cli.`.

```
$ lume products on --account 0193... --products cellar
No account has that id. Check it with `lume accounts list`.
Trace: 4bf92f3577b34da6a3ce929d0e0e4736
```

## Exit codes

| Code | Means |
|---|---|
| 0 | Done |
| 1 | The API refused it: any 4xx |
| 2 | The command was wrong before anything was sent: a bad flag, a missing key |
| 3 | The API couldn't be reached, or kept failing with a 5xx after the retries |
| 130 | Stopped with Ctrl-C while it asked, before anything was sent; it prints nothing |

## The tool's own codes and the client's

| Code | Exit | Sentence |
|---|---|---|
| `cli.api_key.missing` | 2 | Set LUME_API_KEY to the admin key. |
| `cli.flag.invalid` | 2 | `<flag>: <what's wrong>`, one line per problem, found before anything was sent. Under `--json`, a flag oclif refuses (unknown, or given with one it excludes) also goes out with this code and oclif's message as its title; without `--json`, oclif prints it |
| `client.api.unreachable` | 3 | Couldn't reach the API at `<address>`. Check your connection and try again. |
| `client.api.unexpected` | 3 | The API gave an answer this tool can't read. Try again; if it keeps happening, report it. |
| `server.error` | 3 | The API failed. Look the trace up in Grafana. |
| `server.unavailable` | 3 | The API is starting or stopping. Try again in a minute. |
| `auth.required` | 1 | The API refused the key. Check LUME_API_KEY. |
| `request.invalid` | 1 | Each field's sentence, one per line |
| `request.malformed`, `request.field.malformed`, `request.field.unknown`, `request.idempotency_key.missing`, `request.idempotency_key.invalid`, `command.occurred_at.invalid`, `command.id_reused` | 1 | The tool sent a request the API couldn't accept. Run it again; if it keeps happening, report it with the trace. |
| `request.route_unknown`, `request.method_not_allowed`, `request.unsupported_type` | 1 | This lume-cli doesn't match the API. Upgrade it: `npm i -g @cantilevr/lume-cli`. |
| `access.denied` | 1 | The admin key can't do that. Check LUME_API_KEY. |
| `product.off` | 1 | That account doesn't have the product on. Turn it on with `lume products on`. |
| `conflict.stale` | 1 | It changed while this ran. Run it again. |
| `command.in_progress` | 1 | The same command is still running. Wait a minute, then run it again. |
| `command.already_done` | 1 | It was done, but its answer was lost. Check with `lume accounts list`. |

A field's code is `<flag>: <what's wrong>`, the same for every command: `email.required` is
`--email: required`, `email.too_long` is `--email: over 254 characters`, `email.invalid` is `--email: not
a valid address`. Each command's doc lists the rest.
