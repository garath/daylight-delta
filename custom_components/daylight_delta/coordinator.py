"""Coordinate the daily daylight calculations."""

from datetime import datetime
import logging
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import astronomy

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .calculations import DaylightData, calculate_daylight
from .const import DOMAIN, UPDATE_INTERVAL

_LOGGER = logging.getLogger(__name__)


class DaylightDeltaCoordinator(DataUpdateCoordinator[DaylightData]):
    """Calculate all entities together and refresh when their inputs change."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Set up the coordinator."""
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=UPDATE_INTERVAL,
            always_update=False,
        )
        self._last_inputs: tuple[object, ...] | None = None

    async def _async_update_data(self) -> DaylightData:
        """Read the current Home Assistant location and calculate today's values."""
        try:
            local_timezone = ZoneInfo(self.hass.config.time_zone)
            now: datetime = dt_util.utcnow()
            today = now.astimezone(local_timezone).date()
            latitude = float(self.hass.config.latitude)
            longitude = float(self.hass.config.longitude)
            elevation = float(self.hass.config.elevation)
            inputs = (today, latitude, longitude, elevation, self.hass.config.time_zone)
            if inputs == self._last_inputs and self.data is not None:
                return self.data
            data = await self.hass.async_add_executor_job(
                calculate_daylight,
                today,
                latitude,
                longitude,
                elevation,
                local_timezone,
            )
        except (astronomy.Error, TypeError, ValueError, ZoneInfoNotFoundError) as err:
            raise UpdateFailed(f"Unable to calculate daylight: {err}") from err
        self._last_inputs = inputs
        return data
