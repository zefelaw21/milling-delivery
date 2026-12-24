const express = require('express');
const { body } = require('express-validator');
const { getSiteSettings, updateSiteSettings } = require('../controllers/siteSettingsController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.get('/', getSiteSettings);

router.put(
  '/',
  protect,
  authorize('admin'),
  [
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Please provide a valid email.'),
    body('phone').optional().isString().isLength({ max: 60 }),
    body('secondaryPhone').optional().isString().isLength({ max: 60 }),
    body('address').optional().isString().isLength({ max: 200 }),
    body('addressAm').optional().isString().isLength({ max: 200 }),
    body('socialLinks').optional().isArray(),
  ],
  validateRequest,
  updateSiteSettings
);

module.exports = router;
