import mongoose from 'mongoose';

const tableSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    tableNumber: { type: String, required: true, trim: true },
    capacity: { type: Number, default: 4, min: 1 },
    qrToken: { type: String, required: true, unique: true },
    status: { type: String, enum: ['available', 'occupied', 'calling'], default: 'available' },
    // Regenerated every time the table is cleared; scopes orders/calls to one dining party.
    activeSessionId: { type: String, required: true },
  },
  { timestamps: true }
);

tableSchema.index({ restaurantId: 1, tableNumber: 1 }, { unique: true });

export default mongoose.model('Table', tableSchema);
