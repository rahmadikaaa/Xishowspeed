import readline from "node:readline";
import { DomainError } from "../src/domain/errors";
import { systemClock } from "../src/infra/clock";
import { loadConfig } from "../src/infra/config";
import { openDb } from "../src/infra/db/connection";
import { uuidGenerator } from "../src/infra/ids";
import { MIN_PASSWORD_LENGTH, passwordPolicyError } from "../src/infra/auth/password";
import { createOwner } from "../src/services/auth";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* optional */
}

// Interactive: a TTY hides the password. Piped input (no TTY) is read line by line, for scripted checks.
const lines = process.stdin.isTTY ? null : readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]();

async function ask(question: string, hidden = false): Promise<string> {
  process.stdout.write(question);
  if (lines) return ((await lines.next()).value as string | undefined) ?? "";
  if (!hidden) {
    const rl = readline.createInterface({ input: process.stdin });
    return new Promise((resolve) => rl.once("line", (l) => (rl.close(), resolve(l))));
  }
  return new Promise((resolve, reject) => {
    let buf = "";
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    const done = (fn: () => void) => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.off("data", onData);
      process.stdout.write("\n");
      fn();
    };
    const onData = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") return done(() => resolve(buf));
        if (c === "\u0003") return done(() => reject(new Error("Cancelled.")));
        buf = c === "\u007f" || c === "\b" ? buf.slice(0, -1) : buf + c;
      }
    };
    process.stdin.on("data", onData);
  });
}

async function main() {
  const { OPS_DB_PATH } = loadConfig();
  const db = openDb(OPS_DB_PATH);
  try {
    const username = await ask("Owner username: ");
    const displayName = await ask("Display name: ");
    const password = await ask(`Password (min ${MIN_PASSWORD_LENGTH} characters): `, true);
    const problem = passwordPolicyError(password);
    if (problem) throw new DomainError("VALIDATION_ERROR", problem);
    if (password !== (await ask("Repeat password: ", true))) throw new DomainError("VALIDATION_ERROR", "Passwords do not match.");
    await createOwner({ db, clock: systemClock, ids: uuidGenerator }, { username, displayName, password });
    console.log("Owner created.");
  } finally {
    db.close();
  }
}

main().catch((e) => {
  console.error(e instanceof DomainError || e instanceof Error ? `seed:owner failed: ${e.message}` : e);
  process.exit(1);
});
