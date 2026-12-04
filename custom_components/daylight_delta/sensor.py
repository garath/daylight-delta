"""Sensors for Daylight Delta."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
)
from homeassistant.const import UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from . import DaylightDeltaConfigEntry
from .calculations import DaylightData
from .coordinator import DaylightDeltaCoordinator


@dataclass(frozen=True, kw_only=True)
class DaylightSensorDescription(SensorEntityDescription):
    """Describe a sensor and its value in the coordinator data."""

    value_fn: Callable[[DaylightData], int]


SENSORS: tuple[DaylightSensorDescription, ...] = (
    DaylightSensorDescription(
        key="daylight_delta",
        translation_key="daylight_delta",
        icon="mdi:weather-sunset-up",
        device_class=SensorDeviceClass.DURATION,
        native_unit_of_measurement=UnitOfTime.SECONDS,
        suggested_unit_of_measurement=UnitOfTime.SECONDS,
        suggested_display_precision=0,
        value_fn=lambda data: data.delta_seconds,
    ),
    DaylightSensorDescription(
        key="daylight_duration",
        translation_key="daylight_duration",
        icon="mdi:white-balance-sunny",
        device_class=SensorDeviceClass.DURATION,
        native_unit_of_measurement=UnitOfTime.SECONDS,
        suggested_unit_of_measurement=UnitOfTime.SECONDS,
        suggested_display_precision=0,
        value_fn=lambda data: data.daylight_seconds,
    ),
    DaylightSensorDescription(
        key="net_daylight_recovered",
        translation_key="net_daylight_recovered",
        icon="mdi:weather-sunset",
        device_class=SensorDeviceClass.DURATION,
        native_unit_of_measurement=UnitOfTime.SECONDS,
        suggested_unit_of_measurement=UnitOfTime.SECONDS,
        suggested_display_precision=0,
        value_fn=lambda data: data.recovered_seconds,
    ),
    DaylightSensorDescription(
        key="days_until_solstice",
        translation_key="days_until_solstice",
        icon="mdi:calendar-clock",
        device_class=SensorDeviceClass.DURATION,
        native_unit_of_measurement=UnitOfTime.DAYS,
        suggested_unit_of_measurement=UnitOfTime.DAYS,
        suggested_display_precision=0,
        value_fn=lambda data: data.days_until_solstice,
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: DaylightDeltaConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Create the four sensors."""
    async_add_entities(
        DaylightSensor(entry.runtime_data, entry.entry_id, description)
        for description in SENSORS
    )


class DaylightSensor(CoordinatorEntity[DaylightDeltaCoordinator], SensorEntity):
    """A sensor backed by one shared daily calculation."""

    _attr_has_entity_name = True
    entity_description: DaylightSensorDescription

    def __init__(
        self,
        coordinator: DaylightDeltaCoordinator,
        entry_id: str,
        description: DaylightSensorDescription,
    ) -> None:
        """Initialize a stable, individually configurable sensor."""
        super().__init__(coordinator)
        self.entity_description = description
        self._attr_unique_id = f"{entry_id}_{description.key}"
        self._attr_suggested_object_id = description.key

    @property
    def native_value(self) -> int:
        """Return this sensor's value in its native unit."""
        return self.entity_description.value_fn(self.coordinator.data)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Expose the dates and reference values behind the calculation."""
        data = self.coordinator.data
        if self.entity_description.key == "daylight_delta":
            return {
                "local_date": data.date.isoformat(),
                "yesterday_duration_seconds": data.yesterday_seconds,
            }
        if self.entity_description.key == "net_daylight_recovered":
            return {
                "winter_solstice_date": data.winter_solstice_date.isoformat(),
                "winter_solstice_duration_seconds": data.winter_solstice_seconds,
            }
        if self.entity_description.key == "days_until_solstice":
            return {
                "solstice_date": data.next_solstice_date.isoformat(),
                "solstice_time_utc": data.next_solstice_utc.isoformat(),
                "season": data.next_solstice_season,
            }
        return {"local_date": data.date.isoformat()}
