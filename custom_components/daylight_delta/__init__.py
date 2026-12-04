"""Daylight Delta integration."""

from datetime import datetime
from pathlib import Path
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_CORE_CONFIG_UPDATE, Platform
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN, FRONTEND_URL
from .coordinator import DaylightDeltaCoordinator

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.SENSOR]
type DaylightDeltaConfigEntry = ConfigEntry[DaylightDeltaCoordinator]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the bundled dashboard cards once for this Home Assistant process."""
    frontend = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(FRONTEND_URL, str(frontend), False)]
    )
    return True


async def async_setup_entry(
    hass: HomeAssistant, entry: DaylightDeltaConfigEntry
) -> bool:
    """Set up the integration from its single config entry."""
    coordinator = DaylightDeltaCoordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    @callback
    def request_refresh(_now: datetime) -> None:
        hass.async_create_task(coordinator.async_refresh())

    def track_midnight() -> CALLBACK_TYPE:
        return async_track_time_change(
            hass, request_refresh, hour=0, minute=0, second=0
        )

    cancel_midnight = track_midnight()

    @callback
    def core_config_updated(_event: Event) -> None:
        nonlocal cancel_midnight
        cancel_midnight()
        cancel_midnight = track_midnight()
        hass.async_create_task(coordinator.async_refresh())

    @callback
    def cancel_timer() -> None:
        cancel_midnight()

    entry.async_on_unload(cancel_timer)
    entry.async_on_unload(
        hass.bus.async_listen(EVENT_CORE_CONFIG_UPDATE, core_config_updated)
    )
    return True


async def async_unload_entry(
    hass: HomeAssistant, entry: DaylightDeltaConfigEntry
) -> bool:
    """Unload the sensors and their registered listeners."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
