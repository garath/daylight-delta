"""Generate the original sunrise icon used by the integration."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "custom_components" / "daylight_delta" / "brand"


def make_icon(size: int) -> Image.Image:
    """Render a transparent sunrise icon with antialiased edges."""
    scale = size * 4 / 256
    image = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    def point(x: int, y: int) -> tuple[int, int]:
        return round(x * scale), round(y * scale)

    gold = (239, 167, 47, 255)
    teal = (19, 112, 132, 255)
    draw.pieslice((*point(54, 65), *point(202, 213)), 180, 360, fill=gold)
    for start, end in (
        ((128, 0), (128, 30)),
        ((35, 40), (56, 61)),
        ((221, 40), (200, 61)),
        ((0, 110), (24, 110)),
        ((256, 110), (232, 110)),
    ):
        draw.line((*point(*start), *point(*end)), fill=gold, width=round(11 * scale))
    draw.rounded_rectangle(
        (*point(0, 145), *point(256, 158)), radius=round(6 * scale), fill=teal
    )
    draw.rounded_rectangle(
        (*point(27, 181), *point(229, 194)), radius=round(6 * scale), fill=teal
    )
    draw.rounded_rectangle(
        (*point(60, 218), *point(196, 231)), radius=round(6 * scale), fill=teal
    )
    return image.resize((size, size), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    BRAND.mkdir(parents=True, exist_ok=True)
    for filename, size in (("icon.png", 256), ("icon@2x.png", 512)):
        make_icon(size).save(BRAND / filename, optimize=True)
