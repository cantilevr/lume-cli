import { AccountProduct } from "@cantilevr/lume-api-admin-client";
import { checkbox, search } from "@inquirer/prompts";
import { captureOutput } from "@oclif/test";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import ProductsOff from "#/commands/products/off.js";
import ProductsOn from "#/commands/products/on.js";
import {
  account as anAccount,
  accountsPage,
  anyRequest,
  api,
  apiUrl,
  noContent,
  pages,
  received,
  refuse,
} from "./api.js";

vi.mock("@cantilevr/lume-api-admin-client", async (original) => {
  const client = await original<typeof import("@cantilevr/lume-api-admin-client")>();
  return {
    ...client,
    configure: (settings: Parameters<typeof client.configure>[0]) =>
      client.configure({ ...settings, retries: 0 }),
  };
});

vi.mock("@inquirer/prompts", () => ({ checkbox: vi.fn(), search: vi.fn() }));

const root = import.meta.dirname;
const account = "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b";
const products = `/admin/accounts/${account}/products`;
const trace = "Trace: 4bf92f3577b34da6a3ce929d0e0e4736\n";

function withoutAddress(stderr: string): string {
  return stderr.replace(`Using ${apiUrl}\n`, "");
}

function closedPrompt(): Error {
  const closed = new Error("User force closed the prompt with SIGINT");
  closed.name = "ExitPromptError";
  return closed;
}

function atTerminal(stdin: boolean, stderr = stdin) {
  Object.defineProperty(process.stdin, "isTTY", { value: stdin, configurable: true });
  Object.defineProperty(process.stderr, "isTTY", { value: stderr, configurable: true });
}

