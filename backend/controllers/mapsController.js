const { calculateDrivingRoute, geocodeLocation } = require('../services/mapsService');
const { calculateDeliveryCost, getActivePricing } = require('../services/pricingService');
const asyncHandler = require('../utils/asyncHandler');

/**
 * POST /api/v1/maps/route
 * Computes road distance (KM), duration, polyline, and delivery fee from the mill to destination coordinates.
 */
const getRouteAndDeliveryEstimate = asyncHandler(async (req, res) => {
  const { latitude, longitude } = req.body;
  const routeInfo = await calculateDrivingRoute({
    destinationLat: Number(latitude),
    destinationLng: Number(longitude),
  });

  const pricing = await getActivePricing();
  const { ratePerKm, deliveryCost } = calculateDeliveryCost(routeInfo.distanceKm, pricing);

  res.json({
    success: true,
    data: {
      ...routeInfo,
      deliveryPricePerKm: ratePerKm,
      deliveryCost,
      currency: pricing.currency || 'ETB',
    },
  });
});

/**
 * GET /api/v1/maps/geocode
 * Geocodes a street address or reverse-geocodes lat/lng via Google Maps Geocoding API.
 */
const geocode = asyncHandler(async (req, res) => {
  const { address, latitude, longitude } = req.query;
  const result = await geocodeLocation({
    address,
    latitude: latitude !== undefined ? Number(latitude) : undefined,
    longitude: longitude !== undefined ? Number(longitude) : undefined,
  });

  res.json({
    success: true,
    data: result,
  });
});

module.exports = {
  getRouteAndDeliveryEstimate,
  geocode,
};
