// Starts the backend and the frontend together, and stops both when either one stops.
import { spawn } from "node:child_process";
import { connect } from "node:net";
import path from "node:path";
import { fail, root, setUp } from "./setup.mjs";

const backendPort = process.env.SUPPORT_BACKEND_PORT ?? "8780";
const frontendPort = process.env.SUPPORT_FRONTEND_PORT ?? "5180";
const address = `http://localhost:${frontendPort}`;

function answers(port, host) {
  return new Promise((resolve) => {
    const socket = connect({ port: Number(port), host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

const isUsed = async (port) => (await answers(port, "127.0.0.1")) || (await answers(port, "::1"));

async function waitFor(url) {
  while (!stopping) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not started yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

setUp();
for (const port of [backendPort, frontendPort]) {
  if (await isUsed(port)) {
    fail(
      `Port ${port} is in use. Support may already be running: try ${address}, or stop it first.`,
    );
  }
}

console.log("Starting Support...");
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill();
}

function start(name, command, args) {
  const child = spawn(command, args, { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
  children.push(child);
  child.on("error", (error) => {
    console.error(`The ${name} didn't start: ${error.message}`);
    stop(1);
  });
  child.on("exit", () => {
    if (!stopping) console.error(`The ${name} stopped, so Support is closing.`);
    stop(1);
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

start("backend", "uv", [
  ...["run", "--no-sync", "uvicorn", "support.main:app", "--app-dir", "backend"],
  ...["--reload", "--reload-dir", "backend"],
  ...["--host", "127.0.0.1", "--port", backendPort, "--log-level", "warning"],
]);
await waitFor(`http://127.0.0.1:${backendPort}/api/health`);
if (!stopping) {
  start("frontend", process.execPath, [
    path.join(root, "node_modules", "vite", "bin", "vite.js"),
    ...["frontend", "--port", frontendPort, "--strictPort", "--logLevel", "warn"],
    // Vite allows one server per project, but the tests start a second one on another port
    "--bypass-lock",
  ]);
  await waitFor(address);
}
if (!stopping) {
  console.log(`\nSupport is ready. Open ${address} in your browser.`);
  console.log("Press Ctrl+C here to stop it.\n");
}
