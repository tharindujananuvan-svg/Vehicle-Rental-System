const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  vehicle:  { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  rental:   { type: mongoose.Schema.Types.ObjectId, ref: 'Rental', required: true, unique: true },
  rating:   { type: Number, required: true, min: 1, max: 5 },
  comment:  { type: String, default: '' },
  isPublished: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Review', ReviewSchema);
