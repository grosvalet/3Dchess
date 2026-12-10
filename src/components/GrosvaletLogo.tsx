import { useState } from 'react';

interface GrosvaletLogoProps {
  compact?: boolean;
}

const GROSVALET_ICON_SRC = '/assets/aistudio/Mini_icone_G_05162651.JPG';

export function GrosvaletLogo({ compact = false }: GrosvaletLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <a
      href="https://grosvalet.com"
      target="_blank"
      rel="noopener noreferrer"
      title="grosvalet.com"
      aria-label="3Dchess — grosvalet.com"
      className="group inline-flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d9b366]"
    >
      <span
        className={`relative flex items-center justify-center overflow-hidden rounded-lg border border-[#d9b366]/55 bg-[#151b26] shadow-sm transition-transform duration-150 group-hover:scale-105 shrink-0 ${
          compact ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9'
        }`}
      >
        {!imgFailed ? (
          <img
            src={GROSVALET_ICON_SRC}
            alt="grosvalet.com"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-display text-sm font-bold text-[#e5c57f]">G</span>
        )}
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[13px] sm:text-base font-bold tracking-wide text-[#f4eee2] group-hover:text-[#f2d695] transition-colors">
          3Dchess
        </span>
        {!compact && (
          <span className="text-[10px] sm:text-[11px] font-medium tracking-wider text-[#d9b366]/90 group-hover:text-[#e8c67e] transition-colors">
            grosvalet.com
          </span>
        )}
      </span>
    </a>
  );
}
