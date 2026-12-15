# Design notes

How the widget is put together, the data model between the data layer and the UI, and the rules it uses to
turn Environment Canada's forecast text into numbers. Read this before changing `ecparse.js` or the UI.

## Goals

- Readable from across a room on a 1080p TV (Plasma scale 1.25), and still fine up close.
- Pure QML + JavaScript: no compiled code, no extra packages, no API key.
- Environment Canada (EC) data only. Show what EC actually says, including its conventions for chance of
  precipitation (POP) and accumulation amounts.

## Layout

```
package/                         the installable plasmoid (kpackagetool6 -t Plasma/Applet)
  metadata.json
  contents/config/main.xml       settings (see README)
  contents/code/ecparse.js       EC JSON -> model; pure JS, `.pragma library`, no QML imports
  contents/ui/WeatherSource.qml  fetching, refresh timer, retries, fixture modes
  contents/ui/main.qml           PlasmoidItem: tooltip, context menu, hosts WeatherView
  contents/ui/components/        the card (WeatherView.qml and its parts; no Plasma imports)
  contents/fixtures/             real EC responses for tests and offline rendering
tests/                           node tests for ecparse.js (offline and live)
tools/render-screenshots.py      offscreen renders of WeatherView for the README
```

`WeatherView.qml` and everything under `components/` deliberately avoid Plasma imports so the card can be
rendered outside plasmashell (see `tools/render-screenshots.py`).

QML can't `XMLHttpRequest` local files, so every fixture the QML side uses exists twice: `name.json` for node and
`nameCamel.js` (`.pragma library` + `var data = {...};`) for QML.

## Data sources

- City page (current conditions, 12 forecast periods, 24 hourly, sunrise/sunset, region warnings):
  `https://api.weather.gc.ca/collections/citypageweather-realtime/items/{cityPageId}?f=json&lang=en`.
  Every text/number leaf is `{en, fr}`; the widget uses `en`.
- Alerts (one polygon per alert region):
  `https://api.weather.gc.ca/collections/weather-alerts/items?f=json&lang=en&bbox={alertBbox}`.
  One alert can arrive as several features (one per sub-region): deduped by name + publication time. Expired,
  `ended` and `cancelled` features are dropped. Sorted warning > watch > advisory > statement.
  If this request fails but the city page works, alerts fall back to the city page `warnings` array.

## WeatherSource

| property / fn | type | meaning |
|---|---|---|
| `model` | object or null | parsed weather (below); null until the first success |
| `loading` | bool | a fetch is in flight |
| `error` | string | "" when OK, else short text ("Can't reach Environment Canada"); the last good `model` stays |
| `lastFetch` | Date or null | when `model` was last replaced |
| `stale` | bool | `model` older than 3x the refresh interval |
| `refresh()` | fn | fetch now |

