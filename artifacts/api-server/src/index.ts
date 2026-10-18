// Retain the managed API artifact and its allocated port, while serving the
// requested Python application. No Express server or second workflow is started.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const artifactDir = path.resolve(here, "..");
const root = path.resolve(artifactDir, "../..");
const python = path.join(root, ".pythonlibs/bin/python3");
const port = Number(process.env.PORT);
if (!Number.isInteger(port) || port < 1) throw new Error("PORT is required.");
const child = spawn(existsSync(python) ? python : "python3", [
  "-m", "gunicorn", "--chdir", artifactDir, "--bind", `0.0.0.0:${port}`,
  "--workers", "1", "--threads", "8", "--timeout", "90",
  "--access-logfile", "-", "--access-logformat", "%(m)s %(U)s %(s)s",
  "backend.app:app",
], { env: process.env, stdio: "inherit" });
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => child.kill(signal));
}
child.on("error", () => { console.error("Unable to start Python API."); process.exit(1); });
child.on("exit", code => process.exit(code ?? 0));
