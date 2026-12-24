const { Product, Ingredient, ProductIngredient } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/v1/product-ingredients/product/:productId
 * Lists compatible ingredients for a specific product.
 */
const getIngredientsForProduct = asyncHandler(async (req, res) => {
  const isAdmin = req.user && req.user.role === 'admin';
  const filter = { product: req.params.productId };
  if (!isAdmin) filter.isAllowed = true;

  const mappings = await ProductIngredient.find(filter)
    .populate('ingredient')
    .sort({ displayOrder: 1, createdAt: 1 });

  const filtered = mappings.filter(
    (m) => m.ingredient && (isAdmin || (m.ingredient.isActive && m.ingredient.isAvailable))
  );

  res.json({
    success: true,
    data: filtered,
  });
});

/**
 * POST /api/v1/product-ingredients
 * Admin: Assigns or updates an ingredient mapping for a product.
 */
const assignIngredientToProduct = asyncHandler(async (req, res) => {
  const {
    productId,
    ingredientId,
    isAllowed = true,
    isMixable = true,
    isDefault = false,
    minQuantityKg = 0.5,
    maxQuantityKg = 200,
    recommendedRatioPercent = null,
    preparationNotes = '',
    preparationNotesAm = '',
    displayOrder = 0,
  } = req.body;

  const [product, ingredient] = await Promise.all([
    Product.findById(productId),
    Ingredient.findById(ingredientId),
  ]);
  if (!product) throw new ApiError(404, 'Product not found.');
  if (!ingredient) throw new ApiError(404, 'Ingredient not found.');

  const mapping = await ProductIngredient.findOneAndUpdate(
    { product: productId, ingredient: ingredientId },
    {
      product: productId,
      ingredient: ingredientId,
      isAllowed,
      isMixable,
      isDefault,
      minQuantityKg,
      maxQuantityKg,
      recommendedRatioPercent,
      preparationNotes,
      preparationNotesAm,
      displayOrder,
    },
    { new: true, upsert: true, runValidators: true }
  ).populate('ingredient');

  res.status(201).json({
    success: true,
    message: 'Ingredient assigned to product successfully',
    data: mapping,
  });
});

/**
 * PUT /api/v1/product-ingredients/:id
 * Admin: Updates mixing & quantity constraints on a product-ingredient mapping.
 */
const updateProductIngredient = asyncHandler(async (req, res) => {
  const mapping = await ProductIngredient.findById(req.params.id);
  if (!mapping) {
    throw new ApiError(404, 'Product-ingredient mapping not found.');
  }

  const editable = [
    'isAllowed',
    'isMixable',
    'isDefault',
    'minQuantityKg',
    'maxQuantityKg',
    'recommendedRatioPercent',
    'preparationNotes',
    'preparationNotesAm',
    'displayOrder',
  ];
  for (const field of editable) {
    if (req.body[field] !== undefined) {
      mapping[field] = req.body[field];
    }
  }

  await mapping.save();
  await mapping.populate('ingredient');

  res.json({
    success: true,
    message: 'Product-ingredient configuration updated',
    data: mapping,
  });
});

/**
 * DELETE /api/v1/product-ingredients/:id
 * Admin: Removes an ingredient from a product.
 */
const removeProductIngredient = asyncHandler(async (req, res) => {
  const mapping = await ProductIngredient.findByIdAndDelete(req.params.id);
  if (!mapping) {
    throw new ApiError(404, 'Product-ingredient mapping not found.');
  }
  res.json({
    success: true,
    message: 'Ingredient removed from product successfully',
  });
});

module.exports = {
  getIngredientsForProduct,
  assignIngredientToProduct,
  updateProductIngredient,
  removeProductIngredient,
};
