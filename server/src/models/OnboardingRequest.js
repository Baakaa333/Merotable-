import mongoose from 'mongoose';

const onboardingRequestSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['client', 'kitchen'], required: true },
    businessName: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export default mongoose.model('OnboardingRequest', onboardingRequestSchema);
