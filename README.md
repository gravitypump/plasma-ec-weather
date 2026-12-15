# EC Weather for KDE Plasma

A KDE Plasma 6 desktop widget for Environment Canada forecasts: current conditions, the next 24 hours, a
5-day outlook with chance of precipitation and expected rain and snow amounts, and active weather alerts.
It is built to be read from across a room on a TV, and still looks right on a monitor.

![The widget with a snowfall warning](screenshots/card.png)

## Features

- **Current conditions** from the city's observing station: temperature, feels-like (wind chill or humidex,
  only when it applies), wind and gusts, humidity, dew point, pressure trend, sunrise and sunset.
- **Next 24 hours**: a temperature curve with a bar for each hour's chance of precipitation, blue for rain and
  icy for snow.
- **5-day outlook**, each day split into day and night like EC's own forecast: icon, high/low, chance of
  precipitation (POP %) and expected rainfall (mm) or snowfall (cm).
- **Weather alerts** for your area as a coloured banner, with the full text one click away.
- Click a day for EC's full forecast wording; click anywhere else to open the forecast on weather.gc.ca.
- Refreshes every 15 minutes, retries when the network isn't up yet, refreshes after sleep, and tells you
  quietly when data is stale or EC can't be reached.
- Pure QML and JavaScript: nothing to compile, no API key, talks only to `api.weather.gc.ca`.

| Day details | Alerts | Cold day |
|---|---|---|
| ![Day sheet](screenshots/day-detail.png) | ![Alert sheet](screenshots/alerts.png) | ![Wind chill](screenshots/cold.png) |

The screenshots use bundled sample data, including made-up test alerts.

### How POP is shown

EC doesn't publish a per-period POP number; it's in the forecast text. The widget follows EC's convention:
"40 percent chance of flurries" shows **40%**, and precipitation forecast with no percent ("Rain.",
"Periods of snow") means 70% or more and shows **70%+**. Dry periods show nothing. See
[DESIGN.md](DESIGN.md#parsing-rules) for the details, including how storm totals repeated across day and night
are counted once.

## Install

Needs KDE Plasma 6.

```bash
git clone https://github.com/gravitypump/plasma-ec-weather.git
cd plasma-ec-weather
kpackagetool6 -t Plasma/Applet -i package
```

Then right-click the desktop, choose **Add or Manage Widgets…**, search for **EC Weather** and drag it onto the
desktop. It's designed around 700x560 and works from about 560x460 to 900x700.

To update after pulling changes:

```bash
kpackagetool6 -t Plasma/Applet -u package
```

Plasma caches widget code, so log out and back in (or restart plasmashell) to see the new version.

## Choosing your city

It defaults to Toronto (observations from Pearson airport, alerts for the City of Toronto). There's no settings
page yet; the settings live in the widget's config:

| Setting | Default | Meaning |
|---|---|---|
| `cityPageId` | `on-143` | EC city page id, e.g. `on-118` (Ottawa), `bc-74` (Vancouver), `ab-52` (Calgary) |
| `alertBbox` | `-79.40,43.64,-79.37,43.67` | small box (minLon,minLat,maxLon,maxLat) inside your alert region |
| `forecastPageUrl` | weather.gc.ca Toronto page | opened when you click the widget |
| `alertsPageUrl` | weather.gc.ca ON61 warnings | opened from the alert sheet |
| `refreshMinutes` | `15` | how often to refresh |

To list every city page id and name (about 840 cities; the download is around 30 MB):

```bash
curl -s "https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&limit=1000" | python3 -c 'import json,sys; [print(f["id"], f["properties"]["name"]["en"]) for f in json.load(sys.stdin)["features"]]' | sort
```

Keep `alertBbox` small and well inside your city so it doesn't pick up neighbouring regions' alerts.

Set them from a terminal, for example for Ottawa:

```bash
qdbus6 org.kde.plasmashell /PlasmaShell org.kde.PlasmaShell.evaluateScript '
var w = desktops()[0].widgets("io.github.gravitypump.ecweather")[0];
w.currentConfigGroup = ["General"];
w.writeConfig("cityPageId", "on-118");
w.writeConfig("alertBbox", "-75.71,45.41,-75.68,45.43");
w.writeConfig("forecastPageUrl", "https://weather.gc.ca/en/location/index.html?coords=45.42,-75.70");'
```

## Development

- `node tests/run.js`: offline tests of the parser against real EC responses and synthetic forecast sentences.
- `node tests/live.js`: checks the live API for several cities and the national alert list.
- `python3 tools/render-screenshots.py`: re-renders the screenshots offscreen (needs PyQt6 and Pillow).

[DESIGN.md](DESIGN.md) covers the structure, the data model and the parsing rules.

## Data and licence

Contains information licensed under the
[Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Weather data is
from Environment and Climate Change Canada via [api.weather.gc.ca](https://api.weather.gc.ca/). This project is
not affiliated with or endorsed by the Government of Canada. The files in `package/contents/fixtures/` are
EC responses saved for testing; the alert samples are edited and marked as test data.

The code is licensed under the GNU General Public License v2.0 or later; see [LICENSE](LICENSE).
Weather icons come from your Plasma icon theme (Breeze).
