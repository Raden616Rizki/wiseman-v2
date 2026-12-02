const clean = (s) => s.replace(/\s+/g, " ").trim();
const round05 = (n) => Math.round(n * 2) / 2;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// "2 jam", "30 menit", "1,5 jam", "2 poin", "1 jam 30 menit"
const DUR =
  /(\d+(?:[.,]\d+)?)\s*(jam|menit|poin|pts?)\b(?:\s*(?:dan\s*)?(\d+)\s*menit\b)?/gi;

function parseDuration(input) {
  let points = null;
  const rest = input
    .replace(/\d+\s*jam\s*=\s*\d+\s*poin/gi, " ") // buang kalimat aturan "1 jam = 1 poin"
    .replace(/setengah\s+jam/gi, "30 menit")
    .replace(/\bsejam\b/gi, "1 jam")
    .replace(DUR, (_, num, unit, extra) => {
      if (points === null) {
        const n = parseFloat(num.replace(",", "."));
        const u = unit.toLowerCase();
        let v = u === "menit" ? n / 60 : n;
        if (u === "jam" && extra) v += Number(extra) / 60;
        points = Math.max(0.5, round05(v));
      }
      return " ";
    });
  return { points, rest };
}

const TRIM = /^[\s:,\-–.]+|[\s:,\-–.]+$/g;
const EDGE =
  /^(?:(?:atau|untuk|selama|durasi|sekitar|dengan|sebanyak|bernilai)\s+)+|(?:\s+(?:atau|untuk|selama|durasi|sekitar|dengan|sebanyak|bernilai))+$/i;

function tidyTitle(s) {
  let t = clean(s.replace(/[()"“”]/g, " ")).replace(TRIM, "");
  t = clean(t.replace(EDGE, "")).replace(TRIM, "");
  return t;
}

const VERBS = [
  ["add", /\b(?:tambah\w*|menambah\w*|mengambah\w*|add)\b/i],
  ["delete", /\b(?:hapus\w*|menghapus\w*|delete|buang)\b/i],
  ["done", /\b(?:selesai\w*|centang|ceklis|tandai|done)\b/i],
  ["edit", /\b(?:ubah\w*|mengubah|ganti|edit)\b/i],
];

const SPLIT =
  /\s*[;\n]\s*|\s*,\s*|(?<=\b(?:jam|menit|poin))\s+(?:dan|serta|lalu|kemudian)\s+/i;

function findTask(text, tasks) {
  const n =
    text.match(/(?:no(?:mor)?\.?|tugas|task|ke|#)\s*(\d+)/i) ||
    text.match(/\b(\d+)\b/);
  if (n) {
    const t = tasks[Number(n[1]) - 1];
    if (t) return t;
  }
  const low = text.toLowerCase();
  const byTitle = tasks.find((t) => low.includes(t.text.toLowerCase()));
  if (byTitle) return byTitle;

  const query = clean(
    low.replace(
      /\b(?:tugas|task|aktivitas|kegiatan|yang|itu|dong|ya|saja)\b/g,
      " ",
    ),
  ).replace(TRIM, "");
  return query.length > 2
    ? tasks.find((t) => t.text.toLowerCase().includes(query))
    : null;
}

/**
 * Mengembalikan { reply, actions } jika pesan adalah perintah,
 * atau null jika bukan (supaya diteruskan ke AI).
 */
export function parseCommand(input, tasks) {
  const text = clean(input.replace(/\n+/g, " ; "));
  if (!text) return null;
  if (text.includes("?") && !/\d/.test(text)) return null; // kemungkinan pertanyaan

  const found = VERBS.map(([kind, re]) => ({ kind, m: text.match(re) }))
    .filter((v) => v.m)
    .sort((a, b) => a.m.index - b.m.index)[0];
  if (!found) return null;

  const { kind, m } = found;
  const after = text.slice(m.index + m[0].length);

  // ---------- TAMBAH ----------
  if (kind === "add") {
    const body = after.replace(
      /^\s*(?:ke\s+(?:daftar|list)\s+)?(?:(?:task|tugas|aktivitas|kegiatan|agenda)\s+)?(?:baru\s+)?(?:berjudul\s+|bernama\s+)?[:\-]?\s*/i,
      "",
    );
    const actions = [];
    for (const part of body.split(SPLIT)) {
      const { points, rest } = parseDuration(part);
      const title = tidyTitle(rest);
      if (title.length < 2) continue;
      actions.push({ type: "add", text: cap(title), points: points ?? 1 });
    }
    if (!actions.length) return null;
    return {
      reply: `Siap! Saya siapkan ${actions.length} tugas baru. Klik "Terapkan" untuk menyimpannya.`,
      actions,
    };
  }

  // ---------- HAPUS / SELESAI / UBAH ----------
  const askedNumber = text.match(/\b(?:no(?:mor)?\.?|tugas|task)\s*(\d+)/i);

  if (kind === "edit") {
    const split = after.search(/\s+(?:jadi|menjadi|ke)\s+/i);
    if (split === -1) return null;
    const left = after.slice(0, split);
    const right = after.slice(split).replace(/^\s+(?:jadi|menjadi|ke)\s+/i, "");
    const t = findTask(left, tasks);
    if (!t) return notFound(askedNumber);

    const { points, rest } = parseDuration(right);
    const title = tidyTitle(rest);
    const patch = {};
    if (points !== null) patch.points = points;
    if (title) patch.text = cap(title);
    if (!Object.keys(patch).length) return null;
    return {
      reply: 'Siap, ini perubahannya. Klik "Terapkan" untuk menyimpan.',
      actions: [{ type: "update", id: t.id, label: t.text, patch }],
    };
  }

  const t = findTask(after, tasks);
  if (!t) return askedNumber ? notFound(askedNumber) : null;

  if (kind === "delete") {
    return {
      reply: 'Oke, tugas ini akan dihapus. Klik "Terapkan" untuk konfirmasi.',
      actions: [{ type: "delete", id: t.id, label: t.text }],
    };
  }

  const undo = /\b(?:belum|batal\w*)\b/i.test(text);
  return {
    reply: 'Siap. Klik "Terapkan" untuk menyimpan.',
    actions: [{ type: "toggle", id: t.id, label: t.text, done: !undo }],
  };
}

function notFound(n) {
  return {
    reply: `Saya tidak menemukan tugas${n ? ` nomor ${n[1]}` : " itu"}. Coba sebut nomor atau judul yang sama dengan di daftar.`,
    actions: [],
  };
}
