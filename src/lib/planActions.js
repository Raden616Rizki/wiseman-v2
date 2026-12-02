const normalize = (n) => Math.max(0, Math.round(Number(n) * 2) / 2) || 0;

export function buildSystemPrompt(plan) {
  const list = plan.tasks.length
    ? plan.tasks
        .map(
          (t, i) =>
            `${i + 1}. ${t.text} (${t.points} poin, ${t.done ? "selesai" : "belum"})`,
        )
        .join("\n")
    : "(kosong)";

  return `Kamu adalah asisten perencana harian yang ramah. Jawab dalam bahasa Indonesia, singkat dan jelas. Kamu boleh mengobrol tentang topik apa saja.

Judul rencana: ${plan.title}
Daftar tugas saat ini:
${list}

Kamu tidak bisa mengubah daftar sendiri. Jika pengguna ingin mengubah daftar, sarankan perintah seperti: "tambah belajar React 2 jam", "hapus tugas 2", "ubah tugas 1 jadi 1.5 poin", "selesai tugas 3".`;
}

export function parseActions(reply, tasks) {
  const m = reply.match(/<actions>([\s\S]*?)<\/actions>/);
  if (!m) return [];

  let list;
  try {
    list = JSON.parse(m[1]).actions;
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];

  return list.flatMap((a) => {
    const t = tasks[Number(a?.no) - 1];
    switch (a?.type) {
      case "add":
        return a.text
          ? [
              {
                type: "add",
                text: String(a.text),
                points: normalize(a.points ?? 1),
              },
            ]
          : [];
      case "update": {
        if (!t) return [];
        const patch = {};
        if (a.text) patch.text = String(a.text);
        if (a.points !== undefined) patch.points = normalize(a.points);
        return [{ type: "update", id: t.id, label: t.text, patch }];
      }
      case "delete":
        return t ? [{ type: "delete", id: t.id, label: t.text }] : [];
      case "toggle":
        return t
          ? [
              {
                type: "toggle",
                id: t.id,
                label: t.text,
                done: a.done !== false,
              },
            ]
          : [];
      case "title":
        return a.text ? [{ type: "title", text: String(a.text) }] : [];
      default:
        return [];
    }
  });
}

export function applyActions(plan, actions) {
  let tasks = [...plan.tasks];
  let title = plan.title;

  for (const a of actions) {
    if (a.type === "add")
      tasks.push({
        id: crypto.randomUUID(),
        text: a.text,
        points: a.points,
        done: false,
      });
    if (a.type === "update")
      tasks = tasks.map((t) => (t.id === a.id ? { ...t, ...a.patch } : t));
    if (a.type === "delete") tasks = tasks.filter((t) => t.id !== a.id);
    if (a.type === "toggle")
      tasks = tasks.map((t) => (t.id === a.id ? { ...t, done: a.done } : t));
    if (a.type === "title") title = a.text;
  }
  return { ...plan, title, tasks };
}

export function describeAction(a) {
  switch (a.type) {
    case "add":
      return `Tambah "${a.text}" (${a.points} poin)`;
    case "update":
      return (
        `Ubah "${a.label}"` +
        (a.patch.text ? ` → "${a.patch.text}"` : "") +
        (a.patch.points !== undefined ? `, ${a.patch.points} poin` : "")
      );
    case "delete":
      return `Hapus "${a.label}"`;
    case "toggle":
      return `${a.done ? "Tandai selesai" : "Batalkan selesai"}: "${a.label}"`;
    case "title":
      return `Ganti judul → "${a.text}"`;
    default:
      return "";
  }
}

export const stripActions = (text) =>
  text
    .replace(/<actions>[\s\S]*?<\/actions>/g, "")
    .replace(/<actions>[\s\S]*$/, "")
    .trim();
