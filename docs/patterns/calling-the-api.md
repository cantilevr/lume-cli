# Calling the API

The tool calls the API only through `@cantilevr/lume-api-admin-client`, generated from the API's spec
(see `lume-api`'s `openapi.md`, "The clients").

- `api/client.ts` makes the client from the configuration, with the key in `Lume-Api-Key`.
- The client does the rest, with its defaults: an `Idempotency-Key` on every request that changes
  something, reused on its retries; retries on no answer, a 502, 503 or 504, `command.in_progress`
  and `account.invite.in_progress`, at most 5 attempts, and never on a 429; a 30-second timeout for
  each attempt; and every failure thrown as a `LumeApiError`.
- Running a command again is a new request, with a new key. Every command is safe to run again:
  turning a product on or off states a fact, and inviting again resends the link.
- A command that sends several requests, such as `products on` with two products, sends them one
  after the other, each with its own key, and stops at the first failure.
