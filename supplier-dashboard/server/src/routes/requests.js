import { Router } from 'express';
import mongoose from 'mongoose';
import Request from '../models/Request.js';
import Counter, { formatRequestId } from '../models/Counter.js';
import SupplierResponse from '../models/SupplierResponse.js';
import AuditLog from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';
import { validateRequestInput, validateSupplierResponse } from '../utils/validation.js';
import { notifySuppliersOfNewRequests } from '../utils/mailer.js';
import {
  SPECIMEN_TYPES,
  PRIORITIES,
  STATUSES,
  RESPONDABLE_STATUSES,
  MAX_BULK_ROWS,
} from '../constants.js';

const router = Router();
router.use(requireAuth);

const EDITABLE_FIELDS = ['specimenType', 'disease', 'quantity', 'paired', 'clinicalData', 'deadline', 'priority', 'notes'];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds a request by "REQ-0001" or by Mongo _id. Suppliers can't see closed requests. */
async function findRequestOr404(idParam, user) {
  let doc = null;
  if (/^REQ-\d+$/i.test(idParam)) doc = await Request.findOne({ requestId: idParam.toUpperCase() });
  else if (mongoose.isValidObjectId(idParam)) doc = await Request.findById(idParam);

  if (!doc || (user.role === 'supplier' && doc.status === 'Closed')) {
    throw new HttpError(404, 'We could not find that request. It may have been closed.');
  }
  return doc;
}

async function reserveIds(count) {
  const first = await Counter.reserve('request', count);
  return Array.from({ length: count }, (_, i) => ({ seq: first + i, requestId: formatRequestId(first + i) }));
}

function auditCreated(docs, user) {
  return AuditLog.insertMany(
    docs.map((d) => ({
      request: d._id,
      requestId: d.requestId,
      action: 'created',
      user: user._id,
      userName: user.name,
    }))
  );
}

// ---------------------------------------------------------------------------
// GET /api/requests  — list with filters (any logged-in user)
//   ?specimenType=&disease=&priority=&status=&q=&page=1&limit=24
// ---------------------------------------------------------------------------
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { specimenType, disease, priority, status, q } = req.query;
    const isSupplier = req.user.role === 'supplier';
    const filter = {};

    if (typeof specimenType === 'string' && SPECIMEN_TYPES.includes(specimenType)) filter.specimenType = specimenType;
    if (typeof priority === 'string' && PRIORITIES.includes(priority)) filter.priority = priority;

    if (typeof status === 'string' && STATUSES.includes(status)) filter.status = status;
    if (isSupplier) {
      // Suppliers only ever see non-closed requests.
      if (filter.status === 'Closed') return res.json({ items: [], total: 0, page: 1, pages: 0 });
      if (!filter.status) filter.status = { $ne: 'Closed' };
    }

    if (typeof disease === 'string' && disease.trim()) {
      filter.disease = { $regex: escapeRegex(disease.trim().slice(0, 100)), $options: 'i' };
    }
    if (typeof q === 'string' && q.trim()) {
      const rx = { $regex: escapeRegex(q.trim().slice(0, 100)), $options: 'i' };
      filter.$or = [{ requestId: rx }, { disease: rx }, { notes: rx }];
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 24, 1), 200);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const [items, total] = await Promise.all([
      Request.find(filter)
        .sort({ seq: -1 }) // newest first
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('createdBy', 'name')
        .lean(),
      Request.countDocuments(filter),
    ]);

    const ids = items.map((r) => r._id);
    if (isSupplier) {
      const mine = await SupplierResponse.find({ request: { $in: ids }, supplier: req.user._id })
        .select('request type')
        .lean();
      const byReq = new Map(mine.map((m) => [m.request.toString(), m.type]));
      items.forEach((r) => {
        r.myResponse = byReq.get(r._id.toString()) || null;
        delete r.createdBy; // suppliers don't need internal staff names
      });
    } else {
      const counts = await SupplierResponse.aggregate([
        { $match: { request: { $in: ids } } },
        { $group: { _id: '$request', n: { $sum: 1 } } },
      ]);
      const byReq = new Map(counts.map((c) => [c._id.toString(), c.n]));
      items.forEach((r) => {
        r.responseCount = byReq.get(r._id.toString()) || 0;
      });
    }

    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  })
);

// ---------------------------------------------------------------------------
// POST /api/requests  — create one request (admin)
// ---------------------------------------------------------------------------
router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { value, errors, valid } = validateRequestInput(req.body, { isCreate: true });
    if (!valid) throw new HttpError(400, 'Please fix the highlighted fields.', errors);

    const [{ seq, requestId }] = await reserveIds(1);
    const doc = await Request.create({ ...value, seq, requestId, status: 'Open', createdBy: req.user._id });
    await auditCreated([doc], req.user);
    notifySuppliersOfNewRequests([doc]); // fire-and-forget

    res.status(201).json({ message: `Request ${requestId} was published.`, request: doc });
  })
);

