# Agent Design Index

Folder ini menjelaskan kebutuhan perilaku agent project Dika × IShowSpeed. Dokumen ini belum merupakan implementasi teknis atau spesifikasi API.

## Documents

- `01-agent-charter.md` — misi, pengguna, ruang lingkup, dan non-goals.
- `02-operating-rules.md` — aturan keputusan, approval, sumber kebenaran, dan safety.
- `03-capability-map.md` — kemampuan yang dibutuhkan dan prioritas konseptual.
- `04-workflows.md` — alur kerja utama yang dapat dijalankan agent.
- `05-build-roadmap.md` — tahapan pembangunan agent yang disarankan.

## Design principle

Bangun agent yang membantu Dika berpikir, merencanakan, membuat, memeriksa, dan mengevaluasi project. Jangan langsung membangun sistem multi-agent kompleks sebelum alur kerja, data, dan kebutuhan nyata terbukti.

## Relationship to Agent Harness

Agent project ini berjalan sebagai domain-specific capability di atas fondasi Agent Harness.

- Jangan mengubah Core M0 hanya karena dokumen ini menyebut kebutuhan masa depan.
- Kebutuhan baru harus melalui requirement dan design review.
- Tool access harus mengikuti permission model yang ada.
- Semua aksi eksternal yang mewakili Dika memerlukan approval eksplisit.
