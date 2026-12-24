const express = require('express');
const { getDashboardStats, getReports } = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/reports', getReports);

module.exports = router;
