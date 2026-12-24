const express = require('express');
const { body, param } = require('express-validator');
const {
  initiatePayment,
  verifyPayment,
  completeSandboxPayment,
  chapaWebhook,
  telebirrWebhook,
  listPayments,
  getOrderReceipt,
  refundPayment,
  deletePayment,
  clearAllPayments,
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { paymentLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// Gateway webhooks (authenticated via provider HMAC/signature, not user JWT)
router.post('/webhook/chapa', chapaWebhook);
router.post('/webhook/telebirr', telebirrWebhook);

router.use(protect);

router.get('/', authorize('admin'), listPayments);
router.delete('/clear-all', authorize('admin'), clearAllPayments);
router.delete(
  '/:id',
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid payment ID.')],
  validateRequest,
  deletePayment
);

router.post(
  '/initiate',
  paymentLimiter,
  [
    body('orderId').isMongoId().withMessage('Valid orderId is required.'),
    body('provider').optional().isIn(['chapa', 'telebirr']),
  ],
  validateRequest,
  initiatePayment
);

router.get('/verify/:txRef', paymentLimiter, verifyPayment);

router.post(
  '/sandbox/complete',
  paymentLimiter,
  [
    body('txRef').notEmpty().withMessage('txRef is required.'),
    body('outcome').optional().isIn(['success', 'failed', 'cancelled']),
  ],
  validateRequest,
  completeSandboxPayment
);

router.get(
  '/order/:orderId/receipt',
  [param('orderId').isMongoId().withMessage('Invalid orderId.')],
  validateRequest,
  getOrderReceipt
);

router.post(
  '/order/:orderId/refund',
  authorize('admin'),
  [param('orderId').isMongoId().withMessage('Invalid orderId.')],
  validateRequest,
  refundPayment
);

module.exports = router;
