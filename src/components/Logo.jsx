import { useEffect, useState } from 'react';
import { usePublishedSettings } from '../lib/cms';

const RoseMark = ({ className = 'h-10 w-10' }) => (
  <svg viewBox="0 0 48 48" className={`${className} shrink-0`} role="img" aria-label="Events by Khadija rose emblem">
    <circle cx="24" cy="24" r="22" fill="none" stroke="#CBA45F" strokeWidth="1.4" />
    <path d="M24 11 C29.5 16.5 29.5 22.5 24 26.5 C18.5 22.5 18.5 16.5 24 11 Z" fill="#F3D4DA" stroke="#B76E79" strokeWidth="0.9" />
    <path d="M11.5 24 C16.5 18.8 22.5 18.8 26.5 24 C22.5 29.2 16.5 29.2 11.5 24 Z" fill="#EFC3CB" stroke="#B76E79" strokeWidth="0.9" />
    <path d="M36.5 24 C31.5 18.8 25.5 18.8 21.5 24 C25.5 29.2 31.5 29.2 36.5 24 Z" fill="#EFC3CB" stroke="#B76E79" strokeWidth="0.9" />
    <path d="M24 36.5 C24 40 22.5 42 21 44" fill="none" stroke="#8FA382" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M24.5 36 C30 36 35 33.5 37.5 28 C32 28 27 30.5 24.5 36 Z" fill="#B3C4A3" stroke="#71855F" strokeWidth="0.8" />
    <circle cx="24" cy="24" r="3.4" fill="#B76E79" />
    <path d="M21.8 23.2 a2.6 2.6 0 0 1 4.4 -1.2" fill="none" stroke="#FBF6EC" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(n, min), max) : fallback;
};

/**
 * Brand logo. Reads the published CMS branding by default so a logo uploaded
 * in Website CMS -> Branding & Logo updates everywhere instantly. The image
 * is never distorted: width/min constraints only, height stays auto.
 * Falls back to a professional script wordmark when no image is available.
 */
const Logo = ({
  compact = false,
  markOnly = false,
  light = false,
  imgSrc,
  name,
  tagline,
  width,
  variant,
  showTagline,
  useSettings = true,
  className,
  animate = true,
  animateDelay = 0,
}) => {
  const { settings } = usePublishedSettings();
  const branding = settings.branding || {};
  const brandName = name || settings.siteName || 'Events by Khadija';
  const brandTagline = tagline || settings.tagline || 'Luxury Event Management';
  const effectiveVariant = variant || (compact ? 'full' : undefined);
  const showWords = effectiveVariant !== 'image' && !markOnly;
  const wantsTagline = (showTagline ?? branding.showTagline) !== false && !compact;

  const cmsSrc = light
    ? (branding.logoLightUrl || branding.logoUrl || settings.logoUrl || '')
    : (branding.logoDarkUrl || branding.logoUrl || settings.logoUrl || '');
  const src = imgSrc !== undefined ? imgSrc || '' : (useSettings ? cmsSrc : '');
  const fileSrc = src || '';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => { setImgFailed(false); }, [fileSrc]);

  const displayWidth = clampNum(width ?? branding.logoWidth, 80, 420, 210);
  const maxHeight = clampNum(branding.logoMaxHeight, 28, 160, 56);

  const logoStyle = {
    '--logo-w': `${displayWidth}px`,
    width: `min(${displayWidth}px, 62vw)`,
    maxHeight: `${maxHeight}px`,
  };

  const logoClass = `brand-logo-img h-auto w-auto object-contain shrink-0 ${className || ''}`;

  const wordmarkClasses = `brand-logo-img flex items-center gap-2.5 shrink-0 ${className || ''}`;

  if (!imgFailed && fileSrc && effectiveVariant !== 'wordmark') {
    return (
      <img
        src={fileSrc}
        alt={brandName}
        onError={() => setImgFailed(true)}
        className={logoClass}
        style={{ ...logoStyle, ...(animate ? { animation: `logoIn 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${animateDelay ? `${animateDelay}s` : '0s'} both` } : {}) }}
      />
    );
  }

  if (!showWords) {
    return <RoseMark className={compact ? 'h-9 w-9' : 'h-11 w-11'} style={{ ...(animate ? { animation: `logoIn 0.7s cubic-bezier(0.22, 1, 0.36, 1) both` } : {}) }} />;
  }

  return (
    <span className={wordmarkClasses} style={{ ...(animate ? { animation: `logoIn 0.7s cubic-bezier(0.22, 1, 0.36, 1) both` } : {}) }}>
      <RoseMark className={compact ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-10 w-10 sm:h-11 sm:w-11'} />
      <span className="leading-none">
        <span className={`block font-script text-[26px] sm:text-[30px] ${light ? 'text-blush' : 'text-rosegold-600'}`}>
          {brandName}
        </span>
        {wantsTagline && (
          <span className={`mt-0.5 block text-[8px] sm:text-[9.5px] font-medium uppercase tracking-[0.32em] ${light ? 'text-champagne-200' : 'text-champagne-600'}`}>
            {brandTagline}
          </span>
        )}
      </span>
    </span>
  );
};

export default Logo;
export { RoseMark };
