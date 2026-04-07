const express = require('express');
const router  = express.Router();
const Review   = require('../models/Review');
const Rental   = require('../models/Rental');
const { protect } = require('../middleware/auth');

// ─── POST /api/reviews ──────────────────────────────────────────
// Customer posts a review for a completed rental
router.post('/', protect, async (req, res) => {
  try {
    const { rentalId, rating, comment } = req.body;
    const rental = await Rental.findById(rentalId);
    if (!rental) return res.status(404).json({ success: false, message: 'Rental not found' });
    if (rental.customer.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Not authorized' });
    if (rental.status !== 'completed')
      return res.status(400).json({ success: false, message: 'Can only review completed rentals' });
    if (rental.hasReviewed)
      return res.status(400).json({ success: false, message: 'Already reviewed' });

    const review = await Review.create({
      vehicle: rental.vehicle,
      customer: req.user._id,
      rental: rental._id,
      rating: Number(rating),
      comment
    });

    rental.hasReviewed = true;
    await rental.save();

    res.status(201).json({ success: true, data: review });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// ─── GET /api/reviews/top ───────────────────────────────────────
// Public: Get top 3 reviews (highest rating, latest)
router.get('/top', async (req, res) => {
  try {
    const reviews = await Review.find({ isPublished: true })
      .populate('customer', 'name')
      .populate('vehicle', 'name type')
      .sort({ rating: -1, createdAt: -1 })
      .limit(3);
    res.json({ success: true, count: reviews.length, data: reviews });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
