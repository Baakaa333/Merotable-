import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: '' },
    isVeg: { type: Boolean, default: true },
    station: { type: String, enum: ['kitchen', 'bar'], default: 'kitchen' },
    isAvailable: { type: Boolean, default: true },
    // Soft delete so historical orders keep referencing a valid document.
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

menuItemSchema.index({ restaurantId: 1, isDeleted: 1 });

export default mongoose.model('MenuItem', menuItemSchema);
