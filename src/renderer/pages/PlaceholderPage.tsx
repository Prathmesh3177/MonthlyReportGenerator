import React from 'react';

interface PlaceholderPageProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
}

export default function PlaceholderPage({ title, description, icon }: PlaceholderPageProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none">
      <div className="bg-[#242424] border border-[#333333] p-8 rounded-2xl max-w-md w-full shadow-lg space-y-4">
        {icon && (
          <div className="w-14 h-14 bg-[#1a1a1a] rounded-2xl flex items-center justify-center mx-auto text-[#6ee7b7] border border-[#333333]">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-xl font-bold text-[#f8fafc] mb-1">{title}</h1>
          <p className="text-xs text-[#94a3b8] leading-relaxed">{description}</p>
        </div>
        <div className="pt-2 text-[11px] font-mono text-[#6ee7b7] bg-[#6ee7b7]/10 p-2.5 rounded-lg border border-[#6ee7b7]/20">
          Module ready for next feature expansion
        </div>
      </div>
    </div>
  );
}
