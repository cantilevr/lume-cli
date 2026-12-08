import { checkbox, input, select } from "@inquirer/prompts";
import { captureOutput } from "@oclif/test";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Invite from "#/commands/invite.js";
import { answer, api, apiUrl, invited, received, refuse } from "./api.js";

vi.mock("@cantilevr/lume-api-admin-client", async (original) => {
  const client = await original<typeof import("@cantilevr/lume-api-admin-client")>();
  return {
    ...client,
    configure: (settings: Parameters<typeof client.configure>[0]) =>
      client.configure({ ...settings, retries: 0 }),
  };
});
vi.mock("@inquirer/prompts", () => ({
  input: vi.fn(),
  select: vi.fn(),
  checkbox: vi.fn(),
  search: vi.fn(),
}));

const root = import.meta.dirname;
const invites = "/admin/invites";
const ana = [
  "--email",
  "ana@casa.pt",
  "--owner-name",
  "Ana Ferreira",
  "--account-name",
  "Casa Ferreira",
  "--products",
  "cellar,menu",
];

function run(argv: string[]) {
  return captureOutput(() => Invite.run(argv, root));
}

function withoutAddress(stderr: string): string {
  return stderr.replace(`Using ${apiUrl}\n`, "");
}

function atTerminal(stdin: boolean, stderr = stdin) {
  Object.defineProperty(process.stdin, "isTTY", { value: stdin, configurable: true });
  Object.defineProperty(process.stderr, "isTTY", { value: stderr, configurable: true });
}

function answerTheQuestions() {
  vi.mocked(input).mockResolvedValue("ana@casa.pt");
  vi.mocked(select).mockResolvedValueOnce("pt");
  vi.mocked(checkbox).mockResolvedValueOnce([]);
}

