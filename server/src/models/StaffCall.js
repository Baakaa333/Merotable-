import mongoose from 'mongoose';

const staffCallSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    tableNumber: { type: String, required: true },
    sessionId: { type: String, required: true },
    type: { type: String, enum: ['water', 'cutlery', 'bill', 'help'], required: true },
    status: { type: String, enum: ['pending', 'claimed', 'resolved'], default: 'pending' },
    claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    claimedByName: { type: String, default: '' },
  },
  { timestamps: true }
);

staffCallSchema.index({ restaurantId: 1, status: 1 });
staffCallSchema.index({ tableId: 1, sessionId: 1 });

export default mongoose.model('StaffCall', staffCallSchema);
