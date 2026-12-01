# Testing

How the tool is tested. Everything runs with `pnpm check`, and every check passes before a pull
request merges.

| Kind | Checks | How |
|---|---|---|
| Command | For each command: the requests sent, what's printed, the `--json` output, the exit code, and each failure it can meet | `@oclif/test`'s `runCommand`, which captures stdout, stderr and the exit code. The API is faked with MSW: builders for answers that work, each with fixed, readable defaults, and a handler in the test for each refusal |
| Output | Sentences, fields shown as flags, the trace line | Unit tests on `output/errors.ts` |
| Completeness | Every refusal code the admin client lists, and the `client.` codes, has a sentence | One test reading the generated client's codes, so a new code fails CI when the client is upgraded |
| Lint rules | Each rule in `conventions.md` "Rules lint enforces" fails on a command that breaks it | ESLint's Node API with the repo's own config, on sample code linted as a file in `src/commands/` |

- Most tests are command tests.
- Retries and keys aren't tested here: they're the client's, tested in `lume-api`.
- Nothing runs against a real API in CI. The client's generated types catch a change of shape, and
  oasdiff in `lume-api` catches a change that would break a caller. Running against a local API, with
  `LUME_API_URL`, is for development.
- Tests sit in `describe` blocks, named after what they test, and use `it`, never `test`.
- `describe` and `it` read as a sentence, and the body has `// given`, `// when` and `// then`.

```ts
describe("lume products on", () => {
  it("exits 1 with the sentence for an account that does not exist", async () => {
    // given
    api.use(
      refuse(
        "put",
        "/admin/accounts/:accountId/products/:product",
        404,
        "account.account.not_found",
      ),
    );

    // when
    const { stderr, error } = await runCommand("products on --account 0193... --products cellar");

    // then
    expect(stderr).toContain("No account has that id.");
    expect(error?.oclif?.exit).toBe(1);
  });
});
```
