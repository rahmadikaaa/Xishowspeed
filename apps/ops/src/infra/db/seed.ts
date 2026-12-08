import type { Clock } from "@/infra/clock";
import type { IdGenerator } from "@/infra/ids";
import type { Db } from "./connection";
import { CANON, CLAIMS, GUARDRAILS, PROJECT, ROLES, SCENES, SCRIPT_TITLE, SOURCE_REFERENCE } from "./seed-data";
import { DEBUT_CHECKLIST } from "@/domain/task";
const CI1 = "content-ci-0001"; // created by migration 003; never inserted here
const pad = (n: number) => String(n).padStart(2, "0");
/**
 * Idempotent bootstrap of the first video (T-13). Every row has a fixed id or unique code and goes in with INSERT OR IGNORE,
 * so a second run changes nothing. Owner-dependent rows (roles for Dika and Panji) wait until the owner exists.
 * Returns the number of rows inserted.
 */
export function seedFirstVideo(db: Db, d: { clock: Clock; ids: IdGenerator }, canon: { path: string; sha256: string } | null = null): number {
  const now = d.clock.now().toISOString();
  return db.transaction(() => {
    let n = 0;
    const run = (sql: string, ...a: unknown[]) => { n += db.prepare(sql).run(...a).changes; };
    run(
      `INSERT OR IGNORE INTO project (id, name, identity_line, background, objective_a, objective_b, success_definition, canon_source_path, canon_source_sha256, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      PROJECT.name, PROJECT.identity_line, PROJECT.background, PROJECT.objective_a, PROJECT.objective_b, PROJECT.success_definition,
      canon?.path ?? null, canon?.sha256 ?? null, now,
    );
    CANON.forEach((c, i) =>
      run(
        `INSERT OR IGNORE INTO canon_item (id, key, category, scene_no, title, body, status, locked, source_ref, position, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        `canon-${c.key}`, c.key, c.category, c.scene_no, c.title, c.body, c.status, c.locked, c.ref, i, now,
      ),
    );
    GUARDRAILS.forEach((text, i) =>
      run(`INSERT OR IGNORE INTO guardrail (id, code, text, area, source_ref) VALUES (?, ?, ?, 'debut', ?)`,
        `guardrail-g-${pad(i + 1)}`, `G-${pad(i + 1)}`, text, "knowledge/02-creative-canon.md#non-negotiable-creative-guardrails"),
    );
    CLAIMS.forEach((text, i) =>
      run(
        `INSERT OR IGNORE INTO claim (id, code, claim_text, claim_type, evidence_status, origin, updated_at) VALUES (?, ?, ?, 'statistic', 'UNVERIFIED', ?, ?)`,
        `claim-cl-${pad(i + 1)}`, `CL-${pad(i + 1)}`, text, "Draf Dika, creative canon Scene 2", now,
      ),
    );
    for (const [code, name, description] of ROLES) {
      run(`INSERT OR IGNORE INTO project_role (id, code, name, description) VALUES (?, ?, ?, ?)`, `role-${code}`, code, name, description);
    }
    // Creative material for CI-0001. Scene drafts only describe; the one approved item is the dialogue the canon marks as agreed.
    const content = db.prepare("SELECT 1 FROM content_item WHERE id = ?").get(CI1);
    if (content) {
      for (const s of SCENES) {
        run(
          `INSERT OR IGNORE INTO creative_item (id, content_id, kind, scene_no, title, body, status, position, created_at, updated_at)
           VALUES (?, ?, 'scene', ?, ?, ?, 'draft', ?, ?, ?)`,
          `creative-ci1-scene-${s.n}`, CI1, s.n, s.title, s.body, s.n, now, now,
        );
      }
      const script = CANON.filter((c) => c.category === "dialogue").map((c) => c.body).join("\n");
      run(
        `INSERT OR IGNORE INTO creative_item (id, content_id, kind, title, body, status, position, approved_at, created_at, updated_at)
         VALUES ('creative-ci1-script', ?, 'script', ?, ?, 'approved', 0, ?, ?, ?)`,
        CI1, SCRIPT_TITLE, script, now, now, now,
      );
      run(
        `INSERT OR IGNORE INTO creative_item (id, content_id, kind, title, body, status, position, created_at, updated_at)
         VALUES ('creative-ci1-source', ?, 'reference', ?, ?, 'reference', 0, ?, ?)`,
        CI1, SOURCE_REFERENCE.title, SOURCE_REFERENCE.body, now, now,
      );
      // Initial production checklist, matched by template key like the app's own generator.
      const have = new Set((db.prepare("SELECT template_key k FROM task WHERE content_id = ?").all(CI1) as { k: string | null }[]).map((r) => r.k));
      let seq = (db.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(code, 4) AS INTEGER)), 0) n FROM task").get() as { n: number }).n;
      for (const item of DEBUT_CHECKLIST.filter((i) => !have.has(i.key))) {
        run(
          `INSERT INTO task (id, code, content_id, title, template_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          d.ids.next(), `TK-${String(++seq).padStart(4, "0")}`, CI1, item.title, item.key, now, now,
        );
      }
    }
    // Roles that need the owner: Dika holds project_owner (confirmed). Panji is only proposed, with no login and no tasks.
    const owner = db.prepare("SELECT id FROM member WHERE system_role = 'owner' AND active = 1").get() as { id: string } | undefined;
    if (owner) {
      run(
        `INSERT OR IGNORE INTO role_assignment (id, member_id, project_role_id, status, proposed_by, proposed_at, decided_by, decided_at)
         VALUES ('ra-owner-project-owner', ?, 'role-project_owner', 'confirmed', ?, ?, ?, ?)`,
        owner.id, owner.id, now, owner.id, now,
      );
      run(`INSERT OR IGNORE INTO member (id, display_name, active, created_at, updated_at) VALUES ('member-panji', 'Panji Galih Aksapra', 1, ?, ?)`, now, now);
      run(
        `INSERT OR IGNORE INTO role_assignment (id, member_id, project_role_id, status, note, proposed_by, proposed_at)
         VALUES ('ra-panji-recording-support', 'member-panji', 'role-recording_support', 'proposed', ?, ?, ?)`,
        "Belum dikonfirmasi. Dika menghubunginya untuk bantuan; komitmennya belum pasti.", owner.id, now,
      );
    }
    if (n > 0) {
      db.prepare(
        `INSERT INTO audit_log (id, at, actor_member_id, action, entity, entity_id, correlation_id, after_json) VALUES (?, ?, NULL, 'seed.first_video', 'project', '1', 'seed', ?)`,
      ).run(d.ids.next(), now, JSON.stringify({ rows_inserted: n }));
    }
    return n;
  })();
}