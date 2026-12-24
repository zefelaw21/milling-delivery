const express = require('express');
const { param } = require('express-validator');
const {
  listMyNotifications,
  markAsRead,
  markAllAsRead,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', listMyNotifications);
router.patch('/read-all', markAllAsRead);
router.patch(
  '/:id/read',
  [param('id').isMongoId().withMessage('Invalid notification ID.')],
  validateRequest,
  markAsRead
);

module.exports = router;
