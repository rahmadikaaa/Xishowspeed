// Seed content for the DIKA x ISHOWSPEED project. Every text below is copied from
// docs/DIKA-ISHOWSPEED-AGENT-DOCS/knowledge/01-project-context.md and 02-creative-canon.md (tests/seed checks this).
// Nothing is invented: missing details stay open, unverified claims stay UNVERIFIED. No credentials live here.
const SRC = "knowledge/02-creative-canon.md";
export const PROJECT = {
  name: "DIKA × ISHOWSPEED",
  identity_line: "ONE NATION. ONE LANGUAGE. ONE DREAM.",
  background:
    "Project ini berawal dari keinginan Dika membuat pesan terima kasih kepada IShowSpeed karena Speed telah menggunakan Bahasa Indonesia dan memperkenalkan Indonesia kepada audiens global.",
  objective_a: "Memberi kesempatan kepada Speed untuk mendengar pesan terima kasih dari seseorang di Indonesia.",
  objective_b: "Membangun komunitas dari nol yang tumbuh karena orang terhubung dengan cerita dan perjalanan Dika.",
  success_definition:
    "Pesan utama tersampaikan. Cerita terasa tulus. Audiens memahami identitas project. Komunitas mulai terbentuk melalui interaksi nyata. Dika dapat melanjutkan perjalanan secara konsisten.",
};
type CanonSeed = { key: string; category: string; scene_no: number | null; title: string; body: string; status: string; locked: 0 | 1; ref: string };
const dialogue = (key: string, scene: number, body: string): CanonSeed =>
  ({ key, category: "dialogue", scene_no: scene, title: `Dialog scene ${scene}`, body, status: "confirmed", locked: 1, ref: `${SRC}#scene-${scene}` });
const scene = (n: number, body: string): CanonSeed =>
  ({ key: `scene${n}.order`, category: "scene_order", scene_no: n, title: `Scene ${n}`, body, status: "confirmed", locked: 1, ref: `${SRC}#scene-${n}` });
const format = (key: string, body: string): CanonSeed =>
  ({ key: `format.${key}`, category: "format", scene_no: null, title: key, body, status: "confirmed", locked: 0, ref: `${SRC}#project-format` });
const open = (n: number, body: string): CanonSeed =>
  ({ key: `open.${n}`, category: "open_item", scene_no: null, title: `Butir terbuka ${n}`, body, status: "open", locked: 0, ref: `${SRC}#current-open-items` });
