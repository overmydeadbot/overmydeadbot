// One page, one picture, and the same words underneath it that can be selected, searched and read out loud. Made in the browser.
const safe = (s) => String(s).normalize("NFC").replace(/[^\x00-\xff]/g, (c) => ({ "‘": "'", "’": "'", "“": '"', "”": '"' })[c] ?? c.normalize("NFKD").replace(/[^\x20-\x7e]/g, "")).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7e\xa0-\xff]/g, "").replace(/[\\()]/g, "\\$&");
const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);

/** `jpeg` is the picture, `lines` what's written on it, and `link` where a click goes: { url, box: [x, y, w, h] in points }. */
export function pdf({ jpeg, width, height, w = 792, h = 612, title, lines = [], link, day }) {
  const parts = [], at = [];
  let size = 0;
  const add = (x) => { const b = typeof x === "string" ? latin(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, body) => { at[n] = size; add(`${n} 0 obj\n${head}\n`); if (body) { add("stream\n"); add(body); add("\nendstream\n"); } add("endobj\n"); };
  const words = latin(`q ${w} 0 0 ${h} 0 0 cm /P Do Q\nBT /F 11 Tf 3 Tr 14 TL 40 ${h - 40} Td\n${lines.map((l) => `(${safe(l)}) Tj T*`).join("\n")}\nET`);
  add("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents 5 0 R /Resources << /XObject << /P 4 0 R >> /Font << /F 6 0 R >> >>${link ? ` /Annots [<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${[link.box[0], h - link.box[1] - link.box[3], link.box[0] + link.box[2], h - link.box[1]].join(" ")}] /A << /S /URI /URI (${safe(link.url)}) >> >>]` : ""} >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  obj(5, `<< /Length ${words.length} >>`, words);
  obj(6, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(7, `<< /Title (${safe(title)}) /Creator (Over My Dead Bot)${day ? ` /CreationDate (D:${day.replaceAll("-", "")})` : ""} >>`);
  const xref = size;
  add(`xref\n0 8\n0000000000 65535 f \n${at.slice(1).map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
export const bytesOf = (dataUrl) => Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0));
