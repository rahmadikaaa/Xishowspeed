import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Domain is pure TypeScript (design.md 2.2 rule 1): no next, database, or infra imports.
const domainBoundary = {
  files: ["src/domain/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { regex: "^next(/|$)", message: "domain must not import next" },
          { regex: "^better-sqlite3$", message: "domain must not import the database" },
          { regex: "(^|/)infra(/|$)", message: "domain must not import infra" },
        ],
      },
    ],
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  domainBoundary,
  globalIgnores([".next/**", "out/**", "next-env.d.ts", "coverage/**", "data/**"]),
]);
