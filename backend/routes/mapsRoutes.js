const express = require('express');
const { body, query } = require('express-validator');
const { getRouteAndDeliveryEstimate, geocode, analyzeMapLink } = require('../controllers/mapsController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.post(
  '/route',
  protect,
  [
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required.'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required.'),
  ],
  validateRequest,
  getRouteAndDeliveryEstimate
);

router.get(
  '/geocode',
  [
    query('latitude').optional().isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required.'),
    query('longitude').optional().isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required.'),
  ],
  validateRequest,
  geocode
);

router.post(
  '/parse-link',
  [body('url').isString().trim().notEmpty().withMessage('Google Maps link is required.')],
  validateRequest,
  analyzeMapLink
);

module.exports = router;
