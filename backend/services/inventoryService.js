const mongoose = require('mongoose');
const { Ingredient, InventoryTransaction } = require('../models');
const { supportsTransactions } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { notifyAdminsLowStock } = require('./notificationService');

const roundKg = (val) => Number(Number(val).toFixed(3));

/**
 * Executes a callback inside a MongoDB transaction if replica set is active,
 * otherwise runs directly with atomic single-document conditional updates.
 */
const runWithOptionalTransaction = async (work) => {
  const useTx = await supportsTransactions();
  if (!useTx) {
    return work(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

/**
 * Restocks or adjusts physical ingredient stock in KG and records an InventoryTransaction.
 */
const adjustOrRestockIngredient = async ({
  ingredientId,
  type,
  quantityKg,
  reason = '',
  performedBy = null,
}) => {
  if (!['restock', 'adjustment'].includes(type)) {
    throw new ApiError(400, 'Invalid stock operation type. Use restock or adjustment.');
  }
  const delta = roundKg(quantityKg);
  if (type === 'restock' && delta <= 0) {
    throw new ApiError(400, 'Restock quantity must be greater than 0 KG.');
  }
  if (type === 'adjustment' && delta === 0) {
    throw new ApiError(400, 'Adjustment quantity cannot be 0 KG.');
  }

  const result = await runWithOptionalTransaction(async (session) => {
    const query = { _id: ingredientId, isActive: true };
    if (delta < 0) {
      const absDelta = Math.abs(delta);
      query.$expr = {
        $gte: [{ $subtract: ['$stockKg', '$reservedKg'] }, absDelta],
      };
    }

    const beforeDoc = await Ingredient.findById(ingredientId).session(session);
    if (!beforeDoc || !beforeDoc.isActive) {
      throw new ApiError(404, 'Ingredient not found.');
    }

    const updated = await Ingredient.findOneAndUpdate(
      query,
      { $inc: { stockKg: delta } },
      { new: true, session }
    );

    if (!updated) {
      throw new ApiError(
        409,
        `Insufficient unreserved stock to adjust ${beforeDoc.name} by ${delta} KG.`
      );
    }

    await InventoryTransaction.create(
      [
        {
          ingredient: updated._id,
          performedBy,
          type,
          quantityKg: delta,
          stockBeforeKg: beforeDoc.stockKg,
          stockAfterKg: updated.stockKg,
          reservedBeforeKg: beforeDoc.reservedKg,
          reservedAfterKg: updated.reservedKg,
          reason: reason || (type === 'restock' ? 'Admin stock restock' : 'Admin inventory adjustment'),
        },
      ],
      { session }
    );

    return updated;
  });

  if (result.availableKg <= result.minStockLevelKg) {
    await notifyAdminsLowStock(result).catch(() => {});
  }

  return result;
};

/**
 * Atomically reserves stock for all items in an order before payment initiation.
 * Prevents overselling across concurrent checkouts; rolls back partial reservations on failure.
 */
const reserveStockForOrder = async ({
  items,
  orderId,
  performedBy = null,
  externalSession = null,
}) => {
  const execute = async (session) => {
    const reservedItems = [];
    try {
      for (const item of items) {
        const qty = roundKg(item.quantityKg);
        const beforeDoc = await Ingredient.findOneAndUpdate(
          {
            _id: item.ingredientId,
            isActive: true,
            isAvailable: true,
            $expr: {
              $gte: [{ $subtract: ['$stockKg', '$reservedKg'] }, qty],
            },
          },
          { $inc: { reservedKg: qty } },
          { new: false, session }
        );

        if (!beforeDoc) {
          const existing = await Ingredient.findById(item.ingredientId).session(session);
          const avail = existing ? existing.availableKg : 0;
          const label = existing ? existing.name : item.ingredientId;
          throw new ApiError(
            409,
            `Insufficient available stock for ${label}. Available: ${avail} KG, requested: ${qty} KG.`
          );
        }

        const afterReserved = roundKg(beforeDoc.reservedKg + qty);
        reservedItems.push({
          ingredientId: beforeDoc._id,
          quantityKg: qty,
        });

        await InventoryTransaction.create(
          [
            {
              ingredient: beforeDoc._id,
              order: orderId,
              performedBy,
              type: 'reserve',
              quantityKg: qty,
              stockBeforeKg: beforeDoc.stockKg,
              stockAfterKg: beforeDoc.stockKg,
              reservedBeforeKg: beforeDoc.reservedKg,
              reservedAfterKg: afterReserved,
              reason: 'Stock reserved for pending checkout payment',
            },
          ],
          { session }
        );
      }
      return reservedItems;
    } catch (err) {
      // Compensating rollback when running without a multi-document MongoDB session
      if (!session && reservedItems.length > 0) {
        for (const r of reservedItems) {
          await Ingredient.findOneAndUpdate(
            { _id: r.ingredientId, reservedKg: { $gte: r.quantityKg } },
            { $inc: { reservedKg: -r.quantityKg } }
          ).catch(() => {});
        }
      }
      throw err;
    }
  };

  if (externalSession) {
    return execute(externalSession);
  }
  return runWithOptionalTransaction(execute);
};

/**
 * Deducts both physical stockKg and reservedKg after server-verified payment confirmation.
 */
const deductReservedStockForOrder = async ({
  items,
  orderId,
  performedBy = null,
  externalSession = null,
}) => {
  const lowStockCandidates = [];

  const execute = async (session) => {
    for (const item of items) {
      const qty = roundKg(item.quantityKg);
      const beforeDoc = await Ingredient.findOneAndUpdate(
        {
          _id: item.ingredientId,
          stockKg: { $gte: qty },
          reservedKg: { $gte: qty },
        },
        { $inc: { stockKg: -qty, reservedKg: -qty } },
        { new: false, session }
      );

      if (!beforeDoc) {
        throw new ApiError(
          409,
          `Inventory consistency mismatch while deducting stock for ingredient ${item.ingredientId}.`
        );
      }

      const afterStock = roundKg(beforeDoc.stockKg - qty);
      const afterReserved = roundKg(beforeDoc.reservedKg - qty);

      await InventoryTransaction.create(
        [
          {
            ingredient: beforeDoc._id,
            order: orderId,
            performedBy,
            type: 'deduct',
            quantityKg: -qty,
            stockBeforeKg: beforeDoc.stockKg,
            stockAfterKg: afterStock,
            reservedBeforeKg: beforeDoc.reservedKg,
            reservedAfterKg: afterReserved,
            reason: 'Payment verified and order confirmed',
          },
        ],
        { session }
      );

      if (afterStock - afterReserved <= beforeDoc.minStockLevelKg) {
        const updatedDoc = await Ingredient.findById(beforeDoc._id).session(session);
        if (updatedDoc) lowStockCandidates.push(updatedDoc);
      }
    }
  };

  if (externalSession) {
    await execute(externalSession);
  } else {
    await runWithOptionalTransaction(execute);
  }

  for (const ing of lowStockCandidates) {
    await notifyAdminsLowStock(ing).catch(() => {});
  }
};

/**
 * Releases reservedKg when an unpaid order expires or payment fails/cancels.
 */
const releaseReservedStockForOrder = async ({
  items,
  orderId,
  performedBy = null,
  reason = 'Payment failed or reservation expired',
  externalSession = null,
}) => {
  const execute = async (session) => {
    for (const item of items) {
      const qty = roundKg(item.quantityKg);
      const beforeDoc = await Ingredient.findOneAndUpdate(
        {
          _id: item.ingredientId,
          reservedKg: { $gte: qty },
        },
        { $inc: { reservedKg: -qty } },
        { new: false, session }
      );

      if (!beforeDoc) continue;

      await InventoryTransaction.create(
        [
          {
            ingredient: beforeDoc._id,
            order: orderId,
            performedBy,
            type: 'release',
            quantityKg: -qty,
            stockBeforeKg: beforeDoc.stockKg,
            stockAfterKg: beforeDoc.stockKg,
            reservedBeforeKg: beforeDoc.reservedKg,
            reservedAfterKg: roundKg(beforeDoc.reservedKg - qty),
            reason,
          },
        ],
        { session }
      );
    }
  };

  if (externalSession) {
    return execute(externalSession);
  }
  return runWithOptionalTransaction(execute);
};

/**
 * Restores deducted physical stockKg upon eligible order cancellation and refund.
 */
const restoreStockForOrder = async ({
  items,
  orderId,
  performedBy = null,
  reason = 'Order cancelled and refunded',
  externalSession = null,
}) => {
  const execute = async (session) => {
    for (const item of items) {
      const qty = roundKg(item.quantityKg);
      const beforeDoc = await Ingredient.findOneAndUpdate(
        { _id: item.ingredientId },
        { $inc: { stockKg: qty } },
        { new: false, session }
      );

      if (!beforeDoc) continue;

      await InventoryTransaction.create(
        [
          {
            ingredient: beforeDoc._id,
            order: orderId,
            performedBy,
            type: 'restore',
            quantityKg: qty,
            stockBeforeKg: beforeDoc.stockKg,
            stockAfterKg: roundKg(beforeDoc.stockKg + qty),
            reservedBeforeKg: beforeDoc.reservedKg,
            reservedAfterKg: beforeDoc.reservedKg,
            reason,
          },
        ],
        { session }
      );
    }
  };

  if (externalSession) {
    return execute(externalSession);
  }
  return runWithOptionalTransaction(execute);
};

/**
 * Returns active ingredients whose availableKg <= minStockLevelKg.
 */
const getLowStockIngredients = async () => {
  return Ingredient.find({
    isActive: true,
    $expr: {
      $lte: [{ $subtract: ['$stockKg', '$reservedKg'] }, '$minStockLevelKg'],
    },
  }).sort({ stockKg: 1 });
};

module.exports = {
  adjustOrRestockIngredient,
  reserveStockForOrder,
  deductReservedStockForOrder,
  releaseReservedStockForOrder,
  restoreStockForOrder,
  getLowStockIngredients,
};
