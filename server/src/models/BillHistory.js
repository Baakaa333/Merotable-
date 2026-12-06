import mongoose from 'mongoose';

const billItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const billHistorySchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    tableNumber: { type: String, required: true },
    sessionId: { type: String, required: true },
    items: { type: [billItemSchema], default: [] },
    orderCount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    clearedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    clearedByName: { type: String, default: '' },
    startedAt: { type: Date, default: null },
    clearedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

billHistorySchema.index({ restaurantId: 1, clearedAt: -1 });
billHistorySchema.index({ restaurantId: 1, tableId: 1, clearedAt: -1 });

export default mongoose.model('BillHistory', billHistorySchema);
