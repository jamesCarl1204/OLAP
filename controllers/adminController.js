import * as S from '../services/adminService.js';
import { HttpError } from '../services/certificateWorkflow.js';
import { adminReport } from '../services/adminReportService.js';
import { buildReportXlsx, buildReportPdf } from '../services/reportExport.js';
import { buildLogsPdf } from '../services/logPdf.js';
import { logActivity } from '../utils/activityLog.js';

const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ message: e.message });
    throw e;
  }
};
const idOf = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid id.');
  return id;
};
const who = (req) => [req.auth.sub, req.ip];
const ok = (res) => res.json({ ok: true });
const stamp = () => new Date().toISOString().slice(0, 10);

export const dashboard = handle(async (_q, res) => res.json(await S.dashboard()));

export const listUsers = handle(async (_q, res) => res.json(await S.listUsers()));
export const createUser = handle(async (req, res) => res.status(201).json(await S.createUser(req.body, ...who(req))));
export const updateUser = handle(async (req, res) => { await S.updateUser(idOf(req), req.body, ...who(req)); ok(res); });
export const setActive = handle(async (req, res) => { await S.setUserActive(idOf(req), req.body?.active === true, ...who(req)); ok(res); });
export const resetPassword = handle(async (req, res) => { await S.resetPassword(idOf(req), req.body, ...who(req)); ok(res); });

export const listAccountRequests = handle(async (_q, res) => res.json(await S.listAccountRequests()));
export const approveRequest = handle(async (req, res) => res.json(await S.approveAccountRequest(idOf(req), req.body, ...who(req))));
export const rejectRequest = handle(async (req, res) => { await S.rejectAccountRequest(idOf(req), req.body, ...who(req)); ok(res); });
export const submitAccountRequest = handle(async (req, res) => { await S.submitAccountRequest(req.body); res.status(201).json({ ok: true }); });

export const getPermissions = handle(async (_q, res) => res.json(await S.getPermissions()));
export const setPermission = handle(async (req, res) => { await S.setPermission(req.body, ...who(req)); ok(res); });

export const getSettings = handle(async (_q, res) => res.json(await S.getSettings()));
export const updateSettings = handle(async (req, res) => res.json(await S.updateSettings(req.body, ...who(req))));

export const listLogs = handle(async (req, res) => res.json(await S.listLogs(req.query)));
export const exportLogsPdf = handle(async (req, res) => {
  const { rows, filters } = await S.logsForExport(req.query, ...who(req));
  const buf = await buildLogsPdf(rows, filters);
  res.type('application/pdf');
  res.set('Content-Disposition', `attachment; filename="activity-logs-${stamp()}.pdf"`);
  res.set('Cache-Control', 'private, no-store');
  res.send(buf);
});

export const reports = handle(async (req, res) => res.json(await adminReport(req.query)));
export const exportReportPdf = handle(async (req, res) => {
  const d = await adminReport(req.query);
  const buf = await buildReportPdf(d);
  await logActivity(req.auth.sub, 'report_exported', { type: 'report', ip: req.ip, details: `Exported PDF report ${d.range.from} to ${d.range.to}.` });
  res.type('application/pdf');
  res.set('Content-Disposition', `attachment; filename="parish-report-${stamp()}.pdf"`);
  res.send(buf);
});
export const exportReportXlsx = handle(async (req, res) => {
  const d = await adminReport(req.query);
  const buf = await buildReportXlsx(d);
  await logActivity(req.auth.sub, 'report_exported', { type: 'report', ip: req.ip, details: `Exported Excel report ${d.range.from} to ${d.range.to}.` });
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', `attachment; filename="parish-report-${stamp()}.xlsx"`);
  res.send(Buffer.from(buf));
});

export const listEmails = handle(async (req, res) => res.json(await S.listEmails(req.query)));
export const resendEmail = handle(async (req, res) => res.json(await S.resendEmail(idOf(req), ...who(req))));