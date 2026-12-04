"""Constants for the Daylight Delta integration."""

from datetime import timedelta
from typing import Final

DOMAIN: Final = "daylight_delta"
NAME: Final = "Daylight Delta"
UPDATE_INTERVAL: Final = timedelta(hours=1)
FRONTEND_URL: Final = "/daylight_delta"
