const express = require('express');
const { body, param } = require('express-validator');
const {
  previewOrderQuote,
  createOrder,
  listOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  submitOrderAppeal,
  reactivateOrder,
  deleteOrder,
  clearAllOrders,
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/quote',
  [
    body('productId').isMongoId().withMessage('Valid productId is required.'),
    body('items').isArray({ min: 1 }).withMessage('At least one ingredient item is required.'),
    body('items.*.ingredientId').isMongoId().withMessage('Valid ingredientId is required.'),
    body('items.*.quantityKg').isFloat({ min: 0.1 }).withMessage('Quantity KG must be >= 0.1.'),
  ],
  validateRequest,
  previewOrderQuote
);

router.post(
  '/',
  authorize('customer', 'admin'),
  [
    body('productId').isMongoId().withMessage('Valid productId is required.'),
    body('items').isArray({ min: 1 }).withMessage('At least one ingredient item is required.'),
    body('items.*.ingredientId').isMongoId().withMessage('Valid ingredientId is required.'),
    body('items.*.quantityKg').isFloat({ min: 0.1 }).withMessage('Quantity KG must be >= 0.1.'),
    body('deliveryAddress.contactPhone')
      .trim()
      .matches(/^(\+251|0)(7|9)\d{8}$/)
      .withMessage('Valid Ethiopian contact phone number is required.'),
    body('deliveryAddress.latitude').isFloat({ min: -90, max: 90 }),
    body('deliveryAddress.longitude').isFloat({ min: -180, max: 180 }),
  ],
  validateRequest,
  createOrder
);

router.get('/', listOrders);
router.delete('/clear-all', authorize('customer', 'admin'), clearAllOrders);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid order ID.')],
  validateRequest,
  getOrderById
);

router.patch(
  '/:id/status',
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid order ID.'),
    body('status').notEmpty().withMessage('Status is required.'),
  ],
  validateRequest,
  updateOrderStatus
);

router.post(
  '/:id/cancel',
  [param('id').isMongoId().withMessage('Invalid order ID.')],
  validateRequest,
  cancelOrder
);

router.post(
  '/:id/appeal',
  [
    param('id').isMongoId().withMessage('Invalid order ID.'),
    body('message')
      .trim()
      .isLength({ min: 2, max: 1000 })
      .withMessage('Please enter a message (2-1000 characters).'),
  ],
  validateRequest,
  submitOrderAppeal
);

router.post(
  '/:id/reactivate',
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid order ID.')],
  validateRequest,
  reactivateOrder
);

router.delete(
  '/:id',
  authorize('customer', 'admin'),
  [param('id').isMongoId().withMessage('Invalid order ID.')],
  validateRequest,
  deleteOrder
);

module.exports = router;
