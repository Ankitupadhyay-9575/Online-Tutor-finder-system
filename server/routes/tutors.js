const express = require('express');
const { body, validationResult } = require('express-validator');
const Tutor = require('../models/Tutor');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @desc    Get all tutors
// @route   GET /api/tutors
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, city, subject, verified } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const filter = { isAvailable: true };
    
    if (city) filter['location.city'] = { $regex: city, $options: 'i' };
    if (subject) filter['subjects.name'] = { $regex: subject, $options: 'i' };
    if (verified === 'true') filter.isVerified = true;

    const tutors = await Tutor.find(filter)
      .populate('user', 'name email phone profilePicture')
      .sort({ 'ratings.average': -1, 'ratings.count': -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Tutor.countDocuments(filter);

    res.json({
      success: true,
      count: tutors.length,
      total,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      },
      data: tutors
    });
  } catch (error) {
    console.error('Get tutors error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tutors',
      error: error.message
    });
  }
});

// @desc    Get single tutor
// @route   GET /api/tutors/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const tutor = await Tutor.findById(req.params.id)
      .populate('user', 'name email phone profilePicture');

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    res.json({
      success: true,
      data: tutor
    });
  } catch (error) {
    console.error('Get tutor error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tutor',
      error: error.message
    });
  }
});

// @desc    Create tutor profile
// @route   POST /api/tutors
// @access  Private
router.post('/', protect, authorize('tutor'), [
  body('bio').trim().isLength({ min: 10, max: 500 }).withMessage('Bio must be between 10 and 500 characters'),
  body('subjects').isArray({ min: 1 }).withMessage('At least one subject is required'),
  body('subjects.*.name').notEmpty().withMessage('Subject name is required'),
  body('subjects.*.level').isIn(['beginner', 'intermediate', 'advanced', 'expert']).withMessage('Invalid subject level'),
  body('subjects.*.experience').isInt({ min: 0 }).withMessage('Experience must be a positive number'),
  body('languages').isArray({ min: 1 }).withMessage('At least one language is required'),
  body('languages.*.name').notEmpty().withMessage('Language name is required'),
  body('languages.*.proficiency').isIn(['basic', 'conversational', 'fluent', 'native']).withMessage('Invalid language proficiency'),
  body('qualifications').isArray().withMessage('Qualifications must be an array'),
  body('qualifications.*.degree').notEmpty().withMessage('Degree is required'),
  body('qualifications.*.institution').notEmpty().withMessage('Institution is required'),
  body('qualifications.*.year').isInt({ min: 1950, max: new Date().getFullYear() }).withMessage('Invalid year'),
  body('experience.totalYears').isInt({ min: 0 }).withMessage('Total years of experience must be positive'),
  body('experience.description').optional().isLength({ max: 1000 }).withMessage('Experience description too long'),
  body('location.city').notEmpty().withMessage('City is required'),
  body('location.area').notEmpty().withMessage('Area is required'),
  body('location.state').notEmpty().withMessage('State is required'),
  body('location.pincode').matches(/^[0-9]{6}$/).withMessage('Invalid pincode'),
  body('teachingPreferences.mode').isArray({ min: 1 }).withMessage('At least one teaching mode is required'),
  body('teachingPreferences.mode.*').isIn(['online', 'offline', 'hybrid']).withMessage('Invalid teaching mode'),
  body('teachingPreferences.groupSize').isArray({ min: 1 }).withMessage('At least one group size is required'),
  body('teachingPreferences.groupSize.*').isIn(['individual', 'small_group', 'large_group']).withMessage('Invalid group size'),
  body('pricing.hourlyRate').isInt({ min: 100 }).withMessage('Hourly rate must be at least 100'),
  body('pricing.currency').optional().isIn(['INR', 'USD']).withMessage('Invalid currency')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    // Check if tutor profile already exists
    const existingTutor = await Tutor.findOne({ user: req.user.id });
    if (existingTutor) {
      return res.status(400).json({
        success: false,
        message: 'Tutor profile already exists'
      });
    }

    const tutorData = {
      user: req.user.id,
      ...req.body
    };

    const tutor = await Tutor.create(tutorData);

    res.status(201).json({
      success: true,
      data: tutor
    });
  } catch (error) {
    console.error('Create tutor error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating tutor profile',
      error: error.message
    });
  }
});

