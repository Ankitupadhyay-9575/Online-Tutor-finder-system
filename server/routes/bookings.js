const express = require('express');
const { body, validationResult } = require('express-validator');
const Booking = require('../models/Booking');
const Tutor = require('../models/Tutor');
const Student = require('../models/Student');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @desc    Get all bookings
// @route   GET /api/bookings
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = {};
    
    // Filter by user role
    if (req.user.role === 'student') {
      const studentIds = await getStudentIds(req.user.id);
      query.student = { $in: studentIds };
    } else if (req.user.role === 'tutor') {
      const tutorIds = await getTutorIds(req.user.id);
      query.tutor = { $in: tutorIds };
    }

    if (status) {
      query.status = status;
    }

    const bookings = await Booking.find(query)
      .populate('student', 'user')
      .populate('tutor', 'user')
      .populate('student.user', 'name email phone')
      .populate('tutor.user', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Booking.countDocuments(query);

    res.json({
      success: true,
      count: bookings.length,
      total,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      },
      data: bookings
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bookings',
      error: error.message
    });
  }
});

// @desc    Get single booking
// @route   GET /api/bookings/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('student', 'user')
      .populate('tutor', 'user')
      .populate('student.user', 'name email phone')
      .populate('tutor.user', 'name email phone');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership
    const studentIds = await getStudentIds(req.user.id);
    const tutorIds = await getTutorIds(req.user.id);
    
    if (!studentIds.includes(booking.student._id) && 
        !tutorIds.includes(booking.tutor._id) && 
        req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this booking'
      });
    }

    res.json({
      success: true,
      data: booking
    });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching booking',
      error: error.message
    });
  }
});

// @desc    Create new booking
// @route   POST /api/bookings
// @access  Private
router.post('/', protect, authorize('student'), [
  body('tutorId').isMongoId().withMessage('Valid tutor ID is required'),
  body('subject.name').notEmpty().withMessage('Subject name is required'),
  body('subject.level').isIn(['beginner', 'intermediate', 'advanced']).withMessage('Invalid subject level'),
  body('sessionDetails.mode').isIn(['online', 'offline', 'hybrid']).withMessage('Invalid session mode'),
  body('sessionDetails.groupSize').isIn(['individual', 'small_group', 'large_group']).withMessage('Invalid group size'),
  body('sessionDetails.duration').isInt({ min: 30, max: 480 }).withMessage('Duration must be between 30 and 480 minutes'),
  body('sessionDetails.scheduledDate').isISO8601().withMessage('Valid scheduled date is required'),
  body('sessionDetails.startTime').notEmpty().withMessage('Start time is required'),
  body('sessionDetails.endTime').notEmpty().withMessage('End time is required'),
  body('sessionDetails.location').optional().notEmpty().withMessage('Location is required for offline sessions')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const {
      tutorId,
      subject,
      sessionDetails
    } = req.body;

    // Verify tutor exists and is available
    const tutor = await Tutor.findById(tutorId);
    if (!tutor) {
      return res.status(404).json({
        success: false,
        message: 'Tutor not found'
      });
    }

    if (!tutor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Tutor is not available for bookings'
      });
    }

    // Get student profile
    const student = await Student.findOne({ user: req.user.id });
    if (!student) {
      return res.status(400).json({
        success: false,
        message: 'Student profile not found'
      });
    }

    // Calculate pricing
    const hourlyRate = tutor.pricing.hourlyRate;
    const durationHours = sessionDetails.duration / 60;
    const totalAmount = hourlyRate * durationHours;
    const discount = (totalAmount * tutor.pricing.discount) / 100;
    const finalAmount = totalAmount - discount;

    // Check for session mode compatibility
    if (sessionDetails.mode === 'offline' && !tutor.teachingPreferences.mode.includes('offline')) {
      return res.status(400).json({
        success: false,
        message: 'Tutor does not offer offline sessions'
      });
    }

    if (sessionDetails.mode === 'online' && !tutor.teachingPreferences.mode.includes('online')) {
      return res.status(400).json({
        success: false,
        message: 'Tutor does not offer online sessions'
      });
    }

    // Check group size compatibility
    if (!tutor.teachingPreferences.groupSize.includes(sessionDetails.groupSize)) {
      return res.status(400).json({
        success: false,
        message: 'Tutor does not offer this group size'
      });
    }

    // Check if location is provided for offline sessions
    if (sessionDetails.mode === 'offline' && !sessionDetails.location) {
      return res.status(400).json({
        success: false,
        message: 'Location is required for offline sessions'
      });
    }

    // Generate meeting link for online sessions
    if (sessionDetails.mode === 'online') {
      sessionDetails.meetingLink = `https://meet.google.com/${generateMeetingId()}`;
    }

    const bookingData = {
      student: student._id,
      tutor: tutor._id,
      subject,
      sessionDetails,
      pricing: {
        hourlyRate,
        totalAmount,
        discount,
        finalAmount,
        currency: tutor.pricing.currency
      },
      payment: {
        method: 'razorpay',
        status: 'pending'
      }
    };

    const booking = await Booking.create(bookingData);

    // Update student and tutor statistics
    student.totalBookings += 1;
    await student.save();

    tutor.totalStudents += 1;
    await tutor.save();

    res.status(201).json({
      success: true,
      data: booking
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating booking',
      error: error.message
    });
  }
});

