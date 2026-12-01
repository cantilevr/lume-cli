import { captureOutput } from "@oclif/test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { LumeCommand } from "#/lume-command.js";

class Probe extends LumeCommand {
  static description = "A command for the tests";
  static examples = ["<%= config.bin %> probe"];

  async run(): Promise<{ address: string }> {
    await this.parse(Probe);
    this.log("ran");
    return { address: this.apiConfig.url };
  }
}

const root = import.meta.dirname;

beforeEach(() => {
  vi.stubEnv("LUME_API_KEY", "admin-key");
  vi.stubEnv("LUME_API_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("a missing LUME_API_KEY exits 2 with the sentence, before the command runs", async () => {
  // given
  vi.stubEnv("LUME_API_KEY", "");

  // when
  const { stdout, stderr, error } = await captureOutput(() => Probe.run([], root));

  // then
  expect(stderr).toBe("Set LUME_API_KEY to the admin key.\n");
  expect(stdout).toBe("");
  expect(error?.oclif?.exit).toBe(2);
});

test("a missing LUME_API_KEY with --json writes the code and title to stderr", async () => {
  // given
  vi.stubEnv("LUME_API_KEY", "");

  // when
  const { stdout, stderr, error } = await captureOutput(() => Probe.run(["--json"], root));

  // then
  expect(JSON.parse(stderr)).toEqual({
    code: "cli.api_key.missing",
    title: "Set LUME_API_KEY to the admin key.",
  });
  expect(stdout).toBe("");
  expect(error?.oclif?.exit).toBe(2);
});

test("without LUME_API_URL the command calls production and says nothing about it", async () => {
  // when
  const { stdout, stderr, error } = await captureOutput(() => Probe.run([], root));

  // then
  expect(error).toBeUndefined();
  expect(stdout).toBe("ran\n");
  expect(stderr).toBe("");
});

test("production with a trailing slash is still production", async () => {
  // given
  vi.stubEnv("LUME_API_URL", "https://api.lumeserve.com/");

  // when
  const { stderr, result } = await captureOutput(() => Probe.run([], root));

  // then
  expect(stderr).toBe("");
  expect(result).toEqual({ address: "https://api.lumeserve.com" });
});

test("LUME_API_URL overrides the address and the command says which it uses on stderr", async () => {
  // given
  vi.stubEnv("LUME_API_URL", "http://localhost:8080");

  // when
  const { stdout, stderr, result } = await captureOutput(() => Probe.run(["--json"], root));

  // then
  expect(stderr).toBe("Using http://localhost:8080\n");
  expect(JSON.parse(stdout)).toEqual({ address: "http://localhost:8080" });
  expect(result).toEqual({ address: "http://localhost:8080" });
});
