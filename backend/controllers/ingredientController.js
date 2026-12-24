const { Ingredient, InventoryTransaction, ProductIngredient, OrderItem } = require('../models');
const {
  adjustOrRestockIngredient,
  getLowStockIngredients,
} = require('../services/inventoryService');
const { notifyAdminsLowStock, emitRealtimeEvent } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../utils/pagination');

/**
 * GET /api/v1/ingredients
 * Lists ingredients with pagination, search, category, and optional low-stock filtering.
 */
const listIngredients = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { limit: 50 });
  const { category, search, includeInactive, lowStockOnly } = req.query;
  const isAdmin = req.user && req.user.role === 'admin';

  const filter = {};
  if (!(isAdmin && includeInactive === 'true')) {
    filter.isActive = true;
  }
  if (!isAdmin) {
    filter.isAvailable = true;
  }
  if (category && category !== 'all') {
    filter.category = category.toLowerCase().trim();
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { nameAm: regex }, { origin: regex }, { sku: regex }];
  }
  if (lowStockOnly === 'true') {
    filter.$expr = {
      $lte: [{ $subtract: ['$stockKg', '$reservedKg'] }, '$minStockLevelKg'],
    };
  }

  const [ingredients, total] = await Promise.all([
    Ingredient.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Ingredient.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: ingredients.map((i) => i.toObject({ virtuals: true })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/ingredients/low-stock
 * Admin: Returns all active ingredients at or below their minimum stock threshold.
 */
const listLowStock = asyncHandler(async (_req, res) => {
  const items = await getLowStockIngredients();
  res.json({
    success: true,
    count: items.length,
    data: items.map((i) => i.toObject({ virtuals: true })),
  });
});

/**
 * GET /api/v1/ingredients/transactions
 * Admin: Returns paginated inventory movement ledger.
 */
const listInventoryTransactions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { ingredientId, type } = req.query;

  const filter = {};
  if (ingredientId) filter.ingredient = ingredientId;
  if (type) filter.type = type;

  const [transactions, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .populate('ingredient', 'name nameAm sku')
      .populate('performedBy', 'fullName role')
      .populate('order', 'orderNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InventoryTransaction.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: transactions,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/ingredients/:id
 */
const getIngredientById = asyncHandler(async (req, res) => {
  const ingredient = await Ingredient.findById(req.params.id);
  if (!ingredient) {
    throw new ApiError(404, 'Ingredient not found.');
  }
  res.json({
    success: true,
    data: ingredient.toObject({ virtuals: true }),
  });
});

/**
 * POST /api/v1/ingredients
 * Admin: Creates a new grain/ingredient and logs initial stock if > 0.
 */
const createIngredient = asyncHandler(async (req, res) => {
  const {
    name,
    nameAm,
    sku,
    category,
    description,
    descriptionAm,
    imageUrl,
    origin,
    pricePerKg,
    grindingPricePerKg,
    stockKg,
    minStockLevelKg,
    isAvailable,
  } = req.body;

  const initialStock = Number(stockKg || 0);
  const finalImageUrl = req.file
    ? `/uploads/ingredients/${req.file.filename}`
    : imageUrl || '';

  const ingredient = await Ingredient.create({
    name,
    nameAm,
    sku: sku || undefined,
    category: category || 'grain',
    description,
    descriptionAm,
    imageUrl: finalImageUrl,
    origin,
    pricePerKg: Number(pricePerKg),
    grindingPricePerKg:
      grindingPricePerKg !== undefined && grindingPricePerKg !== ''
        ? Number(grindingPricePerKg)
        : 10,
    stockKg: initialStock,
    reservedKg: 0,
    minStockLevelKg: minStockLevelKg !== undefined ? Number(minStockLevelKg) : 20,
    isAvailable: isAvailable !== undefined ? isAvailable === true || isAvailable === 'true' : true,
  });

  if (initialStock > 0) {
    await InventoryTransaction.create({
      ingredient: ingredient._id,
      performedBy: req.user._id,
      type: 'restock',
      quantityKg: initialStock,
      stockBeforeKg: 0,
      stockAfterKg: initialStock,
      reservedBeforeKg: 0,
      reservedAfterKg: 0,
      reason: 'Initial opening inventory',
    });
  }

  if (ingredient.isLowStock) {
    await notifyAdminsLowStock(ingredient).catch(() => {});
  }
  emitRealtimeEvent('inventory:updated', { ingredientId: ingredient._id }, { roles: ['admin'] });

  res.status(201).json({
    success: true,
    message: 'Ingredient created successfully',
    data: ingredient.toObject({ virtuals: true }),
  });
});

/**
 * PUT /api/v1/ingredients/:id
 * Admin: Updates ingredient metadata, pricePerKg, minStockLevelKg, or availability.
 */
const updateIngredient = asyncHandler(async (req, res) => {
  const ingredient = await Ingredient.findById(req.params.id);
  if (!ingredient) {
    throw new ApiError(404, 'Ingredient not found.');
  }

  const textFields = ['name', 'nameAm', 'sku', 'category', 'description', 'descriptionAm', 'imageUrl', 'origin'];
  for (const field of textFields) {
    if (req.body[field] !== undefined) {
      ingredient[field] = req.body[field];
    }
  }

  if (req.file) {
    ingredient.imageUrl = `/uploads/ingredients/${req.file.filename}`;
  }
  if (req.body.pricePerKg !== undefined) ingredient.pricePerKg = Number(req.body.pricePerKg);
  if (req.body.grindingPricePerKg !== undefined && req.body.grindingPricePerKg !== '') {
    ingredient.grindingPricePerKg = Number(req.body.grindingPricePerKg);
  }
  if (req.body.minStockLevelKg !== undefined) {
    ingredient.minStockLevelKg = Number(req.body.minStockLevelKg);
  }
  if (req.body.isAvailable !== undefined) {
    ingredient.isAvailable = req.body.isAvailable === true || req.body.isAvailable === 'true';
  }
  if (req.body.isActive !== undefined) {
    ingredient.isActive = req.body.isActive === true || req.body.isActive === 'true';
  }

  await ingredient.save();

  if (ingredient.isActive && ingredient.isLowStock) {
    await notifyAdminsLowStock(ingredient).catch(() => {});
  }
  emitRealtimeEvent('inventory:updated', { ingredientId: ingredient._id }, { roles: ['admin'] });

  res.json({
    success: true,
    message: 'Ingredient updated successfully',
    data: ingredient.toObject({ virtuals: true }),
  });
});

/**
 * POST /api/v1/ingredients/:id/stock
 * Admin: Restocks or adjusts inventory in KG safely with audit logging.
 */
const adjustStock = asyncHandler(async (req, res) => {
  const { type = 'restock', quantityKg, reason } = req.body;
  const updated = await adjustOrRestockIngredient({
    ingredientId: req.params.id,
    type,
    quantityKg: Number(quantityKg),
    reason,
    performedBy: req.user._id,
  });
  emitRealtimeEvent('inventory:updated', { ingredientId: updated._id }, { roles: ['admin'] });

  res.json({
    success: true,
    message: `Inventory ${type} recorded successfully`,
    data: updated.toObject({ virtuals: true }),
  });
});

/**
 * DELETE /api/v1/ingredients/:id
 * Admin: Soft-deactivates if referenced by orders, otherwise removes cleanly.
 */
const deleteIngredient = asyncHandler(async (req, res) => {
  const ingredient = await Ingredient.findById(req.params.id);
  if (!ingredient) {
    throw new ApiError(404, 'Ingredient not found.');
  }

  const usedCount = await OrderItem.countDocuments({ ingredient: ingredient._id });
  if (usedCount > 0) {
    ingredient.isActive = false;
    ingredient.isAvailable = false;
    await ingredient.save();
    return res.json({
      success: true,
      message: 'Ingredient deactivated because historical orders reference it.',
      data: ingredient.toObject({ virtuals: true }),
    });
  }

  await ProductIngredient.deleteMany({ ingredient: ingredient._id });
  await ingredient.deleteOne();
  emitRealtimeEvent('inventory:updated', { ingredientId: ingredient._id }, { roles: ['admin'] });

  return res.json({
    success: true,
    message: 'Ingredient deleted successfully',
  });
});

module.exports = {
  listIngredients,
  listLowStock,
  listInventoryTransactions,
  getIngredientById,
  createIngredient,
  updateIngredient,
  adjustStock,
  deleteIngredient,
};
