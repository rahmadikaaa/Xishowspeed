// Indonesian message catalog (D-12). Strings stay out of components so a second language can be added.
export const id = {
  appName: "DIKA × ISHOWSPEED Ops",
  nav: { dashboard: "Dasbor", content: "Konten", team: "Tim", logout: "Keluar" },
  contentStatus: { idea: "Ide", planning: "Perencanaan", in_production: "Produksi", review: "Review", approved: "Disetujui", published: "Dipublikasikan" },
  taskStatus: { todo: "Akan dikerjakan", in_progress: "Dikerjakan", blocked: "Terhambat", review: "Review", done: "Selesai" },
  priority: { low: "Rendah", medium: "Sedang", high: "Tinggi" },
  creativeKind: { script: "Naskah", storyboard: "Storyboard", scene: "Scene", production_note: "Catatan produksi", reference: "Referensi" },
  creativeStatus: { draft: "Draf", proposed: "Usulan", approved: "Disetujui", reference: "Referensi" },
  assetType: { image: "Gambar", video: "Video", audio: "Audio", ai_visual: "Visual AI", document: "Dokumen", external_reference: "Referensi eksternal" },
  reviewKind: { submitted: "Diajukan ke review", note: "Catatan review", revision_requested: "Revisi diminta", revision_completed: "Revisi selesai", approved: "Disetujui", reopened: "Dibuka kembali" },
  projectStatus: { creative_development: "Pengembangan kreatif" },
  tabs: { ringkasan: "Ringkasan", kreatif: "Kreatif", tugas: "Tugas", alur: "Alur kerja", aset: "Aset", review: "Review" },
} as const;
export type Label<K extends keyof typeof id> = keyof (typeof id)[K];
/** Label for a code, falling back to the code itself. */
export const label = (group: Record<string, string>, code: string) => group[code] ?? code;
