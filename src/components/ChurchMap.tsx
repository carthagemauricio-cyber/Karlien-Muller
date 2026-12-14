import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { useTranslation } from 'react-i18next';
import { ExternalLink, MapPin } from 'lucide-react';

interface ChurchMapProps {
  lat?: number;
  lng?: number;
  title: string;
  address?: string;
  quotaExceeded?: boolean;
}

const ChurchMarkerWithWindow: React.FC<{
  lat: number;
  lng: number;
  title: string;
  address?: string;
}> = ({ lat, lng, title, address }) => {
  const [infoOpen, setInfoOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat, lng }}
        onClick={() => setInfoOpen((prev) => !prev)}
        title={title}
      >
        <Pin
          background="#C89B3C"
          borderColor="#2C1B12"
          glyphColor="#2C1B12"
          scale={1.25}
        />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 text-espresso-900">
            <p className="font-semibold text-sm">{title}</p>
            {address && <p className="text-xs text-espresso-600 mt-1">{address}</p>}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const ChurchMap: React.FC<ChurchMapProps> = ({
  lat,
  lng,
  title,
  address,
  quotaExceeded = false,
}) => {
  const { t } = useTranslation();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const hasValidCoords =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const centerLat = hasValidCoords ? (lat as number) : -25.9692;
  const centerLng = hasValidCoords ? (lng as number) : 32.5732;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    address && address.trim() ? address : `${centerLat},${centerLng}`
  )}`;

  if (!apiKey || quotaExceeded) {
    return (
      <div className="h-[360px] w-full rounded-2xl border border-ivory-200 bg-ivory-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-champagne-200 text-espresso-900 flex items-center justify-center mb-3">
          <MapPin size={22} />
        </div>
        <p className="font-display text-xl font-semibold text-espresso-900 mb-1">
          {title}
        </p>
        <p className="text-sm text-espresso-600 max-w-md mb-4">
          {quotaExceeded
            ? t('maps.quotaExceededBanner')
            : address || t('contact.mapNotConfigured')}
        </p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-espresso-900 text-ivory-50 text-sm font-semibold hover:bg-espresso-800 transition-colors"
        >
          <span>{t('contact.mapDirections')}</span>
          <ExternalLink size={15} />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-[380px] md:h-[420px] w-full rounded-2xl overflow-hidden border border-ivory-200 shadow-sm">
        <APIProvider apiKey={apiKey} libraries={['marker']}>
          <GoogleMap
            key={`${centerLat},${centerLng}`}
            mapId="DEMO_MAP_ID"
            defaultZoom={15}
            defaultCenter={{ lat: centerLat, lng: centerLng }}
            gestureHandling="cooperative"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            <ChurchMarkerWithWindow
              lat={centerLat}
              lng={centerLng}
              title={title}
              address={address}
            />
          </GoogleMap>
        </APIProvider>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-espresso-600">
        <span>
          {address ? address : t('contact.mapPlaceholderInfo')}
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-champagne-700 hover:text-espresso-900 transition-colors shrink-0"
        >
          <span>{t('contact.mapDirections')}</span>
          <ExternalLink size={13} />
        </a>
      </div>
    </div>
  );
};
