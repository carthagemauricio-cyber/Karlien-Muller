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
          background="#075B46"
          borderColor="#243B32"
          glyphColor="#C9A227"
          scale={1.25}
        />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 text-[#243B32] dark:text-[#F4F8F5]">
            <p className="font-semibold text-sm">{title}</p>
            {address && <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] mt-1">{address}</p>}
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
      <div className="h-[360px] w-full rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] flex flex-col items-center justify-center p-3 text-center">
        <div className="w-12 h-12 rounded-full bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mb-3">
          <MapPin size={22} />
        </div>
        <p className="font-display text-[15px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
          {title}
        </p>
        <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] max-w-md mb-4">
          {quotaExceeded
            ? t('maps.quotaExceededBanner')
            : address || t('contact.mapNotConfigured')}
        </p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-3 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold transition-all shadow-sm"
        >
          <span>{t('contact.mapDirections')}</span>
          <ExternalLink size={15} />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-[380px] md:h-[420px] w-full rounded-xl overflow-hidden border border-[#D6E5DC] dark:border-[#294638] shadow-sm">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64766D] dark:text-[#B6C9BE]">
        <span>
          {address ? address : t('contact.mapPlaceholderInfo')}
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-bold text-[#0B7659] dark:text-[#6CD0A9] hover:text-[#075B46] transition-colors shrink-0"
        >
          <span>{t('contact.mapDirections')}</span>
          <ExternalLink size={13} />
        </a>
      </div>
    </div>
  );
};
