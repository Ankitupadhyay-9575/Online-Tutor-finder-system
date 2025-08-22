const express = require('express');
const { body, validationResult } = require('express-validator');
const Razorpay = require('razorpay');
const Booking = require('../models/Booking');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// @desc    Create payment order
// @route   POST /api/payments/create-order
// @access  Private
router.post('/create-order', protect, [
  body('bookingId').isMongoId().withMessage('Valid booking ID is required'),
  body('amount').isNumeric().withMessage('Valid amount is required'),
  body('installmentPlan').optional().isBoolean().withMessage('Installment plan must be boolean'),
  body('installments').optional().isInt({ min: 2, max: 12 }).withMessage('Installments must be between 2 and 12')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { bookingId, amount, installmentPlan = false, installments = 1 } = req.body;

    // Find booking and verify ownership
    const booking = await Booking.findById(bookingId)
      .populate('student', 'user')
      .populate('tutor', 'user');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify that the current user is the student
    if (booking.student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to make payment for this booking'
      });
    }

    // Check if payment is already completed
    if (booking.payment.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Payment already completed for this booking'
      });
    }

    // Calculate installment amount if installment plan is enabled
    let installmentAmount = amount;
    if (installmentPlan && installments > 1) {
      installmentAmount = Math.ceil(amount / installments);
      
      // Update booking with installment plan
      booking.payment.installmentPlan = {
        enabled: true,
        totalInstallments: installments,
        completedInstallments: 0,
        installmentAmount: installmentAmount,
        nextDueDate: new Date()
      };
      await booking.save();
    }

    // Create Razorpay order
    const orderOptions = {
      amount: installmentAmount * 100, // Razorpay expects amount in paise
      currency: 'INR',
      receipt: `booking_${bookingId}_${Date.now()}`,
      notes: {
        bookingId: bookingId,
        studentId: req.user.id,
        installmentPlan: installmentPlan.toString(),
        installmentNumber: installmentPlan ? '1' : '1'
      }
    };

    const order = await razorpay.orders.create(orderOptions);

    res.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt
      },
      booking: {
        id: booking._id,
        installmentPlan: booking.payment.installmentPlan
      }
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating payment order',
      error: error.message
    });
  }
});

// @desc    Verify payment
// @route   POST /api/payments/verify
// @access  Private
router.post('/verify', protect, [
  body('razorpay_order_id').notEmpty().withMessage('Order ID is required'),
  body('razorpay_payment_id').notEmpty().withMessage('Payment ID is required'),
  body('razorpay_signature').notEmpty().withMessage('Signature is required'),
  body('bookingId').isMongoId().withMessage('Valid booking ID is required')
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
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingId
    } = req.body;

    // Verify signature
    const text = `${razorpay_order_id}|${razorpay_payment_id}`;
    const crypto = require('crypto');
    const signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(text)
      .digest('hex');

    if (signature !== razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature'
      });
    }

    // Find booking
    const booking = await Booking.findById(bookingId)
      .populate('student', 'user')
      .populate('tutor', 'user');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify that the current user is the student
    if (booking.student.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to verify payment for this booking'
      });
    }

    // Update payment status
    booking.payment.status = 'completed';
    booking.payment.transactionId = razorpay_payment_id;
    booking.payment.paymentDate = new Date();

    // Handle installment payment
    if (booking.payment.installmentPlan.enabled) {
      booking.payment.installmentPlan.completedInstallments += 1;
      
      // Check if all installments are completed
      if (booking.payment.installmentPlan.completedInstallments >= booking.payment.installmentPlan.totalInstallments) {
        booking.payment.status = 'completed';
      } else {
        // Set next due date (monthly installments)
        const nextDueDate = new Date();
        nextDueDate.setMonth(nextDueDate.getMonth() + 1);
        booking.payment.installmentPlan.nextDueDate = nextDueDate;
        booking.payment.status = 'pending'; // Still pending for remaining installments
      }
    }

    await booking.save();

    res.json({
      success: true,
      message: 'Payment verified successfully',
      booking: {
        id: booking._id,
        paymentStatus: booking.payment.status,
        installmentPlan: booking.payment.installmentPlan
      }
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying payment',
      error: error.message
    });
  }
});

