import mongoose from 'mongoose';
import { SPECIMEN_TYPES, PRIORITIES, STATUSES, CLINICAL_DATA_OPTIONS } from '../constants.js';

const requestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true }, // REQ-0001
    seq: { type: Number, required: true, unique: true }, // numeric part, used for "newest first" sorting
    specimenType: { type: String, enum: SPECIMEN_TYPES, required: true },
    disease: { type: String, required: true, trim: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    paired: { type: Boolean, default: false },
    clinicalData: { type: [{ type: String, enum: CLINICAL_DATA_OPTIONS }], default: [] },
    // Stored as plain "YYYY-MM-DD" text so it never shifts with time zones.
    deadline: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: STATUSES, default: 'Open' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

requestSchema.index({ status: 1, seq: -1 });
requestSchema.index({ specimenType: 1, seq: -1 });

export default mongoose.model('Request', requestSchema);
