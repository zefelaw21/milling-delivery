const express = require('express');
const { body, param } = require('express-validator');
const {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { uploadProductImage } = require('../middleware/upload');

const router = express.Router();

router.get('/', optionalAuth, listProducts);

router.get(
  '/:id',
  optionalAuth,
  [param('id').isMongoId().withMessage('Invalid product ID.')],
  validateRequest,
  getProductById
);

router.post(
  '/',
  protect,
  authorize('admin'),
  uploadProductImage,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Product name is required.'),
    body('category').trim().notEmpty().withMessage('Product category is required.'),
    body('minTotalKg').optional().isFloat({ min: 0.1 }),
    body('maxTotalKg').optional().isFloat({ min: 1 }),
  ],
  validateRequest,
  createProduct
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  uploadProductImage,
  [param('id').isMongoId().withMessage('Invalid product ID.')],
  validateRequest,
  updateProduct
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid product ID.')],
  validateRequest,
  deleteProduct
);

module.exports = router;
