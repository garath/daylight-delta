"""Test the actual archive HACS and the Marketplace install."""

from pathlib import Path
import struct
from zipfile import ZipFile

from scripts.build_release import COMPONENT, FRONTEND, FRONTEND_FILES, build_release


def test_release_contains_runtime_and_matching_frontend(tmp_path: Path) -> None:
    archive_path = tmp_path / "daylight_delta.zip"
    build_release(archive_path)
    with ZipFile(archive_path) as archive:
        names = set(archive.namelist())
        assert {"__init__.py", "manifest.json", "sensor.py", "translations/en.json"} <= names
        assert not any("__pycache__" in name or name.endswith(".pyc") for name in names)
        for name in FRONTEND_FILES:
            assert archive.read(f"frontend/{name}") == (FRONTEND / name).read_bytes()
            assert (COMPONENT / "frontend" / name).read_bytes() == (
                FRONTEND / name
            ).read_bytes()
        icon = archive.read("brand/icon.png")
        assert icon[:8] == b"\x89PNG\r\n\x1a\n"
        assert struct.unpack(">II", icon[16:24]) == (256, 256)
