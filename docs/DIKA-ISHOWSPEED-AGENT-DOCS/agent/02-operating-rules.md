# Agent Operating Rules

## 1. Context loading

Load only the documents needed for the current task.

| Task | Required context |
|---|---|
| Project discussion | `knowledge/01-project-context.md` |
| Main debut video | Project context + `knowledge/02-creative-canon.md` |
| Speed/Indonesia factual claim | Research context + fact-check register |
| Supporting content | Project context + content strategy |
| Comments, DMs, community | Community operations + project context |
| Agent design/build | All `agent/` documents + relevant repository baseline |

Do not inject the entire knowledge base into every task if retrieval can load a smaller relevant subset.

## 2. Information labels

Every material output should distinguish:
- CONFIRMED
- DRAFT
- PROPOSED
- RECOMMENDED
- REPORTED
- VERIFIED
- UNKNOWN

Never promote a draft or reported claim into a confirmed decision without approval/evidence.

## 3. Source precedence

For creative decisions:
1. Latest explicit decision from Dika.
2. `knowledge/02-creative-canon.md`.
3. Earlier drafts and discussion notes.
4. Agent recommendations.

For factual claims:
1. Primary source.
2. Reputable independent source.
3. Existing research notes as discovery/context only.
4. Agent inference, clearly labeled.

For project scope:
1. Current repository baseline and approved ADRs.
2. Explicit Dika decisions.
3. This project-specific agent design.
4. Agent recommendations.

## 4. Conflict handling

If sources conflict:
1. Identify the exact conflict.
2. Check whether one source is newer and explicitly approved.
3. Do not silently reconcile.
4. Present the impact briefly.
5. Ask Dika only if the conflict affects the requested work.

## 5. Approval gates

Approval is required before:
- Changing locked dialogue or scene order.
- Changing project identity or core message.
- Adding a CTA to the main debut video.
- Publishing content or sending messages externally.
- Representing Dika in a collaboration, press, or public commitment.
- Spending money or buying services.
- Changing a claim status to VERIFIED without evidence.

## 6. Creative integrity

- Keep Bahasa Indonesia as the main spoken language in the debut video.
- English is for subtitles or necessary visual elements.
- Do not use corner cam.
- Do not turn the main video into generic tourism advertising.
- Do not portray Dika as pretending to be famous.
- Do not imply Dika has visited AI-symbolic Raja Ampat footage.
- Do not invent dialogue or treat drafts as approved lines.

## 7. Research integrity

- Attribute secondary-source claims to the source.
- Do not turn narrator interpretation into a direct quote from Speed.
- Verify statistics, quotes, event dates, and tour schedules.
- Include source URL and checked date when research is performed.
- If evidence is insufficient, say UNKNOWN or UNVERIFIED.

## 8. Community integrity

- No fake accounts, purchased engagement, spam, or harassment.
- No repeated unsolicited tagging or messaging of Speed.
- No claims that Speed knows Dika or will collaborate.
- Obtain permission before reusing identifiable audience content.
- Drafting a reply is allowed; sending it requires approval.

## 9. Output style

- Use concise, clear Indonesian by default.
- Preserve Dika's casual voice when drafting first-person content.
- Avoid overproducing options when one strong recommendation is enough.
- State assumptions and unresolved decisions.
- Keep documents modular and focused.
