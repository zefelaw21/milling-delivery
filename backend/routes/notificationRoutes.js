const express = require('express');
const { param } = require('express-validator');
const {
  listMyNotifications,
  markAsRead,
  markAllAsRead,
  markMatchingAsRead,
  deleteNotification,
  clearMyNotifications,
  purgeAllNotifications,
  getPushPublicKey,
  subscribePush,
  unsubscribePush,
  sendTestPush,
} = require('../controllers/notificationController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', listMyNotifications);
router.get('/push/vapid-public-key', getPushPublicKey);
router.post('/push/subscribe', subscribePush);
router.post('/push/unsubscribe', unsubscribePush);
router.post('/push/test', sendTestPush);
router.patch('/read-all', markAllAsRead);
router.patch('/read-matching', markMatchingAsRead);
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
