const mongoose = require('mongoose');

const VehicleSchema = new mongoose.Schema({
  name:  { type: String, required: true, trim: true },
  type:  {
    type: String,
    enum: ['car', 'motorcycle', 'truck', 'van', 'bus', 'suv'],
    required: true
  },
  brand: { type: String, required: true },
  model: { type: String, required: true },
  year:  { type: Number, required: true },
  plate: { type: String, required: true, unique: true, uppercase: true },
  pricePerDay: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['available', 'rented', 'maintenance'],
    default: 'available'
  },
  color:        { type: String, default: 'White' },
  seats:        { type: Number, default: 4 },
  fuel:         { type: String, enum: ['petrol', 'diesel', 'electric', 'hybrid'], default: 'petrol' },
  transmission: { type: String, enum: ['manual', 'automatic'], default: 'manual' },
  description:  { type: String, default: '' },
  imageUrl:     { type: String, default: '' },
  // Marks this vehicle as luxury – requires manager approval to rent
  isLuxury:     { type: Boolean, default: false },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Vehicle', VehicleSchema);
