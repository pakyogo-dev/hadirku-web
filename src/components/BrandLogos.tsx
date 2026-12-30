import React, { useState } from 'react';
import { Shield, Landmark } from 'lucide-react';

export const DEFAULT_SCHOOL_LOGO =
  '/assets/aistudio/logo_smpn_2_pst-removebg-preview__2__916cfb6a_916cfb6a.png';
export const DEFAULT_REGENCY_LOGO =
  '/assets/aistudio/logo_ds-removebg-preview_e3c6d668_e3c6d668.png';

interface LogoProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackType: 'school' | 'regency';
}

export const LogoImage: React.FC<LogoProps> = ({
  src,
  alt,
  className = 'w-10 h-10',
  fallbackType,
}) => {
  const [hasError, setHasError] = useState(false);

  const effectiveSrc =
    src || (fallbackType === 'school' ? DEFAULT_SCHOOL_LOGO : DEFAULT_REGENCY_LOGO);

  if (hasError) {
    return (
      <div
        className={`${className} rounded-lg bg-school-100 text-school-900 flex items-center justify-center border border-school-900/15 shrink-0`}
        title={alt}
      >
        {fallbackType === 'school' ? (
          <Shield className="w-1/2 h-1/2" />
        ) : (
          <Landmark className="w-1/2 h-1/2" />
        )}
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${className} object-contain shrink-0`}
    />
  );
};
