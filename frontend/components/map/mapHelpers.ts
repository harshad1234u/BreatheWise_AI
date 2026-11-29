import { StationMapPoint } from '@/types/map';

export const POLLUTANTS = [
  { id: 'pm25', label: 'PM2.5', unit: 'µg/m³', fullName: 'Fine Particulates' },
  { id: 'pm10', label: 'PM10', unit: 'µg/m³', fullName: 'Coarse Particulates' },
  { id: 'no2', label: 'NO₂', unit: 'µg/m³', fullName: 'Nitrogen Dioxide' },
  { id: 'o3', label: 'O₃', unit: 'µg/m³', fullName: 'Ground Ozone' },
  { id: 'so2', label: 'SO₂', unit: 'µg/m³', fullName: 'Sulfur Dioxide' },
  { id: 'co', label: 'CO', unit: 'mg/m³', fullName: 'Carbon Monoxide' },
  { id: 'nh3', label: 'NH₃', unit: 'µg/m³', fullName: 'Ammonia' },
  { id: 'pb', label: 'Pb', unit: 'µg/m³', fullName: 'Lead' },
];

export function getStationDisplayCategory(station: StationMapPoint): string {
  if (station.measurement_type === 'provider_index') {
    return station.provider_index_category || 'Unavailable';
  }
  return station.sub_index_category;
}

export function getCategoryColor(category: string): string {
  switch (category) {
    case 'Good':
      return '#10B981';
    case 'Satisfactory':
      return '#84CC16';
    case 'Moderate':
      return '#F59E0B';
    case 'Unhealthy for Sensitive Groups':
    case 'Poor':
      return '#F97316';
    case 'Unhealthy':
    case 'Very Poor':
      return '#EF4444';
    case 'Very Unhealthy':
      return '#DC2626';
    case 'Hazardous':
    case 'Severe':
      return '#991B1B';
    default:
      return '#6B7280';
  }
}

export function getCategoryBadgeClass(category: string): string {
  switch (category) {
    case 'Good':
      return 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60';
    case 'Satisfactory':
      return 'bg-lime-950/80 text-lime-300 border-lime-700/60';
    case 'Moderate':
      return 'bg-amber-950/80 text-amber-300 border-amber-700/60';
    case 'Unhealthy for Sensitive Groups':
    case 'Poor':
      return 'bg-orange-950/80 text-orange-300 border-orange-700/60';
    case 'Unhealthy':
    case 'Very Poor':
    case 'Very Unhealthy':
      return 'bg-red-950/80 text-red-300 border-red-700/60';
    case 'Hazardous':
    case 'Severe':
      return 'bg-rose-950/90 text-rose-200 border-rose-800';
    default:
      return 'bg-gray-800 text-gray-400 border-gray-700';
  }
}

export function formatMeasurementLabel(station: StationMapPoint, unit: string): string {
  if (station.measurement_type === 'provider_index' && station.provider_index !== null) {
    return `WAQI Index: ${station.provider_index}`;
  }
  if (
    (station.measurement_type === 'raw_concentration' || station.measurement_type === 'model_estimate') &&
    station.concentration !== null
  ) {
    return `${station.concentration} ${unit}`;
  }
  return 'Unavailable';
}

export function getMeasurementTypeDescriptor(station: StationMapPoint): string {
  switch (station.measurement_type) {
    case 'provider_index':
      return 'Provider index — not raw concentration';
    case 'raw_concentration':
      return 'Raw station concentration';
    case 'cpcb_sub_index':
      return 'CPCB concentration sub-index';
    case 'model_estimate':
      return 'Atmospheric model estimate';
    default:
      return 'Unavailable';
  }
}

function appendPopupRow(parent: HTMLElement, label: string, value: string, mutedValue: boolean = false): void {
  const row = document.createElement('div');
  row.style.marginBottom = '2px';

  const strong = document.createElement('strong');
  strong.textContent = `${label}: `;
  row.appendChild(strong);

  const valSpan = document.createElement('span');
  if (mutedValue) {
    valSpan.style.color = '#9CA3AF';
  }
  valSpan.textContent = value;
  row.appendChild(valSpan);

  parent.appendChild(row);
}

/**
 * Constructs Leaflet station popup content strictly via safe DOM element & textContent
 * APIs so untrusted upstream station names, providers, or units can never inject HTML/XSS.
 */
export function buildStationPopupElement(station: StationMapPoint, unit: string): HTMLElement {
  const container = document.createElement('div');
  container.style.fontFamily = 'inherit';
  container.style.fontSize = '12px';
  container.style.color = '#F3F4F6';
  container.style.background = '#111827';
  container.style.padding = '6px';
  container.style.borderRadius = '6px';
  container.style.minWidth = '210px';

  const title = document.createElement('div');
  title.style.fontWeight = '700';
  title.style.marginBottom = '4px';
  title.style.color = '#60A5FA';
  title.textContent = station.station_name;
  container.appendChild(title);

  if (station.measurement_type === 'provider_index' && station.provider_index !== null) {
    appendPopupRow(container, 'WAQI Provider Index', String(station.provider_index));
    appendPopupRow(container, 'Raw Concentration', 'Not provided by source', true);
  } else if (station.concentration !== null) {
    appendPopupRow(container, 'Concentration', `${station.concentration} ${unit}`);
  } else {
    appendPopupRow(container, 'Measurement', 'Unavailable', true);
  }

  appendPopupRow(container, 'Type', getMeasurementTypeDescriptor(station));
  appendPopupRow(
    container,
    'CPCB Sub-Index',
    station.cpcb_sub_index !== null ? String(Math.round(station.cpcb_sub_index)) : 'Unavailable'
  );
  appendPopupRow(container, 'Provider', station.data_provider);

  if (station.unavailable_reason) {
    appendPopupRow(container, 'Note', station.unavailable_reason, true);
  }

  const obsDisplay = station.observed_at
    ? new Date(station.observed_at).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Missing timestamp';

  const obsRow = document.createElement('div');
  obsRow.style.fontSize = '11px';
  obsRow.style.color = '#9CA3AF';
  const obsStrong = document.createElement('strong');
  obsStrong.textContent = 'Observed: ';
  obsRow.appendChild(obsStrong);
  obsRow.appendChild(document.createTextNode(`${obsDisplay} (${station.freshness_status})`));
  container.appendChild(obsRow);

  return container;
}
