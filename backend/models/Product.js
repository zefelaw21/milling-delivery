const mongoose = require('mongoose');

const preparationOptionSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    labelAm: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    extraFeePerKg: {
      type: Number,
      min: 0,
      default: 0,
    },
    isRequired: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

/**
 * Product schema representing final flour/mill products (e.g., Shiro, Beso, Kolo, Berbere).
 * Compatible ingredients are linked dynamically via ProductIngredient.
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      unique: true,
      trim: true,
      maxlength: [100, 'Product name cannot exceed 100 characters'],
    },
    nameAm: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Amharic name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Product slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      lowercase: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    descriptionAm: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Amharic description cannot exceed 1000 characters'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    minTotalKg: {
      type: Number,
      default: 1,
      min: [0.1, 'Minimum order quantity must be at least 0.1 KG'],
    },
    maxTotalKg: {
      type: Number,
      default: 500,
      min: [1, 'Maximum order quantity must be at least 1 KG'],
    },
    preparationOptions: {
      type: [preparationOptionSchema],
      default: [],
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.index({ isActive: 1, isAvailable: 1, displayOrder: 1 });
productSchema.index({ name: 'text', nameAm: 'text', description: 'text' });

productSchema.pre('validate', function generateSlug(next) {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  if (this.maxTotalKg < this.minTotalKg) {
    this.invalidate('maxTotalKg', 'maxTotalKg must be greater than or equal to minTotalKg');
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
