function pdfTitle(str = 'Family Tree') {
  const s = String(str || 'Family Tree');
  if (/^[\x20-\x7e]*$/.test(s)) return '(' + s.replace(/[\\()]/g, '\\$&') + ')';
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex}>`;
}

// Builds a multi-page PDF embedding one JPEG per page, with a document title. No libraries needed.
export function buildMultiPagePdf(pages, title = 'Family Tree') {
  const enc = new TextEncoder();
  const parts = [];
  const offs = [];
  let len = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };

  const kids = pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  obj(3, `<< /Title ${pdfTitle(title)} >>`);

  pages.forEach((p, i) => {
    const pageId = 4 + i * 3;
    const imgId = pageId + 1;
    const contId = pageId + 2;
    const W = p.wPt.toFixed(2), H = p.hPt.toFixed(2);

    obj(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contId} 0 R >>`);
    offs[imgId] = len;
    push(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.wPx} /Height ${p.hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
    push(p.jpeg);
    push('\nendstream\nendobj\n');
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    obj(contId, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  const totalObjs = 4 + pages.length * 3;
  const xref = len;
  let x = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let n = 1; n < totalObjs; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
  push(`${x}trailer\n<< /Size ${totalObjs} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

export function buildPdf(jpeg, wPx, hPx, wPt, hPt) {
  return buildMultiPagePdf([{ jpeg, wPx, hPx, wPt, hPt }]);
}
