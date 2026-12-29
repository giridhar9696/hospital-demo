import { spawn } from "node:child_process";
import { createPhase1Environment } from "./phase1-environment.mjs";

const env = createPhase1Environment();
console.log("Local demo regression environment at http://127.0.0.1:3101");
console.log(`Disposable records at ${env.NIVARA_DEMO_DATA_DIR}`);
console.log("Supabase and payment provider credentials are disabled. Use synthetic data only.");
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3101"], {
  env,
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
