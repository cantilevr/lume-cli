import { readFileSync } from "node:fs";

type Bump = "major" | "minor" | "patch";

type Flag = { required?: boolean };

type Manifest = { commands: Record<string, { flags: Record<string, Flag> }> };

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

function following(tag: string, ...changes: (Change | undefined)[]): Next {
  const change = largest(changes.filter((c) => c !== undefined));
  return { version: bumped(tag, change.bump), bump: change.bump, reason: change.reason };
}

function largest(changes: Change[]): Change {
  const [top] = changes.toSorted((a, b) => rank[b.bump] - rank[a.bump]);
  if (top === undefined) return { bump: "patch", reason: "no change to the commands" };
  const reasons = changes.filter((c) => c.bump === top.bump).map((c) => c.reason);
  return { bump: top.bump, reason: reasons.join("; ") };
}

function manifestChange(current: Manifest, latest: Manifest): Change | undefined {
  const breaking: string[] = [];
  const added: string[] = [];
  for (const [id, command] of Object.entries(latest.commands)) {
    const now = current.commands[id];
    if (now === undefined) {
      breaking.push(`${id} removed`);
      continue;
    }
    for (const name of Object.keys(command.flags)) {
      if (now.flags[name] === undefined) breaking.push(`${id} --${name} removed`);
    }
    for (const [name, flag] of Object.entries(now.flags)) {
      const before = command.flags[name];
      if (flag.required === true && before?.required !== true) {
        breaking.push(`${id} --${name} required`);
      } else if (before === undefined) {
        added.push(`${id} --${name} added`);
      }
    }
  }
  for (const id of Object.keys(current.commands)) {
    if (latest.commands[id] === undefined) added.push(`${id} added`);
  }
  if (breaking.length > 0) return { bump: "major", reason: breaking.join(", ") };
  if (added.length > 0) return { bump: "minor", reason: added.join(", ") };
  return undefined;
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
