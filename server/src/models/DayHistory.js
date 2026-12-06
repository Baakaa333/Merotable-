import mongoose from 'mongoose';

const dayHistorySchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: Date.now },
    totalOrders: { type: Number, required: true, min: 0 },
    totalRevenue: { type: Number, required: true, min: 0 },
    totalItemsSold: { type: Number, default: 0, min: 0 },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    closedByName: { type: String, default: '' },
  },
  { timestamps: true }
);

dayHistorySchema.index({ restaurantId: 1, endedAt: -1 });

export default mongoose.model('DayHistory', dayHistorySchema);
