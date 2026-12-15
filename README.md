# GP Weather for KDE Plasma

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
  precipitation (POP %) and expected rainfall (mm) or snowfall (cm), plus UV index and wind chill when they
  apply.
- **English or French**, and a 12-hour or 24-hour clock.
- **Optional extras**: air quality (AQHI) and the normal high and low for the date.
- **Weather alerts** for your area as a coloured banner, with the full text one click away.
- **Adjustable size** from 0.5× to 1.5×, with text, icons and spacing scaling together, set from a slider with a
  live preview. At 0.7× and below the card switches to a compact layout.
- Click a day for EC's full forecast wording; click anywhere else to open the forecast on weather.gc.ca (you can
  turn that off).
- IBM Plex Sans is included, so it looks the same on every computer.
- Refreshes every 15 minutes, retries when the network isn't up yet, refreshes after sleep, shows how old the
  data is, and tells you quietly when it is stale or EC can't be reached.
- Tells you quietly when a new version is out, and can update itself from the settings.
- Pure QML and JavaScript: nothing to compile, no API key. It talks to `api.weather.gc.ca` for weather and,
  unless you turn it off, to GitHub twice a day to look for updates.

| Day details | Alerts | Cold day |
|---|---|---|
| ![Day sheet](screenshots/day-detail.png) | ![Alert sheet](screenshots/alerts.png) | ![Wind chill](screenshots/cold.png) |

| French, 24-hour | Compact (0.6×) | With the extras on |
|---|---|---|
| ![French card](screenshots/card-fr.png) | ![Compact layout](screenshots/card-compact.png) | ![UV, wind chill, air quality, normals](screenshots/card-extras.png) |

The screenshots use bundled sample data, including made-up test alerts.

### How POP is shown