describe.each([
  {
    name: "on",
    command: ProductsOn,
    method: "put" as const,
    isOn: true,
    examples: [
      "<%= config.bin %> products on",
      `<%= config.bin %> products on --account ${account} --products cellar,menu`,
    ],
    asking: {
      offered: Object.values(AccountProduct).filter((it) => it !== "cellar" && it !== "menu"),
      nothingLeft: Object.values(AccountProduct),
      nothingLeftSentence: "Casa Ferreira has every product on.",
    },
  },
  {
    name: "off",
    command: ProductsOff,
    method: "delete" as const,
    isOn: false,
    examples: [
      "<%= config.bin %> products off",
      `<%= config.bin %> products off --account ${account} --products menu`,
    ],
    asking: {
      offered: ["menu", "cellar"] as AccountProduct[],
      nothingLeft: [] as AccountProduct[],
      nothingLeftSentence: "Casa Ferreira has no product on.",
    },
  },
])("lume products $name", ({ name, command, method, isOn, examples, asking }) => {
  function run(argv: string[]) {
    return captureOutput(() => command.run(argv, root));
  }

  beforeAll(() => {
    api.listen({ onUnhandledFrame: "error" });
  });

  beforeEach(() => {
    vi.stubEnv("LUME_API_KEY", "admin-key");
    vi.stubEnv("LUME_API_URL", apiUrl);
    received.length = 0;
    atTerminal(false);
  });

  afterEach(() => {
    api.resetHandlers();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  afterAll(() => {
    api.close();
  });

  describe("with an account and products", () => {
    it(`turns each ${name}, one after the other with the key, and prints a line for each`, async () => {
      // given
      api.use(noContent(method, `${products}/:product`));

      // when
      const { stdout, error } = await run(["--account", account, "--products", "cellar,menu"]);

      // then
      expect(error).toBeUndefined();
      expect(received.map((it) => [it.method, it.path, it.body])).toEqual([
        [method.toUpperCase(), `${products}/cellar`, null],
        [method.toUpperCase(), `${products}/menu`, null],
      ]);
      expect(received.map((it) => it.headers.get("Lume-Api-Key"))).toEqual([
        "admin-key",
        "admin-key",
      ]);
      expect(received.map((it) => it.headers.get("X-Api-Key"))).toEqual([null, null]);
      expect(stdout).toBe(`cellar ${name} for ${account}\nmenu ${name} for ${account}\n`);
    });

    it("succeeds again when run again", async () => {
      // given
      api.use(noContent(method, `${products}/:product`));
      const argv = ["--account", account, "--products", "cellar"];

      // when
      await run(argv);
      const { stdout, error } = await run(argv);

      // then
      expect(error).toBeUndefined();
      expect(stdout).toBe(`cellar ${name} for ${account}\n`);
      expect(received.map((it) => it.path)).toEqual([`${products}/cellar`, `${products}/cellar`]);
    });

    it("prints what was done with --json", async () => {
      // given
      api.use(noContent(method, `${products}/:product`));

      // when
      const { stdout } = await run(["--account", account, "--products", "cellar,menu", "--json"]);

      // then
      expect(JSON.parse(stdout)).toEqual([
        { product: "cellar", on: isOn },
        { product: "menu", on: isOn },
      ]);
    });

    it("trims the account and each product key", async () => {
      // given
      api.use(noContent(method, `${products}/:product`));

      // when
      await run(["--account", ` ${account} `, "--products", "cellar, menu"]);

      // then
      expect(received.map((it) => it.path)).toEqual([`${products}/cellar`, `${products}/menu`]);
    });

    it("shows the doc's examples in its help", () => {
      // then
      expect(command.examples).toEqual(examples);
    });
  });

  describe("refused by the API", () => {
    it("exits 1 with the sentence for an account that does not exist", async () => {
      // given
      api.use(refuse(method, `${products}/:product`, 404, "account.account.not_found"));

      // when
      const { stderr, error } = await run(["--account", account, "--products", "cellar"]);

      // then
      expect(withoutAddress(stderr)).toBe(
        `No account has that id. Check it with \`lume accounts list\`.\n${trace}`,
      );
      expect(error?.oclif?.exit).toBe(1);
    });

    it("exits 1 naming --products for a product the API doesn't know", async () => {
      // given
      api.use(
        refuse(method, `${products}/:product`, 422, "request.invalid", [
          { field: "product", code: "account.product.invalid", params: { product: "cellar" } },
        ]),
      );

      // when
      const { stderr, error } = await run(["--account", account, "--products", "cellar"]);

      // then
      expect(withoutAddress(stderr)).toBe(`--products: cellar isn't a product\n${trace}`);
      expect(error?.oclif?.exit).toBe(1);
    });

    it("stops at the first failure, after printing the lines for the ones done", async () => {
      // given
      api.use(
        refuse(method, `${products}/menu`, 409, "command.in_progress"),
        noContent(method, `${products}/:product`),
      );

      // when
      const { stdout, stderr, error } = await run([
        "--account",
        account,
        "--products",
        "cellar,menu,floor",
      ]);

      // then
      expect(received.map((it) => it.path)).toEqual([`${products}/cellar`, `${products}/menu`]);
      expect(stdout).toBe(`cellar ${name} for ${account}\n`);
      expect(withoutAddress(stderr)).toBe(
        `The same command is still running. Wait a minute, then run it again.\n${trace}`,
      );
      expect(error?.oclif?.exit).toBe(1);
    });

    it("writes only the problem with --json", async () => {
      // given
      api.use(
        refuse(method, `${products}/menu`, 404, "account.account.not_found"),
        noContent(method, `${products}/:product`),
      );

      // when
      const { stdout, stderr, error } = await run([
        "--account",
        account,
        "--products",
        "cellar,menu",
        "--json",
      ]);

      // then
      expect(stdout).toBe("");
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        status: 404,
        code: "account.account.not_found",
        params: {},
        errors: [],
      });
      expect(error?.oclif?.exit).toBe(1);
    });
  });

  describe("checked before sending", () => {
    beforeEach(() => {
      api.use(anyRequest());
    });

    it.each([
      [["--account", "0193b0c4", "--products", "cellar"], "--account: not an account id\n"],
      [
        ["--account", account, "--products", "cellar,"],
        "--products: a product's key can't be blank\n",
      ],
      [["--account", account, "--products", ""], "--products: a product's key can't be blank\n"],
      [
        ["--account", account, "--products", "cellar,billing"],
        "--products: billing isn't a product\n",
      ],
      [
        ["--account", "x", "--products", "billing,"],
        "--account: not an account id\n--products: billing isn't a product\n--products: a product's key can't be blank\n",
      ],
    ])("exits 2, sending nothing, for %j", async (argv, sentences) => {
      // when
      const { stdout, stderr, error } = await run(argv);

      // then
      expect(received).toEqual([]);
      expect(stdout).toBe("");
      expect(withoutAddress(stderr)).toBe(sentences);
      expect(error?.oclif?.exit).toBe(2);
    });

    it("writes the tool's own code with --json", async () => {
      // when
      const { stderr, error } = await run(["--account", "x", "--products", "cellar", "--json"]);

      // then
      expect(received).toEqual([]);
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: "--account: not an account id",
      });
      expect(error?.oclif?.exit).toBe(2);
    });

    it("writes the missing flag as the tool's own code with --json, and nothing to stdout", async () => {
      // when
      const { stdout, stderr, error } = await run(["--account", account, "--json"]);

      // then
      expect(received).toEqual([]);
      expect(stdout).toBe("");
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: "--products: required",
      });
      expect(error?.oclif?.exit).toBe(2);
    });

    it.each([
      [["--account", account], "--products: required\n"],
      [["--products", "cellar"], "--account: required\n"],
      [["--products", "billing"], "--account: required\n--products: billing isn't a product\n"],
    ])("exits 2 without a required flag, given only %j", async (argv, sentences) => {
      // when
      const { stderr, error } = await run(argv);

      // then
      expect(received).toEqual([]);
      expect(withoutAddress(stderr)).toBe(sentences);
      expect(error?.oclif?.exit).toBe(2);
    });

    it.each([
      ["not at a terminal", false, false],
      ["with only stdin a terminal", true, false],
      ["with only stderr a terminal", false, true],
    ])("refuses both missing flags, asking nothing, %s", async (_, stdin, stderr) => {
      // given
      atTerminal(stdin, stderr);

      // when
      const result = await run([]);

      // then
      expect(search).not.toHaveBeenCalled();
      expect(received).toEqual([]);
      expect(withoutAddress(result.stderr)).toBe("--account: required\n--products: required\n");
      expect(result.error?.oclif?.exit).toBe(2);
    });

    it("refuses the missing flags with --json at a terminal, asking nothing", async () => {
      // given
      atTerminal(true);

      // when
      const { stdout, stderr, error } = await run(["--json"]);

      // then
      expect(search).not.toHaveBeenCalled();
      expect(received).toEqual([]);
      expect(stdout).toBe("");
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: "--account: required\n--products: required",
      });
      expect(error?.oclif?.exit).toBe(2);
    });
  });

  describe("with no flags, at a terminal", () => {
    const casa = anAccount();
    const tasca = anAccount({
      id: "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4c",
      name: "Tasca do Rui",
      owners: ["rui@tasca.pt", "sofia@tasca.pt"],
    });

    beforeEach(() => {
      atTerminal(true);
    });

    function pickCasa(products: AccountProduct[]) {
      vi.mocked(search).mockResolvedValueOnce(casa);
      vi.mocked(checkbox).mockResolvedValueOnce(products);
    }

    it("loads every page of accounts and offers each with its name and owners", async () => {
      // given
      api.use(
        pages("/admin/accounts", {
          first: accountsPage({ items: [casa], next: "c1" }),
          c1: accountsPage({ items: [tasca], next: null }),
        }),
        noContent(method, `${products}/:product`),
      );
      pickCasa([asking.offered[0]]);

      // when
      await run([]);

      // then
      expect(received.slice(0, 2).map((it) => [it.method, it.query])).toEqual([
        ["GET", { limit: "200" }],
        ["GET", { after: "c1", limit: "200" }],
      ]);
      const source = vi.mocked(search).mock.calls[0]?.[0].source;
      const choices = await source?.(undefined, { signal: new AbortController().signal });
      expect(choices).toEqual([
        { value: casa, name: "Casa Ferreira — ana@casa.pt" },
        { value: tasca, name: "Tasca do Rui — rui@tasca.pt, sofia@tasca.pt" },
      ]);
    });

    it.each([
      ["tasca", ["Tasca do Rui"]],
      ["  FERREIRA ", ["Casa Ferreira"]],
      ["sofia@", ["Tasca do Rui"]],
      ["casa.pt", ["Casa Ferreira"]],
      ["adega", []],
      ["Casa Ferreira — ana@casa.pt", ["Casa Ferreira"]],
    ])("finds the accounts whose name, owner or line holds %j", async (term, names) => {
      // given
      api.use(
        pages("/admin/accounts", { first: accountsPage({ items: [casa, tasca] }) }),
        noContent(method, `${products}/:product`),
      );
      pickCasa([asking.offered[0]]);

      // when
      await run([]);

      // then
      const source = vi.mocked(search).mock.calls[0]?.[0].source;
      const choices = await source?.(term, { signal: new AbortController().signal });
      expect(choices?.map((it) => (it as { value: { name: string } }).value.name)).toEqual(names);
    });

    it(`offers only the products that ${name} would change, none ticked, needing one, stopping at its ends`, async () => {
      // given
      api.use(
        pages("/admin/accounts", { first: accountsPage({ items: [casa] }) }),
        noContent(method, `${products}/:product`),
      );
      pickCasa([asking.offered[0]]);

      // when
      await run([]);

      // then
      const question = vi.mocked(checkbox).mock.calls[0]?.[0];
      expect(question?.choices).toEqual(asking.offered.map((value) => ({ value })));
      expect(question).toMatchObject({ loop: false, required: true });
    });

    it(`turns ${name} what was picked and prints it as with flags`, async () => {
      // given
      api.use(
        pages("/admin/accounts", { first: accountsPage({ items: [casa] }) }),
        noContent(method, `${products}/:product`),
      );
      const picked = asking.offered.slice(0, 2);
      pickCasa(picked);

      // when
      const { stdout, error } = await run([]);

      // then
      expect(error).toBeUndefined();
      expect(received.slice(1).map((it) => [it.method, it.path])).toEqual(
        picked.map((it) => [method.toUpperCase(), `${products}/${it}`]),
      );
      expect(stdout).toBe(picked.map((it) => `${it} ${name} for ${account}\n`).join(""));
    });

    it("asks on stderr, and stdout keeps only the result", async () => {
      // given
      api.use(
        pages("/admin/accounts", { first: accountsPage({ items: [casa] }) }),
        noContent(method, `${products}/:product`),
      );
      pickCasa([asking.offered[0]]);

      // when
      await run([]);

      // then
      const asked = [...vi.mocked(search).mock.calls, ...vi.mocked(checkbox).mock.calls];
      expect(asked.map(([question]) => question.message)).toEqual(["Account", "Products"]);
      expect(asked.map(([, context]) => context)).toEqual(
        asked.map(() => ({ output: process.stderr })),
      );
    });

    it("says so and sends nothing when there's nothing to offer", async () => {
      // given
      const done = anAccount({ products: asking.nothingLeft });
      api.use(pages("/admin/accounts", { first: accountsPage({ items: [done] }) }));
      vi.mocked(search).mockResolvedValueOnce(done);

      // when
      const { stdout, stderr, error } = await run([]);

      // then
      expect(error).toBeUndefined();
      expect(checkbox).not.toHaveBeenCalled();
      expect(received.map((it) => it.method)).toEqual(["GET"]);
      expect(stdout).toBe("");
      expect(withoutAddress(stderr)).toBe(`${asking.nothingLeftSentence}\n`);
    });

    it("says so and asks nothing when there's no account", async () => {
      // given
      api.use(pages("/admin/accounts", { first: accountsPage({ items: [] }) }));

      // when
      const { stdout, stderr, error } = await run([]);

      // then
      expect(error).toBeUndefined();
      expect(search).not.toHaveBeenCalled();
      expect(received.map((it) => it.method)).toEqual(["GET"]);
      expect(stdout).toBe("");
      expect(withoutAddress(stderr)).toBe("No account yet. Invite one with `lume invite`.\n");
    });

    it("shows an account with no owners by its name alone", async () => {
      // given
      const adega = anAccount({ name: "Adega Velha", owners: [] });
      api.use(
        pages("/admin/accounts", { first: accountsPage({ items: [adega] }) }),
        noContent(method, `${products}/:product`),
      );
      vi.mocked(search).mockResolvedValueOnce(adega);
      vi.mocked(checkbox).mockResolvedValueOnce([asking.offered[0]]);

      // when
      await run([]);

      // then
      const source = vi.mocked(search).mock.calls[0]?.[0].source;
      const choices = await source?.(undefined, { signal: new AbortController().signal });
      expect(choices).toEqual([{ value: adega, name: "Adega Velha" }]);
    });

    it("exits 130, saying nothing and sending nothing, on Ctrl-C at the account", async () => {
      // given
      api.use(pages("/admin/accounts", { first: accountsPage({ items: [casa] }) }));
      vi.mocked(search).mockRejectedValueOnce(closedPrompt());

      // when
      const { stdout, stderr, error } = await run([]);

      // then
      expect(error?.oclif?.exit).toBe(130);
      expect(withoutAddress(stderr)).toBe("");
      expect(stdout).toBe("");
      expect(received.map((it) => it.method)).toEqual(["GET"]);
    });

    it("exits 130, saying nothing and sending nothing, on Ctrl-C at the products", async () => {
      // given
      api.use(pages("/admin/accounts", { first: accountsPage({ items: [casa] }) }));
      vi.mocked(search).mockResolvedValueOnce(casa);
      vi.mocked(checkbox).mockRejectedValueOnce(closedPrompt());

      // when
      const { stdout, stderr, error } = await run([]);

      // then
      expect(error?.oclif?.exit).toBe(130);
      expect(withoutAddress(stderr)).toBe("");
      expect(stdout).toBe("");
      expect(received.map((it) => it.method)).toEqual(["GET"]);
    });
  });
});
