import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  trend?: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'blue' | 'green' | 'amber';
  badge?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subValue,
  trend,
  icon,
  badge
}) => {
  return (
    <div className="bg-white/95 rounded-2xl border border-[#DCE4F7] p-5 flex flex-col justify-between shadow-xs shadow-indigo-950/5 transition-all hover:border-[#C7D2FE]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#475569] uppercase tracking-wider">{label}</span>
        {icon && (
          <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] border border-[#DCE4F7] flex items-center justify-center text-[#4F46E5]">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-bold text-[#1E1B4B] tracking-tight">{value}</span>
          {badge && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#EEF2FF] text-[#4F46E5] border border-[#C7D2FE]">
              {badge}
            </span>
          )}
        </div>
        {(subValue || trend) && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#475569]">
            {trend && <span className="font-semibold text-[#0D9488]">{trend}</span>}
            {subValue && <span>{subValue}</span>}
          </div>
        )}
      </div>
    </div>
  );
};