// ---------------------------------------------------------------------------
// POST /api/requests/bulk  — create many requests in one call (admin)
//   body: { requests: [ {...}, ... ] }   (max 500)
//   If any row is invalid nothing is saved and row-wise errors are returned.
// ---------------------------------------------------------------------------
router.post(
  '/bulk',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const rows = req.body?.requests;
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new HttpError(400, 'There are no requests to publish.');
    }
    if (rows.length > MAX_BULK_ROWS) {
      throw new HttpError(400, `You can publish up to ${MAX_BULK_ROWS} requests at a time. You sent ${rows.length}.`);
    }

    const cleaned = [];
    const rowErrors = [];
    rows.forEach((row, index) => {
      const { value, errors, valid } = validateRequestInput(row, { isCreate: true });
      if (valid) cleaned.push(value);
      else rowErrors.push({ index, row: index + 1, errors });
    });

    if (rowErrors.length) {
      throw new HttpError(
        400,
        `${rowErrors.length} row${rowErrors.length === 1 ? ' has' : 's have'} problems. Nothing was published. Please fix the red cells and try again.`,
        { rowErrors }
      );
    }

    const ids = await reserveIds(cleaned.length);
    const docs = await Request.insertMany(
      cleaned.map((value, i) => ({ ...value, ...ids[i], status: 'Open', createdBy: req.user._id })),
      { ordered: true }
    );
    await auditCreated(docs, req.user);
    notifySuppliersOfNewRequests(docs); // fire-and-forget

    res.status(201).json({
      message: `${docs.length} request${docs.length === 1 ? '' : 's'} uploaded successfully.`,
      count: docs.length,
      requestIds: docs.map((d) => d.requestId),
    });
  })
);

// ---------------------------------------------------------------------------
// GET /api/requests/:id  — request detail (any logged-in user)
// ---------------------------------------------------------------------------
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const doc = await findRequestOr404(req.params.id, req.user);
    const request = doc.toObject();

    if (req.user.role === 'supplier') {
      request.myResponse = await SupplierResponse.findOne({ request: doc._id, supplier: req.user._id }).lean();
    } else {
      await doc.populate('createdBy', 'name email');
      request.createdBy = doc.createdBy;
    }
    res.json({ request });
  })
);

// ---------------------------------------------------------------------------
// PUT /api/requests/:id  — edit request fields (admin). Status uses PATCH below.
// ---------------------------------------------------------------------------
router.put(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await findRequestOr404(req.params.id, req.user);
    const { value, errors, valid } = validateRequestInput(req.body, { isCreate: false });
    if (!valid) throw new HttpError(400, 'Please fix the highlighted fields.', errors);

    const changes = [];
    for (const field of EDITABLE_FIELDS) {
      const before = doc[field] && doc[field].toObject ? doc[field].toObject() : doc[field];
      const after = value[field];
      if (JSON.stringify(before ?? null) !== JSON.stringify(after ?? null)) {
        changes.push({ field, from: before ?? null, to: after ?? null });
        doc[field] = after;
      }
    }

    if (!changes.length) return res.json({ message: 'Nothing changed.', request: doc });

    doc.updatedBy = req.user._id;
    await doc.save();
    await AuditLog.create({
      request: doc._id,
      requestId: doc.requestId,
      action: 'updated',
      changes,
      user: req.user._id,
      userName: req.user.name,
    });

    res.json({ message: `Request ${doc.requestId} was updated.`, request: doc });
  })
);

// ---------------------------------------------------------------------------
// PATCH /api/requests/:id/status  — change status (admin). No hard delete: use "Closed".
// ---------------------------------------------------------------------------
router.patch(
  '/:id/status',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const status = req.body?.status;
    if (!STATUSES.includes(status)) {
      throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}.`);
    }
    const doc = await findRequestOr404(req.params.id, req.user);
    if (doc.status === status) throw new HttpError(400, `This request is already "${status}".`);

    const from = doc.status;
    doc.status = status;
    doc.updatedBy = req.user._id;
    await doc.save();
    await AuditLog.create({
      request: doc._id,
      requestId: doc.requestId,
      action: 'status_changed',
      changes: [{ field: 'status', from, to: status }],
      user: req.user._id,
      userName: req.user.name,
    });

    res.json({ message: `${doc.requestId} is now "${status}".`, request: doc });
  })
);

// ---------------------------------------------------------------------------
// POST /api/requests/:id/respond  — "I can supply" or quote (supplier)
// ---------------------------------------------------------------------------
router.post(
  '/:id/respond',
  requireRole('supplier'),
  asyncHandler(async (req, res) => {
    const doc = await findRequestOr404(req.params.id, req.user);
    if (!RESPONDABLE_STATUSES.includes(doc.status)) {
      throw new HttpError(409, `This request is "${doc.status}" and no longer accepts responses.`);
    }

    const { value, errors, valid } = validateSupplierResponse(req.body);
    if (!valid) throw new HttpError(400, 'Please fix the highlighted fields.', errors);

    const existing = await SupplierResponse.exists({ request: doc._id, supplier: req.user._id });
    const response = await SupplierResponse.findOneAndUpdate(
      { request: doc._id, supplier: req.user._id },
      { $set: value },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    res.status(existing ? 200 : 201).json({
      message: existing ? 'Your response was updated.' : 'Thank you! Your response was sent to the iBioSpecimen team.',
      response,
    });
  })
);

// ---------------------------------------------------------------------------
// GET /api/requests/:id/responses  — supplier responses for one request (admin)
// ---------------------------------------------------------------------------
router.get(
  '/:id/responses',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await findRequestOr404(req.params.id, req.user);
    const responses = await SupplierResponse.find({ request: doc._id })
      .sort({ updatedAt: -1 })
      .populate('supplier', 'name email company')
      .lean();
    res.json({ responses });
  })
);

// ---------------------------------------------------------------------------
// GET /api/requests/:id/audit  — change history for one request (admin)
// ---------------------------------------------------------------------------
router.get(
  '/:id/audit',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const doc = await findRequestOr404(req.params.id, req.user);
    const entries = await AuditLog.find({ request: doc._id }).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ entries });
  })
);

export default router;
