const express = require('express');
const router = express.Router();
const Vehicle = require('../models/Vehicle');
const { protect, authorise } = require('../middleware/auth');

// @route  GET /api/vehicles  - All vehicles (any authenticated user)
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;
    const vehicles = await Vehicle.find(filter).populate('addedBy', 'name email').sort('-createdAt');
    res.json({ success: true, count: vehicles.length, data: vehicles });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route  GET /api/vehicles/available - Available only
router.get('/available', async (req, res) => {
  try {
    const filter = { status: 'available' };
    if (req.query.type) filter.type = req.query.type;
    const vehicles = await Vehicle.find(filter).sort('-createdAt');
    res.json({ success: true, count: vehicles.length, data: vehicles });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route  GET /api/vehicles/:id
router.get('/:id', async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id).populate('addedBy', 'name email');
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });
    res.json({ success: true, data: vehicle });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route  POST /api/vehicles - Add vehicle (admin/manager)
router.post('/', protect, authorise('admin', 'manager'), async (req, res) => {
  try {
    const vehicle = await Vehicle.create({ ...req.body, addedBy: req.user._id });
    res.status(201).json({ success: true, data: vehicle });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @route  PUT /api/vehicles/:id - Update vehicle (admin/manager)
router.put('/:id', protect, authorise('admin', 'manager'), async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true
    });
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });
    res.json({ success: true, data: vehicle });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @route  DELETE /api/vehicles/:id - Delete vehicle (admin/manager)
router.delete('/:id', protect, authorise('admin', 'manager'), async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });
    res.json({ success: true, message: 'Vehicle removed' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
