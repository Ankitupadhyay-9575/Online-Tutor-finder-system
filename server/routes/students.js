const express = require('express');
const { body, validationResult } = require('express-validator');
const Student = require('../models/Student');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @desc    Get all students
// @route   GET /api/students
// @access  Private (Admin only)
router.get('/', protect, authorize('admin'), async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const students = await Student.find()
      .populate('user', 'name email phone profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Student.countDocuments();

    res.json({
      success: true,
      count: students.length,
      total,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      },
      data: students
    });
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching students',
      error: error.message
    });
  }
});

// @desc    Get single student
// @route   GET /api/students/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate('user', 'name email phone profilePicture');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership or admin access
    if (student.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this profile'
      });
    }

    res.json({
      success: true,
      data: student
    });
  } catch (error) {
    console.error('Get student error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching student',
      error: error.message
    });
  }
});

// @desc    Create student profile
// @route   POST /api/students
// @access  Private
router.post('/', protect, authorize('student'), [
  body('age').isInt({ min: 5, max: 100 }).withMessage('Age must be between 5 and 100'),
  body('education.level').isIn(['primary', 'secondary', 'higher_secondary', 'undergraduate', 'postgraduate', 'other']).withMessage('Invalid education level'),
  body('education.institution').notEmpty().withMessage('Institution is required'),
  body('subjects').isArray().withMessage('Subjects must be an array'),
  body('subjects.*.name').notEmpty().withMessage('Subject name is required'),
  body('subjects.*.level').isIn(['beginner', 'intermediate', 'advanced']).withMessage('Invalid subject level'),
  body('languages').isArray({ min: 1 }).withMessage('At least one language is required'),
  body('languages.*.name').notEmpty().withMessage('Language name is required'),
  body('languages.*.proficiency').isIn(['basic', 'conversational', 'fluent', 'native']).withMessage('Invalid language proficiency'),
  body('location.city').notEmpty().withMessage('City is required'),
  body('location.area').notEmpty().withMessage('Area is required'),
  body('location.state').notEmpty().withMessage('State is required'),
  body('location.pincode').matches(/^[0-9]{6}$/).withMessage('Invalid pincode'),
  body('learningPreferences.mode').isArray({ min: 1 }).withMessage('At least one learning mode is required'),
  body('learningPreferences.mode.*').isIn(['online', 'offline', 'hybrid']).withMessage('Invalid learning mode'),
  body('learningPreferences.groupSize').isIn(['individual', 'small_group', 'large_group']).withMessage('Invalid group size'),
  body('learningPreferences.budget.min').isInt({ min: 0 }).withMessage('Minimum budget must be positive'),
  body('learningPreferences.budget.max').isInt({ min: 0 }).withMessage('Maximum budget must be positive')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    // Check if student profile already exists
    const existingStudent = await Student.findOne({ user: req.user.id });
    if (existingStudent) {
      return res.status(400).json({
        success: false,
        message: 'Student profile already exists'
      });
    }

    const studentData = {
      user: req.user.id,
      ...req.body
    };

    const student = await Student.create(studentData);

    res.status(201).json({
      success: true,
      data: student
    });
  } catch (error) {
    console.error('Create student error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating student profile',
      error: error.message
    });
  }
});

// @desc    Update student profile
// @route   PUT /api/students/:id
// @access  Private
router.put('/:id', protect, authorize('student'), async (req, res) => {
  try {
    let student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership
    if (student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this profile'
      });
    }

    student = await Student.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.json({
      success: true,
      data: student
    });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating student profile',
      error: error.message
    });
  }
});

// @desc    Delete student profile
// @route   DELETE /api/students/:id
// @access  Private
router.delete('/:id', protect, authorize('student'), async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership
    if (student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this profile'
      });
    }

    await student.remove();

    res.json({
      success: true,
      message: 'Student profile deleted successfully'
    });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting student profile',
      error: error.message
    });
  }
});

// @desc    Update learning preferences
// @route   PUT /api/students/:id/preferences
// @access  Private
router.put('/:id/preferences', protect, authorize('student'), async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership
    if (student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update preferences'
      });
    }

    const { learningPreferences } = req.body;

    await student.updateLearningPreferences(learningPreferences);

    res.json({
      success: true,
      data: student.learningPreferences
    });
  } catch (error) {
    console.error('Update preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating learning preferences',
      error: error.message
    });
  }
});

// @desc    Add subject to student profile
// @route   POST /api/students/:id/subjects
// @access  Private
router.post('/:id/subjects', protect, authorize('student'), [
  body('name').notEmpty().withMessage('Subject name is required'),
  body('level').isIn(['beginner', 'intermediate', 'advanced']).withMessage('Invalid subject level'),
  body('goal').optional().isLength({ max: 200 }).withMessage('Goal description too long')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership
    if (student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add subjects'
      });
    }

    await student.addSubject(req.body);

    res.json({
      success: true,
      data: student.subjects
    });
  } catch (error) {
    console.error('Add subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding subject',
      error: error.message
    });
  }
});

// @desc    Remove subject from student profile
// @route   DELETE /api/students/:id/subjects/:subjectName
// @access  Private
router.delete('/:id/subjects/:subjectName', protect, authorize('student'), async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership
    if (student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to remove subjects'
      });
    }

    await student.removeSubject(req.params.subjectName);

    res.json({
      success: true,
      data: student.subjects
    });
  } catch (error) {
    console.error('Remove subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing subject',
      error: error.message
    });
  }
});

// @desc    Get student statistics
// @route   GET /api/students/:id/stats
// @access  Private
router.get('/:id/stats', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Verify ownership
    if (student.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view statistics'
      });
    }

    // Get booking statistics
    const Booking = require('../models/Booking');
    const totalBookings = await Booking.countDocuments({ student: student._id });
    const completedBookings = await Booking.countDocuments({ 
      student: student._id, 
      status: 'completed' 
    });
    const totalSpent = await Booking.aggregate([
      { $match: { student: student._id, 'payment.status': 'completed' } },
      { $group: { _id: null, total: { $sum: '$pricing.finalAmount' } } }
    ]);

    res.json({
      success: true,
      data: {
        totalBookings,
        completedSessions: student.completedSessions,
        totalSpent: totalSpent[0]?.total || 0,
        subjectsCount: student.subjects.length,
        languagesCount: student.languages.length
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

