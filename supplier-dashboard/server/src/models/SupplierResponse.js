import mongoose from 'mongoose';
import { RESPONSE_TYPES, CURRENCIES } from '../constants.js';

const supplierResponseSchema = new mongoose.Schema(
  {
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: RESPONSE_TYPES, required: true },
    quantityAvailable: { type: Number, min: 1, default: null },
    pricePerUnit: { type: Number, min: 0, default: null },
    currency: { type: String, enum: [...CURRENCIES, null], default: null },
    leadTimeDays: { type: Number, min: 0, default: null },
    message: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

// One response per supplier per request; re-submitting updates it.
supplierResponseSchema.index({ request: 1, supplier: 1 }, { unique: true });

export default mongoose.model('SupplierResponse', supplierResponseSchema);
