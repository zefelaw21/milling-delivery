const axios = require('axios');
const { getActivePricing } = require('./pricingService');

const isKeyConfigured = (key) =>
  Boolean(key && !key.startsWith('your_') && key.trim().length > 10);

/**
 * Computes Haversine great-circle distance in KM (used only as road-factor fallback
 * when Google Routes/Directions API is unavailable, and clearly flagged in response).
 */
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * Calculates actual driving road distance (KM), duration, and encoded route polyline
 * from the flour mill to the customer's GPS coordinates using Google Maps Routes API v2
 * (falling back to legacy Directions API or flagged road-factor estimate if unavailable).
 */
const calculateDrivingRoute = async ({ destinationLat, destinationLng }) => {
  const pricing = await getActivePricing();
  const originLat = pricing.millLocation?.latitude ?? (Number(process.env.MILL_LATITUDE) || 9.032);
  const originLng = pricing.millLocation?.longitude ?? (Number(process.env.MILL_LONGITUDE) || 38.7469);
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (isKeyConfigured(apiKey)) {
    // 1. Modern Google Maps Routes API v2
    try {
      const v2Resp = await axios.post(
        'https://routes.googleapis.com/directions/v2:computeRoutes',
        {
          origin: {
            location: { latLng: { latitude: originLat, longitude: originLng } },
          },
          destination: {
            location: { latLng: { latitude: destinationLat, longitude: destinationLng } },
          },
          travelMode: 'DRIVE',
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
          },
          timeout: 10000,
        }
      );

      const route = v2Resp.data?.routes?.[0];
      if (route && route.distanceMeters != null) {
        const distanceKm = Number((route.distanceMeters / 1000).toFixed(2));
        const durationSec = parseInt(String(route.duration || '0').replace('s', ''), 10) || 0;
        const estimatedDurationMinutes = Math.max(1, Math.round(durationSec / 60));

        return {
          origin: {
            name: pricing.millLocation?.name || 'Alem Smart Flour Mill',
            latitude: originLat,
            longitude: originLng,
          },
          destination: {
            latitude: destinationLat,
            longitude: destinationLng,
            resolvedAddress: '',
          },
          distanceKm,
          estimatedDurationMinutes,
          routePolyline: route.polyline?.encodedPolyline || '',
          source: 'google_routes_v2',
          isEstimated: false,
        };
      }
    } catch {
      // Fall through to legacy Directions API or estimate
    }

    // 2. Legacy Google Directions API fallback
    try {
      const response = await axios.get('https://maps.googleapis.com/maps/api/directions/json', {
        params: {
          origin: `${originLat},${originLng}`,
          destination: `${destinationLat},${destinationLng}`,
          mode: 'driving',
          key: apiKey,
        },
        timeout: 10000,
      });

      const data = response.data;
      if (data.status === 'OK' && data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        const leg = route.legs[0];
        const distanceKm = Number((leg.distance.value / 1000).toFixed(2));
        const estimatedDurationMinutes = Math.max(1, Math.round(leg.duration.value / 60));

        return {
          origin: {
            name: pricing.millLocation?.name || 'Alem Smart Flour Mill',
            latitude: originLat,
            longitude: originLng,
          },
          destination: {
            latitude: destinationLat,
            longitude: destinationLng,
            resolvedAddress: leg.end_address || '',
          },
          distanceKm,
          estimatedDurationMinutes,
          routePolyline: route.overview_polyline?.points || '',
          source: 'google_directions',
          isEstimated: false,
        };
      }
    } catch {
      // Fall through to flagged road-factor estimate
    }
  }

  // Fallback when API key is missing or restricted: explicitly flagged as estimated.
  const straightKm = haversineKm(originLat, originLng, destinationLat, destinationLng);
  const estimatedRoadKm = Number(Math.max(0.5, straightKm * 1.32).toFixed(2));
  const estimatedDurationMinutes = Math.max(5, Math.round((estimatedRoadKm / 28) * 60));

  return {
    origin: {
      name: pricing.millLocation?.name || 'Alem Smart Flour Mill',
      latitude: originLat,
      longitude: originLng,
    },
    destination: {
      latitude: destinationLat,
      longitude: destinationLng,
      resolvedAddress: '',
    },
    distanceKm: estimatedRoadKm,
    estimatedDurationMinutes,
    routePolyline: '',
    source: 'estimated_road_factor',
    isEstimated: true,
    warning:
      'Google Routes/Directions API unavailable for this key; road distance is estimated.',
  };
};

