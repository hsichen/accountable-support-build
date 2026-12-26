// Installs whatever is missing. It uses only what comes with Node, since it runs before npm install.
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command, args) {
  const { status, error } = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  if (error || status !== 0) {
    fail(
      "Setup didn't finish. Check your internet connection and the messages above, then try again.",
    );
  }
}

function packagesAreCurrent() {
  const installed = path.join(root, "node_modules", ".package-lock.json");
  const wanted = path.join(root, "package-lock.json");
  return existsSync(installed) && statSync(installed).mtimeMs >= statSync(wanted).mtimeMs;
}

export function setUp() {
  if (Number(process.versions.node.split(".")[0]) < 24) {
    fail(
      `Support needs Node.js 24 or later, and this is ${process.version}. Get it from https://nodejs.org`,
    );
  }
  if (spawnSync("uv", ["--version"]).error) {
    fail("Support needs uv, which isn't installed. README.md says how to install it.");
  }
  if (!packagesAreCurrent()) {
    console.log("Installing the frontend's packages. This can take a minute.");
    // npm is a script, so run it with Node: Windows can't start it directly
    run(process.execPath, [process.env.npm_execpath, "ci", "--no-audit", "--no-fund"]);
  }
  run("uv", ["sync", "--quiet"]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) setUp();
