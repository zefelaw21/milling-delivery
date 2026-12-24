const {
  Product,
  Ingredient,
  ProductIngredient,
  GrindingService,
  Pricing,
} = require('../models');
const ApiError = require('../utils/ApiError');

const roundMoney = (val) => Number(Number(val).toFixed(2));
const roundKg = (val) => Number(Number(val).toFixed(3));

/**
 * Fetches or initializes the active Pricing configuration document.
 */
const getActivePricing = async () => {
  let pricing = await Pricing.findOne({ key: 'DEFAULT_PRICING' });
  if (!pricing) {
    pricing = await Pricing.create({
      key: 'DEFAULT_PRICING',
      defaultGrindingPricePerKg: 5,
      deliveryPricePerKm: 10,
      baseDeliveryFee: 0,
      minimumDeliveryFee: 30,
      maxDeliveryDistanceKm: 50,
      reservationExpiryMinutes: 20,
      currency: 'ETB',
      millLocation: {
        name: process.env.MILL_NAME || 'Alem Smart Flour Mill',
        address: process.env.MILL_ADDRESS || 'Addis Ababa, Ethiopia',
        latitude: Number(process.env.MILL_LATITUDE) || 9.032,
        longitude: Number(process.env.MILL_LONGITUDE) || 38.7469,
      },
    });
  }
  return pricing;
};

/**
 * Calculates delivery fee from road distance in KM using admin-configured rules.
 */
const calculateDeliveryCost = (distanceKm, pricing) => {
  const dist = Math.max(0, Number(distanceKm) || 0);
  if (dist > pricing.maxDeliveryDistanceKm) {
    throw new ApiError(
      400,
      `Delivery distance (${dist} KM) exceeds maximum service radius of ${pricing.maxDeliveryDistanceKm} KM.`
    );
  }

  let ratePerKm = pricing.deliveryPricePerKm;
  let flatFee = pricing.baseDeliveryFee || 0;

  if (Array.isArray(pricing.deliveryRules) && pricing.deliveryRules.length > 0) {
    const matchedRule = pricing.deliveryRules.find(
      (rule) => dist >= rule.minKm && dist <= rule.maxKm
    );
    if (matchedRule) {
      ratePerKm = matchedRule.ratePerKm;
      flatFee = matchedRule.flatFee || 0;
    }
  }

  const rawCost = flatFee + dist * ratePerKm;
  const deliveryCost = roundMoney(Math.max(pricing.minimumDeliveryFee || 0, rawCost));

  return {
    ratePerKm,
    deliveryCost,
  };
};

/**
 * Authoritatively validates product-ingredient compatibility, quantity bounds, stock availability,
 * and computes the complete price breakdown and snapshots for a custom-mix order.
 */
