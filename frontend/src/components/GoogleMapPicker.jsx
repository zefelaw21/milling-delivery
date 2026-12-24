import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Search, Loader2, Link2, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const PRESET_ADDIS_HUBS = [
  { label: 'Bole Medhanialem', labelAm: 'ቦሌ መድኃኔዓለም', lat: 8.9974, lng: 38.7892 },
  { label: 'Piassa / Arada', labelAm: 'ፒያሳ / አራዳ', lat: 9.0331, lng: 38.7501 },
  { label: 'Megenagna', labelAm: 'መገናኛ', lat: 9.0205, lng: 38.8024 },
  { label: 'CMC / Ayat', labelAm: 'ሲኤምሲ / አያት', lat: 9.0272, lng: 38.8594 },
  { label: 'Saris / Kaliti', labelAm: 'ሳሪስ / ቃሊቲ', lat: 8.9389, lng: 38.7652 },
  { label: 'Jemo / Lebu', labelAm: 'ጀሞ / ለቡ', lat: 8.9532, lng: 38.7044 },
];

const cleanAddressString = (raw = '') =>
  String(raw)
    .replace(/^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4},?\s*/i, '')
    .replace(/,\s*Ethiopia$/i, '')
    .trim();

const isValidLatLng = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180;

const parseLatLngPair = (text = '') => {
  const m = String(text)
    .trim()
    .match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return isValidLatLng(lat, lng) ? { latitude: lat, longitude: lng } : null;
};

const parseGoogleMapsUrlClient = (rawInput = '') => {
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

  // Priority 1: Exact pinned marker (!3dLAT!4dLNG) — use last match in URL
  const dataPinMatches = [...input.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (dataPinMatches.length > 0) {
    const last = dataPinMatches[dataPinMatches.length - 1];
    const lat = Number(last[1]);
    const lng = Number(last[2]);
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng, placeName };
    }
  }

  // Priority 2: Query parameters (q, query, ll, center, destination, daddr, saddr)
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

  // Priority 3: Viewport (@LAT,LNG)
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

const formatGoogleGeocoderResult = (results = []) => {
  if (!results.length) return '';
  const nonPlus = results.filter((r) => !r.types?.every((t) => t === 'plus_code'));
  const best = nonPlus[0] || results[0];
  const comps = best.address_components || [];
  const pick = (types) =>
    comps.find((c) => types.some((t) => c.types?.includes(t)))?.long_name || '';

  const street = pick(['route', 'premise', 'point_of_interest', 'establishment']);
  const area = pick(['sublocality_level_1', 'sublocality', 'neighborhood']);
  const city = pick(['locality', 'administrative_area_level_1']);
  const parts = [...new Set([street, area, city].map((p) => p.trim()).filter(Boolean))];

  if (parts.length >= 2) return parts.join(', ');
  return cleanAddressString(best.formatted_address) || parts[0] || '';
};

