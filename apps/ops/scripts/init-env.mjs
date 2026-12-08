import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const target = new URL("../.env.local", import.meta.url);
if (existsSync(target)) {
  console.error(".env.local already exists. Not overwriting. Delete it first to regenerate.");
  process.exit(1);
}
// 48 random bytes -> 64 base64url chars (>= 32 bytes of entropy).
writeFileSync(target, `OPS_SESSION_SECRET=${randomBytes(48).toString("base64url")}\n`, { mode: 0o600 });
console.log("Wrote .env.local with a new OPS_SESSION_SECRET.");
