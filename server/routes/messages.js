const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const { protect, authorise } = require('../middleware/auth');

// @route  POST /api/messages  - Send message (shopkeeper/admin/manager)
router.post('/', protect, authorise('admin', 'manager', 'shopkeeper'), async (req, res) => {
  try {
    const { toId, subject, body, rentalId } = req.body;
    const message = await Message.create({
      from: req.user._id,
      to: toId,
      subject,
      body,
      rental: rentalId || null
    });
    const populated = await message.populate([
      { path: 'from', select: 'name email role' },
      { path: 'to', select: 'name email' },
      { path: 'rental', select: 'vehicle startDate endDate' }
    ]);
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @route  GET /api/messages/inbox  - Customer inbox
router.get('/inbox', protect, async (req, res) => {
  try {
    const messages = await Message.find({ to: req.user._id })
      .populate('from', 'name email role')
      .populate('rental', 'vehicle startDate endDate totalAmount')
      .sort('-createdAt');
    res.json({ success: true, count: messages.length, data: messages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route  PUT /api/messages/:id/read  - Mark message as read
router.put('/:id/read', protect, async (req, res) => {
  try {
    const msg = await Message.findByIdAndUpdate(req.params.id, { read: true }, { new: true });
    res.json({ success: true, data: msg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route  GET /api/messages  - All messages (admin/manager)
router.get('/', protect, authorise('admin', 'manager', 'shopkeeper'), async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'shopkeeper') filter.from = req.user._id;
    const messages = await Message.find(filter)
      .populate('from', 'name email role')
      .populate('to', 'name email')
      .sort('-createdAt');
    res.json({ success: true, count: messages.length, data: messages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
