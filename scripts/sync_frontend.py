"""Synchronize dashboard source into the installable integration directory."""

from shutil import copyfile

from scripts.build_release import COMPONENT, FRONTEND, FRONTEND_FILES


def main() -> None:
    """Keep the installable copy in sync with the top-level source."""
    destination = COMPONENT / "frontend"
    destination.mkdir(parents=True, exist_ok=True)
    for name in FRONTEND_FILES:
        copyfile(FRONTEND / name, destination / name)


if __name__ == "__main__":
    main()
