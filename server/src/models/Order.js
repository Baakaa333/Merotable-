import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    notes: { type: String, default: '' },
    station: { type: String, enum: ['kitchen', 'bar'], default: 'kitchen' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    tableNumber: { type: String, required: true },
    sessionId: { type: String, required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    status: { type: String, enum: ['pending', 'preparing', 'ready', 'served'], default: 'pending' },
    totalAmount: { type: Number, required: true, min: 0 },
    // Optional: populated only when a customer chooses to sign in with Google
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    customerName: { type: String, default: '' },
  },
  { timestamps: true }
);

orderSchema.index({ restaurantId: 1, status: 1 });
orderSchema.index({ tableId: 1, sessionId: 1 });
orderSchema.index({ restaurantId: 1, createdAt: -1 });

export default mongoose.model('Order', orderSchema);
