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
    isDayOpen: { type: Boolean, default: false },
    dayStartedAt: { type: Date, default: null },
    dayEndedAt: { type: Date, default: null },
    // Bcrypt hash of the 4-6 digit PIN required to Start/End the day (defaults to "1234" if unset)
    dayPinHash: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Restaurant', restaurantSchema);
