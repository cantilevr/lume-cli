import { captureOutput } from "@oclif/test";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import AccountsList from "#/commands/accounts/list.js";
import { account, accountsPage, answer, api, apiUrl, pages, received, refuse } from "./api.js";

vi.mock("@cantilevr/lume-api-admin-client", async (original) => {
  const client = await original<typeof import("@cantilevr/lume-api-admin-client")>();
  return {
    ...client,
    configure: (settings: Parameters<typeof client.configure>[0]) =>
      client.configure({ ...settings, retries: 0 }),
  };
});

const root = import.meta.dirname;
const accounts = "/admin/accounts";
const cursor = "eyJuYW1lIjoiQ2FzYSBGZXJyZWlyYSJ9";
const trace = "Trace: 4bf92f3577b34da6a3ce929d0e0e4736\n";

const casa = account();
const tasca = account({
  id: "0193b0c5-0000-7000-8000-000000000002",
  name: "Tasca do Rui",
  owners: ["rui@tasca.pt", "ze@tasca.pt"],
  products: [],
  openedAt: "2026-12-03T23:30:00-02:00",
});
const adega = account({
  id: "0193b0c6-0000-7000-8000-000000000003",
  name: "Adega Nova",
  owners: ["maria@adega.pt"],
  products: ["cellar"],
  openedAt: "2026-11-30T08:00:00Z",
});

function run(argv: string[]) {
  return captureOutput(() => AccountsList.run(argv, root));
}

function withoutAddress(stderr: string): string {
  return stderr.replace(`Using ${apiUrl}\n`, "");
}

