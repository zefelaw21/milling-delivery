const express = require('express');
const { body, param } = require('express-validator');
const {
  getPricingOverview,
  updatePricing,
  listGrindingServices,
  createGrindingService,
  updateGrindingService,
  deleteGrindingService,
} = require('../controllers/pricingController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.get('/', getPricingOverview);

router.put(
  '/',
  protect,
  authorize('admin'),
  [
    body('defaultGrindingPricePerKg').optional().isFloat({ min: 0 }),
    body('deliveryPricePerKm').optional().isFloat({ min: 0 }),
    body('minimumDeliveryFee').optional().isFloat({ min: 0 }),
    body('maxDeliveryDistanceKm').optional().isFloat({ min: 1 }),
  ],
  validateRequest,
  updatePricing
);

router.get('/grinding-services', optionalAuth, listGrindingServices);

router.post(
  '/grinding-services',
  protect,
  authorize('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Service name is required.'),
    body('pricePerKg').isFloat({ min: 0 }).withMessage('Price per KG must be >= 0.'),
    body('finenessLevel').optional().isIn(['extra_fine', 'fine', 'medium', 'coarse', 'custom']),
  ],
  validateRequest,
  createGrindingService
);

router.put(
  '/grinding-services/:id',
  protect,
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid grinding service ID.'),
    body('pricePerKg').optional().isFloat({ min: 0 }),
  ],
  validateRequest,
  updateGrindingService
);

router.delete(
  '/grinding-services/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid grinding service ID.')],
  validateRequest,
  deleteGrindingService
);

module.exports = router;