// @desc    Update booking status
// @route   PUT /api/bookings/:id/status
// @access  Private
router.put('/:id/status', protect, [
  body('status').isIn(['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show']).withMessage('Invalid status'),
  body('reason').optional().isLength({ max: 500 }).withMessage('Reason too long')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { status, reason } = req.body;

    const booking = await Booking.findById(req.params.id)
      .populate('student', 'user')
      .populate('tutor', 'user');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership
    const studentIds = await getStudentIds(req.user.id);
    const tutorIds = await getTutorIds(req.user.id);
    
    if (!studentIds.includes(booking.student._id) && 
        !tutorIds.includes(booking.tutor._id) && 
        req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this booking'
      });
    }

    // Handle cancellation
    if (status === 'cancelled') {
      const cancelledBy = studentIds.includes(booking.student._id) ? 'student' : 'tutor';
      await booking.cancelBooking(cancelledBy, reason);
    } else {
      booking.status = status;
      await booking.save();
    }

    res.json({
      success: true,
      data: booking
    });
  } catch (error) {
    console.error('Update booking status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating booking status',
      error: error.message
    });
  }
});

// @desc    Add progress notes
// @route   POST /api/bookings/:id/notes
// @access  Private
router.post('/:id/notes', protect, [
  body('content').notEmpty().withMessage('Note content is required'),
  body('addedBy').isIn(['student', 'tutor']).withMessage('Invalid note author')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { content, addedBy } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership
    const studentIds = await getStudentIds(req.user.id);
    const tutorIds = await getTutorIds(req.user.id);
    
    if (!studentIds.includes(booking.student) && 
        !tutorIds.includes(booking.tutor) && 
        req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add notes'
      });
    }

    booking.progress.notes.push({
      content,
      addedBy,
      timestamp: new Date()
    });

    await booking.save();

    res.json({
      success: true,
      data: booking.progress.notes
    });
  } catch (error) {
    console.error('Add notes error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding notes',
      error: error.message
    });
  }
});

// @desc    Update completion percentage
// @route   PUT /api/bookings/:id/progress
// @access  Private
router.put('/:id/progress', protect, [
  body('completionPercentage').isFloat({ min: 0, max: 100 }).withMessage('Completion percentage must be between 0 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { completionPercentage } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership (only tutor can update progress)
    const tutorIds = await getTutorIds(req.user.id);
    
    if (!tutorIds.includes(booking.tutor) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update progress'
      });
    }

    booking.progress.completionPercentage = completionPercentage;

    // Mark as completed if 100%
    if (completionPercentage >= 100) {
      booking.status = 'completed';
      
      // Update student and tutor statistics
      const student = await Student.findById(booking.student);
      const tutor = await Tutor.findById(booking.tutor);
      
      if (student) {
        student.completedSessions += 1;
        await student.save();
      }
      
      if (tutor) {
        tutor.completedSessions += 1;
        await tutor.save();
      }
    }

    await booking.save();

    res.json({
      success: true,
      data: {
        completionPercentage: booking.progress.completionPercentage,
        status: booking.status
      }
    });
  } catch (error) {
    console.error('Update progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating progress',
      error: error.message
    });
  }
});

// @desc    Add rating and review
// @route   POST /api/bookings/:id/rating
// @access  Private
router.post('/:id/rating', protect, authorize('student'), [
  body('score').isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').optional().isLength({ max: 1000 }).withMessage('Review too long')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { score, review } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership
    const studentIds = await getStudentIds(req.user.id);
    if (!studentIds.includes(booking.student)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add rating'
      });
    }

    // Check if booking is completed
    if (booking.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only rate completed bookings'
      });
    }

    // Check if already rated
    if (booking.rating.score) {
      return res.status(400).json({
        success: false,
        message: 'Booking already rated'
      });
    }

    booking.rating = {
      score,
      review,
      submittedAt: new Date()
    };

    await booking.save();

    // Update tutor's average rating
    const tutor = await Tutor.findById(booking.tutor);
    if (tutor) {
      const allRatings = await Booking.find({
        tutor: booking.tutor,
        'rating.score': { $exists: true }
      });

      const totalRating = allRatings.reduce((sum, b) => sum + b.rating.score, 0);
      tutor.ratings.average = totalRating / allRatings.length;
      tutor.ratings.count = allRatings.length;
      await tutor.save();
    }

    res.json({
      success: true,
      data: booking.rating
    });
  } catch (error) {
    console.error('Add rating error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding rating',
      error: error.message
    });
  }
});

// Helper functions
async function getStudentIds(userId) {
  const students = await Student.find({ user: userId });
  return students.map(student => student._id);
}

async function getTutorIds(userId) {
  const tutors = await Tutor.find({ user: userId });
  return tutors.map(tutor => tutor._id);
}

function generateMeetingId() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

module.exports = router;