describe("lume invite", () => {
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

  describe("with its flags", () => {
    it("invites the owner with the key, and prints the sentence", async () => {
      // given
      api.use(answer("post", invites, invited()));

      // when
      const { stdout, error } = await run(ana);

      // then
      expect(error).toBeUndefined();
      expect(stdout).toBe(
        "Invited ana@casa.pt. Account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b (new). Products on: cellar, menu. The sign-in link was emailed.\n",
      );
      expect(received[0]?.headers.get("Lume-Api-Key")).toBe("admin-key");
      expect(received[0]?.headers.get("X-Api-Key")).toBeNull();
      expect(received[0]?.body).toEqual({
        person: { email: "ana@casa.pt", name: "Ana Ferreira" },
        account: { name: "Casa Ferreira", products: ["cellar", "menu"] },
      });
    });

    it("resends with only the email, saying the account existed", async () => {
      // given
      api.use(answer("post", invites, invited({ created: false, products: [] })));

      // when
      const { stdout } = await run(["--email", "ana@casa.pt"]);

      // then
      expect(received[0]?.body).toEqual({ person: { email: "ana@casa.pt" } });
      expect(stdout).toContain("(existing). Products on: none.");
    });

    it("prints the API's response with --json", async () => {
      // given
      api.use(answer("post", invites, invited()));

      // when
      const { stdout } = await run([...ana, "--json"]);

      // then
      expect(JSON.parse(stdout)).toEqual(invited());
    });

    it("sends the language given", async () => {
      // given
      api.use(answer("post", invites, invited()));

      // when
      await run(["--email", "ana@casa.pt", "--language", "en"]);

      // then
      expect(received[0]?.body).toEqual({ person: { email: "ana@casa.pt", language: "en" } });
    });

    it("sends a spaced language and spaced product keys trimmed", async () => {
      // given
      api.use(answer("post", invites, invited()));

      // when
      await run(["--email", "ana@casa.pt", "--language", " en ", "--products", "cellar, menu"]);

      // then
      expect(received[0]?.body).toEqual({
        person: { email: "ana@casa.pt", language: "en" },
        account: { products: ["cellar", "menu"] },
      });
    });

    it("shows the doc's examples in its help", () => {
      // then
      expect(Invite.examples).toEqual([
        "<%= config.bin %> invite",
        '<%= config.bin %> invite --email ana@casa.pt --owner-name "Ana Ferreira" --account-name "Casa Ferreira" --products cellar',
        "<%= config.bin %> invite --email ana@casa.pt",
        "<%= config.bin %> invite --email ana@casa.pt --products menu",
      ]);
    });

    it("never asks, at a terminal", async () => {
      // given
      atTerminal(true);
      api.use(answer("post", invites, invited()));

      // when
      await run(["--email", "ana@casa.pt"]);

      // then
      expect(input).not.toHaveBeenCalled();
    });
  });

  describe("checked before sending", () => {
    beforeEach(() => {
      api.use(answer("post", invites, invited()));
    });

    it.each([
      {
        bad: "an invalid email",
        argv: ["--email", "not-an-address"],
        line: "--email: not a valid address",
      },
      {
        bad: "an email over 254 characters",
        argv: ["--email", `${"a".repeat(250)}@casa.pt`],
        line: "--email: over 254 characters",
      },
      {
        bad: "an owner's name over 80 characters",
        argv: ["--email", "ana@casa.pt", "--owner-name", "a".repeat(81)],
        line: "--owner-name: over 80 characters",
      },
      {
        bad: "an account name over 80 characters",
        argv: ["--email", "ana@casa.pt", "--account-name", "a".repeat(81)],
        line: "--account-name: over 80 characters",
      },
      {
        bad: "an unknown language",
        argv: ["--email", "ana@casa.pt", "--language", "fr"],
        line: "--language: must be pt or en",
      },
      {
        bad: "a blank language",
        argv: ["--email", "ana@casa.pt", "--language", ""],
        line: "--language: must be pt or en",
      },
      {
        bad: "an unknown product key",
        argv: ["--email", "ana@casa.pt", "--products", "cellar,billing"],
        line: "--products: billing isn't a product",
      },
      {
        bad: "a blank product key",
        argv: ["--email", "ana@casa.pt", "--products", "cellar,,menu"],
        line: "--products: a product's key can't be blank",
      },
    ])("exits 2 for $bad with its sentence, and sends nothing", async ({ argv, line }) => {
      // when
      const { stdout, stderr, error } = await run(argv);

      // then
      expect(withoutAddress(stderr)).toBe(`${line}\n`);
      expect(stdout).toBe("");
      expect(error?.oclif?.exit).toBe(2);
      expect(received).toEqual([]);
    });

    it("gives a single line for an email both malformed and over 254 characters", async () => {
      // when
      const { stderr, error } = await run(["--email", "a".repeat(260)]);

      // then
      expect(withoutAddress(stderr)).toBe("--email: not a valid address\n");
      expect(error?.oclif?.exit).toBe(2);
      expect(received).toEqual([]);
    });

    it("exits 2 with no --email, when it doesn't ask", async () => {
      // when
      const { stderr, error } = await run(["--products", "cellar"]);

      // then
      expect(withoutAddress(stderr)).toBe("--email: required\n");
      expect(error?.oclif?.exit).toBe(2);
      expect(received).toEqual([]);
    });

    it("gives a line for each bad flag, in the flags' order, and one for each bad product", async () => {
      // when
      const { stderr } = await run([
        "--products",
        "billing,cellar,stock2",
        "--language",
        "fr",
        "--email",
        "not-an-address",
        "--owner-name",
        "a".repeat(81),
        "--account-name",
        "a".repeat(81),
      ]);

      // then
      expect(withoutAddress(stderr)).toBe(
        [
          "--email: not a valid address",
          "--owner-name: over 80 characters",
          "--language: must be pt or en",
          "--account-name: over 80 characters",
          "--products: billing isn't a product",
          "--products: stock2 isn't a product",
          "",
        ].join("\n"),
      );
      expect(received).toEqual([]);
    });

    it("writes the problem to stderr with --json", async () => {
      // when
      const { stdout, stderr, error } = await run([
        "--email",
        "ana@casa.pt",
        "--language",
        "fr",
        "--json",
      ]);

      // then
      expect(stdout).toBe("");
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: "--language: must be pt or en",
      });
      expect(error?.oclif?.exit).toBe(2);
      expect(received).toEqual([]);
    });

    it("never asks with no flags when its input isn't a terminal", async () => {
      // given
      atTerminal(false, true);

      // when
      const { stderr } = await run([]);

      // then
      expect(input).not.toHaveBeenCalled();
      expect(withoutAddress(stderr)).toBe("--email: required\n");
    });

    it("never asks with no flags when stderr isn't a terminal", async () => {
      // given
      atTerminal(true, false);

      // when
      await run([]);

      // then
      expect(input).not.toHaveBeenCalled();
    });

    it("never asks under --json", async () => {
      // given
      atTerminal(true);

      // when
      const { stderr, error } = await run(["--json"]);

      // then
      expect(input).not.toHaveBeenCalled();
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        code: "cli.flag.invalid",
        title: "--email: required",
      });
      expect(error?.oclif?.exit).toBe(2);
    });
  });

  describe("refused by the API", () => {
    it("exits 1 with each field's sentence, naming its flag, and the trace", async () => {
      // given
      api.use(
        refuse("post", invites, 422, "request.invalid", [
          { field: "person.name", code: "identity.person.name.required" },
          {
            field: "account.products[1]",
            code: "account.product.invalid",
            params: { product: "x" },
          },
        ]),
      );

      // when
      const { stderr, error } = await run(["--email", "ana@casa.pt"]);

      // then
      expect(withoutAddress(stderr)).toBe(
        "--owner-name: required, since this person is new to lume\n--products: x isn't a product\nTrace: 4bf92f3577b34da6a3ce929d0e0e4736\n",
      );
      expect(error?.oclif?.exit).toBe(1);
    });

    it("leaves a name needed for a new person or account to the API, with its sentence", async () => {
      // given
      api.use(
        refuse("post", invites, 422, "request.invalid", [
          { field: "account.name", code: "account.name.required" },
        ]),
      );

      // when
      const { stderr, error } = await run(["--email", "ana@casa.pt", "--products", "cellar"]);

      // then
      expect(received[0]?.body).toEqual({
        person: { email: "ana@casa.pt" },
        account: { products: ["cellar"] },
      });
      expect(withoutAddress(stderr)).toBe(
        "--account-name: required, since this email owns no account yet\nTrace: 4bf92f3577b34da6a3ce929d0e0e4736\n",
      );
      expect(error?.oclif?.exit).toBe(1);
    });

    it("names a field code it doesn't know, and asks for an upgrade", async () => {
      // given
      api.use(
        refuse("post", invites, 422, "request.invalid", [
          { field: "person.email", code: "email.blocked" },
        ]),
      );

      // when
      const { stderr } = await run(["--email", "ana@casa.pt"]);

      // then
      expect(withoutAddress(stderr)).toContain(
        "--email: the API refused it with `email.blocked`, which this lume-cli doesn't know. Upgrade it: `npm i -g @cantilevr/lume-cli`.\n",
      );
    });

    it("exits 1 with the sentence for a refusal that isn't a field's", async () => {
      // given
      api.use(refuse("post", invites, 409, "account.invite.in_progress"));

      // when
      const { stderr, error } = await run(["--email", "ana@casa.pt"]);

      // then
      expect(stderr).toContain("Another invite for this email is running. Run this one again.\n");
      expect(error?.oclif?.exit).toBe(1);
    });

    it("writes the problem to stderr with --json", async () => {
      // given
      api.use(refuse("post", invites, 401, "auth.required"));

      // when
      const { stdout, stderr, error } = await run(["--email", "ana@casa.pt", "--json"]);

      // then
      expect(stdout).toBe("");
      expect(JSON.parse(withoutAddress(stderr))).toEqual({
        status: 401,
        code: "auth.required",
        params: {},
        errors: [],
      });
      expect(error?.oclif?.exit).toBe(1);
    });

    it("exits 3 when the API can't be reached", async () => {
      // given
      api.use(http.post(`${apiUrl}${invites}`, () => HttpResponse.error()));

      // when
      const { stderr, error } = await run(["--email", "ana@casa.pt"]);

      // then
      expect(stderr).toContain(
        "Couldn't reach the API at http://api.test. Check your connection and try again.",
      );
      expect(error?.oclif?.exit).toBe(3);
    });

    it("exits 3 when the API fails", async () => {
      // given
      api.use(refuse("post", invites, 500, "server.error"));

      // when
      const { stderr, error } = await run(["--email", "ana@casa.pt"]);

      // then
      expect(stderr).toContain("The API failed. Look the trace up in Grafana.\nTrace: ");
      expect(error?.oclif?.exit).toBe(3);
    });
  });

  describe("with no flags, at a terminal", () => {
    beforeEach(() => {
      atTerminal(true);
      api.use(answer("post", invites, invited()));
    });

    it("asks for each flag and sends the answers", async () => {
      // given
      vi.mocked(input)
        .mockResolvedValueOnce(" ana@casa.pt ")
        .mockResolvedValueOnce("Ana Ferreira")
        .mockResolvedValueOnce("Casa Ferreira");
      vi.mocked(select).mockResolvedValueOnce("en");
      vi.mocked(checkbox).mockResolvedValueOnce(["cellar"]);

      // when
      const { stdout } = await run([]);

      // then
      expect(received[0]?.body).toEqual({
        person: { email: "ana@casa.pt", name: "Ana Ferreira", language: "en" },
        account: { name: "Casa Ferreira", products: ["cellar"] },
      });
      expect(stdout).toContain("Invited ana@casa.pt.");
    });

    it("sends blank names as none", async () => {
      // given
      vi.mocked(input)
        .mockResolvedValueOnce("ana@casa.pt")
        .mockResolvedValueOnce("  ")
        .mockResolvedValueOnce("");
      vi.mocked(select).mockResolvedValueOnce("pt");
      vi.mocked(checkbox).mockResolvedValueOnce([]);

      // when
      await run([]);

      // then
      expect(received[0]?.body).toEqual({ person: { email: "ana@casa.pt", language: "pt" } });
    });

    it("offers every product the client knows, with pt selected for the language", async () => {
      // given
      vi.mocked(input).mockResolvedValue("ana@casa.pt");
      vi.mocked(select).mockResolvedValueOnce("pt");
      vi.mocked(checkbox).mockResolvedValueOnce([]);

      // when
      await run([]);

      // then
      expect(vi.mocked(select).mock.calls[0]?.[0]).toMatchObject({ default: "pt" });
      const offered = vi.mocked(checkbox).mock.calls[0]?.[0].choices;
      expect(offered).toContainEqual({ value: "cellar" });
      expect(offered).toContainEqual({ value: "restaurant-apps" });
    });

    it("stops each list at its ends", async () => {
      // given
      answerTheQuestions();

      // when
      await run([]);

      // then
      expect(vi.mocked(select).mock.calls[0]?.[0]).toMatchObject({ loop: false });
      expect(vi.mocked(checkbox).mock.calls[0]?.[0]).toMatchObject({
        loop: false,
        required: false,
      });
    });

    it("asks the doc's questions, on stderr", async () => {
      // given
      answerTheQuestions();

      // when
      const { stdout } = await run([]);

      // then
      const asked = [
        ...vi.mocked(input).mock.calls,
        ...vi.mocked(select).mock.calls,
        ...vi.mocked(checkbox).mock.calls,
      ];
      expect(asked.map(([question]) => question.message)).toEqual([
        "Email",
        "Owner's name (blank if they're already in lume)",
        "Account name (blank if this email already owns an account)",
        "Language",
        "Products",
      ]);
      expect(asked.map(([, context]) => context)).toEqual(
        asked.map(() => ({ output: process.stderr })),
      );
      expect(stdout).toBe(
        "Invited ana@casa.pt. Account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b (new). Products on: cellar, menu. The sign-in link was emailed.\n",
      );
    });

    it("exits 130, saying nothing and sending nothing, on Ctrl-C", async () => {
      // given
      const closed = new Error("User force closed the prompt with SIGINT");
      closed.name = "ExitPromptError";
      vi.mocked(input).mockRejectedValueOnce(closed);

      // when
      const { stdout, stderr, error } = await run([]);

      // then
      expect(error?.oclif?.exit).toBe(130);
      expect(withoutAddress(stderr)).toBe("");
      expect(stdout).toBe("");
      expect(received).toEqual([]);
    });

    it("checks the email and the names before anything is sent", async () => {
      // given
      vi.mocked(input).mockResolvedValue("ana@casa.pt");
      vi.mocked(select).mockResolvedValueOnce("pt");
      vi.mocked(checkbox).mockResolvedValueOnce([]);

      // when
      await run([]);

      // then
      const [email, ownerName, accountName] = vi
        .mocked(input)
        .mock.calls.map(([it]) => it.validate);
      expect(email?.("")).toBe("required");
      expect(email?.("not-an-address")).toBe("not a valid address");
      expect(email?.("ana@casa.pt")).toBe(true);
      expect(ownerName?.("a".repeat(81))).toBe("over 80 characters");
      expect(ownerName?.("")).toBe(true);
      expect(accountName?.("a".repeat(81))).toBe("over 80 characters");
    });
  });
});
