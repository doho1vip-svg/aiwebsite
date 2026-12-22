import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const port = process.env.PORT || "3000";
if (!/^\d{2,5}$/.test(port)) {
  throw new Error("PORT must be a numeric TCP port.");
}

const web = new URL("../apps/web/", import.meta.url);
const requireWeb = createRequire(new URL("package.json", web));
const next = requireWeb.resolve("next/dist/bin/next");
const child = spawn(
  process.execPath,
  [next, "start", "--hostname", "0.0.0.0", "--port", port],
  { cwd: fileURLToPath(web), stdio: "inherit", env: process.env },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
