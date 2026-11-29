from contextlib import ExitStack
from datetime import datetime, timezone
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.air_quality.freshness import evaluate_observation_freshness as _real_evaluate_freshness
from app.services.air_quality.waqi_provider import WAQIProvider
from app.services.air_quality.map_service import MapService

FIXED_NOW_UTC = datetime(2026, 11, 26, 13, 0, 0, tzinfo=timezone.utc)
FIXED_OBS_ISO = "2026-11-26T18:00:00+05:30"  # 12:30 UTC (30m before FIXED_NOW_UTC)


def _freeze_freshness_clock():
    """Patches freshness evaluation in WAQIProvider and MapService to inject FIXED_NOW_UTC."""
    def _eval_with_fixed_now(time_iso, **kwargs):
        kwargs["now_utc"] = FIXED_NOW_UTC
        return _real_evaluate_freshness(time_iso, **kwargs)

    stack = ExitStack()
    stack.enter_context(
        patch("app.services.air_quality.waqi_provider.evaluate_observation_freshness", side_effect=_eval_with_fixed_now)
    )
    stack.enter_context(
        patch("app.services.air_quality.map_service.evaluate_observation_freshness", side_effect=_eval_with_fixed_now)
    )
    return stack


SAMPLE_WAQI_RESPONSE = {
    "status": "ok",
    "data": {
        "aqi": 96,
        "dominentpol": "pm25",
        "city": {
            "name": "Major Dhyan Chand National Stadium, Delhi, Delhi, India",
            "geo": [28.611281, 77.237738],
        },
        "iaqi": {
            "pm25": {"v": 96},
            "pm10": {"v": 65},
            "no2": {"v": 15.2},
            "so2": {"v": 1.3},
            "co": {"v": 10.9},
            "o3": {"v": 13.8},
            "t": {"v": 27.1},
        },
        "time": {"iso": FIXED_OBS_ISO},
        "attributions": [
            {"name": "Delhi Pollution Control Commitee (Government of NCT of Delhi)"},
            {"name": "CPCB"},
        ],
    },
}


@pytest.mark.asyncio
async def test_waqi_provider_does_not_label_iaqi_as_micrograms_or_run_cpcb_breakpoints():
    """
    WAQI `/feed/` returns US-EPA AQI sub-indices in `iaqi`.
    Ensure WAQIProvider:
    1. Never labels iaqi values as µg/m³ or mg/m³.
    2. Never computes CPCB concentration sub-indices on WAQI iaqi numbers.
    3. Preserves provider_index provenance and honest disclosure.
    """
    provider = WAQIProvider(api_token="test_token")
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = SAMPLE_WAQI_RESPONSE

    with patch("app.services.air_quality.waqi_provider.httpx.AsyncClient") as mock_client_cls, \
         _freeze_freshness_clock():
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_resp
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        obs = await provider.get_air_quality("Delhi NCR", 28.6139, 77.2090)

    assert obs is not None
    assert obs.source_type == "ground_station"
    assert obs.index_type == "provider_index"
    assert obs.index_value == 96
    assert "US-EPA" in obs.methodology_disclosure
    assert "omitted" in obs.methodology_disclosure.lower()

    # Every present iaqi field must NOT claim µg/m³ or mg/m³ and must NOT have CPCB sub_index populated
    for field in [obs.pm25, obs.pm10, obs.no2, obs.so2, obs.co, obs.o3]:
        assert field is not None
        assert field.unit == "US-EPA Sub-Index"
        assert "µg/m³" not in field.unit
        assert "mg/m³" not in field.unit
        assert field.sub_index is None

    # Unreported parameters stay None
    assert obs.nh3 is None
    assert obs.pb is None


@pytest.mark.asyncio
async def test_waqi_provider_handles_non_numeric_aqi_gracefully():
    """Ensure WAQI `aqi: '-'` results in unavailable index rather than crashing or fabricating."""
    provider = WAQIProvider(api_token="test_token")
    payload = {
        "status": "ok",
        "data": {
            "aqi": "-",
            "city": {"name": "Offline Sensor Station"},
            "iaqi": {},
            "time": {"iso": FIXED_OBS_ISO},
        },
    }
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = payload

    with patch("app.services.air_quality.waqi_provider.httpx.AsyncClient") as mock_client_cls, \
         _freeze_freshness_clock():
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_resp
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        obs = await provider.get_air_quality("Delhi NCR", 28.6139, 77.2090)

    assert obs is not None
    assert obs.index_value is None
    assert obs.index_type == "unavailable"
    assert obs.index_category == "Unavailable"


