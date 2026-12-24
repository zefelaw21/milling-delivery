const { Product, ProductIngredient, GrindingService, Order } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

const parseJsonField = (val, fallback) => {
  if (val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
};

/**
 * GET /api/v1/products
 * Lists products. Public/customers see active & available products; admin can pass includeInactive=true.
 */
const listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { category, search, includeInactive, availableOnly } = req.query;
  const isAdmin = req.user && req.user.role === 'admin';

  const filter = {};
  if (!(isAdmin && includeInactive === 'true')) {
    filter.isActive = true;
  }
  if (!isAdmin || availableOnly === 'true') {
    filter.isAvailable = true;
  }
  if (category && category !== 'all') {
    filter.category = category.toLowerCase().trim();
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { nameAm: regex }, { description: regex }];
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ displayOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  // Attach count of allowed available ingredients per product
  const productIds = products.map((p) => p._id);
  const counts = await ProductIngredient.aggregate([
    { $match: { product: { $in: productIds }, isAllowed: true } },
    { $group: { _id: '$product', ingredientCount: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.ingredientCount]));

  const enriched = products.map((p) => ({
    ...p,
    compatibleIngredientCount: countMap.get(p._id.toString()) || 0,
  }));

  res.json({
    success: true,
    data: enriched,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/products/:id
 * Returns product details along with dynamically assigned compatible ingredients and grinding services.
 */
const getProductById = asyncHandler(async (req, res) => {
  const isAdmin = req.user && req.user.role === 'admin';
  const product = await Product.findById(req.params.id).lean();

  if (!product || (!isAdmin && !product.isActive)) {
    throw new ApiError(404, 'Product not found.');
  }

  const mappingFilter = { product: product._id };
  if (!isAdmin) {
    mappingFilter.isAllowed = true;
  }

  const rawMappings = await ProductIngredient.find(mappingFilter)
    .populate('ingredient')
    .sort({ displayOrder: 1, createdAt: 1 });

  const compatibleIngredients = rawMappings
    .filter((m) => m.ingredient && (isAdmin || (m.ingredient.isActive && m.ingredient.isAvailable)))
    .map((m) => ({
      mappingId: m._id,
      isAllowed: m.isAllowed,
      isMixable: m.isMixable,
      isDefault: m.isDefault,
      minQuantityKg: m.minQuantityKg,
      maxQuantityKg: m.maxQuantityKg,
      recommendedRatioPercent: m.recommendedRatioPercent,
      preparationNotes: m.preparationNotes,
      preparationNotesAm: m.preparationNotesAm,
      ingredient: m.ingredient.toObject({ virtuals: true }),
    }));

  const grindingServices = await GrindingService.find({
    isActive: true,
    $or: [{ product: product._id }, { product: null }],
  }).sort({ product: -1, pricePerKg: 1 });

  res.json({
    success: true,
    data: {
      product,
      compatibleIngredients,
      grindingServices,
    },
  });
});

/**
 * POST /api/v1/products
 * Admin: Creates a new flour/mill product.
 */
const createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    nameAm,
    slug,
    category,
    description,
    descriptionAm,
    imageUrl,
    isAvailable,
    minTotalKg,
    maxTotalKg,
    preparationOptions,
    displayOrder,
  } = req.body;

  const finalImageUrl = req.file
    ? `/uploads/products/${req.file.filename}`
    : imageUrl || '';

  const product = await Product.create({
    name,
    nameAm,
    slug,
    category,
    description,
    descriptionAm,
    imageUrl: finalImageUrl,
    isAvailable: isAvailable !== undefined ? isAvailable === true || isAvailable === 'true' : true,
    minTotalKg: minTotalKg !== undefined ? Number(minTotalKg) : 1,
    maxTotalKg: maxTotalKg !== undefined ? Number(maxTotalKg) : 500,
    preparationOptions: parseJsonField(preparationOptions, []),
    displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: product,
  });
});

/**
 * PUT /api/v1/products/:id
 * Admin: Updates a product.
 */
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  const fields = [
    'name',
    'nameAm',
    'slug',
    'category',
    'description',
    'descriptionAm',
    'imageUrl',
  ];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      product[field] = req.body[field];
    }
  }

  if (req.file) {
    product.imageUrl = `/uploads/products/${req.file.filename}`;
  }
  if (req.body.isAvailable !== undefined) {
    product.isAvailable = req.body.isAvailable === true || req.body.isAvailable === 'true';
  }
  if (req.body.isActive !== undefined) {
    product.isActive = req.body.isActive === true || req.body.isActive === 'true';
  }
  if (req.body.minTotalKg !== undefined) product.minTotalKg = Number(req.body.minTotalKg);
  if (req.body.maxTotalKg !== undefined) product.maxTotalKg = Number(req.body.maxTotalKg);
  if (req.body.displayOrder !== undefined) product.displayOrder = Number(req.body.displayOrder);
  if (req.body.preparationOptions !== undefined) {
    product.preparationOptions = parseJsonField(req.body.preparationOptions, []);
  }

  await product.save();

  res.json({
    success: true,
    message: 'Product updated successfully',
    data: product,
  });
});

/**
 * DELETE /api/v1/products/:id
 * Admin: Hard-deletes if no historical orders exist; otherwise soft-deactivates.
 */
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  const orderCount = await Order.countDocuments({ product: product._id });
  if (orderCount > 0) {
    product.isActive = false;
    product.isAvailable = false;
    await product.save();
    return res.json({
      success: true,
      message: 'Product deactivated because historical orders reference it.',
      data: product,
    });
  }

  await ProductIngredient.deleteMany({ product: product._id });
  await product.deleteOne();

  return res.json({
    success: true,
    message: 'Product deleted successfully',
  });
});

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
