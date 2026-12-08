import { openDb, type Db } from "@/infra/db/connection";
import { migrate } from "@/infra/db/migrate";

/** Fresh in-memory database built through the real migrations. */
export function createTestDb(): Db {
  const db = openDb(":memory:");
  migrate(db);
  return db;
}
