import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Search, AlertTriangle, Loader2 } from 'lucide-react';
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
  const [mapReady, setMapReady] = useState(false);
  const [mapWarning, setMapWarning] = useState('');
  const [analyzingAddress, setAnalyzingAddress] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const analyzeCoordsAndFillAddress = useCallback(async (lat, lng) => {
    onLocationChangeRef.current?.({ latitude: lat, longitude: lng });
    const reqId = ++geocodeReqIdRef.current;
    setAnalyzingAddress(true);
    setGpsNotice('');

    let resolvedAddress = '';

    // 1. Try browser Google Maps Geocoder first if loaded
    if (window.google?.maps?.Geocoder) {
      try {
        const geocoder = new window.google.maps.Geocoder();
        const geoRes = await geocoder.geocode({ location: { lat, lng } });
        resolvedAddress = formatGoogleGeocoderResult(geoRes?.results || []);
      } catch {
        // Fall through to backend analyzer (Google Geocoding / Nominatim / Addis zones)
      }
    }

    // 2. Fallback to backend reverse-geocode endpoint
    if (!resolvedAddress) {
      try {
        const resp = await api.get('/maps/geocode', {
          params: { latitude: lat, longitude: lng },
        });
        resolvedAddress = resp.data?.data?.results?.[0]?.formattedAddress || '';
      } catch {
        // Ignore network errors cleanly; user can always type/edit manually
      }
    }

    if (reqId !== geocodeReqIdRef.current) return;
    setAnalyzingAddress(false);

    if (resolvedAddress) {
      onLocationChangeRef.current?.({
        latitude: lat,
        longitude: lng,
        addressText: resolvedAddress,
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
                onLocationChangeRef.current?.({
                  latitude: lat,
                  longitude: lng,
                  addressText: cleaned || place.formatted_address,
                });
              }
            });
          }
        }
        setMapReady(true);
      })
      .catch(() => {
        if (!active) return;
        setMapWarning('mapsApiKeyMissingWarning');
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

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder={t('searchAddisPlaceholder')}
              className="input-field pl-9"
              onChange={(e) => onLocationChange?.({ addressText: e.target.value })}
            />
          </div>
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={analyzingAddress}
            className="btn-secondary"
          >
            {analyzingAddress ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-wheat-700" />
            ) : (
              <Navigation className="h-3.5 w-3.5 text-wheat-700" />
            )}{' '}
            {t('useMyGps')}
          </button>
        </div>
      )}

      {gpsNotice && (
        <p className="text-xs font-medium text-amber-700">{t(gpsNotice)}</p>
      )}

      {mapWarning ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>{t(mapWarning)}</p>
          </div>
          {!readOnly && (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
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
                    className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-espresso transition hover:bg-amber-100"
                  >
                    <MapPin className="mr-1 inline h-3 w-3 text-wheat-600" />
                    {localizedText(hub.label, hub.labelAm)}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-stone-600">{t('latitudeLabel')}</label>
                  <input
                    type="number"
                    step="0.0001"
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
                    step="0.0001"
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
            </>
          )}
        </div>
      ) : (
        <div
          ref={mapContainerRef}
          className="h-64 w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-100"
        />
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
