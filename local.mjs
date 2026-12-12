import { serve } from "./server.mjs";
import { spawn } from "node:child_process";
import net from "node:net";
import os from "node:os";
import { existsSync } from "node:fs";
const host = process.env.HOST || "127.0.0.1";
const children = [];
const portal = serve(true);
function stop(code) {
  portal.close();
  for (const c of children) c.kill();
  process.exitCode = code;
}
for (const sig of ["SIGINT", "SIGTERM"]) process.once(sig, () => stop(0));
function busy(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}
try {
  for (const [name, port] of [
    ["dawnwalker-companion", 4747],
    ["gta6-map-data", 8080],
  ]) {
    const cwd = new URL("../" + name + "/", import.meta.url);
    if (!existsSync(new URL("server.mjs", cwd)))
      throw Error("Missing companion directory: " + name);
    if (await busy(port)) {
      console.warn(
        "Port already in use. Verify the local companion before opening this port:",
        port,
      );
      continue;
    }
    const child = spawn(process.execPath, ["server.mjs"], {
      cwd,
      stdio: "inherit",
      env: { ...process.env, PORT: String(port), HOST: host },
    });
    children.push(child);
    child.on("exit", () => {
      if (!child.killed) console.warn(name + " stopped. Check port " + port);
    });
  }
  portal.on("error", (err) => {
    console.error(err.message);
    stop(1);
  });
  portal.listen(4173, host, () => {
    console.log("No Quest Left · http://localhost:4173");
    if (host === "0.0.0.0")
      for (const ip of Object.values(os.networkInterfaces()).flat())
        if (ip.family === "IPv4" && !ip.internal)
          console.log("Private network · http://" + ip.address + ":4173");
  });
} catch (e) {
  console.error(e.message);
  stop(1);
}