// @desc    Update tutor profile
// @route   PUT /api/tutors/:id
// @access  Private
router.put('/:id', protect, authorize('tutor'), async (req, res) => {
  try {
    let tutor = await Tutor.findById(req.params.id);

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    // Verify ownership
    if (tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this profile'
      });
    }

    tutor = await Tutor.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.json({
      success: true,
      data: tutor
    });
  } catch (error) {
    console.error('Update tutor error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating tutor profile',
      error: error.message
    });
  }
});

// @desc    Delete tutor profile
// @route   DELETE /api/tutors/:id
// @access  Private
router.delete('/:id', protect, authorize('tutor'), async (req, res) => {
  try {
    const tutor = await Tutor.findById(req.params.id);

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    // Verify ownership
    if (tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this profile'
      });
    }

    await tutor.remove();

    res.json({
      success: true,
      message: 'Tutor profile deleted successfully'
    });
  } catch (error) {
    console.error('Delete tutor error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting tutor profile',
      error: error.message
    });
  }
});

// @desc    Upload tutor documents
// @route   POST /api/tutors/:id/documents
// @access  Private
router.post('/:id/documents', protect, authorize('tutor'), async (req, res) => {
  try {
    const tutor = await Tutor.findById(req.params.id);

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    // Verify ownership
    if (tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to upload documents'
      });
    }

    // This would typically handle file upload using multer
    // For now, we'll just add the document info
    const { name, type, url } = req.body;

    tutor.documents.push({
      name,
      type,
      url
    });

    await tutor.save();

    res.json({
      success: true,
      data: tutor.documents
    });
  } catch (error) {
    console.error('Upload documents error:', error);
    res.status(500).json({
      success: false,
      message: 'Error uploading documents',
      error: error.message
    });
  }
});

// @desc    Update tutor availability
// @route   PUT /api/tutors/:id/availability
// @access  Private
router.put('/:id/availability', protect, authorize('tutor'), async (req, res) => {
  try {
    const tutor = await Tutor.findById(req.params.id);

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    // Verify ownership
    if (tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update availability'
      });
    }

    const { availability } = req.body;

    // Update availability for each day
    for (const dayAvailability of availability) {
      await tutor.updateAvailability(dayAvailability.day, dayAvailability.slots);
    }

    res.json({
      success: true,
      data: tutor.teachingPreferences.availability
    });
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating availability',
      error: error.message
    });
  }
});

// @desc    Get tutor statistics
// @route   GET /api/tutors/:id/stats
// @access  Private
router.get('/:id/stats', protect, authorize('tutor'), async (req, res) => {
  try {
    const tutor = await Tutor.findById(req.params.id);

    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    // Verify ownership
    if (tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view statistics'
      });
    }

    // Get booking statistics
    const Booking = require('../models/Booking');
    const totalBookings = await Booking.countDocuments({ tutor: tutor._id });
    const completedBookings = await Booking.countDocuments({ 
      tutor: tutor._id, 
      status: 'completed' 
    });
    const totalEarnings = await Booking.aggregate([
      { $match: { tutor: tutor._id, 'payment.status': 'completed' } },
      { $group: { _id: null, total: { $sum: '$pricing.finalAmount' } } }
    ]);

    res.json({
      success: true,
      data: {
        totalStudents: tutor.totalStudents,
        completedSessions: tutor.completedSessions,
        averageRating: tutor.ratings.average,
        totalRatings: tutor.ratings.count,
        totalBookings,
        completedBookings,
        totalEarnings: totalEarnings[0]?.total || 0
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics',
      error: error.message
    });
  }
});

module.exports = router;

