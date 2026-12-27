import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true }, // counter name, e.g. "request"
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

/**
 * Atomically reserves `count` consecutive numbers and returns the first one.
 * $inc on a single document is atomic in MongoDB, so two admins uploading at
 * the same moment always receive non-overlapping ranges.
 */
counterSchema.statics.reserve = async function reserve(name, count = 1) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const doc = await this.findOneAndUpdate(
        { _id: name },
        { $inc: { seq: count } },
        { new: true, upsert: true }
      );
      return doc.seq - count + 1;
    } catch (err) {
      // Two simultaneous first-ever upserts can collide on _id; simply retry.
      if (err?.code !== 11000) throw err;
    }
  }
  throw new Error(`Could not reserve counter "${name}"`);
};

export const formatRequestId = (n) => `REQ-${String(n).padStart(4, '0')}`;

export default mongoose.model('Counter', counterSchema);
