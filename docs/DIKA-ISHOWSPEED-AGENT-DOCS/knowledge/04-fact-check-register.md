# Fact-check Register

## Purpose

Register ini mencegah agent mengubah klaim yang belum terverifikasi menjadi fakta. Angka, tanggal, kutipan, dan jadwal harus melewati pemeriksaan sebelum digunakan dalam naskah atau publikasi.

## Evidence status

- **UNVERIFIED** — baru muncul dalam draft atau sumber sekunder.
- **CHECKING** — proses pemeriksaan sedang berlangsung.
- **VERIFIED** — didukung sumber primer atau sumber tepercaya yang relevan.
- **DISPUTED** — sumber yang tersedia saling bertentangan.
- **OUTDATED** — pernah benar/terlapor, tetapi mungkin tidak lagi berlaku.
- **DO NOT USE** — tidak cukup bukti atau berisiko menyesatkan.

## Initial register

| Claim | Origin / context | Current status | Required evidence |
|---|---|---|---|
| Sekitar 285 juta penduduk Indonesia | Draft Scene 2 | UNVERIFIED | Statistik resmi terbaru dan tahun rujukan |
| Lebih dari 17.000 pulau | Draft Scene 2 | UNVERIFIED | Sumber pemerintah dan definisi penghitungan |
| Luas daratan sekitar 1,9 juta km² | Draft Scene 2 | UNVERIFIED | Sumber geospasial/pemerintah |
| Lebih dari 1.200 kelompok suku | Draft Scene 2 | UNVERIFIED | Sumber resmi dan metodologi |
| Ratusan bahasa daerah | Draft Scene 2 | UNVERIFIED | Sumber kebahasaan resmi dan tahun data |
| 1.043.028 concurrent viewers Jakarta | Materi GL Report | UNVERIFIED | Arsip live dan penyedia data independen |
| Sekitar 805.000 concurrent viewers Bali | Materi GL Report | UNVERIFIED | Arsip live dan penyedia data independen |
| Sekitar 4,6 juta watch hours | Materi GL Report | UNVERIFIED | Definisi metrik dan sumber analitik |
| Subscriber naik 30,2 juta ke 31,7 juta | Materi GL Report | UNVERIFIED | Arsip data kanal dengan tanggal |
| Speed menyebut tiga impian hidup | Materi GL Report | UNVERIFIED | Klip asli dan konteks lengkap |
| Speed memakai jersey Persija pada 2025 | Materi GL Report | UNVERIFIED | Klip/foto asli bertanggal |
| Kutipan wawancara Bahasa Indonesia 2026 | Materi GL Report | UNVERIFIED | Rekaman asli |
| Pidato penghargaan menggunakan Bahasa Indonesia | Materi GL Report | UNVERIFIED | Rekaman acara |
| Percakapan dengan Barack Obama dan kutipan respons | Materi GL Report | UNVERIFIED | Rekaman asli |
| Asia Tour Part 2 mencakup Indonesia | Materi GL Report | OUTDATED / CHECKING | Kanal resmi terbaru; jadwal dapat berubah |

## Verification procedure

1. Pecah pernyataan menjadi satu klaim yang bisa diuji.
2. Cari sumber primer terlebih dahulu: rekaman asli, kanal resmi, data pemerintah, atau publikasi penyelenggara.
3. Gunakan sumber sekunder tepercaya sebagai pendukung, bukan pengganti bukti primer jika bukti primer tersedia.
4. Cocokkan tanggal, konteks, satuan, definisi metrik, dan kutipan.
5. Catat URL, tanggal akses, dan ringkasan bukti.
6. Ubah status hanya setelah bukti memadai.
7. Jika sumber bertentangan, tandai DISPUTED dan jangan memilih angka yang paling menarik.
8. Jangan memasukkan klaim UNVERIFIED ke voice-over final atau caption faktual tanpa penanda yang sesuai.

## Output format for new research

```yaml
claim:
status: UNVERIFIED
claim_type: statistic | quote | event | schedule | interpretation
source_type: primary | secondary
source_title:
source_url:
published_at:
event_date:
checked_at:
evidence_summary:
limitations:
approved_usage:
```

## Important rule

Project tetap dapat menyampaikan pesan emosional tanpa memasukkan semua angka atau rekor. Jangan memaksakan klaim hanya agar konten terlihat lebih bombastis.
