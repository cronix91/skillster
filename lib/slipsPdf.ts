/**
 * Skapar en PDF med PIN-lappar (A4, 3 × 7 lappar per sida) helt i webbläsaren,
 * utan bibliotek. En PDF går att skriva ut eller dela från alla enheter – även
 * mobiler där window.print() inte fungerar.
 *
 * Använder PDF:ens inbyggda typsnitt (Helvetica/Courier) med WinAnsi-kodning,
 * som täcker å, ä, ö och övriga västeuropeiska tecken.
 */

export type Slip = { name: string; username: string; pin: string };

const PAGE_W = 595.28; // A4 i punkter
const PAGE_H = 841.89;
const MARGIN = 28;
const HEADER = 22;
const COLS = 3;
const ROWS = 7;
const PER_PAGE = COLS * ROWS;

/** Tecken utanför Latin-1 byts mot "?"; parenteser och backslash escapas. */
function pdfString(s: string): string {
  return s.replace(/[^\x20-\x7e\xa0-\xff]/g, "?").replace(/[\\()]/g, (m) => `\\${m}`);
}

function fit(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

const n = (v: number) => v.toFixed(2);

function text(font: string, size: number, x: number, y: number, s: string, gray = 0, spacing = 0): string {
  return `BT /${font} ${size} Tf ${gray} g ${spacing} Tc ${n(x)} ${n(y)} Td (${pdfString(s)}) Tj ET\n`;
}

function pageContent(slips: Slip[], siteUrl: string, page: number, pages: number): string {
  const cellW = (PAGE_W - 2 * MARGIN) / COLS;
  const cellH = (PAGE_H - 2 * MARGIN - HEADER) / ROWS;
  const top0 = PAGE_H - MARGIN - HEADER;

  let c = text("F1", 8, MARGIN, PAGE_H - MARGIN - 10, "PIN-lappar för Skillster-bokning. Klipp längs de streckade linjerna.", 0.4);
  if (pages > 1) c += text("F1", 8, PAGE_W - MARGIN - 50, PAGE_H - MARGIN - 10, `Sida ${page} av ${pages}`, 0.4);

  c += "0.55 G 0.6 w [4 3] 0 d\n";
  slips.forEach((s, i) => {
    const x = MARGIN + (i % COLS) * cellW;
    const top = top0 - Math.floor(i / COLS) * cellH;
    c += `${n(x)} ${n(top - cellH)} ${n(cellW)} ${n(cellH)} re S\n`;

    const px = x + 12;
    c += text("F1", 7.5, px, top - 18, "Skillster-bokning", 0.45);
    c += s.name.length > 22 ? text("F2", 9.5, px, top - 34, fit(s.name, 32)) : text("F2", 12, px, top - 35, s.name);
    c += text("F1", 8.5, px, top - 55, "Användarnamn", 0.4);
    c += text("F3", 12, px + 66, top - 55, s.username);
    c += text("F1", 8.5, px, top - 76, "PIN-kod", 0.4);
    c += text("F3", 16, px + 66, top - 77, s.pin, 0, 3);
    if (siteUrl) c += text("F1", 6.5, px, top - cellH + 9, fit(siteUrl, 48), 0.5);
  });
  return c;
}

export function slipsPdf(slips: Slip[], siteUrl = "", title = "PIN-lappar"): Uint8Array {
  const pages: Slip[][] = [];
  for (let i = 0; i < slips.length; i += PER_PAGE) pages.push(slips.slice(i, i + PER_PAGE));
  if (pages.length === 0) pages.push([]);

  // Objekt 1: katalog, 2: sidträd, 3–5: typsnitt, därefter sida + innehåll per sida.
  const objs: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "", // sidträdet fylls i nedan
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>",
  ];
  const kids: string[] = [];
  pages.forEach((slipsOnPage, p) => {
    const content = pageContent(slipsOnPage, siteUrl, p + 1, pages.length);
    const pageId = objs.length + 1;
    const contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;
  // Titeln visas som fliknamn när PDF:en öppnas i webbläsaren.
  objs.push(`<< /Title (${pdfString(title)}) /Producer (Skillster-bokning) >>`);
  const infoId = objs.length;

  // Allt är Latin-1, så ett tecken = en byte och strängens längd = byteposition.
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objs.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out +=
    `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
    offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Uint8Array.from(out, (ch) => ch.charCodeAt(0) & 0xff);
}
