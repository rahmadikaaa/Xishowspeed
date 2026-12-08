import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { systemClock } from "../src/infra/clock";
import { loadConfig } from "../src/infra/config";
import { openDb } from "../src/infra/db/connection";
import { migrate } from "../src/infra/db/migrate";
import { seedFirstVideo } from "../src/infra/db/seed";
import { uuidGenerator } from "../src/infra/ids";
try {
  process.loadEnvFile(".env.local");
} catch {
  /* optional */
}
// The canon markdown stays authoritative (D-09): the seed records its path and hash so drift can be detected later.
const canonPath = path.resolve(process.cwd(), "../../docs/DIKA-ISHOWSPEED-AGENT-DOCS/knowledge/02-creative-canon.md");
const sha256 = createHash("sha256").update(readFileSync(canonPath)).digest("hex");
const db = openDb(loadConfig().OPS_DB_PATH);
try {
  migrate(db);
  const n = seedFirstVideo(db, { clock: systemClock, ids: uuidGenerator }, { path: "docs/DIKA-ISHOWSPEED-AGENT-DOCS/knowledge/02-creative-canon.md", sha256 });
  const owner = db.prepare("SELECT 1 FROM member WHERE system_role = 'owner'").get();
  console.log(`Seed done: ${n} rows inserted.${owner ? "" : " No owner yet: run npm run seed:owner, then npm run seed again for the team roles."}`);
} finally {
  db.close();
}