// @desc    Get payment history
// @route   GET /api/payments/history
// @access  Private
router.get('/history', protect, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = {};
    
    // Filter by user role
    if (req.user.role === 'student') {
      query.student = { $in: await getStudentIds(req.user.id) };
    } else if (req.user.role === 'tutor') {
      query.tutor = { $in: await getTutorIds(req.user.id) };
    }

    const bookings = await Booking.find(query)
      .populate('student', 'user')
      .populate('tutor', 'user')
      .populate('student.user', 'name email')
      .populate('tutor.user', 'name email')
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
      data: bookings.map(booking => ({
        id: booking._id,
        subject: booking.subject,
        amount: booking.pricing.finalAmount,
        status: booking.payment.status,
        paymentDate: booking.payment.paymentDate,
        installmentPlan: booking.payment.installmentPlan,
        student: booking.student.user.name,
        tutor: booking.tutor.user.name,
        createdAt: booking.createdAt
      }))
    });
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching payment history',
      error: error.message
    });
  }
});

// @desc    Get installment details
// @route   GET /api/payments/installments/:bookingId
// @access  Private
router.get('/installments/:bookingId', protect, async (req, res) => {
  try {
    const { bookingId } = req.params;

    const booking = await Booking.findById(bookingId)
      .populate('student', 'user')
      .populate('tutor', 'user');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership
    if (booking.student.user.toString() !== req.user.id && 
        booking.tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this booking'
      });
    }

    const installmentPlan = booking.payment.installmentPlan;
    
    if (!installmentPlan.enabled) {
      return res.status(400).json({
        success: false,
        message: 'This booking does not have an installment plan'
      });
    }

    res.json({
      success: true,
      data: {
        totalInstallments: installmentPlan.totalInstallments,
        completedInstallments: installmentPlan.completedInstallments,
        remainingInstallments: installmentPlan.totalInstallments - installmentPlan.completedInstallments,
        installmentAmount: installmentPlan.installmentAmount,
        nextDueDate: installmentPlan.nextDueDate,
        totalAmount: booking.pricing.finalAmount,
        paidAmount: installmentPlan.completedInstallments * installmentPlan.installmentAmount,
        remainingAmount: booking.pricing.finalAmount - (installmentPlan.completedInstallments * installmentPlan.installmentAmount)
      }
    });
  } catch (error) {
    console.error('Get installment details error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching installment details',
      error: error.message
    });
  }
});

// @desc    Process installment payment based on course completion
// @route   POST /api/payments/process-installment
// @access  Private
router.post('/process-installment', protect, authorize('tutor'), [
  body('bookingId').isMongoId().withMessage('Valid booking ID is required'),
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

    const { bookingId, completionPercentage } = req.body;

    const booking = await Booking.findById(bookingId)
      .populate('tutor', 'user');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify that the current user is the tutor
    if (booking.tutor.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this booking'
      });
    }

    // Update completion percentage
    booking.progress.completionPercentage = completionPercentage;

    // Check if installment should be triggered based on completion
    if (booking.payment.installmentPlan.enabled) {
      const completionThreshold = (booking.payment.installmentPlan.completedInstallments + 1) * 
        (100 / booking.payment.installmentPlan.totalInstallments);

      if (completionPercentage >= completionThreshold) {
        // Trigger next installment
        booking.payment.installmentPlan.completedInstallments += 1;
        
        if (booking.payment.installmentPlan.completedInstallments >= booking.payment.installmentPlan.totalInstallments) {
          booking.payment.status = 'completed';
        }
      }
    }

    await booking.save();

    res.json({
      success: true,
      message: 'Installment processed successfully',
      data: {
        completionPercentage: booking.progress.completionPercentage,
        installmentPlan: booking.payment.installmentPlan,
        paymentStatus: booking.payment.status
      }
    });
  } catch (error) {
    console.error('Process installment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing installment',
      error: error.message
    });
  }
});

// Helper functions
async function getStudentIds(userId) {
  const Student = require('../models/Student');
  const students = await Student.find({ user: userId });
  return students.map(student => student._id);
}

async function getTutorIds(userId) {
  const Tutor = require('../models/Tutor');
  const tutors = await Tutor.find({ user: userId });
  return tutors.map(tutor => tutor._id);
}

module.exports = router;

