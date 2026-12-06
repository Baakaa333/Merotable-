import mongoose from 'mongoose';

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    logoUrl: { type: String, default: '' },
    currency: { type: String, default: 'NPR', trim: true },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    subscriptionStatus: { type: String, enum: ['active', 'suspended'], default: 'active' },
    paymentQrUrl: { type: String, default: '' },
    // Unique token for the Staff Join QR (/join/:slug/:staffJoinToken)
    staffJoinToken: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

export default mongoose.model('Restaurant', restaurantSchema);
