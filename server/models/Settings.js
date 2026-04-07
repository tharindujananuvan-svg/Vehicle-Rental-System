const mongoose = require('mongoose');

// Singleton settings document
const SettingsSchema = new mongoose.Schema({
  // Bank / Payment info shown to customers
  bankAccountName:   { type: String, default: 'DriveEase Rentals Pvt Ltd' },
  bankAccountNumber: { type: String, default: '1234567890' },
  bankName:          { type: String, default: 'National Bank of Commerce' },
  branch:            { type: String, default: 'Main Branch' },
  ifscCode:          { type: String, default: 'NBC0001234' },
  upiId:             { type: String, default: 'driveease@upi' },
  paymentNotes:      { type: String, default: 'Please include your rental ID as payment reference.' },

  // Luxury threshold — vehicles at or above this price require manager approval
  luxuryThreshold:   { type: Number, default: 150 }
}, { timestamps: true });

// Helper to get-or-create the one settings doc
SettingsSchema.statics.getSettings = async function () {
  let s = await this.findOne();
  if (!s) s = await this.create({});
  return s;
};

module.exports = mongoose.model('Settings', SettingsSchema);
