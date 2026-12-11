import { useState } from 'react';
import { Compass } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}

export function MediaFrame({ src, alt, caption, className = '' }: MediaFrameProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-200 to-blue-50 text-slate-700 p-8 text-center ${className}`}
      >
        <Compass className="w-10 h-10 text-blue-700 mb-3" aria-hidden="true" />
        <p className="font-display font-semibold text-base text-slate-900 max-w-xs">
          {caption || alt}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
