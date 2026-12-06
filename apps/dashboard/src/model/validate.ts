// Tiny runtime validator helpers (no dependency, NFR-DB-007). Unknown extra fields are ignored.

export class ValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[], context?: string) {
    super(`${context ? context + ": " : ""}${issues.join("; ")}`);
    this.name = "ValidationError";
    this.issues = issues;
  }
}

export type Obj = Record<string, unknown>;

/** Collects issues with field-named paths. Call `done()` to throw if any. */
export class Reader {
  readonly issues: string[] = [];
  constructor(readonly raw: unknown, readonly path: string) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      this.issues.push(`${path}: expected object`);
      this.o = {};
    } else this.o = raw as Obj;
  }
  private o: Obj;
  private p(f: string) {
    return this.path ? `${this.path}.${f}` : f;
  }
  has(f: string) {
    return this.o[f] !== undefined && this.o[f] !== null;
  }
  get(f: string): unknown {
    return this.o[f];
  }
  str(f: string): string {
    const v = this.o[f];
    if (typeof v !== "string" || v === "") {
      this.issues.push(`${this.p(f)}: required string`);
      return "";
    }
    return v;
  }
  optStr(f: string): string | undefined {
    if (!this.has(f)) return undefined;
    const v = this.o[f];
    if (typeof v !== "string") {
      this.issues.push(`${this.p(f)}: expected string`);
      return undefined;
    }
    return v;
  }
  num(f: string): number {
    const v = this.o[f];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      this.issues.push(`${this.p(f)}: required number`);
      return 0;
    }
    return v;
  }
  optNum(f: string): number | undefined {
    if (!this.has(f)) return undefined;
    const v = this.o[f];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      this.issues.push(`${this.p(f)}: expected number`);
      return undefined;
    }
    return v;
  }
  bool(f: string): boolean {
    const v = this.o[f];
    if (typeof v !== "boolean") {
      this.issues.push(`${this.p(f)}: required boolean`);
      return false;
    }
    return v;
  }
  optBool(f: string): boolean | undefined {
    if (!this.has(f)) return undefined;
    if (typeof this.o[f] !== "boolean") {
      this.issues.push(`${this.p(f)}: expected boolean`);
      return undefined;
    }
    return this.o[f] as boolean;
  }
  oneOf<T extends string>(f: string, allowed: readonly T[]): T {
    const v = this.o[f];
    if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) {
      this.issues.push(`${this.p(f)}: must be one of ${allowed.join(", ")}`);
      return allowed[0];
    }
    return v as T;
  }
  optOneOf<T extends string>(f: string, allowed: readonly T[]): T | undefined {
    return this.has(f) ? this.oneOf(f, allowed) : undefined;
  }
  strArray(f: string, required = true): string[] {
    const v = this.o[f];
    if (v === undefined || v === null) {
      if (required) this.issues.push(`${this.p(f)}: required array of strings`);
      return [];
    }
    if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) {
      this.issues.push(`${this.p(f)}: expected array of strings`);
      return [];
    }
    return v as string[];
  }
  /** Array of objects, each validated by `fn(reader)`. */
  list<T>(f: string, fn: (r: Reader) => T, required = true): T[] {
    const v = this.o[f];
    if (v === undefined || v === null) {
      if (required) this.issues.push(`${this.p(f)}: required array`);
      return [];
    }
    if (!Array.isArray(v)) {
      this.issues.push(`${this.p(f)}: expected array`);
      return [];
    }
    return v.map((item, i) => this.child(item, `${f}[${i}]`, fn));
  }
  obj<T>(f: string, fn: (r: Reader) => T): T | undefined {
    if (!this.has(f)) return undefined;
    return this.child(this.o[f], f, fn);
  }
  reqObj<T>(f: string, fn: (r: Reader) => T): T {
    if (!this.has(f)) {
      this.issues.push(`${this.p(f)}: required object`);
      return fn(new Reader({}, this.p(f)).silence());
    }
    return this.child(this.o[f], f, fn);
  }
  private silence() {
    this.issues.length = 0;
    return this;
  }
  child<T>(raw: unknown, name: string, fn: (r: Reader) => T): T {
    const r = new Reader(raw, this.p(name));
    const out = fn(r);
    this.issues.push(...r.issues);
    return out;
  }
  /** Free-form record of primitives. */
  primitives(f: string): Record<string, string | number | boolean> {
    const v = this.o[f];
    if (v === undefined || v === null) return {};
    if (typeof v !== "object" || Array.isArray(v)) {
      this.issues.push(`${this.p(f)}: expected object`);
      return {};
    }
    const out: Record<string, string | number | boolean> = {};
    for (const [k, x] of Object.entries(v as Obj)) {
      if (typeof x === "string" || typeof x === "number" || typeof x === "boolean") out[k] = x;
      else this.issues.push(`${this.p(f)}.${k}: expected string, number or boolean`);
    }
    return out;
  }
  done(context?: string): void {
    if (this.issues.length) throw new ValidationError(this.issues, context);
  }
}

export function parseWith<T>(raw: unknown, fn: (r: Reader) => T, context?: string): T {
  const r = new Reader(raw, "");
  const out = fn(r);
  r.done(context);
  return out;
}

const ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;
/** Date-only or full ISO 8601 with an explicit UTC or offset designator. */
export function isIsoDate(s: string): boolean {
  return ISO.test(s) && !Number.isNaN(Date.parse(s));
}
