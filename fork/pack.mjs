// Creates the packages of this fork in "fork/out", from the compiled packages of the monorepo.
//
// usage: node fork/pack.mjs <revision>
//
// "socket.io" 4.8.4 is published as "@monkeymed/socket.io" 4.8.401 for the first revision. This is not a prerelease
// version, so that it matches the usual ranges ("^4.8.0") of the peer dependencies of other packages.
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const PACKAGES = [
  "socket.io-component-emitter",
  "engine.io-parser",
  "engine.io-client",
  "engine.io",
  "socket.io-parser",
  "socket.io-adapter",
  "socket.io-client",
  "socket.io",
];
const REPOSITORY = "https://github.com/MonkeyMed/socket.io";

const revision = Number(process.argv[2]);
if (!Number.isInteger(revision) || revision < 1 || revision > 99) {
  throw new Error("the revision must be between 1 and 99");
}

const root = join(import.meta.dirname, "..");
const out = join(import.meta.dirname, "out");
const readManifest = (dir) =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));

rmSync(out, { recursive: true, force: true });
mkdirSync(out);

// the server serves the client bundles, which are only updated for each release upstream
cpSync(
  join(root, "packages/socket.io-client/dist"),
  join(root, "packages/socket.io/client-dist"),
  { recursive: true },
);

const forks = new Map();
for (const dir of PACKAGES) {
  const { name, version } = readManifest(join(root, "packages", dir));
  const [major, minor, patch] = version.split(".");
  forks.set(name, {
    dir,
    name: `@monkeymed/${name.replace("@socket.io/", "")}`,
    version: `${major}.${minor}.${Number(patch) * 100 + revision}`,
  });
}

for (const [name, fork] of forks) {
  const target = join(out, fork.dir);
  mkdirSync(target);
  const [{ filename }] = JSON.parse(
    execFileSync(
      "npm",
      ["pack", "--json", "--ignore-scripts", "--pack-destination", out],
      { cwd: join(root, "packages", fork.dir), encoding: "utf8" },
    ),
  );
  const archive = join(out, filename);
  execFileSync("tar", ["-xzf", archive, "-C", target, "--strip-components=1"]);
  rmSync(archive);

  const manifest = readManifest(target);
  manifest.name = fork.name;
  manifest.version = fork.version;
  manifest.description = `${manifest.description ?? name} (fork of ${name})`;
  manifest.repository = {
    type: "git",
    url: `git+${REPOSITORY}.git`,
    directory: `packages/${fork.dir}`,
  };
  manifest.homepage = `${REPOSITORY}/blob/monkeymed/main/FORK.md`;
  manifest.publishConfig = { registry: "https://npm.pkg.github.com" };
  delete manifest.bugs;
  delete manifest.scripts;
  delete manifest.devDependencies;
  // the aliases keep the original names in "node_modules", so the imports do not change
  for (const dependency of Object.keys(manifest.dependencies ?? {})) {
    const other = forks.get(dependency);
    if (other) {
      manifest.dependencies[dependency] = `npm:${other.name}@${other.version}`;
    }
  }
  writeFileSync(
    join(target, "package.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log(`${fork.name}@${fork.version}`);
}
