# Daylight Delta

> Hey.
>
> 🌅 Tiny victories count 🎉
>
> You've picked up another 1m 30s of daylight today.
>
> Have a great day.
>
> Remember, you are awesome.
>
> Don't let the bastards grind you down!

Daylight Delta is a local Home Assistant integration and two dashboard cards.
It calculates the length of daylight for your configured location, how it has
changed, and when the next solstice falls. The encouragement card changes its
daily note with the seasons, celebrating solstices and keeping encouragement
upbeat even when daylight is decreasing. It does not claim every day is brighter.

## Entities and definitions

The suggested entity IDs below can differ if those IDs are already in use or
you rename them.

| Entity | Native unit | Meaning |
| --- | --- | --- |
| `sensor.daylight_delta` | seconds | Today's daylight duration minus yesterday's. Positive means a longer day. Attributes include `local_date` and `yesterday_duration_seconds`. |
| `sensor.daylight_duration` | seconds | Total elapsed time with the Sun above the horizon during today's local civil day. Attribute: `local_date`. |
| `sensor.net_daylight_recovered` | seconds | Today's daylight duration minus the duration on the most recent local winter-solstice date. Attributes: `winter_solstice_date` and `winter_solstice_duration_seconds`. The value can be negative. |
| `sensor.days_until_solstice` | days | Local calendar days until the next summer or winter solstice. Attributes: `solstice_date`, `solstice_time_utc`, and local-hemisphere `season`. |

Today and yesterday are determined in Home Assistant's configured time zone.
The winter baseline switches on the local calendar date of the winter
solstice; the countdown stays at zero for that entire date, even after the
instant of the solstice. In the northern hemisphere December is winter and
June is summer; in the southern hemisphere the seasons are reversed. At
latitude zero the northern convention is used.

The calculations include sunrise, sunset, polar day and polar night. They use
the apparent upper edge of the Sun with a standard atmospheric-refraction
correction, not twilight. Terrain, obstructions, cloud cover and actual
brightness are not modeled. A daylight duration is rounded to the nearest
whole second. It is measured over the **local civil day**, so continuous
daylight on a daylight-saving transition can be 23 or 25 hours, rather than
24. Solstices use the astronomy library's calculated UTC instants converted
to the configured time zone.

## Architecture and design

The UI config flow creates a single entry and uses Home Assistant's latitude,
longitude, elevation, and time zone; there is no separate location to maintain.
A shared coordinator calculates all four sensors together in a worker thread.
It refreshes at local midnight and after core configuration changes, with an
hourly fallback. Unchanged calculation inputs are cached. Calculations use the
pure-Python `astronomy-engine` package, avoiding a network service and handling
sunrise/sunset transitions at high latitudes. Home Assistant installs that
dependency when the integration is first set up, which can require network
access.

The integration serves the dashboard modules locally from `/daylight_delta/`.
The cards consume normal sensor states and do not call an external API.
Dashboard resources are registered separately because this is an integration
repository, not a standalone dashboard-plugin repository.

## Requirements

- Home Assistant **2026.10.4 or newer**.
- Correct location and time zone in **Settings > System > General**.
- A dashboard that permits custom JavaScript resources.

Home Assistant 2026.11 and later use the built-in Marketplace instead of the
HACS custom integration. HACS is the installation route for supported older
Home Assistant versions. Both paths below require a published repository.

<!-- ha-marketplace:exclude-start -->
## Install

### Marketplace or HACS

1. Publish this project to a public GitHub repository.
2. In the Marketplace (Home Assistant 2026.11+) or HACS (Home Assistant
   2026.10.4 or newer within the 2026.10 series), add that repository as a
   custom **Integration** repository, then install it. Without a GitHub
   release, the latest commit on `main` is installed; when releases exist,
   select `main` in the version picker to keep tracking the branch. Catalog
   listing is not required for a custom repository.
3. If prompted, restart Home Assistant. Updates of an already-loaded
   integration require a restart.
4. Open **Settings > Devices & services > Add integration**, search for
   **Daylight Delta**, and confirm the location-based setup.
5. Register the two dashboard resources as described below, then reload the
   dashboard in the browser.

### Manual installation

Extract the *release asset* `daylight_delta.zip` into
`/config/custom_components/daylight_delta/` so `manifest.json` is directly in
that folder and its `frontend/` and `brand/` subfolders are alongside it.
Alternatively, copy the complete `custom_components/daylight_delta/` folder
from this source repository, including those subfolders. Restart Home
Assistant, add the integration in **Settings > Devices & services**, and
register the dashboard resources.

Do not extract the full repository archive as the integration folder: its
top-level layout is different from the installable release ZIP.
<!-- ha-marketplace:exclude-end -->

### Dashboard resources

