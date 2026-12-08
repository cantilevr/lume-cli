import { captureOutput } from "@oclif/test";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import ProductsOff from "#/commands/products/off.js";
import ProductsOn from "#/commands/products/on.js";
import { anyRequest, api, apiUrl, noContent, received, refuse } from "./api.js";

vi.mock("@cantilevr/lume-api-admin-client", async (original) => {
  const client = await original<typeof import("@cantilevr/lume-api-admin-client")>();
  return {
    ...client,
    configure: (settings: Parameters<typeof client.configure>[0]) =>
      client.configure({ ...settings, retries: 0 }),
  };
});

const root = import.meta.dirname;
const account = "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b";
const products = `/admin/accounts/${account}/products`;
const trace = "Trace: 4bf92f3577b34da6a3ce929d0e0e4736\n";

function withoutAddress(stderr: string): string {
  return stderr.replace(`Using ${apiUrl}\n`, "");
}

describe.each([
  {
    name: "on",
    command: ProductsOn,
    method: "put" as const,
    isOn: true,
    example: `<%= config.bin %> products on --account ${account} --products cellar,menu`,
  },
  {
    name: "off",
    command: ProductsOff,
    method: "delete" as const,
    isOn: false,
    example: `<%= config.bin %> products off --account ${account} --products menu`,
  },
])("lume products $name", ({ name, command, method, isOn, example }) => {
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
  });

  afterEach(() => {
    api.resetHandlers();
    vi.unstubAllEnvs();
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

    it("shows the doc's example in its help", () => {
      // then
      expect(command.examples).toEqual([example]);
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
        title: "Missing required flag products",
      });
      expect(error?.oclif?.exit).toBe(2);
    });

    it.each([[["--account", account]], [["--products", "cellar"]]])(
      "exits 2 without a required flag, given only %j",
      async (argv) => {
        // when
        const { error } = await run(argv);

        // then
        expect(received).toEqual([]);
        expect(error?.oclif?.exit).toBe(2);
      },
    );
  });
});
