"""Calculate daylight within local civil days and astronomical solstices."""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone, tzinfo
from functools import lru_cache
import math

import astronomy

_UTC = timezone.utc
_SECONDS_PER_DAY = 86_400


@dataclass(frozen=True, slots=True)
class DaylightData:
    """A complete, consistent set of values for one local day."""

    date: date
    daylight_seconds: int
    yesterday_seconds: int
    winter_solstice_date: date
    winter_solstice_seconds: int
    next_solstice_date: date
    next_solstice_utc: datetime
    next_solstice_season: str

    @property
    def delta_seconds(self) -> int:
        """Return today's change from yesterday."""
        return self.daylight_seconds - self.yesterday_seconds

    @property
    def recovered_seconds(self) -> int:
        """Return the change from the local winter-solstice date."""
        return self.daylight_seconds - self.winter_solstice_seconds

    @property
    def days_until_solstice(self) -> int:
        """Return the number of local calendar days to the next solstice."""
        return (self.next_solstice_date - self.date).days


def _astronomy_time(instant: datetime) -> astronomy.Time:
    utc = instant.astimezone(_UTC)
    return astronomy.Time.Make(
        utc.year,
        utc.month,
        utc.day,
        utc.hour,
        utc.minute,
        utc.second + utc.microsecond / 1_000_000,
    )


def _utc_datetime(instant: astronomy.Time) -> datetime:
    # Astronomy Engine returns a naive datetime representing UTC.
    return instant.Utc().replace(tzinfo=_UTC)


@lru_cache(maxsize=6)
def _solstices(year: int) -> tuple[datetime, datetime]:
    seasons = astronomy.Seasons(year)
    return _utc_datetime(seasons.jun_solstice), _utc_datetime(seasons.dec_solstice)


def _is_sun_up(
    observer: astronomy.Observer, start: astronomy.Time
) -> bool:
    rise = astronomy.SearchRiseSet(
        astronomy.Body.Sun, observer, astronomy.Direction.Rise, start, -400
    )
    setting = astronomy.SearchRiseSet(
        astronomy.Body.Sun, observer, astronomy.Direction.Set, start, -400
    )
    if rise is None and setting is None:
        raise ValueError("Could not determine whether the Sun is above the horizon")
    if rise is None:
        return False
    if setting is None:
        return True
    return rise.ut > setting.ut


def daylight_seconds(
    day: date, observer: astronomy.Observer, local_timezone: tzinfo
) -> int:
    """Return seconds with the Sun visible during the local civil day."""
    start = datetime.combine(day, time.min, local_timezone).astimezone(_UTC)
    end = datetime.combine(
        day + timedelta(days=1), time.min, local_timezone
    ).astimezone(_UTC)
    span = (end - start).total_seconds()
    if span <= 0:
        raise ValueError(f"{day.isoformat()} is not a valid local civil day")

    start_time = _astronomy_time(start)
    end_time = _astronomy_time(end)
    events: list[tuple[datetime, astronomy.Direction]] = []
    for direction in (astronomy.Direction.Rise, astronomy.Direction.Set):
        cursor = start_time
        while cursor.ut < end_time.ut:
            event = astronomy.SearchRiseSet(
                astronomy.Body.Sun,
                observer,
                direction,
                cursor,
                end_time.ut - cursor.ut,
            )
            if event is None or event.ut >= end_time.ut:
                break
            events.append((_utc_datetime(event), direction))
            cursor = event.AddDays(1 / _SECONDS_PER_DAY)

    events.sort(key=lambda item: item[0])
    sun_up = (
        events[0][1] == astronomy.Direction.Set
        if events
        else _is_sun_up(observer, start_time)
    )
    previous = start
    total = 0.0
    for instant, direction in events:
        if not previous <= instant < end:
            raise ValueError("Solar events are outside the local day or out of order")
        if sun_up:
            total += (instant - previous).total_seconds()
        if sun_up == (direction == astronomy.Direction.Rise):
            raise ValueError("Solar rise and set events do not alternate")
        sun_up = direction == astronomy.Direction.Rise
        previous = instant
    if sun_up:
        total += (end - previous).total_seconds()
    if not 0 <= total <= span:
        raise ValueError("Calculated daylight is outside the local day")
    return round(total)


def calculate_daylight(
    today: date,
    latitude: float,
    longitude: float,
    elevation: float,
    local_timezone: tzinfo,
) -> DaylightData:
    """Calculate all sensor values using the same location and local date."""
    if not all(map(math.isfinite, (latitude, longitude, elevation))):
        raise ValueError("Location contains a non-finite value")
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise ValueError("Latitude or longitude is outside its valid range")

    observer = astronomy.Observer(latitude, longitude, elevation)
    solstices: list[tuple[date, datetime, str]] = []
    for year in range(today.year - 1, today.year + 2):
        june, december = _solstices(year)
        solstices.extend(
            (
                (june.astimezone(local_timezone).date(), june, "june"),
                (december.astimezone(local_timezone).date(), december, "december"),
            )
        )

    winter_month = "june" if latitude < 0 else "december"
    winter_day, _, _ = max(
        (event for event in solstices if event[2] == winter_month and event[0] <= today),
        key=lambda event: event[0],
    )
    next_day, next_instant, next_month = min(
        (event for event in solstices if event[0] >= today),
        key=lambda event: event[0],
    )
    return DaylightData(
        date=today,
        daylight_seconds=daylight_seconds(today, observer, local_timezone),
        yesterday_seconds=daylight_seconds(
            today - timedelta(days=1), observer, local_timezone
        ),
        winter_solstice_date=winter_day,
        winter_solstice_seconds=daylight_seconds(
            winter_day, observer, local_timezone
        ),
        next_solstice_date=next_day,
        next_solstice_utc=next_instant,
        next_solstice_season="winter" if next_month == winter_month else "summer",
    )