In **Settings > Dashboards**, open the menu and choose **Resources**. If the
menu is not visible, enable **Advanced mode** in your Home Assistant profile.
Add each of the following URLs as a **JavaScript module**:

```text
/daylight_delta/daylight-delta-card.js
/daylight_delta/daylight-encouragement-card.js
```

Both modules import `/daylight_delta/daylight-common.js` themselves; the
encouragement card also imports `/daylight_delta/daylight-messages.js`. Do not
register these shared modules as additional resources. For dashboards that
manage resources in YAML, add the same two URLs as resources of type `module`.
These static files are accessible without authentication to anyone who can
reach your Home Assistant instance; they contain no credentials.
After updating the integration, restart Home Assistant and reload the browser;
if a browser still caches an old card, force a reload.

### Dashboard example

Paste this into a manual card's YAML editor:

```yaml
type: vertical-stack
cards:
  - type: custom:daylight-delta-card
    title: Daylight
    delta_entity: sensor.daylight_delta
    duration_entity: sensor.daylight_duration
    recovered_entity: sensor.net_daylight_recovered
    solstice_entity: sensor.days_until_solstice
  - type: custom:daylight-encouragement-card
    entity: sensor.daylight_delta
```

All entity options shown are optional and default to the displayed IDs. Change
them if you renamed an entity. The first card also accepts an optional string
`title`. Duration units are converted from the entities' reported units; an
unknown entity, unavailable state, invalid number, or unsupported unit is
shown as unavailable instead of being interpreted as zero.

### Encouragement card options

This is the same encouragement card, with a daily headline, a friendly note,
and a separated footer. All configuration is optional except the card `type`.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `entity` | entity ID string | `sensor.daylight_delta` | Daylight change; supports the integration's duration units. |
| `solstice_entity` | entity ID string | `sensor.days_until_solstice` | Supplies the local solstice date and hemisphere-aware season. Change this if renamed. |
| `footer_style` | `fixed` or `rotating` | `fixed` | Always use the core footer, or select one of six daily footers. |
| `show_footer` | boolean | `true` | Set to `false` to hide the footer, regardless of style. |

Unknown footer styles and non-boolean `show_footer` values are rejected.

```yaml
type: custom:daylight-encouragement-card
entity: sensor.daylight_delta
footer_style: fixed
```

The default footer always reads:

> Have a great day.
>
> Remember, you are awesome.
>
> Don't let the bastards grind you down!

For a daily footer variant:

```yaml
type: custom:daylight-encouragement-card
entity: sensor.daylight_delta
footer_style: rotating
```

Or omit the footer entirely:

```yaml
type: custom:daylight-encouragement-card
entity: sensor.daylight_delta
show_footer: false
```

### Daily message catalog and selection

`frontend/daylight-messages.js` contains the complete catalog, organized as
headline/body pairs: **20 increasing**, **20 decreasing**, **10 winter-solstice**,
**10 summer-solstice**, and **3 steady-day** notes, plus **6 footers**.
Increasing notes substitute `{time}` with the formatted, unsigned daylight gain.
Decreasing notes offer perspective and small joys without listing daylight loss;
the metrics card still supplies exact signed changes.

Each pool is selected with a date-derived FNV-1a hash, salted by category
(or `footer`). Nothing is random: the same date and category always give the
same note across dashboard refreshes and card instances. Footers are selected
independently. A new date can select a new note; adjacent days can repeat.
The date uses Home Assistant's configured time zone, falling back to the
browser's zone if no HA time zone is supplied. A connected card checks for
date rollover every minute, even without a sensor update; its timer stops
when removed from the dashboard.

Solstice notes take priority over the delta sign when the solstice entity has
a valid zero countdown, today's `solstice_date`, and a `season` of `winter` or
`summer`. Dates and seasons come from the integration, not hard-coded June or
December assumptions. Missing or unavailable solstice data leaves the card
using the delta-based pool. Unavailable or invalid delta data displays an
explicit diagnostic rather than inventing a gain; the footer is still shown.

### Example card renderings

These illustrate actual catalog entries; the day's date determines which entry
appears. With the default fixed footer, an increasing-day card can read:

> 🌅 It's getting a little brighter 🎉
>
> Today you get to enjoy an extra 1m 30s of daylight!
>
> Have a great day.
>
> Remember, you are awesome.
>
> Don't let the bastards grind you down!

A decreasing-day note, with a rotating footer:

> 🌅 Keep the faith 🎉
>
> The seasons keep turning.
> The light always comes back.
>
> Keep going.
> I'm rooting for you.

Solstice notes with `show_footer: false`:

> 🌅 The Light Returns 🎉
>
> Today marks the turning point of the year.
> The season of growing daylight begins.

> 🌅 Peak Sunshine 🎉
>
> Today is summer solstice, the year's daylight celebration.
> Take a moment to enjoy it.

## Repository layout