export const CANON: CanonSeed[] = [
  format("format", "vertical 9:16."),
  format("audio", "Bahasa Indonesia."),
  format("subtitle", "English."),
  format("style", "cinematic documentary, emotional storytelling, natural human moments."),
  format("dika_on_camera", "full-screen pada opening dan ending saja."),
  format("corner_camera", "tidak digunakan."),
  scene(1, "Opening: Sama-sama, Speed!"),
  scene(2, "Introducing Indonesia"),
  scene(3, "Diversity and Unity"),
  scene(4, "Indonesia Through My Eyes"),
  scene(5, "Welcome to Indonesia"),
  scene(6, "The Dream"),
  dialogue("scene1.dialogue.1", 1, "Sama-sama, Speed!"),
  dialogue("scene1.dialogue.2", 1, "Gue Dika, gue dari Indonesia."),
  dialogue("scene5.voiceover.1", 5, "Speed, kalau suatu hari lo kembali ke Indonesia, rumah ini selalu terbuka buat lo."),
  dialogue("scene6.dialogue.1", 6, "Gue juga sama..."),
  dialogue("scene6.dialogue.2", 6, "Gue bukan siapa-siapa."),
  dialogue("scene6.dialogue.3", 6, "Cuma anak kecil yang punya mimpi..."),
  dialogue("scene6.dialogue.4", 6, "Buat bisa live bareng sama streamer dunia kayak lo."),
  { key: "scene2.note.statistics", category: "scene_note", scene_no: 2, title: "Status angka Indonesia", status: "draft", locked: 0, ref: `${SRC}#scene-2`,
    body: "angka-angka tersebut belum dianggap final; wajib diverifikasi sebelum masuk rekaman final." },
  { key: "scene5.note.truth", category: "scene_note", scene_no: 5, title: "Batasan kebenaran", status: "confirmed", locked: 1, ref: `${SRC}#scene-5`,
    body: "Raja Ampat adalah visual simbolis/aspiratif yang direncanakan menggunakan AI. Jangan mengklaim Dika pernah mengunjungi tempat tersebut." },
  open(1, "Durasi final."),
  open(2, "Naskah lengkap Scene 2–4 berdasarkan tulisan asli Dika."),
  open(3, "Verifikasi statistik Indonesia."),
  open(4, "Storyboard per shot."),
  open(5, "Daftar footage dan AI visual."),
  open(6, "Voice-over recording."),
  open(7, "Musik dan sound design."),
  open(8, "Jadwal produksi dan editing."),
  open(9, "Strategi publikasi dan distribusi."),
];
export const GUARDRAILS = [
  "Jangan mengubah cerita utama tanpa persetujuan Dika.",
  "Jangan mengubah dialog yang sudah disetujui.",
  "Jangan mengubah urutan cerita yang sudah disepakati.",
  "Jangan menambahkan dialog baru seolah-olah sudah disetujui.",
  "Jangan membuat Dika terlihat seperti influencer yang meminta popularitas.",
  "Jangan menjadikan video iklan pariwisata generik.",
  "Jangan menggunakan corner cam.",
  "Jangan mengubah audio/dialog menjadi Bahasa Inggris; English digunakan untuk subtitle atau elemen visual yang memang diperlukan.",
  "Jangan menambahkan CTA yang belum disetujui.",
  "Jangan mengklaim Dika mengunjungi lokasi yang hanya menjadi visual AI.",
  "Jangan menganggap statistik draft sudah tervalidasi.",
  "Selalu bedakan CONFIRMED, DRAFT, PROPOSED, dan RECOMMENDED.",
  "Perubahan terhadap keputusan terkunci harus dijelaskan dan meminta persetujuan Dika.",
];
export const CLAIMS = [
  "Sekitar 285 juta penduduk.",
  "Lebih dari 17.000 pulau.",
  "Luas daratan sekitar 1,9 juta km².",
  "Lebih dari 1.200 kelompok suku.",
  "Ratusan bahasa daerah.",
];
export const ROLES = [
  ["project_owner", "Pemilik proyek", "Pemilik keputusan akhir untuk cerita, identitas, arah kreatif, dan perubahan penting."],
  ["recording_support", "Dukungan rekaman", "Membantu merekam Dika."],
  ["editor", "Editor", "Mengedit video."],
  ["community_moderator", "Moderator komunitas", "Menjaga interaksi komunitas."],
  ["distribution", "Distribusi", "Membantu distribusi dan publikasi."],
  ["analytics", "Analitik", "Membantu membaca performa."],
] as const;
/** Scene breakdown items for CI-0001: text taken from the canon. Dialogue is not copied here, the approved script item holds it. */
export const SCENES: { n: number; title: string; body: string }[] = [
  { n: 1, title: "Opening: Sama-sama, Speed!", body: "Visual: cuplikan IShowSpeed berbicara Bahasa Indonesia atau momen terkait Indonesia, lalu Dika tampil full-screen." },
  { n: 2, title: "Introducing Indonesia", body: "Visual: kepulauan, laut, pantai, pegunungan, hutan, bentang alam, peta, dan gambaran geografis Indonesia." },
  { n: 3, title: "Diversity and Unity", body: "Visual: kelompok masyarakat, pakaian adat, tradisi, kegiatan masyarakat, bahasa dan identitas daerah, interaksi antarmasyarakat." },
  { n: 4, title: "Indonesia Through My Eyes", body: "Narasi final bagian ini masih perlu disusun berdasarkan draft asli Dika." },
  { n: 5, title: "Welcome to Indonesia", body: "Visual: Raja Ampat, Papua. Dika terlihat dari belakang menghadap laut dan gugusan pulau. Tidak ada gestur mengajak atau melambaikan tangan. Kamera perlahan menjauh." },
  { n: 6, title: "The Dream", body: "Dika membelakangi kamera dengan latar Raja Ampat. Musik melembut dan kamera perlahan menjauh." },
];
export const SCRIPT_TITLE = "Dialog yang disetujui";
export const SOURCE_REFERENCE = {
  title: "Creative canon (sumber)",
  body: "docs/DIKA-ISHOWSPEED-AGENT-DOCS/knowledge/02-creative-canon.md",
};