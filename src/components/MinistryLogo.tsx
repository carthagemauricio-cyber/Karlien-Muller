import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveMediaAssetUrl } from '../lib/firebase';
import { OFFICIAL_LOGO_PATH, resolveMediaUrl } from '../lib/imageUtils';

interface MinistryLogoProps {
  logoImageUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'medallion' | 'full-seal' | 'watermark';
  tone?: 'dark-bg' | 'light-bg';
  className?: string;
}

export const MinistryLogo: React.FC<MinistryLogoProps> = ({
  logoImageUrl,
  size = 'md',
  variant = 'medallion',
  tone = 'dark-bg',
  className = '',
}) => {
  const { t } = useTranslation();
  const rawSrc = resolveMediaUrl(logoImageUrl, OFFICIAL_LOGO_PATH);
  const [resolvedSrc, setResolvedSrc] = useState(rawSrc);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImgFailed(false);
    resolveMediaAssetUrl(rawSrc)
      .then((url) => {
        if (active) setResolvedSrc(url);
      })
      .catch(() => {
        if (active) {
          setResolvedSrc(OFFICIAL_LOGO_PATH);
        }
      });
    return () => {
      active = false;
    };
  }, [rawSrc]);

  const isOfficialSeal = rawSrc === OFFICIAL_LOGO_PATH;

  if (variant === 'watermark') {
    const radialMask =
      tone === 'light-bg'
        ? 'radial-gradient(circle, rgba(0,0,0,0.92) 48%, rgba(0,0,0,0.35) 72%, transparent 94%)'
        : 'radial-gradient(circle, rgba(0,0,0,0.95) 45%, rgba(0,0,0,0.4) 70%, transparent 92%)';

    if (!imgFailed) {
      return (
        <img
          src={resolvedSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{
            WebkitMaskImage: radialMask,
            maskImage: radialMask,
          }}
          className={`pointer-events-none select-none rounded-full object-cover ${
            tone === 'light-bg' ? 'mix-blend-multiply grayscale-[20%]' : ''
          } ${className}`}
        />
      );
    }

    const strokeColor = tone === 'light-bg' ? '#075B46' : '#FFFFFF';
    return (
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`pointer-events-none select-none ${className}`}
      >
        <circle cx="50" cy="50" r="46" stroke={strokeColor} strokeWidth="2.5" />
        <circle cx="50" cy="50" r="36" stroke="#C9A227" strokeWidth="1.75" strokeDasharray="160 32" strokeDashoffset="20" />
        <path
          d="M44 76C47 68 47 60 45 52C40 46 34 39 36 29C40 35 43 38 46 39C45 30 48 20 52 15C53 23 56 29 58 34C61 29 64 26 67 24C67 35 61 44 55 52C53 60 53 68 56 76H44Z"
          fill={strokeColor}
        />
      </svg>
    );
  }

  if (variant === 'full-seal' && !imgFailed) {
    return (
      <div
        className={`relative w-full max-w-[220px] rounded-xl overflow-hidden bg-white border border-[#C9A227]/60 shadow-md flex items-center justify-center ${
          isOfficialSeal ? 'aspect-[11/10]' : 'p-1.5'
        } ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={t('brand.name')}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={
            isOfficialSeal
              ? 'w-full h-full object-cover'
              : 'w-full h-auto max-h-[200px] object-contain block mx-auto'
          }
          style={
            isOfficialSeal
              ? {
                  objectPosition: '50% 50%',
                  transform: 'scale(1.06)',
                  transformOrigin: '50% 50%',
                }
              : undefined
          }
        />
      </div>
    );
  }

  const dimensions =
    size === 'sm'
      ? 'w-8 h-8'
      : size === 'lg'
        ? 'w-14 h-14'
        : size === 'xl'
          ? 'w-20 h-20'
          : 'w-10 h-10';

  if (!imgFailed) {
    return (
      <div
        className={`${dimensions} rounded-full overflow-hidden border border-[#C9A227]/80 bg-white shrink-0 shadow-sm flex items-center justify-center ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={t('brand.name')}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={isOfficialSeal ? 'w-full h-full object-cover' : 'w-full h-full object-contain p-0.5'}
          style={
            isOfficialSeal
              ? {
                  objectPosition: '50% 46.5%',
                  transform: 'scale(1.37)',
                  transformOrigin: '50% 46.5%',
                }
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className={`${dimensions} shrink-0 ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id="goldSealRing" x1="12" y1="8" x2="88" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E2C879" />
            <stop offset="50%" stopColor="#C9A227" />
            <stop offset="100%" stopColor="#8B6C12" />
          </linearGradient>
          <linearGradient id="burningTreeGrad" x1="50" y1="16" x2="50" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#16805E" />
            <stop offset="50%" stopColor="#075B46" />
            <stop offset="100%" stopColor="#0B7659" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="#FFFFFF" stroke="url(#goldSealRing)" strokeWidth="4" />
        <circle cx="50" cy="50" r="36" stroke="url(#goldSealRing)" strokeWidth="2.5" strokeDasharray="160 32" strokeDashoffset="20" />
        <path
          d="M44 76C47 68 47 60 45 52C40 46 34 39 36 29C40 35 43 38 46 39C45 30 48 20 52 15C53 23 56 29 58 34C61 29 64 26 67 24C67 35 61 44 55 52C53 60 53 68 56 76H44Z"
          fill="url(#burningTreeGrad)"
        />
      </svg>
    </div>
  );
};