Both requests run in parallel with a 20 s watchdog (QML's XHR has no timeout). Failures retry after 30 s, 60 s,
2 min..., capped at the refresh interval, which covers "network not up yet at login". A one-minute ticker
notices wall-clock jumps (suspend/resume) and refreshes. Config changes are debounced and refetch.

`fixtureMode`: 0 live, 1 `fixtures/sampleModel.js` as the model, 2 the raw fixtures through the real parser with
"now" pinned to the fixture's time (so its test alerts never expire).

## The model

Temperatures °C, wind km/h, times ISO-8601 UTC strings (the UI formats them in local time).

```js
{
  updated, stationName, regionName,
  current: { tempC, condition, iconName, feelsLikeC, feelsLikeKind /* "humidex" | "wind chill" | null */,
             humidity, dewpointC, windKmh, gustKmh, windDir, pressureKPa,
             pressureTrend /* rising | falling | steady | "" */, visibilityKm, sunrise, sunset, isNight },
  days: [   // up to 6; the UI shows 5. The first is always "Today" and may be night-only.
    { key: "YYYY-MM-DD", label, shortLabel, highC, lowC, pop, popLabel, precipType,
      rainMm, snowCm, amountText, iconName, day /* Period|null */, night /* Period|null */ } ],
  periods: [ /* all forecast Periods in order */ ],
  hourly: [ { time, tempC, condition, iconName, pop, windKmh, windDir, gustKmh } ],   // 24
  alerts: [ { kind /* warning|watch|advisory|statement */, title, shortTitle,
              colour /* red|orange|yellow|grey */, area, text, issued, expires, eventEnd, status } ],
  links: { forecast, alerts }
}
// Period:
{ name, isNight, summary, text, iconName, tempC, tempKind /* high|low */, pop, popLabel, popInferred,
  precipType /* rain|snow|mix|null */, rainMm, snowCm, amountText, windKmh, gustKmh, windDir }
```

Often null in practice: `visibilityKm` (the API has no field for it), `feelsLikeC` (only with wind chill or
humidex), `gustKmh`. `windDir` can be `"VR"` (variable).

## Parsing rules

**POP.** EC's JSON has no POP number per period; it is in the text.
- "NN percent chance of ..." gives NN.
- Precipitation wording with no percent ("Rain.", "Periods of snow", "Risk of freezing drizzle") is EC's
  convention for 70% or more: `pop: 70, popLabel: "70%+", popInferred: true`.
- When a period has both ("40 percent chance of showers... Rain beginning after midnight"), the higher wins,
  so it reads 70%+. Change `parsePop` if you prefer the stated percent.
- No precipitation wording: `pop: 0, popLabel: ""` (the UI shows nothing rather than "0%").

**Amounts.** Prefer the structured `precipitation.accumulation` (rain mm, snow cm, value is a midpoint), with
the text ("Amount 10 to 20 mm", "Snowfall amount 2 to 4 cm", "near 5 mm", "Local amount 10 cm") for the
displayed range, written with an en dash: "10–20 mm". EC often repeats one storm total in consecutive periods;
for day totals an identical range in the day and night halves counts once, different amounts are summed.

**Days.** Keyed by local calendar date, anchored on the forecast issue time and checked against the first
period's weekday. `highC` is the day half's temperature and `lowC` the night half's. Mixed rain and snow,
freezing rain and ice pellets count as `"mix"`.

**Icons.** EC icon codes 0-48 map to Breeze `weather-*` names with day/night variants (codes 30-39 are night
codes), based on EC's published icon code lists.

**Alert colour.** EC's `risk_colour_en` when present (most warnings are yellow under EC's colour-coded system),
otherwise by kind: warning red, watch yellow, advisory and statement grey.

## UI

Dark translucent card (desktop widgets get no compositor blur, so it's a fill plus a soft top sheen), text
around #EDEFF2 on near-black, no large bright areas (kind to HDR and OLED). Rain is blue, snow icy cyan, alerts
use their own colour.

Top to bottom: alert banner (only when there are alerts; opens a sheet with full text), current conditions,
24-hour strip (temperature curve and per-hour POP bars), five day cards split day/night, footer with source,
update time and a status dot for errors, staleness and loading. Clicking a day opens its full EC text;
clicking empty space opens the EC forecast page. Text sizes scale with the card and never drop below about
13 px. It is designed at 700x560 and works from about 560x460 to 900x700.

## Testing

- `node tests/run.js`: offline, real fixtures plus synthetic POP/amount sentences.
- `node tests/live.js [--save DIR]`: hits the live API for Toronto, several other cities and the national alert
  list, and checks the model shape.
- `node tests/dump-model.js [sample|empty|none] [--summary]`: prints the model built from the fixtures.
- `python3 tools/render-screenshots.py`: renders the README screenshots offscreen (needs PyQt6).
- In the shell: `kpackagetool6 -t Plasma/Applet -u package`, then restart plasmashell (QML is cached) and check
  `journalctl --user -b | grep -i ecweather`.
