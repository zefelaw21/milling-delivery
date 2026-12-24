const express = require('express');
const { body, param } = require('express-validator');
const {
  listUsers,
  createDeliveryPersonnel,
  updateUserByAdmin,
  toggleUserStatus,
  resetUserPasswordByAdmin,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', listUsers);

router.post(
  '/delivery',
  [
    body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required.'),
    body('email').trim().isEmail().withMessage('Valid email is required.'),
    body('phone')
      .trim()
      .matches(/^(\+251|0)(7|9)\d{8}$/)
      .withMessage('Valid Ethiopian phone number is required.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('vehicleType').optional().isIn(['motorcycle', 'van', 'pickup', 'bajaj', 'other']),
  ],
  validateRequest,
  createDeliveryPersonnel
);

router.patch(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid user ID.')],
  validateRequest,
  updateUserByAdmin
);

router.patch(
  '/:id/status',
  [param('id').isMongoId().withMessage('Invalid user ID.')],
  validateRequest,
  toggleUserStatus
);

router.patch(
  '/:id/reset-password',
  [
    param('id').isMongoId().withMessage('Invalid user ID.'),
    body('newPassword')
      .isString()
      .isLength({ min: 6, max: 100 })
      .withMessage('New password must be at least 6 characters.'),
  ],
  validateRequest,
  resetUserPasswordByAdmin
);

module.exports = router;
