import React from 'react';
import { useApp } from '../../context/AppContext';

export const OFFICIAL_BRAND_LOGO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-12_at_5.33.42_PM_f2482755.jpeg';

interface MetallicLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  collapsed?: boolean;
}

export const MetallicLogo: React.FC<MetallicLogoProps> = ({
  size = 'md',
  showSubtitle = true,
  collapsed = false,
}) => {
  const { language } = useApp();
  const isRtl = language === 'ar';

  const imgClasses = {
    sm: 'w-11 h-11 rounded-full object-cover shadow-md border border-neutral-700/50 shrink-0',
    md: 'w-11 h-11 rounded-full object-cover shadow-md border border-neutral-700/50 shrink-0',
    lg: 'w-20 h-20 rounded-full object-cover shadow-lg border-2 border-neutral-600/40 shrink-0',
    xl: 'w-28 h-28 mx-auto rounded-full object-cover shadow-xl border-2 border-neutral-600/40',
  }[size];

  const titleSize = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
    xl: 'text-3xl',
  }[size];

  return (
    <div className="flex items-center gap-2.5 select-none min-w-0">
      <img
        src={OFFICIAL_BRAND_LOGO_URL}
        alt={isRtl ? 'شعار منصة بنيان الرسمي' : 'AL BUNYAN Official Logo'}
        className={imgClasses}
        loading="eager"
        decoding="async"
      />

      {!collapsed && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-bold bunyan-wordmark text-slate-900 dark:text-white leading-none ${titleSize} whitespace-nowrap`}
            >
              {isRtl ? 'بُنيان' : 'AL BUNYAN'}
            </span>
          </div>
          {showSubtitle && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
              {isRtl ? 'منظومة الهندسة والمقاولات' : 'Engineering & Contracting'}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
