const mongoose = require('mongoose');

const RentalSchema = new mongoose.Schema({
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Who processed the rental (shopkeeper/manager) — null if customer self-requested
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  requestedBy: {
    type: String,
    enum: ['customer', 'shopkeeper', 'manager', 'admin'],
    required: true,
    default: 'shopkeeper'
  },
  startDate: { type: Date, required: true },
  endDate:   { type: Date, required: true },
  totalDays:   { type: Number, required: true },
  totalAmount: { type: Number, required: true },

  // Payment & Approval
  requiresManagerApproval: { type: Boolean, default: false },
  paymentConfirmedAt: { type: Date },
  paymentReceived: { type: Boolean, default: false }, // Accountant checks this true
  approvedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt:  { type: Date },
  rejectionReason: { type: String, default: '' },

  /**
   * Status flow:
   *  Customer path:  pending_payment → pending_accountant → pending_approval → active → completed
   *  Staff path:     active → completed
   *  Rejection/cancellation: → rejected / cancelled
   */
  status: {
    type: String,
    enum: ['pending_payment', 'pending_accountant', 'pending_approval', 'active', 'completed', 'cancelled', 'rejected'],
    default: 'active'
  },

  // Phase 4: Refund and Feedback
  customerBankDetails: {
    accountName: String,
    accountNumber: String,
    bankName: String,
    branch: String,
    ifscCode: String,
    upiId: String
  },
  refundAmount: { type: Number, default: 0 },
  refundStatus: {
    type: String,
    enum: ['none', 'pending_manager', 'pending_accountant', 'refunded'],
    default: 'none'
  },
  hasReviewed: { type: Boolean, default: false },

  notes:      { type: String, default: '' },
  returnDate: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Rental', RentalSchema);
