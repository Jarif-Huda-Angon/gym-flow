import { useState } from 'react';
import { Dumbbell } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-900 text-slate-300 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Dumbbell className="w-7 h-7 text-emerald-400 mb-2" aria-hidden="true" />
        {fallbackLabel && (
          <span className="text-xs font-medium tracking-wide text-slate-300 px-4 text-center">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
