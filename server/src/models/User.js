import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    // null for platform superadmin and optional customer accounts
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: '' },
    role: { type: String, enum: ['superadmin', 'admin', 'kitchen', 'staff', 'customer'], required: true },
    status: { type: String, enum: ['active', 'pending'], default: 'active' },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    googleId: { type: String, unique: true, sparse: true },
    avatarUrl: { type: String, default: '' },
    resetCodeHash: { type: String, default: null },
    resetCodeExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
