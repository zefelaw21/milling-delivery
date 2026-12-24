const fs = require('fs');
const path = require('path');
const multer = require('multer');
const ApiError = require('../utils/ApiError');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/**
 * Creates a configured multer upload middleware for a target subfolder inside /uploads.
 */
const createImageUpload = (subfolder = 'misc') => {
  const uploadDir = path.join(__dirname, '..', 'uploads', subfolder);
  fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      const safeBase = path
        .basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 32) || 'img';
      cb(null, `${safeBase}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  });

  const fileFilter = (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, and WebP images are allowed.'));
    }
    return cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB
    },
  });
};

module.exports = {
  uploadProductImage: createImageUpload('products').single('image'),
  uploadIngredientImage: createImageUpload('ingredients').single('image'),
  uploadProfileImage: createImageUpload('profiles').single('image'),
};
