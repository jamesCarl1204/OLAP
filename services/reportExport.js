import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const php = (n) => `PHP ${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
const ymLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });
const top3 = (r) => r.counts.map((c, i) => [c, i]).filter(([c]) => c > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([c, i]) => `${MONTHS[i]} (${c})`).join(', ') || '—';

/* ---------------- EXCEL ---------------- */
export async function buildReportXlsx(d) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'OLAP';
  const sheet = (name, head, rows) => {
    const ws = wb.addWorksheet(name);
    ws.addRow(head).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((c, i) => { c.width = i === 0 ? 34 : 16; });
    return ws;
  };
  sheet('Summary', ['Item', 'Value'], [
    ['Period', `${d.range.from} to ${d.range.to}`], ['Total requests', d.totals.total], ['Processed', d.totals.processed],
    ['Pending', d.totals.pending], ['Rejected', d.totals.rejected], ['Revenue collected (PHP)', d.totals.collected],
  ]);
  sheet('Requests per service', ['Service', 'Total', 'Pending', 'Processed', 'On hold', 'Rejected'],
    d.perService.map((r) => [r.label, r.total, r.pending, r.processed, r.hold, r.rejected]));
  sheet('Monthly trends', ['Month', 'Certificates', 'Baptisms', 'Mass Intentions', 'Marriages', 'Burial & Mortuary', 'Total', 'Change vs previous (%)'],
    d.trend.map((r) => [ymLabel(r.ym), r.certificates, r.baptisms, r.masses, r.marriages, r.funerals || 0, r.total, r.change ?? '']));
  sheet('Peak seasons', ['Service', ...MONTHS], d.peak.rows.map((r) => [r.label, ...r.counts]));
  sheet('Revenue by month', ['Month', 'Revenue (PHP)'], d.revenue.monthly.map((r) => [ymLabel(r.ym), r.total]));
  sheet('Revenue by service', ['Service', 'Payments', 'Revenue (PHP)'], d.revenue.byService.map((r) => [r.label, r.n, r.total]));
  sheet('Revenue by method', ['Method', 'Payments', 'Revenue (PHP)'], d.revenue.byMethod.map((r) => [r.label, r.n, r.total]));
  const g = d.demographics;
  const demo = [];
  const add = (group, rows) => rows.forEach((r) => demo.push([group, r.label, r.n]));
  add('Certificate format', g.formats); add('Certificate purpose', g.purposes);
  add('Age of the person on the request', g.ageGroups); add("Parents' marriage (baptism)", g.parentsMarriage); add('Sex of the deceased (burial)', g.deceasedSex);
  sheet('Requester demographics', ['Group', 'Category', 'Count'], demo);
  return wb.xlsx.writeBuffer();
}

/* ---------------- PDF ---------------- */
export function buildReportPdf(d) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const ch = [];
    doc.on('data', (c) => ch.push(c));
    doc.on('end', () => resolve(Buffer.concat(ch)));
    doc.on('error', reject);
    const W = doc.page.width - 80;

    const h = (t) => {
      if (doc.y > doc.page.height - 130) doc.addPage();
      doc.moveDown(0.8).font('Helvetica-Bold').fontSize(12).text(t, 40, doc.y, { width: W });
      doc.moveDown(0.3);
    };
    const table = (head, rows) => {
      const w = W / head.length;
      const line = (cells, bold) => {
        if (doc.y > doc.page.height - 70) doc.addPage();
        const y = doc.y;
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
        cells.forEach((c, i) => doc.text(String(c ?? ''), 40 + i * w, y, { width: w - 6 }));
        doc.y = y + 15;
      };
      line(head, true);
      if (!rows.length) line(['No data in this period.']);
      rows.forEach((r) => line(r));
    };

    doc.font('Helvetica-Bold').fontSize(16).text('Our Lady of the Airways Parish', 40, 40, { width: W, align: 'center' });
    doc.font('Helvetica').fontSize(11).text('Parish Report (descriptive statistics)', { width: W, align: 'center' });
    doc.fontSize(9).text(`Period: ${d.range.from} to ${d.range.to}  ·  Generated ${new Date().toLocaleString('en-PH')}`, { width: W, align: 'center' });

    h('Summary');
    table(['Total', 'Processed', 'Pending', 'Rejected', 'Revenue'], [[d.totals.total, d.totals.processed, d.totals.pending, d.totals.rejected, php(d.totals.collected)]]);
    h('Requests per service');
    table(['Service', 'Total', 'Pending', 'Processed', 'On hold', 'Rejected'], d.perService.map((r) => [r.label, r.total, r.pending, r.processed, r.hold, r.rejected]));
    h('Monthly trends');
    table(['Month', 'Total', 'vs previous'], d.trend.map((r) => [ymLabel(r.ym), r.total, r.change == null ? '—' : `${r.change}%`]));
    h('Peak seasons (busiest months per service)');
    table(['Service', 'Top months'], d.peak.rows.map((r) => [r.label, top3(r)]));
    h('Revenue (verified payments)');
    table(['Month', 'Revenue'], d.revenue.monthly.map((r) => [ymLabel(r.ym), php(r.total)]));
    doc.moveDown(0.4);
    table(['Service', 'Payments', 'Revenue'], d.revenue.byService.map((r) => [r.label, r.n, php(r.total)]));
    doc.moveDown(0.4);
    table(['Method', 'Payments', 'Revenue'], d.revenue.byMethod.map((r) => [r.label, r.n, php(r.total)]));
    h('Requester demographics');
    const g = d.demographics;
    [['Certificate format', g.formats], ['Certificate purpose', g.purposes], ['Age of the person on the request', g.ageGroups],
      ["Parents' marriage (baptism)", g.parentsMarriage], ['Sex of the deceased (burial)', g.deceasedSex]].forEach(([t, rows]) => {
      doc.font('Helvetica-Oblique').fontSize(9).text(t, 40, doc.y, { width: W });
      table(['Category', 'Count'], rows.map((r) => [r.label, r.n]));
      doc.moveDown(0.3);
    });
    doc.end();
  });
}