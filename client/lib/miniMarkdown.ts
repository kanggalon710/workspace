/** Renderer markdown ringan → HTML aman. Escape & < > " ' DULU, baru transformasi,
 *  sehingga teks pengguna tidak bisa membuka tag maupun keluar dari atribut.
 *  Link dibatasi ke http, https, mailto, tel (audit 2026-12-04: dulu hanya & < > di-escape
 *  dan `"` di URL bisa menyuntik atribut event handler = stored XSS di dokumen tim).
 *  Dipakai di: DocsPanel (dokumen tim) & deskripsi kartu tugas (MarkdownField). */

const SAFE_LINK = /^(?:https?:\/\/|mailto:|tel:)[^\s]+$/i;

export function miniMarkdown(src: string): string {
  const esc = (src ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  // Link diambil lebih dulu dan diparkir sebagai token: regex emphasis/list di bawah
  // tidak boleh menyentuh isi href (mis. `*` atau `_` di URL).
  const links: string[] = [];
  const withTokens = esc.replace(/\[([^\]]+)\]\(([^\s)]+)\)/g, (whole, label: string, url: string) => {
    if (!SAFE_LINK.test(url)) return whole; // skema lain (javascript:, data:) tetap teks biasa
    links.push(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    return `\u0000${links.length - 1}\u0000`;
  });

  return withTokens
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/^- (.*)$/gm, "<li>$1</li>")
    .replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, "<ul>$1</ul>")
    .replace(/\n{2,}/g, "<br/><br/>")
    .replace(/\n/g, "<br/>")
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => links[Number(i)] ?? "");
}