EC doesn't publish a per-period POP number; it's in the forecast text. The widget follows EC's convention:
"40 percent chance of flurries" shows **40%**, and precipitation forecast with no percent ("Rain.",
"Periods of snow") means 70% or more and shows **70%+**. Hedged wording with no percent ("Risk of a
thunderstorm", "Risk of freezing drizzle") shows **Risk** (**Risque** in French), because EC isn't saying how
likely it is. When a period has both, such as "40 percent
chance of showers this evening. Rain beginning after midnight", it shows **70%+**, because rain is expected
during that period. Dry periods show nothing. See
[DESIGN.md](DESIGN.md#parsing-rules) for the details, including how storm totals repeated across day and night
are counted once.

## Install

Needs KDE Plasma 6 and an internet connection. It's a desktop widget, made to sit on the desktop rather than
in a panel. The [IBM Plex Sans](https://github.com/IBM/plex) font it's designed with is included in the
package (SIL Open Font License), so there's nothing extra to install.

1. Download **plasma-gp-weather.plasmoid** from the
   [latest release](https://github.com/gravitypump/plasma-gp-weather/releases/latest) (under **Assets**).
2. Right-click the desktop and choose **Add or Manage Widgets…**.
3. In the panel that opens, click **Get New…**, then **Install Widget From Local File…**, and pick the file
   you downloaded.
4. Search the widget list for **GP Weather** and drag it onto the desktop.

It starts at 700×560 and shows Toronto. Right-click it and choose **Configure GP Weather…** to pick your city
(see [Choosing your city](#choosing-your-city)) or change its [size](#size) or [display options](#display). The settings open on
**About & Updates**; the other pages are in the sidebar.

**Prefer a terminal?** These two commands do steps 1 to 3:

```bash
curl -LO https://github.com/gravitypump/plasma-gp-weather/releases/latest/download/plasma-gp-weather.plasmoid
```

```bash
kpackagetool6 -t Plasma/Applet -i plasma-gp-weather.plasmoid
```

(If it's already installed, use `-u` instead of `-i`.)

### Updating

The widget looks for new versions on its own. When one is out, **Update available** appears in its footer:
click it, then **Update now** and **Restart Plasma now**. See [Updates](#updates).

### Removing

Right-click the widget and choose **Remove GP Weather** to take it off the desktop. To uninstall it completely,
open **Add or Manage Widgets…**, hover over GP Weather, click the trash button on its tile, then click
**Uninstall (1 Widget)** at the bottom of the panel.

## Choosing your city

It starts on Toronto (observations from Pearson airport, alerts for the City of Toronto). To change it,
right-click the widget, choose **Configure GP Weather…**, click **Location** in the sidebar and search for your
city. All 844 Environment Canada city pages are bundled, so search is instant, works offline and ignores
accents ("montreal" finds Montréal). Add the province to narrow it down, e.g. "lloydminster sk".

Picking a city also sets:

| Setting | What it's set to |
|---|---|
| Alert area | a small box (about 3 km across) around the city's forecast point, so alerts come from the city's own region |
| Forecast link | the city's page on weather.gc.ca, opened when you click the widget |
| Alerts link | the same page, which lists the city's active alerts |

![The Location settings page](screenshots/settings-location.png)

They're under **Advanced**, where you can adjust them, for example if alerts from a neighbouring region show
up. Toronto keeps its hand-picked defaults, including the City of Toronto (ON61) warnings page. The same page
sets how often it refreshes (every 15 minutes by default).

Times are shown in your computer's time zone, so a city in another zone shows its sunrise and hourly times in
your local time.

## Size

The **Size** page in the widget's settings makes the whole card smaller or larger, from 0.5× to 1.5× of the
default 700×560 in steps of 0.1. Text, icons and spacing all scale with it, and the preview shows the card at
the chosen size next to an outline of the default one. The card keeps the corner nearest the screen edges in
place (one in the top-right corner grows down and to the left) and always stays on screen.

![The Size settings page](screenshots/settings-size.png)

## Display

The **Display** page in the settings changes what the card shows. The settings pages themselves stay in
English whichever language you pick.

![The Display settings page](screenshots/settings-display.png)

- **Time format**: 12-hour ("4:41 PM") or 24-hour ("16:41"), with the current time shown as an example of each.
- **Language**: English or Français. It applies to the card, the forecast text and the alerts. Environment
  Canada publishes both, so the French is EC's own wording.
- **UV index** and **Wind chill**: small labels on the day cards ("UV 3", "Windchill −21"). **Auto** shows UV
  from April to October and wind chill from November to March; **On** and **Off** force them either way.
- **Air quality (AQHI)**: off by default. Shows the Air Quality Health Index ("Air quality 3 · Low risk") from
  the nearest station. It needs a station near your city, and when there isn't one nothing is shown. It adds
  two small requests to Environment Canada on each refresh.
- **Normal high and low**: off by default. Adds one quiet line with the normal high and low for the date ("Normal 2° / −6°"),
  so you can see whether today is warm or cold for the season.
- **Next sunrise or sunset in the footer**: off by default. Adds "Sunset in 2 h 10 min" (or "Sunrise in …")
  after the update time.
- **Brighter small text**: lighter secondary text, for TVs and bright rooms.
- **Clicking the card opens weather.gc.ca**: on by default. Turn it off to stop stray clicks opening the
  browser; the day cards, alert banner and footer still work.

**On the card:** the footer shows how old the data is ("updated 12 min ago").
The day sheet and the alert sheet close by themselves after a minute without the mouse moving over the card.

**Compact layout:** at sizes of 0.7× and below, the card hides the 24-hour strip and gives the room to the day
cards, so the forecast stays readable when small.

## Updates

When a newer version is published, a subdued **Update available** appears in the widget's footer. Clicking it
opens **About & Updates** in the widget's settings, which shows your version, the new one and what changed.
**Update now** downloads the release from GitHub and installs it; then **Restart Plasma now** loads it (or log
out and back in). **Update by hand** has the same steps for a terminal or a git clone.

![The About & Updates settings page](screenshots/settings-about.png)

To stop the checks, turn off **Check GitHub for updates** on the same page; the widget then never contacts
GitHub. **Update now** only installs packages attached to this repository's releases, downloaded over HTTPS. The page also has the details Plasma's generic **About** page shows (author, licence, links);
Plasma adds that page to every widget's settings and it can't be removed, so you can ignore it.

## Troubleshooting

- **The widget doesn't show up after installing or updating.** Plasma caches widget code: log out and back in,
  or run `systemctl --user restart plasma-plasmashell.service`.
- **An amber dot and a message in the footer** (e.g. "Can't reach Environment Canada", or "Data may be out of
  date"): the last refresh failed, so the card shows the last good data and keeps retrying. Click the message
  to try again now, or right-click the widget and choose **Refresh now**.
- **Alerts from a neighbouring region show up** (or yours don't): adjust the alert area under **Advanced** on
  the Location page.
- **Air quality doesn't show up.** There's no air quality station near the chosen city; Environment Canada
  only has them in some places.
- **No UV or wind chill label on the day cards.** In **Auto** they only show in season, and Environment Canada
  leaves them out of some forecasts. Set them to **On** under **Display** to show them whenever EC gives a value.
- **Limitations:** Canadian cities only (it uses Environment Canada's data), and English and French only.

## Development

To run the widget straight from a clone of this repository:

```bash
git clone https://github.com/gravitypump/plasma-gp-weather.git
```

```bash
kpackagetool6 -t Plasma/Applet -i plasma-gp-weather/package
```

After changing the code, run `kpackagetool6 -t Plasma/Applet -u package` from the clone. Plasma caches widget
code, so restart plasmashell (or log out and back in) to see the change.

- `node tests/run.js`: offline tests of the parser against real EC responses and synthetic forecast sentences.
- `node tests/ui.js`: tests of the card's text helpers (`i18n.js`).
- `node tests/config.js`: checks that the settings keys, pages and wiring agree.
- `node tests/live.js`: checks the live API for several cities and the national alert list.
- `python3 tools/render-screenshots.py`: re-renders the screenshots offscreen (needs PyQt6 and Pillow).
- `python3 tools/update-cities.py`: rebuilds the bundled city list from the live API (about a 30 MB download).

[DESIGN.md](DESIGN.md) covers the structure, the data model and the parsing rules.

## Data and licence

Data Source: Environment and Climate Change Canada, via [api.weather.gc.ca](https://api.weather.gc.ca/), used
under the [Environment and Climate Change Canada Data Servers End-use
Licence](https://eccc-msc.github.io/open-data/licence/readme_en). The widget shows this credit on its
**About & Updates** settings page. This project is not affiliated with or endorsed by the Government of Canada. The files in `package/contents/fixtures/` are
EC responses saved for testing; the alert samples are edited and marked as test data.

The code is licensed under the GNU General Public License v2.0 or later; see [LICENSE](LICENSE).
Weather icons come from your Plasma icon theme (Breeze).

The bundled IBM Plex Sans (`package/contents/fonts/`) is © IBM Corp., licensed under the SIL Open Font License
1.1; the licence text is in `package/contents/fonts/OFL.txt`.
