import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPhase1Environment } from "./phase1-environment.mjs";
import { createClinicalFixture, clinicalPreviewEmail } from "./phase5-fixture.mjs";

const env = createPhase1Environment(); env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3105";
await mkdir(env.NIVARA_DEMO_DATA_DIR, { recursive: true });
await writeFile(path.join(env.NIVARA_DEMO_DATA_DIR, "nivara-demo.json"), JSON.stringify(createClinicalFixture()));
console.log(`Disposable clinical preview at http://127.0.0.1:3105/login. Synthetic doctor ${clinicalPreviewEmail}. Use any local-demo password of at least six characters. External credentials and providers are disabled.`);
console.log(`Synthetic records at ${env.NIVARA_DEMO_DATA_DIR}`);
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3105"], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
child.on("exit", (code) => { process.exitCode = code ?? 1; });
