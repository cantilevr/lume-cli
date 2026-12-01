import { ESLint } from "eslint";
import { expect, test } from "vitest";

const samplePath = "src/commands/sample.ts";

const eslint = new ESLint({
  cwd: import.meta.dirname + "/..",
  overrideConfig: {
    languageOptions: {
      parserOptions: { projectService: { allowDefaultProject: [samplePath] } },
    },
  },
});

async function rulesBrokenBy(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: samplePath });
  return (result?.messages ?? []).map((message) => message.ruleId ?? message.message);
}

const command = (body: string): string => `import { LumeCommand } from "#/lume-command.js";

export default class Sample extends LumeCommand {
  static description = "A sample command";
  static examples = ["<%= config.bin %> sample"];

  async run(): Promise<void> {
    await this.parse(Sample);
    ${body}
  }
}
`;

test("a command that follows every rule passes", async () => {
  // when
  const broken = await rulesBrokenBy(command('this.log("done");'));

  // then
  expect(broken).toEqual([]);
});

test("a command that does not extend LumeCommand fails", async () => {
  // given
  const code = `import { Command } from "@oclif/core";

export default class Sample extends Command {
  static description = "A sample command";
  static examples = ["<%= config.bin %> sample"];

  async run(): Promise<void> {
    await this.parse(Sample);
  }
}
`;

  // when
  const broken = await rulesBrokenBy(code);

  // then
  expect(broken).toContain("lume/extends-lume-command");
});

test.each([
  ["process.exit", "process.exit(1);", "no-restricted-properties"],
  ["console", 'console.log("done");', "no-console"],
  ["fetch", 'await fetch("https://api.lumeserve.com");', "no-restricted-globals"],
  [
    "globalThis.fetch",
    'await globalThis.fetch("https://api.lumeserve.com");',
    "no-restricted-properties",
  ],
])("a command that calls %s fails", async (_name, body, rule) => {
  // when
  const broken = await rulesBrokenBy(command(body));

  // then
  expect(broken).toContain(rule);
});

test("a command without a description fails", async () => {
  // given
  const code = command("").replace('  static description = "A sample command";\n', "");

  // when
  const broken = await rulesBrokenBy(code);

  // then
  expect(broken).toContain("lume/command-has-help");
});

test("a command without an example fails", async () => {
  // given
  const code = command("").replace('["<%= config.bin %> sample"]', "[]");

  // when
  const broken = await rulesBrokenBy(code);

  // then
  expect(broken).toContain("lume/command-has-help");
});
