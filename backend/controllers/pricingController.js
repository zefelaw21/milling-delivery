const { GrindingService } = require('../models');
const { getActivePricing } = require('../services/pricingService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/v1/pricing
 * Returns global pricing rules and active grinding services.
 */
const getPricingOverview = asyncHandler(async (_req, res) => {
  const [pricing, grindingServices] = await Promise.all([
    getActivePricing(),
    GrindingService.find({ isActive: true })
      .populate('product', 'name nameAm category')
      .sort({ pricePerKg: 1 }),
  ]);

  res.json({
    success: true,
    data: {
      pricing,
      grindingServices,
    },
  });
});

/**
 * PUT /api/v1/pricing
 * Admin: Updates global grinding rate, delivery rate per KM, tiered rules, and mill location.
 */
const updatePricing = asyncHandler(async (req, res) => {
  const pricing = await getActivePricing();

  const numericFields = [
    'defaultGrindingPricePerKg',
    'deliveryPricePerKm',
    'baseDeliveryFee',
    'minimumDeliveryFee',
    'maxDeliveryDistanceKm',
    'reservationExpiryMinutes',
  ];
  for (const field of numericFields) {
    if (req.body[field] !== undefined) {
      pricing[field] = Number(req.body[field]);
    }
  }

  if (req.body.deliveryRules !== undefined) {
    pricing.deliveryRules = req.body.deliveryRules;
  }
  if (req.body.millLocation !== undefined) {
    pricing.millLocation = {
      ...pricing.millLocation?.toObject?.(),
      ...req.body.millLocation,
    };
  }
  pricing.updatedBy = req.user._id;

  await pricing.save();

  res.json({
    success: true,
    message: 'Pricing configuration updated successfully',
    data: pricing,
  });
});

/**
 * GET /api/v1/pricing/grinding-services
 * Lists grinding services (optionally filtered by productId).
 */
const listGrindingServices = asyncHandler(async (req, res) => {
  const isAdmin = req.user && req.user.role === 'admin';
  const filter = {};
  if (!isAdmin || req.query.includeInactive !== 'true') {
    filter.isActive = true;
  }
  if (req.query.productId) {
    filter.$or = [{ product: req.query.productId }, { product: null }];
  }

  const services = await GrindingService.find(filter)
    .populate('product', 'name nameAm')
    .sort({ pricePerKg: 1 });

  res.json({
    success: true,
    data: services,
  });
});

/**
 * POST /api/v1/pricing/grinding-services
 * Admin: Creates a product-specific or global grinding service tier.
 */
const createGrindingService = asyncHandler(async (req, res) => {
  const service = await GrindingService.create({
    name: req.body.name,
    nameAm: req.body.nameAm || '',
    product: req.body.productId || null,
    finenessLevel: req.body.finenessLevel || 'fine',
    pricePerKg: Number(req.body.pricePerKg),
    description: req.body.description || '',
    descriptionAm: req.body.descriptionAm || '',
    estimatedMinutesPer10Kg: Number(req.body.estimatedMinutesPer10Kg || 15),
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
  });

  res.status(201).json({
    success: true,
    message: 'Grinding service created successfully',
    data: service,
  });
});

/**
 * PUT /api/v1/pricing/grinding-services/:id
 * Admin: Updates a grinding service and its price per KG.
 */
const updateGrindingService = asyncHandler(async (req, res) => {
  const service = await GrindingService.findById(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Grinding service not found.');
  }

  const fields = ['name', 'nameAm', 'finenessLevel', 'description', 'descriptionAm'];
  for (const field of fields) {
    if (req.body[field] !== undefined) service[field] = req.body[field];
  }
  if (req.body.productId !== undefined) service.product = req.body.productId || null;
  if (req.body.pricePerKg !== undefined) service.pricePerKg = Number(req.body.pricePerKg);
  if (req.body.estimatedMinutesPer10Kg !== undefined) {
    service.estimatedMinutesPer10Kg = Number(req.body.estimatedMinutesPer10Kg);
  }
  if (req.body.isActive !== undefined) service.isActive = Boolean(req.body.isActive);

  await service.save();

  res.json({
    success: true,
    message: 'Grinding service updated successfully',
    data: service,
  });
});

/**
 * DELETE /api/v1/pricing/grinding-services/:id
 * Admin: Deactivates a grinding service.
 */
const deleteGrindingService = asyncHandler(async (req, res) => {
  const service = await GrindingService.findById(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Grinding service not found.');
  }
  service.isActive = false;
  await service.save();

  res.json({
    success: true,
    message: 'Grinding service deactivated successfully',
    data: service,
  });
});

module.exports = {
  getPricingOverview,
  updatePricing,
  listGrindingServices,
  createGrindingService,
  updateGrindingService,
  deleteGrindingService,
};
