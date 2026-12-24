const express = require('express');
const { body, param } = require('express-validator');
const {
  getIngredientsForProduct,
  assignIngredientToProduct,
  updateProductIngredient,
  removeProductIngredient,
} = require('../controllers/productIngredientController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.get(
  '/product/:productId',
  optionalAuth,
  [param('productId').isMongoId().withMessage('Invalid product ID.')],
  validateRequest,
  getIngredientsForProduct
);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('productId').isMongoId().withMessage('Valid productId is required.'),
    body('ingredientId').isMongoId().withMessage('Valid ingredientId is required.'),
    body('minQuantityKg').optional().isFloat({ min: 0.1 }),
    body('maxQuantityKg').optional().isFloat({ min: 0.1 }),
    body('recommendedRatioPercent').optional({ nullable: true }).isFloat({ min: 0, max: 100 }),
  ],
  validateRequest,
  assignIngredientToProduct
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid mapping ID.')],
  validateRequest,
  updateProductIngredient
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid mapping ID.')],
  validateRequest,
  removeProductIngredient
);

module.exports = router;
