// Checks that the packages of "fork/out" work together, with the original names.
import assert from "node:assert/strict";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const out = join(import.meta.dirname, "out");
const modules = join(import.meta.dirname, "smoke/node_modules");
rmSync(join(import.meta.dirname, "smoke"), { recursive: true, force: true });
for (const dir of readdirSync(out)) {
  const name = dir.replace("socket.io-component-", "@socket.io/component-");
  cpSync(join(out, dir), join(modules, name), { recursive: true });
  // the third-party dependencies which are not hoisted
  const nested = join(import.meta.dirname, "../packages", dir, "node_modules");
  if (existsSync(nested)) {
    cpSync(nested, join(modules, name, "node_modules"), { recursive: true });
  }
}

const require = createRequire(join(modules, "index.js"));
const { Server } = require("socket.io");
const fromFork = (name) => {
  const path = require.resolve(name);
  assert.ok(path.startsWith(modules), path);
  return path;
};
["engine.io", "socket.io-adapter", "socket.io-parser"].forEach(fromFork);
fromFork("@socket.io/component-emitter");

const esm = await import(
  pathToFileURL(join(modules, "socket.io/wrapper.mjs")).href
);
assert.equal(esm.Server, Server);

const io = new Server(0, { connectionStateRecovery: {} });
const { port } = io.httpServer.address();
const { version } = require("socket.io/package.json");
io.on("connection", (socket) => {
  socket.join("room");
  socket.on("echo", (value, cb) => cb(value));
});

for (const transports of [["polling"], ["websocket"]]) {
  const socket = require("socket.io-client").io(`http://localhost:${port}`, {
    transports,
    forceNew: true,
  });
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
  });
  const value = { a: 1, b: Buffer.from([1, 2]) };
  const res = await socket.timeout(2000).emitWithAck("echo", value);
  assert.deepEqual(res, value);

  const received = new Promise((resolve) => socket.on("hello", resolve));
  io.to("room").except("other").emit("hello", "world");
  assert.equal(await received, "world");
  socket.close();
}

const bundle = await fetch(`http://localhost:${port}/socket.io/socket.io.js`);
assert.equal(bundle.headers.get("etag"), `"${version}"`);
assert.equal(
  await bundle.text(),
  readFileSync(join(out, "socket.io-client/dist/socket.io.js"), "utf8"),
);

io.close();
console.log("ok");
