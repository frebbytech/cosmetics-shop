'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { triggerGmpQuotaBannerIfNeeded } from '@/components/layout/GmpQuotaMonitor';

interface BoutiqueQueryConfig {
  id: 'accra' | 'kumasi';
  name: string;
  roleLabel: string;
  searchQuery: string;
  phone: string;
  hours: string;
}

interface LatLngPoint {
  lat: number;
  lng: number;
}

type AdvancedMarkerInstance = NonNullable<ReturnType<typeof useAdvancedMarkerRef>[1]>;

interface ResolvedBoutiquePin extends BoutiqueQueryConfig {
  position: LatLngPoint;
  formattedAddress: string;
  mapsUrl: string;
}

const BOUTIQUE_CONFIGS: BoutiqueQueryConfig[] = [
  {
    id: 'accra',
    name: 'BeauTen Accra Flagship',
    roleLabel: 'Osu Oxford Street · Flagship & POS',
    searchQuery: 'Osu Oxford Street, Accra, Ghana',
    phone: '+233 30 555 0194',
    hours: 'Mon – Sat: 9:00 AM – 8:00 PM · Sun: 11:00 AM – 6:00 PM',
  },
  {
    id: 'kumasi',
    name: 'BeauTen Kumasi Studio',
    roleLabel: 'Adum · Ashanti Beauty Studio',
    searchQuery: 'Adum, Kumasi, Ghana',
    phone: '+233 32 555 0248',
    hours: 'Mon – Sat: 9:00 AM – 7:30 PM · Sun: 12:00 PM – 6:00 PM',
  },
];

// Initial camera viewport framing southern/central Ghana before Place results resolve
const GHANA_OVERVIEW_CAMERA = {
  center: { lat: 6.1, lng: -0.9 },
  zoom: 7,
};

interface BoutiqueMarkerProps {
  boutique: ResolvedBoutiquePin;
  isSelected: boolean;
  onSelect: (id: 'accra' | 'kumasi', marker: AdvancedMarkerInstance) => void;
}

function BoutiqueMarker({ boutique, isSelected, onSelect }: BoutiqueMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const handleClick = useCallback(() => {
    if (marker) {
      onSelect(boutique.id, marker);
    }
  }, [boutique.id, marker, onSelect]);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={boutique.position}
      title={boutique.name}
      zIndex={isSelected ? 1000 : 10}
      onClick={handleClick}
    >
      <Pin
        background={isSelected ? '#EE2D7A' : '#0C0C0C'}
        borderColor={isSelected ? '#0C0C0C' : '#EE2D7A'}
        glyphColor="#FFFFFF"
        scale={isSelected ? 1.25 : 1.05}
      />
    </AdvancedMarker>
  );
}

interface BoutiqueMapInnerProps {
  selectedId: 'accra' | 'kumasi' | 'all';
  onSelectId: (id: 'accra' | 'kumasi' | 'all') => void;
  onResolved: (pins: Record<string, ResolvedBoutiquePin>) => void;
}