```text
custom_components/daylight_delta/
  __init__.py                # Integration setup, static assets and scheduling
  manifest.json              # Home Assistant integration metadata
  const.py                   # Domain and refresh constants
  config_flow.py             # Single-instance UI setup
  coordinator.py            # Location-aware shared refresh coordinator
  calculations.py            # Daylight and solstice calculations
  sensor.py                  # Four sensor descriptions and entities
  translations/en.json       # English flow and entity translations
  frontend/                  # Installable copies of the four frontend modules
  brand/icon.png             # 256 x 256 integration icon
  brand/icon@2x.png          # High-resolution icon
frontend/
  daylight-common.js         # Shared validation and duration formatting
  daylight-messages.js       # Complete message pools and daily date/hash helpers
  daylight-delta-card.js     # Metrics card
  daylight-encouragement-card.js
scripts/
  build_release.py           # Creates the installable integration ZIP
  sync_frontend.py           # Copies canonical frontend into the component
  generate_brand.py          # Generates the original brand icons (Pillow)
tests/
  conftest.py                # Tests the files from the built release
  test_calculations.py       # Astronomy, solstice, polar and DST cases
  test_integration.py        # Home Assistant lifecycle and HTTP resources
  test_packaging.py          # Release contents and source-copy consistency
  frontend.test.mjs          # Node tests for both dashboard cards
.github/workflows/
  validate.yml               # Tests, hassfest and HACS checks
  release.yml                # Builds and attaches the release asset
hacs.json                    # Marketplace/HACS release configuration
requirements-test.txt        # Shared test dependencies
requirements-ha-test.txt     # Current Home Assistant test fixtures
requirements-ha-legacy-test.txt # 2026.10.4 compatibility fixtures
pyproject.toml               # Pytest configuration
package.json                 # Frontend test command
.gitignore                   # Local caches, virtual environments and builds
README.md
```

The top-level `frontend/` directory is the canonical JavaScript source. After
editing it, run `python -m scripts.sync_frontend` and commit the resulting
`custom_components/daylight_delta/frontend/` copies. The packaging test checks
that the two copies match. This keeps every runtime file inside the integration
folder for source installations while preserving the requested top-level
frontend source layout.

## Manifest and HACS configuration

The complete metadata files are included in the repository. `hacs.json` is:

```json
{
  "name": "Daylight Delta",
  "homeassistant": "2026.10.4"
}
```

HACS installs `custom_components/daylight_delta/` directly from the selected
branch or tag, so the default branch can be installed without a release
asset. Keep the copies in `custom_components/daylight_delta/frontend/` in
sync with `frontend/` (see `scripts/sync_frontend.py`). The manifest declares a UI config flow, a single config
entry, local calculation, the HTTP dependency, and the pinned astronomy
library.

## Testing

Use Python 3.14 in a **Linux** environment or WSL; Home Assistant's test
fixtures depend on Linux APIs and do not run natively on Windows. Create and
activate an isolated virtual environment, then from the repository root run:

```text
python -m pip install -r requirements-ha-test.txt
python -m pytest
npm test
python -m scripts.build_release
```

The Python tests exercise a freshly built release archive, normal and polar
locations, DST, hemisphere/solstice boundaries, config flow, sensor values,
midnight/location changes, unload, and served modules. The Node tests exercise
both cards, signs, units, invalid input and unavailable states without external
JavaScript dependencies. To check the minimum supported Home Assistant release,
use a **separate** virtual environment and install
`requirements-ha-legacy-test.txt` instead. The legacy fixture package is only
used for that compatibility check.

The generated release is `dist/daylight_delta.zip`. To regenerate the original
brand icons, install Pillow in a development environment and run
`python -m scripts.generate_brand`. `.github/workflows/validate.yml` also
defines Home Assistant hassfest and HACS validation jobs.

## Publishing

The manifest uses `garath/daylight-delta` for documentation and issue URLs and
`@garath` as the code owner. Update them if the repository or owner differs.
This repository uses the MIT license and has a description and topics for HACS
validation; keep those repository settings current and enable issues before
publishing.

For each release:

1. Keep the manifest version and GitHub release tag aligned.
2. Run the tests and ensure both hassfest and HACS actions pass on GitHub.
3. Publish a GitHub release. The release workflow builds and attaches
   `daylight_delta.zip`; verify the asset is present before offering the
   release to users.
4. To appear in the shared catalog, meet the
   [catalog requirements](https://contributors.home-assistant.io/marketplace/guides/catalog/)
   and submit the repository to `hacs/default`. Catalog acceptance and CI
   results cannot be guaranteed before the repository is published.

## Possible future enhancements

- Translations and additional message styles.
- A visual card editor and accessibility review in real browsers.
- Optional per-entry location overrides or historical daylight trends.
- Additional diagnostics and broader time-zone/astronomical cross-checks.
