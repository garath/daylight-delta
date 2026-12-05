"""Exercise the release archive through Home Assistant's integration lifecycle."""

from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from freezegun import freeze_time
import pytest
from homeassistant.config_entries import SOURCE_USER
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

try:
    from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed
except ModuleNotFoundError as err:
    if err.name != "pytest_homeassistant":
        raise
    from pytest_homeassistant_custom_component.common import (
        MockConfigEntry,
        async_fire_time_changed,
    )

pytestmark = pytest.mark.usefixtures("enable_custom_integrations")

ENTITY_IDS = (
    "sensor.daylight_delta",
    "sensor.daylight_duration",
    "sensor.net_daylight_recovered",
    "sensor.days_until_solstice",
)


async def setup_entry(hass: HomeAssistant) -> MockConfigEntry:
    """Set up the real integration against a temporary Home Assistant."""
    entry = MockConfigEntry(
        domain="daylight_delta",
        title="Daylight Delta",
        unique_id="daylight_delta",
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_config_flow_and_single_entry(hass: HomeAssistant) -> None:
    """The UI flow creates one entry and rejects a duplicate."""
    result = await hass.config_entries.flow.async_init(
        "daylight_delta", context={"source": SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Daylight Delta"
    await hass.async_block_till_done()

    duplicate = await hass.config_entries.flow.async_init(
        "daylight_delta", context={"source": SOURCE_USER}
    )
    assert duplicate["type"] is FlowResultType.ABORT
    assert duplicate["reason"] == "single_instance_allowed"


async def test_sensors_midnight_location_change_and_unload(hass: HomeAssistant) -> None:
    """Sensors follow the local day and location and unload cleanly."""
    with freeze_time("2026-12-02 07:55:00+00:00") as freezer:
        await hass.config.async_update(
            latitude=47.6062,
            longitude=-122.3321,
            elevation=0,
            time_zone="America/Los_Angeles",
            country="US",
        )
        entry = await setup_entry(hass)
        states = [hass.states.get(entity_id) for entity_id in ENTITY_IDS]
        assert all(state is not None for state in states)
        delta, duration, recovered, solstice = states
        assert delta.attributes["unit_of_measurement"] == "s"
        assert duration.attributes["unit_of_measurement"] == "s"
        assert recovered.attributes["unit_of_measurement"] == "s"
        assert solstice.attributes["unit_of_measurement"] == "d"
        assert duration.attributes["local_date"] == "2026-12-01"
        assert int(delta.state) == int(duration.state) - delta.attributes[
            "yesterday_duration_seconds"
        ]
        assert int(recovered.state) == int(duration.state) - recovered.attributes[
            "winter_solstice_duration_seconds"
        ]
        assert recovered.attributes["winter_solstice_date"] == "2025-12-21"
        assert solstice.attributes["solstice_date"] == "2026-12-21"
        assert solstice.attributes["season"] == "winter"

        midnight = datetime(2026, 12, 2, 8, 0, tzinfo=timezone.utc)
        freezer.move_to(midnight)
        async_fire_time_changed(hass, midnight)
        await hass.async_block_till_done()
        assert hass.states.get("sensor.daylight_duration").attributes[
            "local_date"
        ] == "2026-12-02"

        before_sydney_midnight = datetime(2026, 12, 2, 12, 55, tzinfo=timezone.utc)
        freezer.move_to(before_sydney_midnight)
        async_fire_time_changed(hass, before_sydney_midnight)
        await hass.async_block_till_done()
        await hass.config.async_update(
            latitude=-33.8688,
            longitude=151.2093,
            time_zone="Australia/Sydney",
            country="AU",
        )
        await hass.async_block_till_done()
        recovered = hass.states.get("sensor.net_daylight_recovered")
        solstice = hass.states.get("sensor.days_until_solstice")
        assert recovered.attributes["winter_solstice_date"] == "2026-06-21"
        assert solstice.attributes["season"] == "summer"
        assert solstice.attributes["solstice_date"] == "2026-12-22"

        sydney_midnight = datetime(2026, 12, 2, 13, 0, tzinfo=timezone.utc)
        freezer.move_to(sydney_midnight)
        async_fire_time_changed(hass, sydney_midnight)
        await hass.async_block_till_done()
        assert hass.states.get("sensor.daylight_duration").attributes[
            "local_date"
        ] == "2026-12-03"

        assert await hass.config_entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
        states_after_unload = [hass.states.get(entity_id) for entity_id in ENTITY_IDS]
        assert all(
            state is None or state.state == STATE_UNAVAILABLE
            for state in states_after_unload
        )
        await hass.config.async_update(latitude=0)
        await hass.async_block_till_done()
        assert all(
            (state := hass.states.get(entity_id)) is None
            or state.state == STATE_UNAVAILABLE
            for entity_id in ENTITY_IDS
        )


async def test_calculation_failure_marks_sensors_unavailable_and_recovers(
    hass: HomeAssistant,
) -> None:
    """Do not present stale values as successful after a calculation fails."""
    await setup_entry(hass)
    with patch(
        "custom_components.daylight_delta.coordinator.calculate_daylight",
        side_effect=ValueError("test calculation failure"),
    ):
        await hass.config.async_update(latitude=20)
        await hass.async_block_till_done()
        assert all(
            hass.states.get(entity_id).state == STATE_UNAVAILABLE
            for entity_id in ENTITY_IDS
        )

    await hass.config.async_update(latitude=21)
    await hass.async_block_till_done()
    assert all(
        hass.states.get(entity_id).state != STATE_UNAVAILABLE
        for entity_id in ENTITY_IDS
    )


async def test_frontend_resources_are_served(
    hass: HomeAssistant, hass_client_no_auth, packaged_integration: Path
) -> None:
    """All release resources, including the shared module, are reachable."""
    await setup_entry(hass)
    client = await hass_client_no_auth()
    for filename in (
        "daylight-common.js",
        "daylight-messages.js",
        "daylight-delta-card.js",
        "daylight-encouragement-card.js",
    ):
        response = await client.get(f"/daylight_delta/{filename}")
        assert response.status == 200
        assert await response.read() == (
            packaged_integration / "frontend" / filename
        ).read_bytes()
