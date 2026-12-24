export const cleanAddressString = (raw = '') =>
  String(raw)
    .replace(/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4},?\s*/i, '')
    .replace(/,\s*Ethiopia$/i, '')
    .trim();

export const isValidLatLng = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

export const parseLatLngPair = (text = '') => {
  const m = String(text)
    .trim()
    .match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return isValidLatLng(lat, lng) ? { latitude: lat, longitude: lng } : null;
};

/**
 * Extracts exact pin coordinates (!3dLAT!4dLNG first, then query params, then @LAT,LNG)
 * and place name from pasted Google Maps URLs or coordinate pairs.
 */
export const parseGoogleMapsUrlClient = (rawInput = '') => {
  const input = String(rawInput || '').trim();
  if (!input) return null;

  let placeName = '';
  const placeMatch = input.match(/\/maps\/(?:place|search)\/([^/@?]+)/i);
  if (placeMatch) {
    try {
      const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      if (decoded && !/^\d+°/.test(decoded) && !parseLatLngPair(decoded)) {
        placeName = decoded;
      }
    } catch {
      // Ignore malformed URI components
    }
  }

  const direct = parseLatLngPair(input);
  if (direct) return { ...direct, placeName };

  const dataPinMatches = [...input.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (dataPinMatches.length > 0) {
    const last = dataPinMatches[dataPinMatches.length - 1];
    const lat = Number(last[1]);
    const lng = Number(last[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng, placeName };
    }
  }

  try {
    const parsedUrl = new URL(input);
    for (const key of ['q', 'query', 'll', 'center', 'destination', 'daddr', 'saddr']) {
      const val = parsedUrl.searchParams.get(key);
      if (val) {
        const pair = parseLatLngPair(val);
        if (pair) return { ...pair, placeName };
      }
    }
  } catch {
    // Ignore non-URL strings
  }

  const atMatch = input.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng, placeName };
    }
  }

  return placeName ? { latitude: null, longitude: null, placeName } : null;
};
