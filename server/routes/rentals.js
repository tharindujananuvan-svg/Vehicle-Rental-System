const express = require('express');
const router  = express.Router();
const Rental   = require('../models/Rental');
const Vehicle  = require('../models/Vehicle');
const User     = require('../models/User');
const Settings = require('../models/Settings');
const { protect, authorise } = require('../middleware/auth');
const sendEmail = require('../utils/email');

// ─── Helper: populate a rental fully ─────────────────────────────────────
const populateRental = (query) =>
  query
    .populate('vehicle',     'name plate type brand model pricePerDay imageUrl isLuxury')
    .populate('customer',    'name email phone')
    .populate('processedBy', 'name email role')
    .populate('approvedBy',  'name email role');

// ─── GET /api/rentals  ────────────────────────────────────────────────────
// Admin / Manager / Shopkeeper / Accountant — filtered view
router.get('/', protect, authorise('admin', 'manager', 'shopkeeper', 'accountant'), async (req, res) => {
  try {
    let filter = {};
    if (req.query.status) filter.status = req.query.status;
    // Shopkeepers only see their own
    if (req.user.role === 'shopkeeper') filter.processedBy = req.user._id;
    const rentals = await populateRental(Rental.find(filter)).sort('-createdAt');
    res.json({ success: true, count: rentals.length, data: rentals });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── GET /api/rentals/pending  ────────────────────────────────────────────
// Shopkeeper / Manager / Accountant — list rentals awaiting approval
router.get('/pending', protect, authorise('admin', 'manager', 'shopkeeper', 'accountant'), async (req, res) => {
  try {
    let filter = { status: 'pending_approval' };
    if (req.user.role === 'accountant') {
      filter = { $or: [{ status: 'pending_accountant' }, { refundStatus: 'pending_accountant' }] };
    } else if (req.user.role === 'manager' || req.user.role === 'admin') {
      filter = { $or: [{ status: { $in: ['pending_approval', 'pending_accountant'] } }, { refundStatus: 'pending_manager' }] };
    } else if (req.user.role === 'shopkeeper') {
      filter = { status: { $in: ['pending_approval', 'pending_accountant'] }, requiresManagerApproval: false };
    }
    const rentals = await populateRental(Rental.find(filter)).sort('-createdAt');
    res.json({ success: true, count: rentals.length, data: rentals });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── GET /api/rentals/mine  ───────────────────────────────────────────────
// Customer — own rentals
router.get('/mine', protect, async (req, res) => {
  try {
    const rentals = await populateRental(
      Rental.find({ customer: req.user._id })
    ).sort('-createdAt');
    res.json({ success: true, count: rentals.length, data: rentals });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── POST /api/rentals  ───────────────────────────────────────────────────
// Staff direct rental (admin / manager / shopkeeper) → instant active
router.post('/', protect, authorise('admin', 'manager', 'shopkeeper'), async (req, res) => {
  try {
    const { vehicleId, customerId, startDate, endDate, notes } = req.body;

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });

    const customer = await User.findById(customerId);
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });

    const start  = new Date(startDate);
    const end    = new Date(endDate);

    // Overlap Check
    const overlapping = await Rental.findOne({
      vehicle: vehicleId,
      status: { $nin: ['completed', 'cancelled', 'rejected'] },
      $and: [ { startDate: { $lte: end } }, { endDate: { $gte: start } } ]
    });
    if (overlapping) return res.status(400).json({ success: false, message: 'Vehicle is already booked for these dates' });

    const totalDays   = Math.max(1, Math.ceil((end - start) / 86400000));
    const totalAmount = totalDays * vehicle.pricePerDay;

    const rental = await Rental.create({
      vehicle: vehicleId, customer: customerId,
      processedBy: req.user._id,
      requestedBy: req.user.role,
      startDate: start, endDate: end, totalDays, totalAmount,
      notes: notes || '',
      status: 'active',
      requiresManagerApproval: false
    });

    // Ensure vehicle remains available globally for other dates
    vehicle.status = 'available';
    await vehicle.save();

    res.status(201).json({ success: true, data: await populateRental(Rental.findById(rental._id)) });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// ─── POST /api/rentals/request  ──────────────────────────────────────────
// Customer self-service rental request → pending_payment
router.post('/request', protect, async (req, res) => {
  try {
    const { vehicleId, startDate, endDate, notes } = req.body;

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });

    const start  = new Date(startDate);
    const end    = new Date(endDate);

    // Overlap Check
    const overlapping = await Rental.findOne({
      vehicle: vehicleId,
      status: { $nin: ['completed', 'cancelled', 'rejected'] },
      $and: [ { startDate: { $lte: end } }, { endDate: { $gte: start } } ]
    });
    if (overlapping) return res.status(400).json({ success: false, message: 'Vehicle is already booked for these dates' });

    const settings = await Settings.getSettings();
    const luxuryThreshold = settings.luxuryThreshold || 150;
    const requiresManagerApproval =
      vehicle.isLuxury || vehicle.pricePerDay >= luxuryThreshold;

    const totalDays   = Math.max(1, Math.ceil((end - start) / 86400000));
    const totalAmount = totalDays * vehicle.pricePerDay;

    const rental = await Rental.create({
      vehicle: vehicleId,
      customer: req.user._id,
      requestedBy: 'customer',
      startDate: start, endDate: end, totalDays, totalAmount,
      notes: notes || '',
      status: 'pending_payment',
      requiresManagerApproval
    });

    vehicle.status = 'available';
    await vehicle.save();

    const populated = await populateRental(Rental.findById(rental._id));
    res.status(201).json({ success: true, data: populated });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/payment-done  ──────────────────────────────────
// Customer marks payment as made → pending_approval
router.put('/:id/payment-done', protect, async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id);
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.customer.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Not your rental' });
    if (rental.status !== 'pending_payment')
      return res.status(400).json({ success: false, message: 'Payment already confirmed or rental not awaiting payment' });

    rental.status = 'pending_accountant';
    rental.paymentConfirmedAt = new Date();
    await rental.save();

    res.json({ success: true, data: await populateRental(Rental.findById(rental._id)) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/confirm-payment  ───────────────────────────────
// Accountant confirms payment received → pending_approval
router.put('/:id/confirm-payment', protect, authorise('admin', 'accountant'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate('vehicle');
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.status !== 'pending_accountant')
      return res.status(400).json({ success: false, message: 'Rental is not pending accountant confirmation' });

    rental.status = 'pending_approval';
    rental.paymentReceived = true;
    await rental.save();

    res.json({ success: true, data: await populateRental(Rental.findById(rental._id)) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/approve  ───────────────────────────────────────
// Shopkeeper/Manager/Admin approves a pending_approval rental → active
router.put('/:id/approve', protect, authorise('admin', 'manager', 'shopkeeper'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate('vehicle customer');
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.status !== 'pending_approval')
      return res.status(400).json({ success: false, message: 'Rental is not pending approval' });

    // Luxury guard: only manager/admin can approve luxury rentals
    if (rental.requiresManagerApproval && req.user.role === 'shopkeeper') {
      return res.status(403).json({
        success: false,
        message: 'This is a luxury vehicle rental and requires Manager approval.'
      });
    }

    rental.status     = 'active';
    rental.approvedBy = req.user._id;
    rental.approvedAt = new Date();
    if (!rental.processedBy) rental.processedBy = req.user._id;
    await rental.save();

    await sendEmail({
      email: rental.customer.email,
      subject: 'DriveEase: Rental Approved!',
      message: `Great news! Your rental for ${rental.vehicle.brand} ${rental.vehicle.model} has been approved.\nPick up the vehicle on ${rental.startDate.toDateString()}.`
    });

    res.json({ success: true, data: await populateRental(Rental.findById(rental._id)) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/reject  ────────────────────────────────────────
// Shopkeeper/Manager/Admin rejects → rejected + free vehicle
router.put('/:id/reject', protect, authorise('admin', 'manager', 'shopkeeper'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate('vehicle customer');
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (!['pending_approval', 'pending_payment'].includes(rental.status))
      return res.status(400).json({ success: false, message: 'Cannot reject this rental' });

    // Luxury guard for shopkeeper
    if (rental.requiresManagerApproval && req.user.role === 'shopkeeper')
      return res.status(403).json({ success: false, message: 'This rental requires Manager action.' });

    rental.status = 'rejected';
    rental.rejectionReason = req.body.reason || 'Rejected by staff';
    await rental.save();

    await sendEmail({
      email: rental.customer.email,
      subject: 'DriveEase: Rental Rejected',
      message: `We're sorry, your rental for ${rental.vehicle.brand} ${rental.vehicle.model} was rejected.\nReason: ${rental.rejectionReason}`
    });

    res.json({ success: true, message: 'Rental rejected', data: rental });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/return  ────────────────────────────────────────
// Shopkeeper / Manager / Admin returns vehicle → completed
router.put('/:id/return', protect, authorise('admin', 'manager', 'shopkeeper'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id);
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.status !== 'active')
      return res.status(400).json({ success: false, message: 'Rental is not active' });

    rental.status     = 'completed';
    rental.returnDate = new Date();
    await rental.save();
    await Vehicle.findByIdAndUpdate(rental.vehicle, { status: 'available' });

    res.json({ success: true, message: 'Vehicle returned successfully', data: rental });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/early-return  ──────────────────────────────────
// Customer early return with refund calculation
router.put('/:id/early-return', protect, async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate('vehicle');
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    
    // Auth check: Must be owner customer or a staff member
    if (rental.customer.toString() !== req.user._id.toString() && !['admin', 'manager', 'shopkeeper'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to return this rental' });
    }
    if (rental.status !== 'active')
      return res.status(400).json({ success: false, message: 'Rental is not active' });

    const today = new Date();
    const end = new Date(rental.endDate); end.setHours(0,0,0,0);
    const start = new Date(rental.startDate); start.setHours(0,0,0,0);
    const now = new Date(today); now.setHours(0,0,0,0);

    const msPerDay = 86400000;
    const daysLeft = Math.ceil((end - now) / msPerDay);
    const daysUsed = Math.max(0, Math.ceil((now - start) / msPerDay));

    let refundAmount = 0;
    // Rule: Refund granted only if > 2 days left. 
    // Chargeable = used days + 1 extra day (cancellation day logic).
    if (daysLeft > 2) {
      const chargeableDays = daysUsed + 1;
      const newTotalAmount = chargeableDays * rental.vehicle.pricePerDay;
      if (rental.totalAmount > newTotalAmount) {
        refundAmount = rental.totalAmount - newTotalAmount;
      }
    }

    rental.refundAmount = refundAmount;
    if (refundAmount > 0 && req.body.bankDetails) {
      rental.customerBankDetails = req.body.bankDetails;
      rental.refundStatus = 'pending_manager';
    }

    rental.status = 'completed';
    rental.returnDate = today;
    await rental.save();
    
    await Vehicle.findByIdAndUpdate(rental.vehicle._id, { status: 'available' });

    const populated = await populateRental(Rental.findById(rental._id));
    res.json({ success: true, message: 'Vehicle returned successfully', data: populated });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/cancel  ────────────────────────────────────────
// Admin / Manager cancel
router.put('/:id/cancel', protect, authorise('admin', 'manager'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id);
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (!['active', 'pending_approval', 'pending_payment'].includes(rental.status))
      return res.status(400).json({ success: false, message: 'Cannot cancel this rental' });

    rental.status = 'cancelled';
    await rental.save();
    await Vehicle.findByIdAndUpdate(rental.vehicle, { status: 'available' });

    res.json({ success: true, message: 'Rental cancelled', data: rental });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/customer-cancel  ───────────────────────────────
// Customer can cancel their own pending_payment request (release vehicle)
router.put('/:id/customer-cancel', protect, async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id);
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.customer.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Not your rental' });
    if (rental.status !== 'pending_payment')
      return res.status(400).json({ success: false, message: 'Can only cancel while pending payment' });

    rental.status = 'cancelled';
    await rental.save();
    await Vehicle.findByIdAndUpdate(rental.vehicle, { status: 'available' });

    res.json({ success: true, message: 'Rental request cancelled', data: rental });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/approve-refund  ────────────────────────────────
// Manager approves a refund
router.put('/:id/approve-refund', protect, authorise('admin', 'manager'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate('vehicle').populate('customer');
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.refundStatus !== 'pending_manager')
      return res.status(400).json({ success: false, message: 'Not awaiting manager refund approval' });
    
    rental.refundStatus = 'pending_accountant';
    await rental.save();
    res.json({ success: true, message: 'Refund forwarded to accountant', data: rental });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/rentals/:id/process-refund  ────────────────────────────────
// Accountant processes manual refund
router.put('/:id/process-refund', protect, authorise('admin', 'accountant'), async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate('vehicle').populate('customer');
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.refundStatus !== 'pending_accountant')
      return res.status(400).json({ success: false, message: 'Not awaiting accountant refund processing' });
    
    rental.refundStatus = 'refunded';
    await rental.save();
    res.json({ success: true, message: 'Refund marked as processed', data: rental });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
