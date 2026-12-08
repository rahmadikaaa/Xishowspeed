import { z } from "zod";

const schema = z.object({
  OPS_SESSION_SECRET: z
    .string({ error: "OPS_SESSION_SECRET is required" })
    .min(32, "OPS_SESSION_SECRET must be at least 32 characters"),
  OPS_DB_PATH: z.string().min(1).default("data/ops.db"),
  OPS_BIND_HOST: z.string().min(1).default("127.0.0.1"),
  OPS_PORT: z.coerce.number().int().min(1).max(65535).default(3100),
  OPS_TZ: z.string().min(1).default("Asia/Jakarta"),
  OPS_CANON_SOURCE: z.string().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Config = z.infer<typeof schema>;

export class ConfigError extends Error {}

/** Parses and validates env. Throws ConfigError with a readable message. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  // Treat empty strings (as in .env.example) as unset.
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== ""));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".") || "env"}: ${i.message}`);
    throw new ConfigError(
      `Invalid configuration. Fix .env.local (run \`npm run init-env\` to create it):\n${lines.join("\n")}`,
    );
  }
  return result.data;
}
