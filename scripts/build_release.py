"""Build the integration ZIP consumed by HACS and the Marketplace."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = ROOT / "custom_components" / "daylight_delta"
FRONTEND = ROOT / "frontend"
FRONTEND_FILES = (
    "daylight-common.js",
    "daylight-messages.js",
    "daylight-delta-card.js",
    "daylight-encouragement-card.js",
)


def build_release(destination: Path) -> None:
    """Write component files and the canonical frontend into one archive."""
    for name in FRONTEND_FILES:
        if not (FRONTEND / name).is_file():
            raise FileNotFoundError(f"Missing frontend file: {name}")
    if not (COMPONENT / "manifest.json").is_file():
        raise FileNotFoundError("Missing integration manifest")

    destination.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(destination, "w", compression=ZIP_DEFLATED) as archive:
        for path in sorted(COMPONENT.rglob("*")):
            relative = path.relative_to(COMPONENT)
            if (
                path.is_file()
                and "__pycache__" not in relative.parts
                and relative.parts[0] != "frontend"
                and path.suffix not in {".pyc", ".pyo"}
            ):
                archive.write(path, relative.as_posix())
        for name in FRONTEND_FILES:
            archive.write(FRONTEND / name, f"frontend/{name}")


if __name__ == "__main__":
    build_release(ROOT / "dist" / "daylight_delta.zip")