function BoutiqueMapInner({ selectedId, onSelectId, onResolved }: BoutiqueMapInnerProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const placesLib = useMapsLibrary('places');
  const status = useApiLoadingStatus();

  const [pinsMap, setPinsMap] = useState<Record<string, ResolvedBoutiquePin>>({});
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [activeMarker, setActiveMarker] = useState<AdvancedMarkerInstance | null>(null);
  const [infoOpenId, setInfoOpenId] = useState<'accra' | 'kumasi' | null>(null);

  const fetchedRef = useRef(false);
  const onResolvedRef = useRef(onResolved);
  onResolvedRef.current = onResolved;

  useEffect(() => {
    if (!placesLib || fetchedRef.current) return;
    fetchedRef.current = true;

    let cancelled = false;

    async function loadBoutiques() {
      try {
        const results = await Promise.all(
          BOUTIQUE_CONFIGS.map(async (cfg) => {
            const response = await placesLib!.Place.searchByText({
              textQuery: cfg.searchQuery,
              fields: ['displayName', 'formattedAddress', 'location'],
              maxResultCount: 1,
            });
            const place = response.places?.[0];
            if (!place?.location) return null;

            const lat = place.location.lat();
            const lng = place.location.lng();
            const formattedAddress = place.formattedAddress || cfg.searchQuery;

            const resolved: ResolvedBoutiquePin = {
              ...cfg,
              position: { lat, lng },
              formattedAddress,
              mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${lat},${lng}`
              )}`,
            };
            return resolved;
          })
        );

        if (cancelled) return;
        const nextMap: Record<string, ResolvedBoutiquePin> = {};
        for (const item of results) {
          if (item) {
            nextMap[item.id] = item;
          }
        }
        setPinsMap(nextMap);
        onResolvedRef.current(nextMap);
      } catch (err) {
        if (cancelled) return;
        triggerGmpQuotaBannerIfNeeded(err);
        setLookupError('Unable to load boutique pins at this moment.');
      }
    }

    void loadBoutiques();

    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  useEffect(() => {
    if (!map) return;
    const pins = Object.values(pinsMap);
    if (pins.length === 0) return;

    if (selectedId === 'all') {
      if (!coreLib) return;
      const bounds = new coreLib.LatLngBounds();
      for (const p of pins) {
        bounds.extend(p.position);
      }
      map.fitBounds(bounds, { top: 64, bottom: 64, left: 64, right: 64 });
      setInfoOpenId(null);
      return;
    }

    const target = pinsMap[selectedId];
    if (target) {
      map.panTo(target.position);
      map.setZoom(14);
    }
  }, [map, coreLib, pinsMap, selectedId]);

  const handleMarkerSelect = useCallback(
    (id: 'accra' | 'kumasi', marker: AdvancedMarkerInstance) => {
      onSelectId(id);
      setActiveMarker(marker);
      setInfoOpenId(id);
    },
    [onSelectId]
  );

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center bg-[#FAF9F6] p-8 text-center">
        <MapPin className="h-8 w-8 text-[#EE2D7A]" />
        <p className="mt-3 font-display text-xl font-bold text-[#0C0C0C]">
          Interactive Map Unavailable
        </p>
        <p className="mt-1 max-w-md text-sm text-[#5B5B5B]">
          Unable to load interactive map tiles right now. Use the direct links below to open
          directions in Google Maps.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {BOUTIQUE_CONFIGS.map((cfg) => (
            <a
              key={cfg.id}
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                cfg.searchQuery
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-[#DADADA] bg-white px-4 py-2 text-xs font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
            >
              <Navigation className="h-3.5 w-3.5 text-[#EE2D7A]" />
              <span>{cfg.name}</span>
            </a>
          ))}
        </div>
      </div>
    );
  }

  const infoPin = infoOpenId ? pinsMap[infoOpenId] : null;

  return (
    <div className="relative h-full w-full">
      {lookupError && (
        <div className="absolute left-4 top-4 z-10 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 shadow-sm">
          {lookupError}
        </div>
      )}
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={GHANA_OVERVIEW_CAMERA.center}
        defaultZoom={GHANA_OVERVIEW_CAMERA.zoom}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {Object.values(pinsMap).map((pin) => (
          <BoutiqueMarker
            key={pin.id}
            boutique={pin}
            isSelected={selectedId === pin.id}
            onSelect={handleMarkerSelect}
          />
        ))}

        {infoPin && activeMarker && (
          <InfoWindow
            anchor={activeMarker}
            maxWidth={280}
            onCloseClick={() => setInfoOpenId(null)}
          >
            <div className="p-1 text-[#0C0C0C]">
              <p className="text-sm font-bold">{infoPin.name}</p>
              <p className="mt-1 text-xs text-[#5B5B5B]">{infoPin.formattedAddress}</p>
              <p className="mt-1 text-[11px] text-[#5B5B5B]">{infoPin.hours}</p>
              <a
                href={infoPin.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#EE2D7A] hover:underline"
              >
                <span>Get Directions</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

export function ContactMapSection({ mapsApiKey }: { mapsApiKey: string }) {
  const [selectedId, setSelectedId] = useState<'accra' | 'kumasi' | 'all'>('all');
  const [resolvedPins, setResolvedPins] = useState<Record<string, ResolvedBoutiquePin>>({});

  return (
    <section className="mx-auto max-w-[1350px] px-4 pb-16 sm:px-6">
      <div className="rounded-3xl border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#EE2D7A]">
              Ghana Boutique Locator
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#0C0C0C]">
              Find Us in Accra &amp; Kumasi
            </h2>
            <p className="mt-1 text-sm text-[#5B5B5B]">
              Select a boutique pin to preview store hours, verified address details, and driving
              directions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E5E2DC] bg-white p-1">
            <button
              type="button"
              onClick={() => setSelectedId('all')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                selectedId === 'all'
                  ? 'bg-[#0C0C0C] text-white'
                  : 'text-[#5B5B5B] hover:text-[#0C0C0C]'
              }`}
            >
              Both Boutiques
            </button>
            <button
              type="button"
              onClick={() => setSelectedId('accra')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                selectedId === 'accra'
                  ? 'bg-[#EE2D7A] text-white'
                  : 'text-[#5B5B5B] hover:text-[#0C0C0C]'
              }`}
            >
              Accra (Osu)
            </button>
            <button
              type="button"
              onClick={() => setSelectedId('kumasi')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                selectedId === 'kumasi'
                  ? 'bg-[#EE2D7A] text-white'
                  : 'text-[#5B5B5B] hover:text-[#0C0C0C]'
              }`}
            >
              Kumasi (Adum)
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 items-stretch">
          <div className="space-y-4 lg:col-span-4 flex flex-col justify-between">
            <div className="space-y-4">
              {BOUTIQUE_CONFIGS.map((cfg) => {
                const pin = resolvedPins[cfg.id];
                const active = selectedId === cfg.id;
                const directionsHref =
                  pin?.mapsUrl ??
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    cfg.searchQuery
                  )}`;

                return (
                  <div
                    key={cfg.id}
                    className={`rounded-2xl border p-5 transition-colors ${
                      active
                        ? 'border-[#EE2D7A] bg-white'
                        : 'border-[#E5E2DC] bg-white hover:border-[#0C0C0C]/30'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#EE2D7A]">{cfg.roleLabel}</p>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#0C0C0C]">
                      {cfg.name}
                    </h3>
                    <p className="mt-2 text-sm font-medium text-[#0C0C0C]">
                      {pin?.formattedAddress || cfg.searchQuery}
                    </p>
                    <p className="mt-1 text-xs text-[#5B5B5B]">{cfg.phone}</p>
                    <p className="mt-1 text-xs text-[#5B5B5B]">{cfg.hours}</p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedId(cfg.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C0C0C] px-3 py-2 text-xs font-bold text-white hover:bg-[#EE2D7A] transition-colors whitespace-nowrap"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        <span>Focus on Map</span>
                      </button>
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DADADA] bg-white px-3 py-2 text-xs font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A] whitespace-nowrap"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>Directions</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 h-[440px] lg:h-auto lg:min-h-[460px] overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white">
            {mapsApiKey ? (
              <APIProvider
                apiKey={mapsApiKey}
                libraries={['marker', 'places']}
                language="en"
                region="GH"
              >
                <BoutiqueMapInner
                  selectedId={selectedId}
                  onSelectId={setSelectedId}
                  onResolved={setResolvedPins}
                />
              </APIProvider>
            ) : (
              <div className="flex h-full min-h-[420px] flex-col items-center justify-center bg-white p-8 text-center">
                <MapPin className="h-8 w-8 text-[#EE2D7A]" />
                <p className="mt-3 font-display text-xl font-bold text-[#0C0C0C]">
                  BeauTen Ghana Boutiques
                </p>
                <p className="mt-1 max-w-md text-sm text-[#5B5B5B]">
                  Configure a Google Maps Platform API key to render live interactive map pins for
                  Accra and Kumasi, or open directions directly below.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {BOUTIQUE_CONFIGS.map((cfg) => (
                    <a
                      key={cfg.id}
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        cfg.searchQuery
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-[#DADADA] px-4 py-2 text-xs font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#EE2D7A]" />
                      <span>{cfg.name}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
