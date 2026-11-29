import React from 'react';
import { Layers } from 'lucide-react';
import { MapSummary } from '@/types/map';

interface MapLegendProps {
  isProviderIndexMode: boolean;
  isModelMode: boolean;
  measurementMode?: MapSummary['measurement_mode'];
}

const PROVIDER_LEGEND_ITEMS = [
  { colorClass: 'bg-emerald-500', label: 'Good (0–50)' },
  { colorClass: 'bg-amber-500', label: 'Moderate (51–100)' },
  { colorClass: 'bg-orange-500', label: 'USG (101–150)' },
  { colorClass: 'bg-red-500', label: 'Unhealthy (151–200)' },
  { colorClass: 'bg-red-600', label: 'Very Unhealthy (201+)' },
  { colorClass: 'bg-gray-500', label: 'Unavailable' },
];

const CPCB_LEGEND_ITEMS = [
  { colorClass: 'bg-emerald-500', label: 'Good (0–50)' },
  { colorClass: 'bg-lime-500', label: 'Satisfactory (51–100)' },
  { colorClass: 'bg-amber-500', label: 'Moderate (101–200)' },
  { colorClass: 'bg-orange-500', label: 'Poor (201–300)' },
  { colorClass: 'bg-red-500', label: 'Very Poor (301–400)' },
  { colorClass: 'bg-gray-500', label: 'Unavailable' },
];

export const MapLegend: React.FC<MapLegendProps> = ({
  isProviderIndexMode,
  isModelMode,
  measurementMode,
}) => {
  const title = isProviderIndexMode
    ? 'WAQI Provider Index'
    : isModelMode
    ? 'Atmospheric Model Estimate'
    : measurementMode === 'raw_concentration'
    ? 'Pollutant Concentration'
    : 'CPCB Sub-Index Scale';

  const items = isProviderIndexMode ? PROVIDER_LEGEND_ITEMS : CPCB_LEGEND_ITEMS;

  return (
    <div className="absolute bottom-3 right-3 z-10 bg-gray-900/90 backdrop-blur-md p-2.5 rounded-lg border border-gray-800 text-[11px] shadow-lg max-w-[245px]">
      <div className="font-semibold text-gray-300 mb-1.5 flex items-center gap-1.5">
        <Layers className="w-3.5 h-3.5 text-blue-400" />
        {title}
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${item.colorClass} shrink-0`} />
            <span className="text-gray-300">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
