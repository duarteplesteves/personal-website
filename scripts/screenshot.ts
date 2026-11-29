// Screenshot dev-server pages at an exact viewport, then stop the server.
// Usage: nub run screenshot <path> <out.png> [<path> <out.png> ...]
// Env: WIDTH (1280), HEIGHT (900), PORT (5199), CHROME (macOS Chrome path).
// Uses DevTools emulation because headless Chrome clamps --window-size to at least 500px wide.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const shots = process.argv.slice(2);
if (shots.length === 0 || shots.length % 2 !== 0) {
  console.error("usage: nub run screenshot <path> <out.png> [<path> <out.png> ...]");
  process.exit(2);
}
const pairs = shots.flatMap((path, index) => {
  const out = shots[index + 1];
  return index % 2 === 0 && out !== undefined ? [[path, out] as const] : [];
});
const width = Number(process.env.WIDTH ?? 1280);
const height = Number(process.env.HEIGHT ?? 900);
const port = process.env.PORT ?? "5199";
const chromePath =
  process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// detached: own process group, so stopping it also stops vite and its workers.
const server = spawn("nub", ["run", "dev", "--port", port, "--strictPort"], { detached: true });
const profile = await mkdtemp(join(tmpdir(), "screenshot-chrome-"));
const chrome = spawn(
  chromePath,
  ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
  { stdio: "ignore" },
);
const stop = async () => {
  try {
    if (server.pid !== undefined) process.kill(-server.pid);
  } catch {} // the server already exited, e.g. on a busy port
  const exited = once(chrome, "exit");
  chrome.kill();
  await exited; // Chrome writes to its profile until it exits
  await rm(profile, { recursive: true, force: true });
};

try {
  await new Promise<void>((resolve, reject) => {
    let log = "";
    const read = (chunk: Buffer) => {
      log += chunk;
      // Errors first, and "ready in <ms>", because the busy-port error says "already in use".
      if (/error/i.test(log)) reject(new Error(log));
      else if (/ready in \d/.test(log)) resolve();
    };
    server.stdout.on("data", read);
    server.stderr.on("data", read);
    server.on("exit", () => reject(new Error(log)));
  });

  let devtoolsPort = "";
  for (let attempt = 0; attempt < 40 && devtoolsPort === ""; attempt++) {
    devtoolsPort = await readFile(join(profile, "DevToolsActivePort"), "utf8")
      .then((text) => text.split("\n")[0] ?? "")
      .catch(() => "");
    if (devtoolsPort === "") await sleep(250);
  }
  // SAFETY: Chrome's DevTools /json/list endpoint returns this shape; the page lookup below fails loudly if not.
  const targets = (await (
    await fetch(`http://127.0.0.1:${devtoolsPort}/json/list`)
  ).json()) as Array<{
    type: string;
    webSocketDebuggerUrl: string;
  }>;
  const page = targets.find((target) => target.type === "page");
  if (page === undefined) throw new Error("Chrome opened no page");

  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let nextId = 0;
  const pending = new Map<number, (result: Record<string, unknown>) => void>();
  const events = new Map<string, () => void>();
  socket.onmessage = (message) => {
    const data = JSON.parse(String(message.data));
    if (data.error) throw new Error(JSON.stringify(data.error));
    pending.get(data.id)?.(data.result);
    events.get(data.method)?.();
  };
  const send = (method: string, params: Record<string, unknown> = {}) =>
    new Promise<Record<string, unknown>>((resolve) => {
      const id = ++nextId;
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
  });
  for (const [path, out] of pairs) {
    const loaded = new Promise<void>((resolve) => events.set("Page.loadEventFired", resolve));
    await send("Page.navigate", { url: `http://localhost:${port}${path}` });
    await loaded;
    await sleep(300); // let fonts and the enhancement script settle
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(out, Buffer.from(String(data), "base64"));
    console.log(out);
  }
  socket.close();
} finally {
  await stop();
}
