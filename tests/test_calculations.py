"""Test real-world and edge-case daylight calculations."""

from datetime import date, datetime, timedelta, timezone
from importlib import import_module
from zoneinfo import ZoneInfo

import astronomy
import pytest


@pytest.fixture(scope="module")
def calculations(packaged_integration):
    """Import the same code that a release installs."""
    return import_module("custom_components.daylight_delta.calculations")


@pytest.mark.parametrize(
    ("latitude", "longitude", "zone", "day", "minimum", "maximum"),
    [
        (47.6062, -122.3321, "America/Los_Angeles", date(2026, 12, 2), 31_200, 31_400),
        (-33.8688, 151.2093, "Australia/Sydney", date(2026, 12, 2), 51_200, 51_400),
        (69.6492, 18.9553, "Europe/Oslo", date(2026, 12, 21), 0, 0),
        (78.2232, 15.6469, "Arctic/Longyearbyen", date(2026, 6, 21), 86_400, 86_400),
    ],
)
def test_daylight_across_locations(
    calculations, latitude, longitude, zone, day, minimum, maximum
):
    """Calculate ordinary, polar-night, and midnight-sun days."""
    observer = astronomy.Observer(latitude, longitude, 0)
    actual = calculations.daylight_seconds(day, observer, ZoneInfo(zone))
    assert minimum <= actual <= maximum


def test_polar_transition_with_only_one_event(calculations):
    """Count daylight that starts mid-day and continues through midnight."""
    observer = astronomy.Observer(78.2232, 15.6469, 0)
    actual = calculations.daylight_seconds(
        date(2026, 4, 17), observer, ZoneInfo("Arctic/Longyearbyen")
    )
    assert 21 * 3600 < actual < 22 * 3600


@pytest.mark.parametrize(
    ("day", "hours"),
    [(date(2026, 3, 8), 23), (date(2026, 11, 1), 25)],
)
def test_dst_civil_day_with_continuous_daylight(calculations, day, hours):
    """Count elapsed, not wall-clock, hours when the time-zone offset changes."""
    observer = astronomy.Observer(-90, 0, 0)
    assert calculations.daylight_seconds(
        day, observer, ZoneInfo("America/New_York")
    ) == hours * 3600


@pytest.mark.parametrize(
    ("latitude", "longitude", "zone", "winter", "season", "next_date"),
    [
        (47.6062, -122.3321, "America/Los_Angeles", date(2025, 12, 21), "winter", date(2026, 12, 21)),
        (-33.8688, 151.2093, "Australia/Sydney", date(2026, 6, 21), "summer", date(2026, 12, 22)),
    ],
)
def test_solstices_use_local_date_and_hemisphere(
    calculations, latitude, longitude, zone, winter, season, next_date
):
    """Use the local winter reference and the next local solstice date."""
    data = calculations.calculate_daylight(
        date(2026, 12, 2), latitude, longitude, 0, ZoneInfo(zone)
    )
    assert data.winter_solstice_date == winter
    assert data.next_solstice_date == next_date
    assert data.next_solstice_season == season
    assert data.delta_seconds == data.daylight_seconds - data.yesterday_seconds
    assert data.recovered_seconds == data.daylight_seconds - data.winter_solstice_seconds
    assert abs(
        data.next_solstice_utc - datetime(2026, 12, 21, 20, 50, tzinfo=timezone.utc)
    ) < timedelta(minutes=2)


def test_solstice_day_stays_zero_until_next_local_date(calculations):
    """Keep today's solstice at zero even after the exact event has passed."""
    zone = ZoneInfo("America/Los_Angeles")
    on_day = calculations.calculate_daylight(date(2026, 12, 21), 47, -122, 0, zone)
    next_day = calculations.calculate_daylight(date(2026, 12, 22), 47, -122, 0, zone)
    assert on_day.days_until_solstice == 0
    assert on_day.recovered_seconds == 0
    assert next_day.winter_solstice_date == on_day.date
    assert next_day.next_solstice_season == "summer"
    assert next_day.days_until_solstice > 180


@pytest.mark.parametrize("latitude", [float("nan"), 91, -91])
def test_invalid_location_is_not_reported_as_daylight(calculations, latitude):
    """Reject invalid configuration rather than inventing a value."""
    with pytest.raises(ValueError):
        calculations.calculate_daylight(date(2026, 1, 1), latitude, 0, 0, timezone.utc)
