import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const venvPython = process.platform === "win32"
  ? path.join(root, ".venv", "Scripts", "python.exe")
  : path.join(root, ".venv", "bin", "python");
const python = process.env.PYTHON || venvPython;

if (!process.env.PYTHON && !existsSync(python)) {
  console.error("Python virtual environment not found. Create .venv and install services/api/requirements-dev.txt first.");
  process.exit(1);
}

const child = spawn(python, process.argv.slice(2), {
  stdio: "inherit",
  env: {
    ...process.env,
    PYTHONPATH: path.join(root, "services", "api"),
  },
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
