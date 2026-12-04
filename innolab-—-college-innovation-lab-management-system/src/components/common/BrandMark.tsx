import React from 'react';
import { FlaskConical } from 'lucide-react';

interface BrandMarkProps {
  subtitle?: string;
  size?: 'sm' | 'md';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ subtitle, size = 'md' }) => {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div
        className={`${
          size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-lg'
        } bg-[#0B162C] text-white flex items-center justify-center shrink-0`}
      >
        <FlaskConical className={size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5'} />
      </div>
      <div className="leading-tight">
        <span className="block text-[15px] font-bold tracking-tight text-[#0B162C] whitespace-nowrap">
          InnoLab
        </span>
        {subtitle && (
          <span className="block text-[11px] font-medium text-slate-500 whitespace-nowrap">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