const calculateOrderQuote = async ({
  productId,
  items = [],
  grindingServiceId = null,
  preparationCodes = [],
  distanceKm = 0,
}) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'Please select at least one ingredient for your mix.');
  }

  const product = await Product.findOne({ _id: productId, isActive: true, isAvailable: true });
  if (!product) {
    throw new ApiError(404, 'Selected product is unavailable or does not exist.');
  }

  // Deduplicate/merge duplicate ingredient entries if sent
  const mergedMap = new Map();
  for (const entry of items) {
    const id = String(entry.ingredientId || entry.ingredient || '');
    const qty = roundKg(entry.quantityKg);
    if (!id || !Number.isFinite(qty) || qty <= 0) {
      throw new ApiError(400, 'Each selected ingredient must have a positive quantity in KG.');
    }
    mergedMap.set(id, roundKg((mergedMap.get(id) || 0) + qty));
  }

  const ingredientIds = Array.from(mergedMap.keys());
  const mappings = await ProductIngredient.find({
    product: product._id,
    ingredient: { $in: ingredientIds },
    isAllowed: true,
  }).populate('ingredient');

  const mappingByIngredientId = new Map(
    mappings.map((m) => [m.ingredient._id.toString(), m])
  );

  const pricing = await getActivePricing();

  let totalQuantityKg = 0;
  let ingredientCost = 0;
  let grindingCost = 0;
  const resolvedItems = [];

  for (const [ingId, qty] of mergedMap.entries()) {
    const mapping = mappingByIngredientId.get(ingId);
    if (!mapping || !mapping.ingredient) {
      throw new ApiError(
        400,
        `Ingredient ${ingId} is not configured as compatible with ${product.name}.`
      );
    }

    const ing = mapping.ingredient;
    if (!ing.isActive || !ing.isAvailable) {
      throw new ApiError(400, `Ingredient "${ing.name}" is currently unavailable.`);
    }

    if (ingredientIds.length > 1 && !mapping.isMixable) {
      throw new ApiError(
        400,
        `Ingredient "${ing.name}" cannot be mixed with other ingredients for ${product.name}.`
      );
    }

    if (qty < mapping.minQuantityKg || qty > mapping.maxQuantityKg) {
      throw new ApiError(
        400,
        `Quantity for "${ing.name}" must be between ${mapping.minQuantityKg} KG and ${mapping.maxQuantityKg} KG.`
      );
    }

    if (qty > ing.availableKg) {
      throw new ApiError(
        409,
        `Insufficient stock for "${ing.name}". Available: ${ing.availableKg} KG, requested: ${qty} KG.`
      );
    }

    const itemGrindingPerKg =
      ing.grindingPricePerKg != null
        ? Number(ing.grindingPricePerKg)
        : pricing.defaultGrindingPricePerKg;
    const subtotal = roundMoney(qty * ing.pricePerKg);
    const grindingSubtotal = roundMoney(qty * itemGrindingPerKg);
    totalQuantityKg = roundKg(totalQuantityKg + qty);
    ingredientCost = roundMoney(ingredientCost + subtotal);
    grindingCost = roundMoney(grindingCost + grindingSubtotal);

    resolvedItems.push({
      ingredientId: ing._id,
      quantityKg: qty,
      subtotal,
      grindingSubtotal,
      ingredientSnapshot: {
        name: ing.name,
        nameAm: ing.nameAm || '',
        sku: ing.sku || '',
        imageUrl: ing.imageUrl || '',
        pricePerKg: ing.pricePerKg,
        grindingPricePerKg: itemGrindingPerKg,
      },
    });
  }

  if (totalQuantityKg < product.minTotalKg || totalQuantityKg > product.maxTotalKg) {
    throw new ApiError(
      400,
      `Total mix quantity for ${product.name} must be between ${product.minTotalKg} KG and ${product.maxTotalKg} KG (current: ${totalQuantityKg} KG).`
    );
  }

  const effectiveGrindingPerKg =
    totalQuantityKg > 0 ? roundMoney(grindingCost / totalQuantityKg) : pricing.defaultGrindingPricePerKg;

  // Optional explicit GrindingService override if passed, otherwise use per-ingredient rates
  let grindingSnapshot = {
    name: 'Ingredient-Specific Milling',
    nameAm: 'እንደ እህሉ ዓይነት ወፍጮ',
    finenessLevel: 'fine',
    pricePerKg: effectiveGrindingPerKg,
  };
  let resolvedGrindingService = null;

  if (grindingServiceId) {
    const gs = await GrindingService.findOne({ _id: grindingServiceId, isActive: true });
    if (!gs) {
      throw new ApiError(404, 'Selected grinding service is not active or does not exist.');
    }
    if (gs.product && gs.product.toString() !== product._id.toString()) {
      throw new ApiError(400, 'Selected grinding service does not belong to this product.');
    }
    resolvedGrindingService = gs._id;
    grindingSnapshot = {
      name: gs.name,
      nameAm: gs.nameAm || '',
      finenessLevel: gs.finenessLevel,
      pricePerKg: gs.pricePerKg,
    };
    grindingCost = roundMoney(totalQuantityKg * gs.pricePerKg);
  }

  // Resolve Product Preparation Preferences
  const selectedCodes = new Set((preparationCodes || []).map((c) => String(c).toLowerCase()));
  const selectedPrepOptions = [];
  let preparationExtraPerKg = 0;

  for (const opt of product.preparationOptions || []) {
    if (opt.isRequired || selectedCodes.has(opt.code)) {
      selectedPrepOptions.push({
        code: opt.code,
        label: opt.label,
        labelAm: opt.labelAm || '',
        extraFeePerKg: opt.extraFeePerKg || 0,
      });
      preparationExtraPerKg += opt.extraFeePerKg || 0;
    }
  }
  const preparationCost = roundMoney(totalQuantityKg * preparationExtraPerKg);

  // Delivery Cost
  const { ratePerKm, deliveryCost } = calculateDeliveryCost(distanceKm, pricing);
  const totalAmount = roundMoney(ingredientCost + grindingCost + preparationCost + deliveryCost);

  return {
    product,
    productSnapshot: {
      name: product.name,
      nameAm: product.nameAm || '',
      category: product.category,
      imageUrl: product.imageUrl || '',
    },
    grindingServiceId: resolvedGrindingService,
    grindingSnapshot,
    preparationPreferences: selectedPrepOptions,
    items: resolvedItems,
    totalQuantityKg,
    pricingSnapshot: {
      ingredientCost,
      grindingPricePerKg: grindingSnapshot.pricePerKg,
      grindingCost,
      preparationCost,
      deliveryPricePerKm: ratePerKm,
      distanceKm: Number(Number(distanceKm).toFixed(2)),
      deliveryCost,
      totalAmount,
      currency: pricing.currency || 'ETB',
    },
    reservationExpiryMinutes: pricing.reservationExpiryMinutes,
  };
};

module.exports = {
  getActivePricing,
  calculateDeliveryCost,
  calculateOrderQuote,
};
