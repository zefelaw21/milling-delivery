const express = require('express');
const { body, param } = require('express-validator');
const {
  listIngredients,
  listLowStock,
  listInventoryTransactions,
  getIngredientById,
  createIngredient,
  updateIngredient,
  adjustStock,
  deleteIngredient,
} = require('../controllers/ingredientController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { uploadIngredientImage } = require('../middleware/upload');

const router = express.Router();

router.get('/', optionalAuth, listIngredients);
router.get('/low-stock', protect, authorize('admin'), listLowStock);
router.get('/transactions', protect, authorize('admin'), listInventoryTransactions);

router.get(
  '/:id',
  optionalAuth,
  [param('id').isMongoId().withMessage('Invalid ingredient ID.')],
  validateRequest,
  getIngredientById
);

router.post(
  '/',
  protect,
  authorize('admin'),
  uploadIngredientImage,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Ingredient name is required.'),
    body('pricePerKg').isFloat({ min: 0 }).withMessage('Price per KG must be >= 0.'),
    body('grindingPricePerKg').optional().isFloat({ min: 0 }),
    body('stockKg').optional().isFloat({ min: 0 }).withMessage('Stock KG must be >= 0.'),
    body('minStockLevelKg').optional().isFloat({ min: 0 }),
  ],
  validateRequest,
  createIngredient
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  uploadIngredientImage,
  [
    param('id').isMongoId().withMessage('Invalid ingredient ID.'),
    body('pricePerKg').optional().isFloat({ min: 0 }),
    body('grindingPricePerKg').optional().isFloat({ min: 0 }),
    body('minStockLevelKg').optional().isFloat({ min: 0 }),
  ],
  validateRequest,
  updateIngredient
);

router.post(
  '/:id/stock',
  protect,
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid ingredient ID.'),
    body('type').isIn(['restock', 'adjustment']).withMessage('Type must be restock or adjustment.'),
    body('quantityKg').isFloat().withMessage('Quantity in KG is required.'),
  ],
  validateRequest,
  adjustStock
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid ingredient ID.')],
  validateRequest,
  deleteIngredient
);

module.exports = router;
