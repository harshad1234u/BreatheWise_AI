import React from 'react';
import { MapPin } from 'lucide-react';
import { StationMapPoint } from '@/types/map';
import {
  getCategoryBadgeClass,
  getMeasurementTypeDescriptor,
  getStationDisplayCategory,
} from '@/components/map/mapHelpers';

interface StationDetailsCardProps {
  station: StationMapPoint;
  selectedPollutant: string;
  unit?: string;
}

export const StationDetailsCard: React.FC<StationDetailsCardProps> = ({
  station,
  selectedPollutant,
  unit,
}) => {
  const displayCategory = getStationDisplayCategory(station);

  return (
    <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
          <h3 className="text-sm font-bold text-white">{station.station_name}</h3>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getCategoryBadgeClass(
              displayCategory
            )}`}
          >
            {displayCategory}
          </span>
        </div>
        <div className="text-xs text-gray-400 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            Coordinates: {station.latitude.toFixed(4)}, {station.longitude.toFixed(4)}
          </span>
          <span>•</span>
          <span>Provider: {station.data_provider}</span>
          <span>•</span>
          <span>Type: {getMeasurementTypeDescriptor(station)}</span>
          <span>•</span>
          <span
            className={
              station.freshness_status === 'live'
                ? 'text-emerald-400 font-semibold'
                : station.freshness_status === 'stale'
                ? 'text-amber-400 font-semibold'
                : 'text-rose-400 font-semibold'
            }
          >
            Freshness: {station.freshness_status.toUpperCase()}
            {station.observed_at
              ? ` (${new Date(station.observed_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })})`
              : ' (Missing timestamp)'}
          </span>
        </div>
        {station.unavailable_reason && (
          <p className="text-[11px] text-gray-400 italic">{station.unavailable_reason}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t lg:border-t-0 lg:border-l border-gray-800 pt-3 lg:pt-0 lg:pl-5 shrink-0">
        <div className="text-right">
          <div className="text-[10px] uppercase font-semibold text-gray-400">
            {station.measurement_type === 'provider_index'
              ? `WAQI INDEX — ${selectedPollutant.toUpperCase()}`
              : `${selectedPollutant.toUpperCase()} CONCENTRATION`}
          </div>
          <div className="text-lg font-bold text-white">
            {station.measurement_type === 'provider_index' && station.provider_index !== null ? (
              <>
                {station.provider_index}{' '}
                <span className="text-xs font-normal text-indigo-300">US-EPA AQI</span>
              </>
            ) : station.concentration !== null ? (
              <>
                {station.concentration}{' '}
                <span className="text-xs font-normal text-gray-400">{unit}</span>
              </>
            ) : (
              <span className="text-sm font-medium text-gray-400">No measurement available</span>
            )}
          </div>
          {station.measurement_type === 'provider_index' && (
            <div className="text-[10px] text-gray-400">Raw concentration — Not provided</div>
          )}
        </div>

        <div className="text-right border-l border-gray-800 pl-4">
          <div className="text-[10px] uppercase font-semibold text-gray-400">CPCB Sub-Index</div>
          <div className="text-lg font-bold text-blue-400">
            {station.cpcb_sub_index !== null ? (
              Math.round(station.cpcb_sub_index)
            ) : (
              <span className="text-xs font-medium text-gray-400">Unavailable</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
