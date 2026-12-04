"""Fixtures for testing the packaged integration in Home Assistant."""

from collections.abc import Generator
from pathlib import Path
import sys
from zipfile import ZipFile

import pytest

from scripts.build_release import build_release


@pytest.fixture(scope="session", autouse=True)
def packaged_integration(tmp_path_factory: pytest.TempPathFactory) -> Generator[Path]:
    """Put the actual release archive on the custom-components import path."""
    root = tmp_path_factory.mktemp("installed")
    archive_path = root / "daylight_delta.zip"
    build_release(archive_path)
    component = root / "custom_components" / "daylight_delta"
    component.mkdir(parents=True)
    with ZipFile(archive_path) as archive:
        archive.extractall(component)
    sys.path.insert(0, str(root))
    yield component
    sys.path.remove(str(root))


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Keep Home Assistant's writable configuration outside the repository."""
    return hass_tmp_config_dir
