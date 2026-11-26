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
  characters`.
- A code the map doesn't have yet is printed with the API's `title`.
- An error from the API ends with `Trace: <Lume-Trace-Id>`, to find it in Grafana.
- With `--json`, the API's problem response goes to stderr as it came. A failure the tool finds itself
  takes the same shape, `{"code", "title"}`, with a code starting `cli.`.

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

## The tool's own codes and the client's

| Code | Exit | Sentence |
|---|---|---|
| `cli.api_key.missing` | 2 | Set LUME_API_KEY to the admin key. |
| `client.api.unreachable` | 3 | Couldn't reach the API at `<address>`. Check your connection and try again. |
| `server.error` | 3 | The API failed. Look the trace up in Grafana. |
| `server.unavailable` | 3 | The API is starting or stopping. Try again in a minute. |
| `auth.required` | 1 | The API refused the key. Check LUME_API_KEY. |
| `request.invalid` | 1 | Each field's sentence, one per line |