const ADDIS_ZONES = [
  { label: 'Piassa / Arada Sub-City, Addis Ababa', lat: 9.0331, lng: 38.7501 },
  { label: 'Bole Medhanialem, Bole Sub-City, Addis Ababa', lat: 8.9974, lng: 38.7892 },
  { label: 'Bole International / Atlas, Bole, Addis Ababa', lat: 8.9838, lng: 38.7955 },
  { label: 'Kazanchis, Kirkos Sub-City, Addis Ababa', lat: 9.0173, lng: 38.7681 },
  { label: 'Mexico / Lideta Sub-City, Addis Ababa', lat: 9.0102, lng: 38.7429 },
  { label: 'Merkato / Addis Ketema Sub-City, Addis Ababa', lat: 9.0308, lng: 38.7364 },
  { label: 'Megenagna, Yeka Sub-City, Addis Ababa', lat: 9.0205, lng: 38.8024 },
  { label: 'CMC / Ayat, Yeka / Lemi Kura, Addis Ababa', lat: 9.0272, lng: 38.8594 },
  { label: '4 Kilo / Sidist Kilo, Arada, Addis Ababa', lat: 9.0389, lng: 38.7633 },
  { label: 'Saris / Kaliti, Akaki Kaliti Sub-City, Addis Ababa', lat: 8.9389, lng: 38.7652 },
  { label: 'Jemo / Lebu, Nifas Silk-Lafto, Addis Ababa', lat: 8.9532, lng: 38.7044 },
  { label: 'Shiro Meda, Gullele Sub-City, Addis Ababa', lat: 9.0628, lng: 38.7604 },
  { label: 'Kolfe Keranio, Addis Ababa', lat: 9.0135, lng: 38.7038 },
];

const cleanGoogleFormattedAddress = (raw = '') =>
  String(raw)
    .replace(/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4},?\s*/i, '')
    .replace(/,\s*Ethiopia$/i, '')
    .trim();

const formatNominatimAddress = (data) => {
  const addr = data?.address || {};
  const street = addr.road || addr.pedestrian || addr.residential || addr.amenity || '';
  const area =
    addr.neighbourhood ||
    addr.quarter ||
    addr.suburb ||
    addr.city_district ||
    addr.borough ||
    '';
  const city = addr.city || addr.town || addr.village || addr.state || '';
  const parts = [street, area, city]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  const uniqueParts = [...new Set(parts)];
  if (uniqueParts.length > 0) return uniqueParts.join(', ');
  if (data?.display_name) {
    return data.display_name.split(',').slice(0, 3).map((s) => s.trim()).join(', ');
  }
  return '';
};

const nearestZoneFallback = (latitude, longitude) => {
  let best = ADDIS_ZONES[0];
  let bestKm = Infinity;
  for (const z of ADDIS_ZONES) {
    const km = haversineKm(latitude, longitude, z.lat, z.lng);
    if (km < bestKm) {
      bestKm = km;
      best = z;
    }
  }
  if (bestKm <= 25) {
    return bestKm <= 1.2 ? best.label : `Near ${best.label}`;
  }
  return `Pinned Location (${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)})`;
};

/**
 * Geocodes a street address or reverse-geocodes coordinates using Google Maps Geocoding API,
 * falling back to OpenStreetMap Nominatim and nearest Addis Ababa sub-city matching.
 */
const geocodeLocation = async ({ address, latitude, longitude }) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  const hasCoords = Number.isFinite(latitude) && Number.isFinite(longitude);

  if (isKeyConfigured(apiKey) && (address || hasCoords)) {
    try {
      const params = address
        ? { address, region: 'et', key: apiKey }
        : { latlng: `${latitude},${longitude}`, key: apiKey };

      const response = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
        params,
        timeout: 8000,
      });

      if (response.data.status === 'OK' && response.data.results?.length) {
        const filtered = hasCoords
          ? response.data.results.filter((r) => !r.types?.every((t) => t === 'plus_code'))
          : response.data.results;
        const chosen = filtered.length ? filtered : response.data.results;
        const results = chosen.slice(0, 5).map((r) => ({
          formattedAddress: cleanGoogleFormattedAddress(r.formatted_address) || r.formatted_address,
          latitude: r.geometry.location.lat,
          longitude: r.geometry.location.lng,
          placeId: r.place_id,
        }));
        return { configured: true, source: 'google_geocoding', results };
      }
    } catch {
      // Fall through to Nominatim / zone fallback
    }
  }

  if (hasCoords) {
    try {
      const osmResp = await axios.get('https://nominatim.openstreetmap.org/reverse', {
        params: {
          format: 'jsonv2',
          lat: latitude,
          lon: longitude,
          zoom: 18,
          addressdetails: 1,
        },
        headers: {
          'User-Agent': 'AlemSmartFlourMill/1.0',
          'Accept-Language': 'en',
        },
        timeout: 6000,
      });
      const formattedAddress = formatNominatimAddress(osmResp.data);
      if (formattedAddress) {
        return {
          configured: isKeyConfigured(apiKey),
          source: 'nominatim_osm',
          results: [{ formattedAddress, latitude, longitude }],
        };
      }
    } catch {
      // Fall through to local Addis zone matcher
    }

    return {
      configured: isKeyConfigured(apiKey),
      source: 'zone_estimate',
      results: [
        {
          formattedAddress: nearestZoneFallback(latitude, longitude),
          latitude,
          longitude,
        },
      ],
    };
  }

  return {
    configured: isKeyConfigured(apiKey),
    results: [],
    warning: 'Provide coordinates or an address to analyze location.',
  };
};

module.exports = {
  calculateDrivingRoute,
  geocodeLocation,
};
