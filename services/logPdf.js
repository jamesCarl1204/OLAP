import PDFDocument from 'pdfkit';

const COLS = [['When', 100], ['User', 110], ['Action', 105], ['Record', 100], ['Details', 240], ['IP', 75]];
const when = (d) => new Date(d).toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const nice = (s) => String(s || '').replaceAll('_', ' ');

export function buildLogsPdf(rows, f) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
    const ch = [];
    doc.on('data', (c) => ch.push(c));
    doc.on('end', () => resolve(Buffer.concat(ch)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(15).text('Our Lady of the Airways Parish – Activity Logs', 36, 36);
    const desc = [f.userName && `User: ${f.userName}`, f.action && `Action: ${nice(f.action)}`, f.from && `From: ${f.from}`, f.to && `To: ${f.to}`, f.q && `Search: ${f.q}`]
      .filter(Boolean).join('  ·  ') || 'No filters';
    doc.font('Helvetica').fontSize(9).text(`${desc}  ·  ${rows.length} entries  ·  Generated ${new Date().toLocaleString('en-PH')}`);
    doc.moveDown(0.6);

    let y = doc.y;
    const head = () => {
      let x = 36;
      doc.font('Helvetica-Bold').fontSize(8);
      COLS.forEach(([t, w]) => { doc.text(t, x, y, { width: w - 4 }); x += w; });
      y += 14;
      doc.moveTo(36, y - 3).lineTo(766, y - 3).stroke();
    };
    head();

    doc.font('Helvetica').fontSize(8);
    for (const r of rows) {
      const cells = [when(r.created_at), r.actor || 'System / unknown', nice(r.action),
        r.target_type ? `${nice(r.target_type)}${r.target_id ? ` #${r.target_id}` : ''}` : '—', r.details || '—', r.ip || '—'];
      const hgt = Math.max(...cells.map((c, i) => doc.heightOfString(c, { width: COLS[i][1] - 4 }))) + 6;
      if (y + hgt > doc.page.height - 40) { doc.addPage(); y = 36; head(); doc.font('Helvetica').fontSize(8); }
      let x = 36;
      cells.forEach((c, i) => { doc.text(c, x, y, { width: COLS[i][1] - 4 }); x += COLS[i][1]; });
      y += hgt;
    }
    doc.end();
  });
}