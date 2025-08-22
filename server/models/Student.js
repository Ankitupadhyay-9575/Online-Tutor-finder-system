const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  age: {
    type: Number,
    required: [true, 'Age is required'],
    min: [5, 'Age must be at least 5'],
    max: [100, 'Age cannot exceed 100']
  },
  education: {
    level: {
      type: String,
      enum: ['primary', 'secondary', 'higher_secondary', 'undergraduate', 'postgraduate', 'other'],
      required: true
    },
    institution: {
      type: String,
      required: true
    },
    grade: {
      type: String
    }
  },
  subjects: [{
    name: {
      type: String,
      required: true
    },
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      required: true
    },
    goal: {
      type: String,
      maxlength: [200, 'Goal description cannot be more than 200 characters']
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
  learningPreferences: {
    mode: [{
      type: String,
      enum: ['online', 'offline', 'hybrid'],
      required: true
    }],
    groupSize: {
      type: String,
      enum: ['individual', 'small_group', 'large_group'],
      required: true
    },
    schedule: {
      preferredDays: [{
        type: String,
        enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
      }],
      preferredTime: {
        startTime: String,
        endTime: String
      }
    },
    budget: {
      min: {
        type: Number,
        required: true,
        min: [0, 'Minimum budget cannot be negative']
      },
      max: {
        type: Number,
        required: true,
        min: [0, 'Maximum budget cannot be negative']
      },
      currency: {
        type: String,
        default: 'INR'
      }
    }
  },
  requirements: {
    tutorQualification: {
      type: String,
      enum: ['any', 'graduate', 'postgraduate', 'phd', 'certified'],
      default: 'any'
    },
    experience: {
      type: String,
      enum: ['any', '1-2_years', '3-5_years', '5+_years'],
      default: 'any'
    },
    gender: {
      type: String,
      enum: ['any', 'male', 'female'],
      default: 'any'
    },
    ageGroup: {
      type: String,
      enum: ['any', '18-25', '26-35', '36-50', '50+'],
      default: 'any'
    }
  },
  parentInfo: {
    name: {
      type: String,
      required: function() { return this.age < 18; }
    },
    phone: {
      type: String,
      required: function() { return this.age < 18; }
    },
    email: {
      type: String,
      required: function() { return this.age < 18; }
    },
    relationship: {
      type: String,
      required: function() { return this.age < 18; }
    }
  },
  totalBookings: {
    type: Number,
    default: 0
  },
  completedSessions: {
    type: Number,
    default: 0
  },
  totalSpent: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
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
studentSchema.index({ 
  'location.city': 1, 
  'location.area': 1, 
  'subjects.name': 1, 
  'languages.name': 1 
});

// Virtual for full address
studentSchema.virtual('fullAddress').get(function() {
  return `${this.location.area}, ${this.location.city}, ${this.location.state} - ${this.location.pincode}`;
});

// Method to update learning preferences
studentSchema.methods.updateLearningPreferences = function(preferences) {
  Object.assign(this.learningPreferences, preferences);
  return this.save();
};

// Method to add subject
studentSchema.methods.addSubject = function(subject) {
  this.subjects.push(subject);
  return this.save();
};

// Method to remove subject
studentSchema.methods.removeSubject = function(subjectName) {
  this.subjects = this.subjects.filter(subject => subject.name !== subjectName);
  return this.save();
};

module.exports = mongoose.model('Student', studentSchema);

