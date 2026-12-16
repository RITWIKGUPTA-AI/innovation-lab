import React from 'react';
import { FlaskConical } from 'lucide-react';

interface BrandMarkProps {
  subtitle?: string;
  size?: 'sm' | 'md';
  tone?: 'dark' | 'light';
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  subtitle,
  size = 'md',
  tone = 'dark',
}) => {
  const isLight = tone === 'light';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <div
        className={`${
          size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-lg'
        } ${
          isLight ? 'bg-white text-[#091426]' : 'bg-[#091426] text-white'
        } flex items-center justify-center shrink-0`}
      >
        <FlaskConical className={size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5'} />
      </div>
      <div className="leading-tight">
        <span
          className={`block text-[15px] font-bold tracking-tight whitespace-nowrap ${
            isLight ? 'text-white' : 'text-[#091426]'
          }`}
        >
          InnoLab
        </span>
        {subtitle && (
          <span
            className={`block text-[11px] font-medium whitespace-nowrap ${
              isLight ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
