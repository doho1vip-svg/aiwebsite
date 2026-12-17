import { spawn } from "node:child_process";

const port = process.env.PORT || "3000";
if (!/^\d{2,5}$/.test(port)) {
  throw new Error("PORT must be a numeric TCP port.");
}

const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const child = spawn(
  pnpm,
  ["--filter", "@northline/web", "exec", "next", "start", "--hostname", "0.0.0.0", "--port", port],
  { stdio: "inherit", env: process.env },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
