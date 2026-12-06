# DIKA × ISHOWSPEED — Modular Agent Documentation

Dokumentasi ini dipisah berdasarkan domain agar dapat menjadi fondasi pembangunan agent di repository Kiro/Xishowspeed.

## Prinsip pemisahan

- `knowledge/` menyimpan **apa yang perlu diketahui agent** tentang project.
- `agent/` menyimpan **bagaimana agent harus bekerja** dan kemampuan apa yang kelak dibangun.
- Dokumen kreatif menjadi sumber keputusan untuk video utama.
- Riset menjadi bahan referensi, bukan sumber keputusan kreatif otomatis.
- Strategi komunitas menjadi pedoman operasional konten setelah dan di luar debut video.

Dokumen ini adalah project-specific reference dan rancangan kebutuhan agent. Ini **bukan** perubahan otomatis terhadap Product Charter, System Requirements, SDD, API Contract, atau scope Core M0 Agent Harness.

## Struktur

```text
docs/
├── knowledge/
│   ├── README.md
│   ├── 01-project-context.md
│   ├── 02-creative-canon.md
│   ├── 03-research-context.md
│   ├── 04-fact-check-register.md
│   ├── 05-content-strategy.md
│   └── 06-community-operations.md
└── agent/
    ├── README.md
    ├── 01-agent-charter.md
    ├── 02-operating-rules.md
    ├── 03-capability-map.md
    ├── 04-workflows.md
    └── 05-build-roadmap.md
```

## Urutan membaca untuk agent

1. `knowledge/01-project-context.md`
2. `knowledge/02-creative-canon.md`
3. `agent/01-agent-charter.md`
4. `agent/02-operating-rules.md`
5. Dokumen domain sesuai task: research, fact-check, content, atau community.
6. `agent/03-capability-map.md` dan `agent/04-workflows.md` untuk kebutuhan pembangunan agent.

## Source of truth dan prioritas

| Domain | Dokumen acuan |
|---|---|
| Identitas dan alasan project | `knowledge/01-project-context.md` |
| Keputusan video debut | `knowledge/02-creative-canon.md` |
| Informasi tentang Speed dan Indonesia | `knowledge/03-research-context.md` |
| Status kebenaran klaim | `knowledge/04-fact-check-register.md` |
| Strategi platform dan konten | `knowledge/05-content-strategy.md` |
| Operasional komunitas | `knowledge/06-community-operations.md` |
| Perilaku agent | `agent/02-operating-rules.md` |
| Batas kemampuan agent | `agent/03-capability-map.md` |

## Status informasi

Setiap informasi penting harus dibaca dengan status yang tepat:

- **CONFIRMED** — keputusan yang sudah disetujui Dika.
- **DRAFT** — materi kerja yang belum final.
- **PROPOSED** — rekomendasi yang belum disetujui.
- **REPORTED** — klaim yang berasal dari sumber sekunder.
- **VERIFIED** — sudah diperiksa ke sumber primer/tepercaya.
- **UNKNOWN** — belum tersedia atau belum diketahui.

Jangan menaikkan status informasi tanpa bukti atau persetujuan yang sesuai.

## Catatan implementasi Kiro

Lokasi yang disarankan:

- `docs/knowledge/` untuk knowledge base.
- `docs/agent/` untuk rancangan perilaku dan kebutuhan agent.

Jangan memasukkan seluruh isi knowledge ini ke `.kiro/steering/`. Steering sebaiknya tetap ringkas dan berisi aturan yang memang perlu selalu aktif. Jangan membuat spec implementasi baru sebelum scope dan prioritas agent disetujui.
