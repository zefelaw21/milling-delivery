const express = require('express');
const { body, param } = require('express-validator');
const {
  assignDelivery,
  getMyAssignedDeliveries,
  listAllDeliveries,
  requestCompletionCode,
  updateDeliveryStatus,
  updateDriverLocation,
  clearDeliveryHistory,
  hideDeliveryHistoryItem,
} = require('../controllers/deliveryController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/my-assigned', authorize('delivery', 'admin'), getMyAssignedDeliveries);
router.get('/', authorize('admin'), listAllDeliveries);

router.post(
  '/assign',
  authorize('admin'),
  [
    body('orderId').isMongoId().withMessage('Valid orderId is required.'),
    body('deliveryPersonId').isMongoId().withMessage('Valid deliveryPersonId is required.'),
  ],
  validateRequest,
  assignDelivery
);

router.post(
  '/:id/request-completion-code',
  authorize('delivery', 'admin'),
  [param('id').isMongoId().withMessage('Invalid delivery ID.')],
  validateRequest,
  requestCompletionCode
);

router.patch(
  '/:id/status',
  authorize('delivery', 'admin'),
  [
    param('id').isMongoId().withMessage('Invalid delivery ID.'),
    body('status').isIn(['Out for Delivery', 'Delivered']),
  ],
  validateRequest,
  updateDeliveryStatus
);

router.patch(
  '/:id/location',
  authorize('delivery', 'admin'),
  [
    param('id').isMongoId().withMessage('Invalid delivery ID.'),
    body('latitude').isFloat({ min: -90, max: 90 }),
    body('longitude').isFloat({ min: -180, max: 180 }),
  ],
  validateRequest,
  updateDriverLocation
);

router.delete('/clear-history', authorize('delivery', 'admin'), clearDeliveryHistory);

router.delete(
  '/:id/hide',
  authorize('delivery', 'admin'),
  [param('id').isMongoId().withMessage('Invalid delivery ID.')],
  validateRequest,
  hideDeliveryHistoryItem
);

module.exports = router;