@pytest.mark.asyncio
async def test_map_service_does_not_pass_waqi_iaqi_to_cpcb_breakpoints():
    """
    Verify MapService never treats WAQI `iaqi` sub-indices as raw µg/m³ concentrations
    and never passes them through calculate_sub_index().
    """
    service = MapService()
    service.waqi_token = "test_token"

    bounds_resp = MagicMock()
    bounds_resp.status_code = 200
    bounds_resp.json.return_value = {
        "status": "ok",
        "data": [{"uid": 1234, "lat": 28.61, "lon": 77.23, "station": {"name": "Test Station"}}],
    }

    feed_resp = MagicMock()
    feed_resp.status_code = 200
    feed_resp.json.return_value = SAMPLE_WAQI_RESPONSE

    with patch("app.services.air_quality.map_service.httpx.AsyncClient") as mock_client_cls, \
         patch("app.services.air_quality.map_service.calculate_sub_index") as mock_calc, \
         _freeze_freshness_clock():
        mock_client = AsyncMock()
        mock_client.get.side_effect = [bounds_resp, feed_resp]
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        result = await service.get_city_pollutant_map("delhi", "pm25")

    # CPCB concentration breakpoint calculator MUST NOT be called on WAQI iaqi data
    mock_calc.assert_not_called()
    assert result.summary.total_stations == 1
    assert result.summary.reporting_stations == 1
    assert result.summary.measurement_mode == "provider_index"
    assert result.summary.avg_provider_index == 96.0
    assert result.summary.avg_concentration is None
    assert result.stations[0].measurement_type == "provider_index"
    assert result.stations[0].provider_index == 96.0
    assert result.stations[0].concentration is None
    assert result.stations[0].cpcb_sub_index is None
    assert result.stations[0].sub_index_category == "Unavailable"
    assert "US-EPA AQI sub-indices" in result.summary.data_provenance_note


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "aqi_val,expected_us_epa,forbidden_cat,expected_exertion",
    [
        (50, "Good", None, "unrestricted"),
        (100, "Moderate", None, "unrestricted"),
        (150, "Unhealthy for Sensitive Groups", None, "moderate_with_breaks"),
        (190, "Unhealthy", "Moderate", "light_only"),
        (200, "Unhealthy", "Moderate", "light_only"),
        (201, "Very Unhealthy", "Moderate", "avoid_strenuous"),
        (301, "Hazardous", "Very Poor", "avoid_all"),
    ],
)
async def test_waqi_us_epa_aqi_severity_distinction_and_safety(
    aqi_val, expected_us_epa, forbidden_cat, expected_exertion
):
    """
    F-03: WAQI overall `aqi` is US-EPA scale, not CPCB NAQI.
    US-EPA AQI 190/200 (Unhealthy) must NEVER be classified as CPCB 'Moderate',
    and SafetyEngine must enforce protective constraints without converting to µg/m³.
    """
    from app.services.safety_engine import safety_engine
    from app.schemas.plan import HouseholdProfile

    provider = WAQIProvider(api_token="test_token")
    payload = {
        "status": "ok",
        "data": {
            "aqi": aqi_val,
            "city": {"name": "Guwahati Railway Colony"},
            "iaqi": {"pm25": {"v": aqi_val}},
            "time": {"iso": FIXED_OBS_ISO},
        },
    }
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = payload

    with patch("app.services.air_quality.waqi_provider.httpx.AsyncClient") as mock_client_cls, \
         _freeze_freshness_clock():
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_resp
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        obs = await provider.get_air_quality("Guwahati", 26.18, 91.78)

    assert obs is not None
    assert obs.index_type == "provider_index"
    assert obs.provider_index_category == expected_us_epa
    if forbidden_cat:
        assert obs.index_category != forbidden_cat
    # Raw iaqi invariant still intact
    assert obs.pm25 is not None
    assert obs.pm25.unit == "US-EPA Sub-Index"
    assert obs.pm25.sub_index is None

    guidance = safety_engine.evaluate(obs, HouseholdProfile(city="guwahati", persona="general"))
    assert guidance.constraints.outdoor_exertion_level == expected_exertion
