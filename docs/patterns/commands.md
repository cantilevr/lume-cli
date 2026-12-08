# Commands

How a command is named, what it takes, and how its code is laid out.

## Names and flags

- The tool is `lume`. A command is the thing it acts on, then the action: `lume products on`,
  `lume accounts list`. `lume invite` stands alone, as the one command that creates an account and a
  person.
- Every input is a flag; there are no positional arguments.
- A command run with none of its flags, at a terminal and without `--json`, asks for each one, as its
  doc says. Otherwise it never asks, and a missing flag is refused as usual.
- A flag says what it names: `--owner-name` and `--account-name`, never a bare `--name`.
- A list is one flag with commas, the same everywhere: `--products cellar,menu`.
- An account is named by its id, `--account <uuid>`. `lume invite` and `lume accounts list` print it.
- A default is the API's default: `--language` is `pt` when left out.
- Every command takes `--json` and `--help`, and its help has at least one example.

## The code

```
src/
  commands/                 one file per command, where oclif finds them
    invite.ts
    products/on.ts
    products/off.ts
    accounts/list.ts
  lume-command.ts           LumeCommand, the base every command extends
  invite/
    request.ts              the invite's request, from its flags or its answers; the flags checked against the client's schema, before anything is sent
    questions.ts            what `lume invite` asks
  products/
    flags.ts                `--account` and `--products`, shared by `on` and `off`
    request.ts              the flags checked against the client's schema, before anything is sent
    questions.ts            what `on` and `off` ask; the products' multi-select, which `lume invite` asks too
  accounts/
    flags.ts                `--limit`, `--after` and `--all`
    request.ts              `--limit` checked against the client's schema, before anything is sent
    page.ts                 a page's items and next, and every page under `--all`
    table.ts                an account as a row of the table
  api/
    config.ts               LUME_API_KEY, LUME_API_URL, the production address
    client.ts               the admin client, made from the config
  output/
    table.ts                the tables
    failure.ts              Failure: a code, its exit code, its sentence, and the API's trace and problem
    errors.ts               code to sentence, field to flag, and the exit code for each failure
```

```mermaid
classDiagram
  class Command {
    <<oclif>>
    +init()
    +catch(error)
    +run()
  }
  class LumeCommand {
    <<abstract>>
    +enableJsonFlag$ true
    #AdminClient api
    +init()
    #isAsking() boolean
    +catch(error)
  }
  class ProductsOn {
    +description$
    +examples$
    +flags$
    +run() List~ProductResult~
  }
  Command <|-- LumeCommand
  LumeCommand <|-- ProductsOn
  LumeCommand ..> AdminClient
  LumeCommand ..> Failure
```

- `LumeCommand.init` reads the configuration and says which address it's calling when it isn't
  production. `this.api` is the client, made from it on first use.
- `LumeCommand.isAsking()` says whether a command asks: none of its flags, stdin and stderr both a
  terminal, and no `--json`. The questions are written to stderr, so stdout stays only the result.
- `LumeCommand.catch` turns a `Failure` or the client's `LumeApiError` into its sentence or problem
  JSON on stderr, the trace line, and its exit code (see `output.md`); Ctrl-C while asking exits 130.
  Anything else is oclif's to print.
- `--json` is oclif's own flag. `run` returns the command's result, which oclif prints under `--json`;
  otherwise the command prints its human form.
- A command holds its flags, its examples, its calls and how its success reads. It never catches an
  error, sets an exit code, or writes to stdout or stderr except through `this.log`, and
  `this.logToStderr` for what isn't the result.

```ts
export default class ProductsOn extends LumeCommand {
  static description = "Turn products on for an account";
  static examples = [
    "<%= config.bin %> products on",
    "<%= config.bin %> products on --account 0193... --products cellar,menu",
  ];
  static flags = productsFlags;

  async run(): Promise<ProductResult[]> {
    const { flags } = await this.parse(ProductsOn);
    const asked: Asked = this.isAsking()
      ? await askForProducts(this.api, "on")
      : { kind: "picked", request: productsFrom(flags, schemas.TurnProductOnParams) };
    if (asked.kind === "nothing") {
      this.logToStderr(asked.sentence);
      return [];
    }
    const { account, products } = asked.request;
    const done: ProductResult[] = [];
    for (const product of products) {
      await this.api.turnProductOn(account, product);
      this.log(`${product} on for ${account}`);
      done.push({ product, on: true });
    }
    return done;
  }
}
```
