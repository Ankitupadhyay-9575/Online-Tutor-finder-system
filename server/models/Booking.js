const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  tutor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tutor',
    required: true
  },
  subject: {
    name: {
      type: String,
      required: true
    },
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      required: true
    }
  },
  sessionDetails: {
    mode: {
      type: String,
      enum: ['online', 'offline', 'hybrid'],
      required: true
    },
    groupSize: {
      type: String,
      enum: ['individual', 'small_group', 'large_group'],
      required: true
    },
    duration: {
      type: Number, // in minutes
      required: true,
      min: [30, 'Session duration must be at least 30 minutes'],
      max: [480, 'Session duration cannot exceed 8 hours']
    },
    scheduledDate: {
      type: Date,
      required: true
    },
    startTime: {
      type: String,
      required: true
    },
    endTime: {
      type: String,
      required: true
    },
    location: {
      type: String, // For offline sessions
      required: function() { return this.sessionDetails.mode === 'offline'; }
    },
    meetingLink: {
      type: String // For online sessions
    }
  },
  pricing: {
    hourlyRate: {
      type: Number,
      required: true
    },
    totalAmount: {
      type: Number,
      required: true
    },
    discount: {
      type: Number,
      default: 0
    },
    finalAmount: {
      type: Number,
      required: true
    },
    currency: {
      type: String,
      default: 'INR'
    }
  },
  payment: {
    method: {
      type: String,
      enum: ['razorpay', 'card', 'upi', 'net_banking'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending'
    },
    transactionId: {
      type: String
    },
    paymentDate: {
      type: Date
    },
    installmentPlan: {
      enabled: {
        type: Boolean,
        default: false
      },
      totalInstallments: {
        type: Number,
        default: 1
      },
      completedInstallments: {
        type: Number,
        default: 0
      },
      installmentAmount: {
        type: Number
      },
      nextDueDate: {
        type: Date
      }
    }
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'],
    default: 'pending'
  },
  progress: {
    completionPercentage: {
      type: Number,
      default: 0,
      min: [0, 'Completion percentage cannot be negative'],
      max: [100, 'Completion percentage cannot exceed 100']
    },
    notes: [{
      content: {
        type: String,
        required: true
      },
      addedBy: {
        type: String,
        enum: ['student', 'tutor'],
        required: true
      },
      timestamp: {
        type: Date,
        default: Date.now
      }
    }]
  },
  cancellation: {
    cancelledBy: {
      type: String,
      enum: ['student', 'tutor', 'system']
    },
    reason: {
      type: String,
      maxlength: [500, 'Cancellation reason cannot be more than 500 characters']
    },
    cancelledAt: {
      type: Date
    },
    refundAmount: {
      type: Number
    }
  },
  rating: {
    score: {
      type: Number,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5']
    },
    review: {
      type: String,
      maxlength: [1000, 'Review cannot be more than 1000 characters']
    },
    submittedAt: {
      type: Date
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
bookingSchema.index({ student: 1, status: 1 });
bookingSchema.index({ tutor: 1, status: 1 });
bookingSchema.index({ 'sessionDetails.scheduledDate': 1 });
bookingSchema.index({ 'payment.status': 1 });

// Virtual for session duration in hours
bookingSchema.virtual('durationHours').get(function() {
  return this.sessionDetails.duration / 60;
});

// Method to calculate completion percentage
bookingSchema.methods.calculateCompletionPercentage = function() {
  // This would be implemented based on session progress tracking
  return this.progress.completionPercentage;
};

// Method to update payment status
bookingSchema.methods.updatePaymentStatus = function(status, transactionId = null) {
  this.payment.status = status;
  if (transactionId) {
    this.payment.transactionId = transactionId;
  }
  if (status === 'completed') {
    this.payment.paymentDate = new Date();
  }
  return this.save();
};

// Method to process installment payment
bookingSchema.methods.processInstallmentPayment = function() {
  if (this.payment.installmentPlan.enabled) {
    this.payment.installmentPlan.completedInstallments += 1;
    
    if (this.payment.installmentPlan.completedInstallments >= this.payment.installmentPlan.totalInstallments) {
      this.payment.status = 'completed';
    } else {
      // Calculate next due date (assuming monthly installments)
      const nextDueDate = new Date();
      nextDueDate.setMonth(nextDueDate.getMonth() + 1);
      this.payment.installmentPlan.nextDueDate = nextDueDate;
    }
    
    return this.save();
  }
  return Promise.resolve(this);
};

// Method to cancel booking
bookingSchema.methods.cancelBooking = function(cancelledBy, reason) {
  this.status = 'cancelled';
  this.cancellation = {
    cancelledBy,
    reason,
    cancelledAt: new Date()
  };
  
  // Calculate refund amount based on cancellation policy
  const hoursUntilSession = (this.sessionDetails.scheduledDate - new Date()) / (1000 * 60 * 60);
  let refundPercentage = 0;
  
  if (hoursUntilSession > 24) {
    refundPercentage = 100; // Full refund if cancelled more than 24 hours before
  } else if (hoursUntilSession > 2) {
    refundPercentage = 50; // 50% refund if cancelled 2-24 hours before
  }
  
  this.cancellation.refundAmount = (this.pricing.finalAmount * refundPercentage) / 100;
  
  return this.save();
};

module.exports = mongoose.model('Booking', bookingSchema);