describe("lume accounts list", () => {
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

  describe("one page", () => {
    it("asks for the first page with the key, and prints the table as the doc shows", async () => {
      // given
      api.use(answer("get", accounts, accountsPage(), 200));

      // when
      const { stdout, stderr, error } = await run([]);

      // then
      expect(error).toBeUndefined();
      expect(received.map((it) => [it.method, it.path, it.query])).toEqual([["GET", accounts, {}]]);
      expect(received[0]?.headers.get("Lume-Api-Key")).toBe("admin-key");
      expect(received[0]?.headers.get("X-Api-Key")).toBeNull();
      expect(stdout).toBe(
        [
          "ID                                    NAME           OWNERS       PRODUCTS      OPENED",
          "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b  Casa Ferreira  ana@casa.pt  cellar, menu  2026-12-02",
          "",
        ].join("\n"),
      );
      expect(withoutAddress(stderr)).toBe("");
    });

    it("joins several owners, leaves no products blank, and shows the UTC date", async () => {
      // given
      api.use(answer("get", accounts, accountsPage({ items: [casa, tasca] }), 200));

      // when
      const { stdout } = await run([]);

      // then
      expect(stdout.split("\n")).toEqual([
        "ID                                    NAME           OWNERS                     PRODUCTS      OPENED",
        "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b  Casa Ferreira  ana@casa.pt                cellar, menu  2026-12-02",
        "0193b0c5-0000-7000-8000-000000000002  Tasca do Rui   rui@tasca.pt, ze@tasca.pt                2026-12-04",
        "",
      ]);
    });

    it("prints only the header when there are no accounts", async () => {
      // given
      api.use(answer("get", accounts, accountsPage({ items: [] }), 200));

      // when
      const { stdout } = await run([]);

      // then
      expect(stdout).toBe("ID  NAME  OWNERS  PRODUCTS  OPENED\n");
    });

    it.each([["1"], ["200"]])("sends --limit %s and --after as they were typed", async (limit) => {
      // given
      api.use(answer("get", accounts, accountsPage(), 200));

      // when
      await run(["--limit", limit, "--after", cursor]);

      // then
      expect(received.map((it) => it.query)).toEqual([{ limit, after: cursor }]);
    });

    it("writes the More line to stderr when there's another page", async () => {
      // given
      api.use(answer("get", accounts, accountsPage({ next: cursor }), 200));

      // when
      const { stdout, stderr } = await run([]);

      // then
      expect(stdout).not.toContain("More");
      expect(withoutAddress(stderr)).toBe(`More: --after ${cursor}\n`);
    });

    it("prints the page's items and next with --json, and no More line", async () => {
      // given
      api.use(answer("get", accounts, accountsPage({ next: cursor }), 200));

      // when
      const { stdout, stderr } = await run(["--json"]);

      // then
      expect(JSON.parse(stdout)).toEqual({ items: [casa], next: cursor });
      expect(withoutAddress(stderr)).toBe("");
    });

    it("shows the doc's examples in its help", () => {
      // then
      expect(AccountsList.examples).toEqual([
        "<%= config.bin %> accounts list",
        "<%= config.bin %> accounts list --all --json",
        `<%= config.bin %> accounts list --after ${cursor}`,
      ]);
    });
  });

  describe("with --all", () => {
    it("follows the cursors to the end, 200 a page, and prints one table", async () => {
      // given
      api.use(
        pages(accounts, {
          first: accountsPage({ items: [adega], next: "c1" }),
          c1: accountsPage({ items: [casa], next: "c2" }),
          c2: accountsPage({ items: [tasca], next: null }),
        }),
      );

      // when
      const { stdout, stderr, error } = await run(["--all"]);

      // then
      expect(error).toBeUndefined();
      expect(received.map((it) => it.query)).toEqual([
        { limit: "200" },
        { limit: "200", after: "c1" },
        { limit: "200", after: "c2" },
      ]);
      expect(stdout.split("\n").map((it) => it.split(/ {2,}/)[1] ?? "")).toEqual([
        "NAME",
        "Adega Nova",
        "Casa Ferreira",
        "Tasca do Rui",
        "",
      ]);
      expect(withoutAddress(stderr)).toBe("");
    });

    it("prints every item in one page, with next null, with --json", async () => {
      // given
      api.use(
        pages(accounts, {
          first: accountsPage({ items: [adega], next: "c1" }),
          c1: accountsPage({ items: [casa, tasca], next: null }),
        }),
      );

      // when
      const { stdout } = await run(["--all", "--json"]);

      // then
      expect(JSON.parse(stdout)).toEqual({ items: [adega, casa, tasca], next: null });
    });

    it.each([
      [["--all", "--limit", "10"], "--limit=10 cannot also be provided when using --all"],
      [["--all", "--after", cursor], `--after=${cursor} cannot also be provided when using --all`],
    ])("exits 2, sending nothing, for %j", async (argv, sentence) => {
      // when
      const { stderr, error } = await run([...argv, "--json"]);

      // then
      expect(received).toEqual([]);
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: sentence,
      });
      expect(error?.oclif?.exit).toBe(2);
    });
  });

  describe("checked before sending", () => {
    it.each([["0"], ["201"], ["-1"]])("exits 2, sending nothing, for --limit %s", async (limit) => {
      // when
      const { stdout, stderr, error } = await run(["--limit", limit]);

      // then
      expect(received).toEqual([]);
      expect(stdout).toBe("");
      expect(withoutAddress(stderr)).toBe("--limit: from 1 to 200\n");
      expect(error?.oclif?.exit).toBe(2);
    });

    it("writes the tool's own code with --json", async () => {
      // when
      const { stderr, error } = await run(["--limit", "201", "--json"]);

      // then
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: "--limit: from 1 to 200",
      });
      expect(error?.oclif?.exit).toBe(2);
    });
  });

  describe("refused by the API", () => {
    it("exits 1 naming --after for a cursor this list didn't give", async () => {
      // given
      api.use(
        refuse("get", accounts, 422, "request.invalid", [
          { field: "after", code: "paging.cursor.invalid" },
        ]),
      );

      // when
      const { stdout, stderr, error } = await run(["--after", "nope"]);

      // then
      expect(stdout).toBe("");
      expect(withoutAddress(stderr)).toBe(
        `--after: not a cursor this list gave. Start again without \`--after\`.\n${trace}`,
      );
      expect(error?.oclif?.exit).toBe(1);
    });

    it("exits 1 naming --limit for a limit the API refuses", async () => {
      // given
      api.use(
        refuse("get", accounts, 422, "request.invalid", [
          { field: "limit", code: "paging.limit.invalid", params: { min: 1, max: 100 } },
        ]),
      );

      // when
      const { stderr, error } = await run(["--limit", "150"]);

      // then
      expect(withoutAddress(stderr)).toBe(`--limit: from 1 to 100\n${trace}`);
      expect(error?.oclif?.exit).toBe(1);
    });

    it("stops --all at the first failure, printing nothing to stdout", async () => {
      // given
      api.use(
        pages(accounts, { first: accountsPage({ items: [adega], next: "c1" }) }),
        refuse("get", accounts, 403, "access.denied"),
      );

      // when
      const { stdout, stderr, error } = await run(["--all"]);

      // then
      expect(received.map((it) => it.query)).toEqual([
        { limit: "200" },
        { limit: "200", after: "c1" },
      ]);
      expect(stdout).toBe("");
      expect(withoutAddress(stderr)).toBe(
        `The admin key can't do that. Check LUME_API_KEY.\n${trace}`,
      );
      expect(error?.oclif?.exit).toBe(1);
    });
  });
});
