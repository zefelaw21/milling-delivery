const express = require('express');
const { body } = require('express-validator');
const {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');
const { uploadProfileImage } = require('../middleware/upload');

const router = express.Router();

const ethiopianPhoneRegex = /^(\+251|0)(7|9)\d{8}$/;

router.post(
  '/register',
  authLimiter,
  [
    body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required (2-100 chars).'),
    body('email').trim().isEmail().withMessage('Valid email address is required.'),
    body('phone').trim().matches(ethiopianPhoneRegex).withMessage('Valid Ethiopian phone number required (+251... or 09.../07...).'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('preferredLanguage').optional().isIn(['en', 'am']),
  ],
  validateRequest,
  register
);

router.post(
  '/login',
  authLimiter,
  [
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validateRequest,
  login
);

router.get('/me', protect, getMe);

router.patch(
  '/profile',
  protect,
  uploadProfileImage,
  [
    body('fullName').optional().trim().isLength({ min: 2, max: 100 }),
    body('phone').optional().trim().matches(ethiopianPhoneRegex).withMessage('Valid Ethiopian phone number required.'),
    body('preferredLanguage').optional().isIn(['en', 'am']),
  ],
  validateRequest,
  updateProfile
);

router.patch(
  '/change-password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters.'),
  ],
  validateRequest,
  changePassword
);

module.exports = router;
