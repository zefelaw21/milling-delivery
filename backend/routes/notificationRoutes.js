const express = require('express');
const { param } = require('express-validator');
const {
  listMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearMyNotifications,
  purgeAllNotifications,
} = require('../controllers/notificationController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', listMyNotifications);
router.patch('/read-all', markAllAsRead);
router.delete('/clear-all', clearMyNotifications);
router.delete('/admin/purge', authorize('admin'), purgeAllNotifications);
router.patch(
  '/:id/read',
  [param('id').isMongoId().withMessage('Invalid notification ID.')],
  validateRequest,
  markAsRead
);
router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid notification ID.')],
  validateRequest,
  deleteNotification
);

module.exports = router;
