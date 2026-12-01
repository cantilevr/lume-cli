import { readFileSync } from "node:fs";

type Bump = "major" | "minor" | "patch";

type Flag = { char?: string; aliases?: string[]; charAliases?: string[]; required?: boolean };

type Command = { aliases?: string[]; hiddenAliases?: string[]; flags: Record<string, Flag> };

type Manifest = { commands: Record<string, Command> };

type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

type Next = { version: string; bump: Bump | "first"; reason: string };

type Change = { bump: Bump; reason: string };

const adminClient = "@cantilevr/lume-api-admin-client";

const rank: Record<Bump, number> = { patch: 0, minor: 1, major: 2 };

const [manifestPath, packagePath, latestTag, latestManifestPath, latestPackagePath] =
  process.argv.slice(2);

if (manifestPath === undefined || packagePath === undefined) {
  throw new Error(
    "usage: version.ts <manifest> <package.json> [<latest tag> <latest manifest> <latest package.json>]",
  );
}

const next =
  latestTag === undefined || latestTag === ""
    ? first()
    : following(
        latestTag,
        manifestChange(readJson<Manifest>(manifestPath), readLatest<Manifest>(latestManifestPath)),
        adminClientChange(
          readJson<PackageJson>(packagePath),
          readLatest<PackageJson>(latestPackagePath),
        ),
      );

process.stdout.write(`version=${next.version}\nbump=${next.bump}\nreason=${next.reason}\n`);

function first(): Next {
  return { version: "0.1.0", bump: "first", reason: "no earlier release" };
}

function following(tag: string, manifest: Change | undefined, client: Change | undefined): Next {
  const change = largest([manifest, client].filter((c) => c !== undefined));
  return { version: bumped(tag, change.bump), bump: change.bump, reason: change.reason };
}

function largest(changes: Change[]): Change {
  const [top] = changes.toSorted((a, b) => rank[b.bump] - rank[a.bump]);
  if (top === undefined) return { bump: "patch", reason: "no command or flag added or removed" };
  const reasons = changes.filter((c) => c.bump === top.bump).map((c) => c.reason);
  return { bump: top.bump, reason: reasons.join("; ") };
}

function manifestChange(current: Manifest, latest: Manifest): Change | undefined {
  const commands = differences(commandNames(latest), commandNames(current));
  const shared = Object.keys(current.commands).filter((id) => id in latest.commands);
  const flags = shared.map((id) =>
    differences(flagNames(id, latest.commands[id]), flagNames(id, current.commands[id])),
  );
  const required = shared.flatMap((id) =>
    newlyRequired(id, latest.commands[id], current.commands[id]),
  );
  const breaking = [
    ...[...commands.removed, ...flags.flatMap((f) => f.removed)].map((n) => `${n} removed`),
    ...required.map((n) => `${n} required`),
  ];
  const added = [...commands.added, ...flags.flatMap((f) => f.added)].map((n) => `${n} added`);
  if (breaking.length > 0) return { bump: "major", reason: breaking.join(", ") };
  if (added.length > 0) return { bump: "minor", reason: added.join(", ") };
  return undefined;
}

function commandNames(manifest: Manifest): string[] {
  return Object.entries(manifest.commands).flatMap(([id, command]) =>
    [id, ...(command.aliases ?? []), ...(command.hiddenAliases ?? [])].map(typed),
  );
}

function flagNames(id: string, command: Command | undefined): string[] {
  return Object.entries(command?.flags ?? {}).flatMap(([name, flag]) =>
    [
      `--${name}`,
      ...(flag.aliases ?? []).map((alias) => `--${alias}`),
      ...[flag.char, ...(flag.charAliases ?? [])]
        .filter((char) => char !== undefined)
        .map((char) => `-${char}`),
    ].map((flagName) => `${typed(id)} ${flagName}`),
  );
}

function newlyRequired(
  id: string,
  before: Command | undefined,
  after: Command | undefined,
): string[] {
  return Object.entries(after?.flags ?? {})
    .filter(([name, flag]) => flag.required === true && before?.flags[name]?.required !== true)
    .map(([name]) => `${typed(id)} --${name}`);
}

function differences(before: string[], after: string[]): { removed: string[]; added: string[] } {
  return {
    removed: before.filter((name) => !after.includes(name)),
    added: after.filter((name) => !before.includes(name)),
  };
}

function typed(id: string): string {
  return id.replaceAll(":", " ");
}

function adminClientChange(current: PackageJson, latest: PackageJson): Change | undefined {
  const now = adminClientVersion(current);
  const before = adminClientVersion(latest);
  if (now === undefined || before === undefined || now === before) return undefined;
  const [nowMajor, nowMinor] = parts(now);
  const [beforeMajor, beforeMinor] = parts(before);
  const reason = `${adminClient} ${before} to ${now}`;
  if (nowMajor !== beforeMajor) return { bump: "major", reason };
  if (nowMinor !== beforeMinor) return { bump: "minor", reason };
  return { bump: "patch", reason };
}

function adminClientVersion(pkg: PackageJson): string | undefined {
  return pkg.dependencies?.[adminClient] ?? pkg.devDependencies?.[adminClient];
}

function bumped(tag: string, bump: Bump): string {
  const [major, minor, patch] = parts(tag.replace(/^v/, ""));
  switch (bump) {
    case "major":
      return `${major + 1}.0.0`;
    case "minor":
      return `${major}.${minor + 1}.0`;
    case "patch":
      return `${major}.${minor}.${patch + 1}`;
    default:
      return bump satisfies never;
  }
}

function parts(version: string): [number, number, number] {
  const match = /^[\^~]?(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (match === null) throw new Error(`not a version: ${version}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function readLatest<T>(path: string | undefined): T {
  if (path === undefined) throw new Error("a latest tag needs its manifest and package.json");
  return readJson<T>(path);
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}
