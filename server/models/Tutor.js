const mongoose = require('mongoose');

const tutorSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  bio: {
    type: String,
    required: [true, 'Bio is required'],
    maxlength: [500, 'Bio cannot be more than 500 characters']
  },
  subjects: [{
    name: {
      type: String,
      required: true
    },
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      required: true
    },
    experience: {
      type: Number,
      required: true,
      min: [0, 'Experience cannot be negative']
    }
  }],
  languages: [{
    name: {
      type: String,
      required: true
    },
    proficiency: {
      type: String,
      enum: ['basic', 'conversational', 'fluent', 'native'],
      required: true
    }
  }],
  qualifications: [{
    degree: {
      type: String,
      required: true
    },
    institution: {
      type: String,
      required: true
    },
    year: {
      type: Number,
      required: true
    },
    certificate: {
      type: String // URL to certificate file
    }
  }],
  experience: {
    totalYears: {
      type: Number,
      required: true,
      min: [0, 'Experience cannot be negative']
    },
    description: {
      type: String,
      maxlength: [1000, 'Experience description cannot be more than 1000 characters']
    }
  },
  location: {
    city: {
      type: String,
      required: [true, 'City is required']
    },
    area: {
      type: String,
      required: [true, 'Area is required']
    },
    state: {
      type: String,
      required: [true, 'State is required']
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required']
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  teachingPreferences: {
    mode: [{
      type: String,
      enum: ['online', 'offline', 'hybrid'],
      required: true
    }],
    groupSize: [{
      type: String,
      enum: ['individual', 'small_group', 'large_group'],
      required: true
    }],
    availability: [{
      day: {
        type: String,
        enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        required: true
      },
      slots: [{
        startTime: {
          type: String,
          required: true
        },
        endTime: {
          type: String,
          required: true
        }
      }]
    }]
  },
  pricing: {
    hourlyRate: {
      type: Number,
      required: [true, 'Hourly rate is required'],
      min: [0, 'Hourly rate cannot be negative']
    },
    currency: {
      type: String,
      default: 'INR'
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100%']
    }
  },
  ratings: {
    average: {
      type: Number,
      default: 0,
      min: [0, 'Rating cannot be negative'],
      max: [5, 'Rating cannot exceed 5']
    },
    count: {
      type: Number,
      default: 0
    }
  },
  documents: [{
    name: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: ['certificate', 'id_proof', 'resume', 'other'],
      required: true
    },
    url: {
      type: String,
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  isVerified: {
    type: Boolean,
    default: false
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  totalStudents: {
    type: Number,
    default: 0
  },
  completedSessions: {
    type: Number,
    default: 0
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

// Index for search functionality
tutorSchema.index({ 
  'location.city': 1, 
  'location.area': 1, 
  'subjects.name': 1, 
  'languages.name': 1 
});

// Index for geospatial queries
tutorSchema.index({ 'location.coordinates': '2dsphere' });

// Virtual for full address
tutorSchema.virtual('fullAddress').get(function() {
  return `${this.location.area}, ${this.location.city}, ${this.location.state} - ${this.location.pincode}`;
});

// Method to calculate average rating
tutorSchema.methods.calculateAverageRating = function() {
  // This would be implemented when reviews are added
  return this.ratings.average;
};

// Method to update availability
tutorSchema.methods.updateAvailability = function(day, slots) {
  const availabilityIndex = this.teachingPreferences.availability.findIndex(
    a => a.day === day
  );
  
  if (availabilityIndex > -1) {
    this.teachingPreferences.availability[availabilityIndex].slots = slots;
  } else {
    this.teachingPreferences.availability.push({ day, slots });
  }
  
  return this.save();
};

module.exports = mongoose.model('Tutor', tutorSchema);

