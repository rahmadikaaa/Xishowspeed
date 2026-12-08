// Runs once when the server starts. Invalid config throws and stops startup.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { loadConfig } = await import("@/infra/config");
  try {
    loadConfig();
  } catch (e) {
    console.error(`\n${(e as Error).message}\n`);
    process.exit(1); // Next otherwise keeps serving 500s after a failed hook.
  }
}
