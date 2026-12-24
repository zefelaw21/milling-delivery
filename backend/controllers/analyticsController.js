const {
  User,
  Order,
  OrderItem,
  Payment,
  Ingredient,
  Delivery,
} = require('../models');
const { getLowStockIngredients } = require('../services/inventoryService');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/v1/analytics/dashboard
 * Admin: Returns all 11 dashboard KPI statistics, low-stock alerts, and recent orders.
 */
const getDashboardStats = asyncHandler(async (_req, res) => {
  const [
    totalCustomers,
    totalOrders,
    pendingOrders,
    paidOrders,
    ordersInProgress,
    completedGrindingOrders,
    outForDelivery,
    deliveredOrders,
    revenueAgg,
    inventoryAgg,
    lowStockItems,
    recentOrders,
  ] = await Promise.all([
    User.countDocuments({ role: 'customer', isActive: true }),
    Order.countDocuments(),
    Order.countDocuments({ status: 'Awaiting Payment' }),
    Order.countDocuments({ paymentStatus: 'paid' }),
    Order.countDocuments({
      status: { $in: ['Order Confirmed', 'Preparing Ingredients', 'Grinding in Progress'] },
    }),
    Order.countDocuments({ status: 'Grinding Completed' }),
    Order.countDocuments({ status: { $in: ['Assigned for Delivery', 'Out for Delivery'] } }),
    Order.countDocuments({ status: 'Delivered' }),
    Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, totalRevenue: { $sum: '$pricingSnapshot.totalAmount' } } },
    ]),
    Ingredient.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalStockKg: { $sum: '$stockKg' },
          totalReservedKg: { $sum: '$reservedKg' },
          totalValueEtb: { $sum: { $multiply: ['$stockKg', '$pricePerKg'] } },
        },
      },
    ]),
    getLowStockIngredients(),
    Order.find()
      .populate('customer', 'fullName phone')
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  const totalRevenue = Number((revenueAgg[0]?.totalRevenue || 0).toFixed(2));
  const totalInventoryKg = Number(
    ((inventoryAgg[0]?.totalStockKg || 0) - (inventoryAgg[0]?.totalReservedKg || 0)).toFixed(2)
  );
  const totalInventoryValueEtb = Number((inventoryAgg[0]?.totalValueEtb || 0).toFixed(2));

  res.json({
    success: true,
    data: {
      kpis: {
        totalCustomers,
        totalOrders,
        pendingOrders,
        paidOrders,
        ordersInProgress,
        completedGrindingOrders,
        outForDelivery,
        deliveredOrders,
        totalRevenue,
        totalInventoryKg,
        totalInventoryValueEtb,
        lowStockAlertsCount: lowStockItems.length,
      },
      lowStockItems: lowStockItems.map((i) => i.toObject({ virtuals: true })),
      recentOrders,
    },
  });
});

/**
 * GET /api/v1/analytics/reports
 * Admin: Generates daily, weekly, monthly revenue reports plus grain sales, product sales,
 * inventory, delivery, and payment reports.
 */
const getReports = asyncHandler(async (req, res) => {
  const { period = 'daily' } = req.query;
  const now = new Date();
  let startDate;
  let dateFormat;

  if (period === 'monthly') {
    startDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    dateFormat = '%Y-%m';
  } else if (period === 'weekly') {
    startDate = new Date(now.getTime() - 12 * 7 * 24 * 60 * 60 * 1000);
    dateFormat = '%Y-W%V';
  } else {
    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    dateFormat = '%Y-%m-%d';
  }

  const [
    revenueSeries,
    productSales,
    grainSales,
    inventoryReport,
    deliverySummary,
    paymentReport,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { paymentStatus: 'paid', createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
          revenue: { $sum: '$pricingSnapshot.totalAmount' },
          orders: { $sum: 1 },
          totalKg: { $sum: '$totalQuantityKg' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      {
        $group: {
          _id: '$productSnapshot.name',
          orders: { $sum: 1 },
          totalKg: { $sum: '$totalQuantityKg' },
          revenue: { $sum: '$pricingSnapshot.totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    OrderItem.aggregate([
      {
        $lookup: {
          from: 'orders',
          localField: 'order',
          foreignField: '_id',
          as: 'orderDoc',
        },
      },
      { $unwind: '$orderDoc' },
      { $match: { 'orderDoc.paymentStatus': 'paid' } },
      {
        $group: {
          _id: '$ingredientSnapshot.name',
          totalKg: { $sum: '$quantityKg' },
          revenue: { $sum: '$subtotal' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { totalKg: -1 } },
    ]),
    Ingredient.find({ isActive: true }).sort({ stockKg: 1 }),
    Delivery.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalDistanceKm: { $sum: '$distanceKm' },
          avgDistanceKm: { $avg: '$distanceKm' },
        },
      },
    ]),
    Payment.aggregate([
      {
        $group: {
          _id: { provider: '$provider', status: '$status' },
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
      { $sort: { totalAmount: -1 } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      period,
      revenueSeries: revenueSeries.map((r) => ({
        label: r._id,
        revenue: Number(r.revenue.toFixed(2)),
        orders: r.orders,
        totalKg: Number(r.totalKg.toFixed(2)),
      })),
      productSales,
      grainSales,
      inventoryReport: inventoryReport.map((i) => i.toObject({ virtuals: true })),
      deliverySummary,
      paymentReport,
    },
  });
});

module.exports = {
  getDashboardStats,
  getReports,
};
