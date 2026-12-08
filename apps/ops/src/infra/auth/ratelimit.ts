import type { Clock } from "@/infra/clock";

/**
 * In-memory failed-login limiter (D-20).
 * shortcut: resets on restart and works for one process only; persist it if the app is ever exposed or scaled out.
 */
export class LoginLimiter {
  private failures = new Map<string, number[]>();

  constructor(
    private clock: Clock,
    private max = 5,
    private windowMs = 15 * 60_000,
  ) {}

  private recent(key: string): number[] {
    const cutoff = this.clock.now().getTime() - this.windowMs;
    const kept = (this.failures.get(key) ?? []).filter((t) => t > cutoff);
    if (kept.length) this.failures.set(key, kept);
    else this.failures.delete(key);
    return kept;
  }

  isBlocked(key: string): boolean {
    return this.recent(key).length >= this.max;
  }

  recordFailure(key: string): void {
    if (this.failures.size > 10_000) for (const k of [...this.failures.keys()]) this.recent(k); // bound memory
    this.failures.set(key, [...this.recent(key), this.clock.now().getTime()]);
  }

  reset(key: string): void {
    this.failures.delete(key);
  }
}