let googleScriptPromise = null;
function loadGoogleMapsScript(apiKey) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (!apiKey || apiKey.startsWith('your_')) return Promise.reject(new Error('NO_KEY'));
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,geometry`;
      script.async = true;
      script.onload = () => resolve(window.google.maps);
      script.onerror = () => reject(new Error('LOAD_FAILED'));
      document.head.appendChild(script);
    });
  }
  return googleScriptPromise;
}

/**
 * Interactive Google Maps delivery pin selector with address search, draggable marker,
 * reverse-geocoded place analysis, and route visualization from the flour mill.
 */
export default function GoogleMapPicker({
  latitude,
  longitude,
  millLocation,
  routePolyline,
  onLocationChange,
  readOnly = false,
}) {
  const { t, localizedText } = useLanguage();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const mapContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const polyRef = useRef(null);
  const onLocationChangeRef = useRef(onLocationChange);
  const geocodeReqIdRef = useRef(0);
  const searchReqIdRef = useRef(0);
  const [mapReady, setMapReady] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [analyzingAddress, setAnalyzingAddress] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchError, setSearchError] = useState('');
  const [mapLinkInput, setMapLinkInput] = useState('');
  const [analyzingLink, setAnalyzingLink] = useState(false);
  const [linkStatus, setLinkStatus] = useState(null); // { type: 'success' | 'error', key: string }

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const analyzeCoordsAndFillAddress = useCallback(async (lat, lng, preferredPlaceName = '') => {
    const roundedLat = Number(Number(lat).toFixed(6));
    const roundedLng = Number(Number(lng).toFixed(6));
    onLocationChangeRef.current?.({
      latitude: roundedLat,
      longitude: roundedLng,
      ...(preferredPlaceName ? { addressText: preferredPlaceName } : {}),
    });
    const reqId = ++geocodeReqIdRef.current;
    setAnalyzingAddress(true);
    setGpsNotice('');

    let resolvedAddress = '';

    // 1. Try browser Google Maps Geocoder first if loaded
    if (window.google?.maps?.Geocoder) {
      try {
        const geocoder = new window.google.maps.Geocoder();
        const geoRes = await geocoder.geocode({ location: { lat: roundedLat, lng: roundedLng } });
        resolvedAddress = formatGoogleGeocoderResult(geoRes?.results || []);
      } catch {
        // Fall through to backend analyzer (Google Geocoding / Nominatim / Addis zones)
      }
    }

    // 2. Fallback to backend reverse-geocode endpoint
    if (!resolvedAddress) {
      try {
        const resp = await api.get('/maps/geocode', {
          params: { latitude: roundedLat, longitude: roundedLng },
        });
        resolvedAddress = resp.data?.data?.results?.[0]?.formattedAddress || '';
      } catch {
        // Ignore network errors cleanly; user can always type/edit manually
      }
    }

    if (reqId !== geocodeReqIdRef.current) return;
    setAnalyzingAddress(false);

    let finalAddress = resolvedAddress;
    if (preferredPlaceName) {
      if (!resolvedAddress) {
        finalAddress = preferredPlaceName;
      } else if (!resolvedAddress.toLowerCase().includes(preferredPlaceName.toLowerCase())) {
        finalAddress = `${preferredPlaceName}, ${resolvedAddress.replace(/^Near\s+/i, '').trim()}`;
      }
    }

    if (finalAddress) {
      onLocationChangeRef.current?.({
        latitude: roundedLat,
        longitude: roundedLng,
        addressText: finalAddress,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadGoogleMapsScript(apiKey)
      .then((maps) => {
        if (!active || !mapContainerRef.current) return;
        const center = { lat: Number(latitude) || 9.0054, lng: Number(longitude) || 38.7636 };
        const map = new maps.Map(mapContainerRef.current, {
          center,
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
        });
        mapRef.current = map;

        // Mill origin marker
        if (millLocation?.latitude && millLocation?.longitude) {
          new maps.Marker({
            position: { lat: millLocation.latitude, lng: millLocation.longitude },
            map,
            title: millLocation.name || 'Flour Mill',
            label: 'M',
          });
        }

        const marker = new maps.Marker({
          position: center,
          map,
          draggable: !readOnly,
          title: 'Delivery Location',
        });
        markerRef.current = marker;

        if (!readOnly) {
          marker.addListener('dragend', () => {
            const pos = marker.getPosition();
            const lat = Number(pos.lat().toFixed(6));
            const lng = Number(pos.lng().toFixed(6));
            analyzeCoordsAndFillAddress(lat, lng);
          });

          map.addListener('click', (e) => {
            const lat = Number(e.latLng.lat().toFixed(6));
            const lng = Number(e.latLng.lng().toFixed(6));
            marker.setPosition({ lat, lng });
            analyzeCoordsAndFillAddress(lat, lng);
          });

          if (searchInputRef.current && maps.places) {
            const autocomplete = new maps.places.Autocomplete(searchInputRef.current, {
              componentRestrictions: { country: 'et' },
              fields: ['formatted_address', 'geometry', 'name'],
            });
            autocomplete.addListener('place_changed', () => {
              const place = autocomplete.getPlace();
              if (place.geometry?.location) {
                const lat = Number(place.geometry.location.lat().toFixed(6));
                const lng = Number(place.geometry.location.lng().toFixed(6));
                map.panTo({ lat, lng });
                marker.setPosition({ lat, lng });
                const cleaned = cleanAddressString(place.formatted_address || place.name || '');
                const finalLabel = cleaned || place.formatted_address;
                setSearchQuery(finalLabel || '');
                setSearchResults([]);
                setSearchError('');
                onLocationChangeRef.current?.({
                  latitude: lat,
                  longitude: lng,
                  addressText: finalLabel,
                });
              }
            });
          }
        }
        setMapReady(true);
      })
      .catch(() => {
        if (!active) return;
        setMapUnavailable(true);
      });

    return () => {
      active = false;
    };
  }, [apiKey, readOnly, analyzeCoordsAndFillAddress]);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !markerRef.current) return;
    const pos = { lat: Number(latitude), lng: Number(longitude) };
    markerRef.current.setPosition(pos);
    mapRef.current.panTo(pos);

    if (polyRef.current) {
      polyRef.current.setMap(null);
      polyRef.current = null;
    }
    if (routePolyline && window.google?.maps?.geometry?.encoding) {
      const path = window.google.maps.geometry.encoding.decodePath(routePolyline);
      polyRef.current = new window.google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: '#C87D1A',
        strokeOpacity: 0.9,
        strokeWeight: 4,
      });
      polyRef.current.setMap(mapRef.current);
    }
  }, [latitude, longitude, routePolyline, mapReady]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setGpsNotice('gpsNotSupported');
      return;
    }
    setAnalyzingAddress(true);
    setGpsNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        analyzeCoordsAndFillAddress(lat, lng);
      },
      () => {
        setAnalyzingAddress(false);
        setGpsNotice('gpsReadError');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const applySearchedLocation = useCallback(
    (item) => {
      if (!item || !isValidLatLng(Number(item.latitude), Number(item.longitude))) return;
      const lat = Number(Number(item.latitude).toFixed(6));
      const lng = Number(Number(item.longitude).toFixed(6));
      const addr = item.formattedAddress || `${lat}, ${lng}`;
      onLocationChangeRef.current?.({
        latitude: lat,
        longitude: lng,
        addressText: addr,
      });
      if (mapRef.current && markerRef.current) {
        mapRef.current.panTo({ lat, lng });
        markerRef.current.setPosition({ lat, lng });
      }
      setSearchError('');
    },
    []
  );

  const searchAndAnalyzeLocation = useCallback(
    async (rawQuery, { showNotFound = true } = {}) => {
      const q = String(rawQuery ?? searchQuery).trim();
      if (!q) {
        setSearchResults([]);
        setSearchError('');
        return;
      }

      // If user typed a Google Maps link or raw coordinates into the search bar, analyze directly
      const parsedFromSearch = parseGoogleMapsUrlClient(q);
      if (parsedFromSearch && isValidLatLng(parsedFromSearch.latitude, parsedFromSearch.longitude)) {
        setSearchResults([]);
        setSearchError('');
        await analyzeCoordsAndFillAddress(
          parsedFromSearch.latitude,
          parsedFromSearch.longitude,
          parsedFromSearch.placeName
        );
        return;
      }

      const reqId = ++searchReqIdRef.current;
      setSearchingPlace(true);
      setSearchError('');

      // Check local Addis hubs first for immediate suggestions
      const qLower = q.toLowerCase();
      const localMatches = PRESET_ADDIS_HUBS.filter(
        (hub) =>
          hub.label.toLowerCase().includes(qLower) || hub.labelAm.includes(q)
      ).map((hub) => ({
        formattedAddress: `${localizedText(hub.label, hub.labelAm)}, Addis Ababa`,
        latitude: hub.lat,
        longitude: hub.lng,
      }));

      let remoteMatches = [];
      try {
        const resp = await api.get('/maps/geocode', { params: { address: q } });
        remoteMatches = Array.isArray(resp.data?.data?.results) ? resp.data.data.results : [];
      } catch {
        // Keep localMatches fallback
      }

      if (reqId !== searchReqIdRef.current) return;
      setSearchingPlace(false);

      const combined = [...remoteMatches, ...localMatches].filter(
        (item, idx, arr) =>
          isValidLatLng(Number(item.latitude), Number(item.longitude)) &&
          arr.findIndex(
            (other) =>
              Math.abs(Number(other.latitude) - Number(item.latitude)) < 0.0002 &&
              Math.abs(Number(other.longitude) - Number(item.longitude)) < 0.0002
          ) === idx
      );

      setSearchResults(combined);
      if (combined.length > 0) {
        applySearchedLocation(combined[0]);
      } else if (showNotFound) {
        setSearchError('locationNotFound');
      }
    },
    [searchQuery, analyzeCoordsAndFillAddress, applySearchedLocation, localizedText]
  );

  // Debounced live location analysis when typing in search box (especially when Google Places JS isn't loaded)
  useEffect(() => {
    if (readOnly || mapReady) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setSearchError('');
      return;
    }
    const timer = setTimeout(() => {
      searchAndAnalyzeLocation(trimmed, { showNotFound: false });
    }, 550);
    return () => clearTimeout(timer);
  }, [searchQuery, readOnly, mapReady, searchAndAnalyzeLocation]);

  const handleAnalyzeMapLink = async () => {
    const trimmed = mapLinkInput.trim();
    if (!trimmed) {
      setLinkStatus({ type: 'error', key: 'invalidMapLink' });
      return;
    }

    setLinkStatus(null);
    setAnalyzingLink(true);

    try {
      const localParsed = parseGoogleMapsUrlClient(trimmed);
      if (localParsed && isValidLatLng(localParsed.latitude, localParsed.longitude)) {
        await analyzeCoordsAndFillAddress(
          localParsed.latitude,
          localParsed.longitude,
          localParsed.placeName
        );
        setLinkStatus({ type: 'success', key: 'mapLinkAnalyzed' });
        return;
      }

      // Resolve shortened links (maps.app.goo.gl / goo.gl) or place-name-only URLs via backend
      const resp = await api.post('/maps/parse-link', { url: trimmed });
      const data = resp.data?.data;
      if (data?.found && isValidLatLng(data.latitude, data.longitude)) {
        onLocationChangeRef.current?.({
          latitude: Number(Number(data.latitude).toFixed(6)),
          longitude: Number(Number(data.longitude).toFixed(6)),
          ...(data.formattedAddress ? { addressText: data.formattedAddress } : {}),
        });
        setLinkStatus({ type: 'success', key: 'mapLinkAnalyzed' });
      } else {
        setLinkStatus({ type: 'error', key: 'invalidMapLink' });
      }
    } catch {
      setLinkStatus({ type: 'error', key: 'invalidMapLink' });
    } finally {
      setAnalyzingLink(false);
    }
  };

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    placeholder={t('searchAddisPlaceholder')}
                    className="input-field pl-9 text-xs sm:text-sm"
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (searchError) setSearchError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        searchAndAnalyzeLocation(searchQuery, { showNotFound: true });
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => searchAndAnalyzeLocation(searchQuery, { showNotFound: true })}
                  disabled={searchingPlace || !searchQuery.trim()}
                  className="btn-primary shrink-0 justify-center px-3 py-2 text-xs sm:py-2.5"
                >
                  {searchingPlace ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    t('searchBtn')
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={analyzingAddress}
                className="btn-secondary justify-center px-3 py-2.5 text-xs sm:shrink-0"
              >
                {analyzingAddress ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-wheat-700" />
                ) : (
                  <Navigation className="h-3.5 w-3.5 text-wheat-700" />
                )}{' '}
                {t('useMyGps')}
              </button>
            </div>

            {searchingPlace && (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-wheat-700">
                <Loader2 className="h-3 w-3 animate-spin" /> {t('searchingPlace')}
              </p>
            )}

            {searchError && (
              <p className="text-[11px] font-semibold text-red-600">{t(searchError)}</p>
            )}

            {searchResults.length > 0 && (
              <div className="rounded-xl border border-stone-200 bg-white p-1.5 shadow-sm">
                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {t('searchResultsHint')}
                </p>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {searchResults.map((resItem, idx) => {
                    const isActiveResult =
                      Math.abs(Number(latitude) - Number(resItem.latitude)) < 0.0002 &&
                      Math.abs(Number(longitude) - Number(resItem.longitude)) < 0.0002;
                    return (
                      <button
                        key={`${resItem.latitude}-${resItem.longitude}-${idx}`}
                        type="button"
                        onClick={() => applySearchedLocation(resItem)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          isActiveResult
                            ? 'bg-wheat-50 font-bold text-espresso ring-1 ring-wheat-300'
                            : 'text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-wheat-600" />
                          <span className="truncate">{resItem.formattedAddress}</span>
                        </span>
                        <span className="shrink-0 text-[10px] text-stone-400 tabular-nums">
                          {Number(resItem.latitude).toFixed(4)}, {Number(resItem.longitude).toFixed(4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Paste Google Maps Link Analyzer */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-2.5 sm:p-3">
            <label className="mb-1.5 block text-[11px] font-bold text-stone-700">
              {t('pasteGoogleMapsLinkLabel')}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="url"
                  value={mapLinkInput}
                  onChange={(e) => {
                    setMapLinkInput(e.target.value);
                    if (linkStatus) setLinkStatus(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAnalyzeMapLink();
                    }
                  }}
                  placeholder={t('pasteGoogleMapsLinkPlaceholder')}
                  className="input-field py-2 pl-9 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleAnalyzeMapLink}
                disabled={analyzingLink}
                className="btn-amber justify-center px-4 py-2 text-xs font-extrabold sm:shrink-0"
              >
                {analyzingLink ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('analyzingLinkBtn')}
                  </>
                ) : (
                  t('analyzeLinkBtn')
                )}
              </button>
            </div>
            {linkStatus && (
              <p
                className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold ${
                  linkStatus.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {linkStatus.type === 'success' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                <span>{t(linkStatus.key)}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {gpsNotice && (
        <p className="text-xs font-medium text-amber-700">{t(gpsNotice)}</p>
      )}

      {mapUnavailable ? (
        !readOnly && (
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3 sm:p-4">
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {PRESET_ADDIS_HUBS.map((hub) => (
                <button
                  key={hub.label}
                  type="button"
                  onClick={() =>
                    onLocationChange?.({
                      latitude: hub.lat,
                      longitude: hub.lng,
                      addressText: `${localizedText(hub.label, hub.labelAm)}, ${t('footerLocation')}`,
                    })
                  }
                  className="rounded-full border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-espresso transition hover:bg-wheat-50 sm:px-3 sm:text-xs"
                >
                  <MapPin className="mr-1 inline h-3 w-3 text-wheat-600" />
                  {localizedText(hub.label, hub.labelAm)}
                </button>
              ))}
            </div>
          </div>
        )
      ) : (
        <div
          ref={mapContainerRef}
          className="h-56 w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 sm:h-64"
        />
      )}

      {!readOnly && (
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-semibold text-stone-600">{t('latitudeLabel')}</label>
            <input
              type="number"
              step="0.000001"
              value={latitude}
              onChange={(e) => onLocationChange?.({ latitude: Number(e.target.value) })}
              onBlur={() => {
                if (Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))) {
                  analyzeCoordsAndFillAddress(Number(latitude), Number(longitude));
                }
              }}
              className="input-field mt-0.5 py-1.5 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-stone-600">{t('longitudeLabel')}</label>
            <input
              type="number"
              step="0.000001"
              value={longitude}
              onChange={(e) => onLocationChange?.({ longitude: Number(e.target.value) })}
              onBlur={() => {
                if (Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))) {
                  analyzeCoordsAndFillAddress(Number(latitude), Number(longitude));
                }
              }}
              className="input-field mt-0.5 py-1.5 text-xs tabular-nums"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <span className="inline-flex items-center gap-2 tabular-nums">
          <span>
            {t('pinnedGpsLabel')}: {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
          </span>
          {analyzingAddress && (
            <span className="inline-flex items-center gap-1 rounded-full bg-wheat-100 px-2 py-0.5 text-[11px] font-semibold text-wheat-800">
              <Loader2 className="h-3 w-3 animate-spin" /> {t('analyzingPlace')}
            </span>
          )}
        </span>
        <a
          href={`https://www.google.com/maps/dir/?api=1&origin=${millLocation?.latitude || 9.032},${
            millLocation?.longitude || 38.7469
          }&destination=${latitude},${longitude}&travelmode=driving`}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-wheat-700 hover:underline"
        >
          {t('openRouteGoogleMaps')}
        </a>
      </div>
    </div>
  );
}
