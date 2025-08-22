const express = require('express');
const { query, validationResult } = require('express-validator');
const Tutor = require('../models/Tutor');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// @desc    Search tutors with filters
// @route   GET /api/search/tutors
// @access  Public
router.get('/tutors', [
  query('city').optional().trim(),
  query('area').optional().trim(),
  query('subject').optional().trim(),
  query('language').optional().trim(),
  query('minRate').optional().isNumeric(),
  query('maxRate').optional().isNumeric(),
  query('mode').optional().isIn(['online', 'offline', 'hybrid']),
  query('qualification').optional().isIn(['any', 'graduate', 'postgraduate', 'phd', 'certified']),
  query('experience').optional().isIn(['any', '1-2_years', '3-5_years', '5+_years']),
  query('rating').optional().isFloat({ min: 0, max: 5 }),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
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
      city,
      area,
      subject,
      language,
      minRate,
      maxRate,
      mode,
      qualification,
      experience,
      rating,
      page = 1,
      limit = 10
    } = req.query;

    // Build filter object
    const filter = { isAvailable: true, isVerified: true };

    // Location filters
    if (city) {
      filter['location.city'] = { $regex: city, $options: 'i' };
    }
    if (area) {
      filter['location.area'] = { $regex: area, $options: 'i' };
    }

    // Subject filter
    if (subject) {
      filter['subjects.name'] = { $regex: subject, $options: 'i' };
    }

    // Language filter
    if (language) {
      filter['languages.name'] = { $regex: language, $options: 'i' };
    }

    // Pricing filter
    if (minRate || maxRate) {
      filter['pricing.hourlyRate'] = {};
      if (minRate) filter['pricing.hourlyRate'].$gte = parseInt(minRate);
      if (maxRate) filter['pricing.hourlyRate'].$lte = parseInt(maxRate);
    }

    // Teaching mode filter
    if (mode) {
      filter['teachingPreferences.mode'] = mode;
    }

    // Rating filter
    if (rating) {
      filter['ratings.average'] = { $gte: parseFloat(rating) };
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query with population
    const tutors = await Tutor.find(filter)
      .populate('user', 'name email phone profilePicture')
      .sort({ 'ratings.average': -1, 'ratings.count': -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Tutor.countDocuments(filter);

    // Apply qualification and experience filters after fetching
    let filteredTutors = tutors;

    if (qualification && qualification !== 'any') {
      filteredTutors = filteredTutors.filter(tutor => {
        return tutor.qualifications.some(q => {
          const degree = q.degree.toLowerCase();
          switch (qualification) {
            case 'graduate':
              return degree.includes('bachelor') || degree.includes('graduate');
            case 'postgraduate':
              return degree.includes('master') || degree.includes('postgraduate');
            case 'phd':
              return degree.includes('phd') || degree.includes('doctorate');
            case 'certified':
              return degree.includes('certificate') || degree.includes('certified');
            default:
              return true;
          }
        });
      });
    }

    if (experience && experience !== 'any') {
      filteredTutors = filteredTutors.filter(tutor => {
        const years = tutor.experience.totalYears;
        switch (experience) {
          case '1-2_years':
            return years >= 1 && years <= 2;
          case '3-5_years':
            return years >= 3 && years <= 5;
          case '5+_years':
            return years > 5;
          default:
            return true;
        }
      });
    }

    res.json({
      success: true,
      count: filteredTutors.length,
      total,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      },
      data: filteredTutors
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      message: 'Error in search',
      error: error.message
    });
  }
});

// @desc    Get popular subjects
// @route   GET /api/search/subjects
// @access  Public
router.get('/subjects', async (req, res) => {
  try {
    const subjects = await Tutor.aggregate([
      { $unwind: '$subjects' },
      {
        $group: {
          _id: '$subjects.name',
          count: { $sum: 1 },
          averageRate: { $avg: '$pricing.hourlyRate' }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 20 }
    ]);

    res.json({
      success: true,
      data: subjects.map(subject => ({
        name: subject._id,
        count: subject.count,
        averageRate: Math.round(subject.averageRate)
      }))
    });
  } catch (error) {
    console.error('Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects',
      error: error.message
    });
  }
});

// @desc    Get popular cities
// @route   GET /api/search/cities
// @access  Public
router.get('/cities', async (req, res) => {
  try {
    const cities = await Tutor.aggregate([
      {
        $group: {
          _id: '$location.city',
          count: { $sum: 1 },
          state: { $first: '$location.state' }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 50 }
    ]);

    res.json({
      success: true,
      data: cities.map(city => ({
        name: city._id,
        count: city.count,
        state: city.state
      }))
    });
  } catch (error) {
    console.error('Get cities error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching cities',
      error: error.message
    });
  }
});

// @desc    Get areas by city
// @route   GET /api/search/areas/:city
// @access  Public
router.get('/areas/:city', async (req, res) => {
  try {
    const { city } = req.params;
    
    const areas = await Tutor.aggregate([
      { $match: { 'location.city': { $regex: city, $options: 'i' } } },
      {
        $group: {
          _id: '$location.area',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      data: areas.map(area => ({
        name: area._id,
        count: area.count
      }))
    });
  } catch (error) {
    console.error('Get areas error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching areas',
      error: error.message
    });
  }
});

// @desc    Get languages
// @route   GET /api/search/languages
// @access  Public
router.get('/languages', async (req, res) => {
  try {
    const languages = await Tutor.aggregate([
      { $unwind: '$languages' },
      {
        $group: {
          _id: '$languages.name',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      data: languages.map(lang => ({
        name: lang._id,
        count: lang.count
      }))
    });
  } catch (error) {
    console.error('Get languages error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching languages',
      error: error.message
    });
  }
});

// @desc    Get nearby tutors (geospatial search)
// @route   GET /api/search/nearby
// @access  Public
router.get('/nearby', [
  query('latitude').isFloat(),
  query('longitude').isFloat(),
  query('radius').optional().isFloat({ min: 0.1, max: 50 }), // in kilometers
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { latitude, longitude, radius = 10, limit = 20 } = req.query;

    const tutors = await Tutor.find({
      isAvailable: true,
      isVerified: true,
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          $maxDistance: parseFloat(radius) * 1000 // Convert km to meters
        }
      }
    })
    .populate('user', 'name email phone profilePicture')
    .limit(parseInt(limit));

    res.json({
      success: true,
      count: tutors.length,
      data: tutors
    });
  } catch (error) {
    console.error('Nearby search error:', error);
    res.status(500).json({
      success: false,
      message: 'Error in nearby search',
      error: error.message
    });
  }
});

module.exports = router;

