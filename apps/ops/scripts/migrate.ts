import { loadConfig } from "../src/infra/config";
import { openDb } from "../src/infra/db/connection";
import { migrate } from "../src/infra/db/migrate";

// Reads .env.local if present (Node >= 20.12 / 21.7 loadEnvFile).
try {
  process.loadEnvFile(".env.local");
} catch {
  /* optional */
}

const { OPS_DB_PATH } = loadConfig();
const db = openDb(OPS_DB_PATH);
try {
  console.log(`Database ${OPS_DB_PATH} is at schema version ${migrate(db)}.`);
} finally {
  db.close();
}
