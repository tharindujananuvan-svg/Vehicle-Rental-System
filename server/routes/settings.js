const express  = require('express');
const router   = express.Router();
const Settings = require('../models/Settings');
const { protect, authorise } = require('../middleware/auth');

// @route  GET /api/settings  — Any authenticated user
router.get('/', protect, async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    res.json({ success: true, data: settings });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// @route  PUT /api/settings  — Admin only
router.put('/', protect, authorise('admin', 'manager'), async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) settings = new Settings();
    const allowed = [
      'bankAccountName', 'bankAccountNumber', 'bankName',
      'branch', 'ifscCode', 'upiId', 'paymentNotes', 'luxuryThreshold'
    ];
    allowed.forEach(k => { if (req.body[k] !== undefined) settings[k] = req.body[k]; });
    await settings.save();
    res.json({ success: true, data: settings });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

module.exports = router;
