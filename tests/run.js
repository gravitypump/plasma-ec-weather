#!/usr/bin/env node
// Offline tests for ecparse.js: real fixtures + synthetic EC sentences. Run: node tests/run.js
"use strict";
const fs = require("fs");
const lib = require("./lib");
const E = lib.loadEcParse();

let pass = 0, fail = 0;
function ok(cond, msg) {
    if (cond) pass++;
    else { fail++; console.log("FAIL: " + msg); }
}
function eq(actual, expected, msg) {
    const a = JSON.stringify(actual), e = JSON.stringify(expected);
    ok(a === e, msg + "\n      got      " + a + "\n      expected " + e);
}

const LINKS = { forecast: "https://weather.gc.ca/en/location/index.html?coords=43.655,-79.383",
    alerts: "https://weather.gc.ca/warnings/report_e.html?ON61" };

// ---------------------------------------------------------------- 1. POP text parsing
const POP_CASES = [
    ["Cloudy. High plus 1.", 0, "", false],
    ["Cloudy with 30 percent chance of flurries. Low minus 4.", 30, "30%", false],
    ["Rain. Amount 10 to 20 mm. Wind northeast 20 km/h becoming light late in the afternoon. High 7.", 70, "70%+", true],
    ["Periods of snow. Snowfall amount 2 to 4 cm. High minus 3.", 70, "70%+", true],
    ["Snow at times heavy. Local amount 10 cm. Low minus 8.", 70, "70%+", true],
    ["Fog patches dissipating in the morning. Cloudy. High 4.", 0, "", false],
    ["A mix of sun and cloud with 60 percent chance of flurries. High plus 1.", 60, "60%", false],
    ["Rain ending overnight then cloudy with 40 percent chance of rain showers or flurries. Rainfall amount 10 to 20 mm. Low plus 2.", 70, "70%+", true],
    ["Cloudy with 60 percent chance of rain showers or flurries. High plus 3.", 60, "60%", false],
    ["Cloudy. 40 percent chance of drizzle. Risk of freezing drizzle. Low minus 1.", 40, "40%", false],
    ["Cloudy. Risk of freezing drizzle. Low minus 1.", 70, "70%+", true],
    ["Sunny. Wind becoming northwest 30 km/h gusting to 50. High minus 5. Wind chill minus 15.", 0, "", false],
    ["Clear. Blowing snow in open areas. Low minus 20.", 0, "", false],
    ["Freezing rain changing to rain in the afternoon. High plus 2.", 70, "70%+", true],
    ["Mainly cloudy. 30 percent chance of showers early this evening. Low 12.", 30, "30%", false],
    ["Showers or thunderstorms. Amount 15 to 25 mm. High 26. Humidex 32.", 70, "70%+", true],
    ["Mainly sunny. 30 percent chance of showers in the afternoon with risk of a thunderstorm. High 28.", 30, "30%", false],
    ["Increasing cloudiness. Snow beginning near midnight. Snowfall amount 15 to 25 cm except 30 cm near Lake Ontario. Low minus 6.", 70, "70%+", true],
    ["Cloudy with 80 percent chance of rain. High 9.", 80, "80%", false],
    ["Flurries ending in the morning then cloudy with 30 percent chance of flurries. High minus 2.", 70, "70%+", true],
    ["Clearing in the evening. Snowmelt continuing. Low minus 3.", 0, "", false],
    ["Cloudy. Snow squall warning in effect. High minus 4.", 0, "", false],
    ["Wet snow or rain. Amount near 5 mm. High plus 1.", 70, "70%+", true],
    ["Cloudy. Snow melting in the afternoon. High plus 4.", 0, "", false],
    ["", 0, "", false],
    // Mixed wording, from a real Toronto forecast: the 40% covers the showers this evening, but rain is forecast
    // after midnight, so the period as a whole is wet and reads 70%+ (deliberately not 40%).
    ["Cloudy. 40 percent chance of showers late this evening and after midnight. Rain beginning after midnight.", 70, "70%+", true],
    ["Mainly cloudy. 30 percent chance of flurries this evening. Snow beginning overnight. Low minus 6.", 70, "70%+", true],
];
for (const [text, pop, label, inferred] of POP_CASES) {
    eq(E.parsePop(text), { pop: pop, popLabel: label, popInferred: inferred }, "parsePop(" + JSON.stringify(text) + ")");
}

// ---------------------------------------------------------------- 2. amount text parsing
const AMT_CASES = [
    ["Rain. Amount 10 to 20 mm. High 7.", "10–20 mm"],
    ["Rainfall amount 10 to 20 mm.", "10–20 mm"],
    ["Snowfall amount 2 to 4 cm. High minus 3.", "2–4 cm"],
    ["Rain. Amount near 5 mm.", "5 mm"],
    ["Rainfall amount near 5 mm.", "5 mm"],
    ["Flurries. Local amount 10 cm.", "10 cm"],
    ["Snow. Snowfall amount 15 to 25 cm except 30 cm near Lake Ontario.", "15–25 cm"],
    ["Snow mixed with rain. Rainfall amount 15 mm. Snowfall amount 2 cm.", "15 mm + 2 cm"],
    ["Snowfall amount 2 cm except local amount 5 cm near the lake.", "2 cm"],
    ["Snow at times heavy. Amount 20 to 30 cm.", "20–30 cm"],
    ["Showers. Amount up to 10 mm.", "up to 10 mm"],
    ["Cloudy with 40 percent chance of flurries. Low minus 3.", ""],
    ["Wind 20 km/h gusting to 40. Visibility 1 km in fog.", ""],
];
for (const [text, expected] of AMT_CASES) {
    const a = E.parseAmounts(text);
    const s = [a.rain ? E.formatRange(a.rain, "mm") : "", a.snow ? E.formatRange(a.snow, "cm") : ""].filter(Boolean).join(" + ");
    eq(s, expected, "parseAmounts(" + JSON.stringify(text) + ")");
}

// ---------------------------------------------------------------- 3. precip type
const TYPE_CASES = [
    ["Rain. Amount 10 to 20 mm.", [], "rain"],
    ["Periods of snow.", [], "snow"],
    ["Cloudy with 60 percent chance of rain showers or flurries.", [], "mix"],
    ["Freezing rain.", [], "mix"],
    ["Cloudy with 40 percent chance of flurries.", ["snow"], "snow"],
    ["Cloudy with 40 percent chance of showers.", ["rain and snow"], "mix"],
    ["Clear. Blowing snow. Low minus 20.", [], null],
    ["Showers or thunderstorms.", [], "rain"],
];
for (const [text, extra, expected] of TYPE_CASES) eq(E.precipTypeFromText(text, extra), expected, "precipTypeFromText(" + JSON.stringify(text) + ")");

// ---------------------------------------------------------------- 4. icons
const iconDir = "/usr/share/icons/breeze-dark/applets/48/";
if (fs.existsSync(iconDir)) {
    for (const n of E.allIconNames()) ok(fs.existsSync(iconDir + n + ".svg"), "icon exists: " + n);
}
eq(E.iconFor(0, false), "weather-clear", "iconFor 0 day");
eq(E.iconFor(0, true), "weather-clear-night", "iconFor 0 night");
eq(E.iconFor(33, false), "weather-clouds-night", "iconFor 33 is always night");
eq(E.iconFor(12, true), "weather-showers", "iconFor 12");
eq(E.iconFor(6, true), "weather-showers-scattered-night", "iconFor 6 night");
eq(E.iconFor(99, false), "weather-none-available", "iconFor unknown");
eq(E.iconFor(null, false), "weather-none-available", "iconFor null");
eq(E.iconFor({ value: 17, url: "x" }, false), "weather-snow", "iconFor {value}");

// ---------------------------------------------------------------- 5. real fixture: Toronto, Dec 13 2026 evening
const city = lib.loadJson("citypage-toronto.json");
const alertsSample = lib.loadJson("alerts-toronto-sample.json");
const alertsEmpty = lib.loadJson("alerts-toronto-empty.json");
const fixtureNow = Date.parse(city.properties.lastUpdated);

let m = E.buildModel(city, alertsSample, fixtureNow, LINKS);
let errs = lib.validateModel(m, { expectPeriods: 12, expectHourly: 24 });
ok(errs.length === 0, "fixture model shape:\n  " + errs.join("\n  "));
eq(m.stationName, "Toronto Pearson Int'l Airport", "stationName");
eq(m.regionName, "City of Toronto", "regionName");
eq(m.updated, "2026-12-14T01:00:00Z", "updated");
eq(m.current.tempC, 8.8, "current temp");
eq(m.current.iconName, "weather-clouds-night", "current icon (code 33)");
eq(m.current.isNight, true, "current isNight");
eq(m.current.pressureTrend, "rising", "pressure trend");
eq(m.current.windDir, "SSW", "wind dir");
eq(m.days.length, 6, "6 days");
eq(m.days.map(d => d.key), ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"], "day keys");
eq(m.days.map(d => d.label), ["Today", "Mon", "Tue", "Wed", "Thu", "Fri"], "day labels");
eq(m.days[0].shortLabel, "Sun", "first shortLabel");
eq([m.days[0].highC, m.days[0].lowC, !!m.days[0].day, !!m.days[0].night], [null, 3, false, true], "Today is night-only (Tonight)");
eq(m.days[0].night.name, "Tonight", "Tonight name");
eq([m.days[1].highC, m.days[1].lowC], [7, 2], "Monday temps");
eq([m.days[1].pop, m.days[1].popLabel, m.days[1].precipType], [70, "70%+", "mix"], "Monday pop");
eq([m.days[1].rainMm, m.days[1].amountText], [15, "10–20 mm"], "Monday identical range counted once");
eq([m.periods[1].rainMm, m.periods[1].amountText, m.periods[1].popInferred], [15, "10–20 mm", true], "Monday period");
eq([m.periods[2].pop, m.periods[2].precipType, m.periods[2].gustKmh], [70, "mix", 40], "Monday night period");
eq([m.days[2].pop, m.days[2].popLabel], [60, "60%"], "Tuesday pop");
eq([m.days[4].pop, m.days[4].day.pop, m.days[4].day.popLabel], [40, 0, ""], "Thursday dry day, 40% night");
eq(m.periods[11].name, "Saturday", "trailing Saturday period kept in periods");
eq(m.hourly[0], { time: "2026-12-14T02:00:00Z", tempC: 6, condition: "Chance of showers", iconName: "weather-showers",
    pop: 40, windKmh: 5, windDir: "VR", gustKmh: null }, "hourly[0]");
eq(m.alerts.map(a => [a.kind, a.colour, a.title, a.shortTitle]),
    [["warning", "orange", "Snowfall warning", "Snowfall"], ["statement", "grey", "Special weather statement", "Special weather"]], "sample alerts");
eq(m.alerts[0].issued, "2026-12-13T19:02:12Z", "alert iso normalised");
eq(m.links, LINKS, "links passthrough");
ok(!JSON.stringify(m).includes("_rainRange") && !JSON.stringify(m).includes("_weekday"), "no internal fields leak");

// empty alerts; null alerts -> city page warnings fallback (empty in fixture)
eq(E.buildModel(city, alertsEmpty, fixtureNow, LINKS).alerts, [], "empty alerts fixture");
eq(E.buildModel(city, null, fixtureNow, LINKS).alerts, [], "null alerts -> empty city warnings");
// expired: the same sample one day later
eq(E.buildModel(city, alertsSample, fixtureNow + 86400000, LINKS).alerts.length, 0, "expired alerts dropped");

// QML fixture modules give the same result as the JSON
const mq = E.buildModel(lib.loadQmlFixture("citypageToronto.js"), lib.loadQmlFixture("alertsTorontoSample.js"), fixtureNow, LINKS);
eq(JSON.stringify(mq), JSON.stringify(m), "QML .js fixtures == JSON fixtures");

// ---------------------------------------------------------------- 6. alerts dedupe / filtering
function feat(p) { return { type: "Feature", properties: Object.assign({
    alert_type: "warning", alert_name_en: "rainfall warning", alert_short_name_en: "Rainfall",
    publication_datetime: "2026-12-13T10:00:00.000Z", expiration_datetime: "2026-12-14T10:00:00.000Z",
    event_end_datetime: null, alert_text_en: "x", risk_colour_en: "None", status_en: "new",
    feature_name_en: "City of Toronto" }, p) }; }
const NOW = Date.parse("2026-12-13T12:00:00Z");
const aj = { features: [
    feat({}), feat({ feature_name_en: "City of Toronto" }), // duplicate sub-region
    feat({ alert_type: "statement", alert_name_en: "special weather statement", publication_datetime: "2026-12-13T11:00:00Z" }),
    feat({ alert_type: "watch", alert_name_en: "WINTER STORM WATCH", alert_short_name_en: "Winter storm", risk_colour_en: "Yellow" }),
    feat({ alert_type: "advisory", alert_name_en: "fog advisory", status_en: "ended" }),
    feat({ alert_type: "advisory", alert_name_en: "frost advisory", expiration_datetime: "2026-12-13T11:00:00Z" }),
    feat({ alert_type: "advisory", alert_name_en: "wind advisory", event_end_datetime: "2026-12-13T11:30:00Z" }),
    feat({ alert_name_en: "rainfall warning", publication_datetime: "2026-12-13T09:00:00Z" }), // older issue of same alert
    { properties: null }, null, { foo: 1 },
] };
const al = E.parseAlerts(aj, NOW);
eq(al.map(a => [a.kind, a.title, a.colour]), [["warning", "Rainfall warning", "red"], ["watch", "Winter storm watch", "yellow"],
    ["statement", "Special weather statement", "grey"]], "alerts dedupe/filter/sort/colour");
eq(al[0].issued, "2026-12-13T10:00:00Z", "newest issue kept");

// city page warnings fallback (shape unverified: guessed from the old XML feed)
const cw = E.parseCityPageWarnings({ properties: { region: { en: "City of Toronto" }, warnings: [
    { type: { en: "warning" }, description: { en: "SNOWFALL WARNING IN EFFECT" }, priority: { en: "high" } },
    { type: { en: "statement" }, description: { en: "SPECIAL WEATHER STATEMENT ENDED" } },
] } }, NOW);
eq(cw.map(a => [a.kind, a.title, a.colour, a.area]), [["warning", "Snowfall warning", "red", "City of Toronto"]], "city page warnings fallback");
// The shape seen live in Dec 2026 (Victoria, Halifax): colour in alertColourLevel, "COLOUR KIND - EVENT" titles.
const cw2 = E.parseCityPageWarnings({ properties: { region: { en: "Greater Victoria" }, warnings: [
    { type: { en: "warning" }, alertColourLevel: { en: "yellow" }, description: { en: "YELLOW WARNING - WIND" },
      expiryTime: { en: "2026-12-14T14:54:58Z" }, url: { en: "https://weather.gc.ca/warnings/report_e.html?bc43" } },
    { type: { en: "statement" }, description: { en: "SPECIAL WEATHER STATEMENT" }, expiryTime: { en: "2026-12-14T13:09:11Z" } },
    { type: { en: "warning" }, alertColourLevel: { en: "orange" }, description: { en: "ORANGE WARNING - SNOWFALL" } },
] } }, NOW);
eq(cw2.map(a => [a.kind, a.colour, a.title, a.shortTitle]), [["warning", "orange", "Snowfall warning", "Snowfall"],
    ["warning", "yellow", "Wind warning", "Wind"], ["statement", "grey", "Special weather statement", "Special weather"]],
    "city page warnings: live shape (alertColourLevel, YELLOW WARNING - WIND)");
// A re-issue that adds areas replaces the older, smaller message instead of showing beside it.
const grow = E.parseAlerts({ features: [
    feat({ alert_name_en: "snowfall warning", feature_name_en: "A", publication_datetime: "2026-12-13T08:00:00Z" }),
    feat({ alert_name_en: "snowfall warning", feature_name_en: "A", publication_datetime: "2026-12-13T10:00:00Z" }),
    feat({ alert_name_en: "snowfall warning", feature_name_en: "B", publication_datetime: "2026-12-13T10:00:00Z" }),
    feat({ alert_name_en: "snowfall warning", feature_name_en: "C", publication_datetime: "2026-12-13T09:00:00Z" }),
] }, NOW);
eq(grow.map(a => a.area).sort(), ["A, B", "C"], "alerts: grown re-issue replaces the old message; other areas stay");

// ---------------------------------------------------------------- 7. robustness: garbage never throws
const junk = [null, undefined, {}, [], "x", 42, { properties: {} }, { properties: { forecastGroup: { forecasts: [null, {}, 7] } } },
    { properties: { currentConditions: { temperature: "abc" }, hourlyForecastGroup: { hourlyForecasts: [{}, null] } } }];
for (const j of junk) {
    let threw = false, mm = null;
    try { mm = E.buildModel(j, j, NOW, null); } catch (e) { threw = e; }
    ok(!threw, "buildModel(" + JSON.stringify(j) + ") threw " + threw);
    if (mm) {
        const e2 = lib.validateModel(mm);
        ok(e2.length === 0, "junk model shape for " + JSON.stringify(j) + ":\n  " + e2.join("\n  "));
    }
}

// ---------------------------------------------------------------- 8. day grouping edge cases (synthetic)
function fp(tfn, value, text, opts) {
    opts = opts || {};
    const f = { period: { textForecastName: { en: tfn }, value: { en: value } }, textSummary: { en: text },
        abbreviatedForecast: { textSummary: { en: opts.abbr || "x" }, icon: { value: opts.icon === undefined ? 10 : opts.icon } } };
    if (opts.temp !== undefined) f.temperatures = { temperature: [{ class: { en: opts.cls || "high" }, value: { en: opts.temp } }] };
    if (opts.acc) f.precipitation = { accumulation: { name: { en: opts.acc[0] }, amount: { units: { en: opts.acc[2] }, value: { en: opts.acc[1] } } } };
    return f;
}
// Morning issue: Today/Tonight in day 0
let syn = { properties: { forecastGroup: { timestamp: { en: "2026-12-14T10:00:00Z" }, forecasts: [
    fp("Today", "Monday", "Snow. Snowfall amount 2 to 4 cm. High minus 2.", { temp: -2, acc: ["snow", 3, "cm"] }),
    fp("Tonight", "Monday night", "Snow. Snowfall amount 2 to 4 cm. Low minus 8.", { temp: -8, cls: "low", acc: ["snow", 3, "cm"] }),
    fp("Tuesday", "Tuesday", "Periods of snow. Snowfall amount 5 cm. High minus 5.", { temp: -5, acc: ["snow", 5, "cm"] }),
    fp("Tuesday night", "Tuesday night", "Snow. Snowfall amount 2 cm. Rainfall amount 5 mm. Low minus 9.", { temp: -9, cls: "low" }),
] } } };
let sm = E.buildModel(syn, null, Date.parse("2026-12-14T10:00:00Z"), LINKS);
eq(lib.validateModel(sm), [], "synthetic model shape");
eq(sm.days.map(d => [d.key, d.label, d.highC, d.lowC]), [["2026-12-14", "Today", -2, -8], ["2026-12-15", "Tue", -5, -9]], "Today+Tonight grouping");
eq([sm.days[0].snowCm, sm.days[0].amountText], [3, "2–4 cm"], "identical snow range both halves counted once");
eq([sm.days[1].snowCm, sm.days[1].rainMm, sm.days[1].amountText, sm.days[1].precipType], [7, 5, "5 mm + 7 cm", "mix"], "different amounts summed");
// "Tonight" issued just after local midnight (05:30Z = 00:30 EST Tuesday) still belongs to Monday
syn = { properties: { forecastGroup: { timestamp: { en: "2026-12-15T05:30:00Z" }, forecasts: [
    fp("Tonight", "Monday night", "Cloudy. Low minus 8.", { temp: -8, cls: "low" }),
    fp("Tuesday", "Tuesday", "Sunny. High minus 5.", { temp: -5, icon: 0 }),
] } } };
sm = E.buildModel(syn, null, Date.parse("2026-12-15T05:30:00Z"), LINKS);
eq(sm.days.map(d => [d.key, d.label, d.shortLabel]), [["2026-12-14", "Today", "Mon"], ["2026-12-15", "Tue", "Tue"]], "after-midnight Tonight anchored by weekday");
eq(sm.days[1].iconName, "weather-clear", "day icon from day period");

// ---------------------------------------------------------------- 8. settings page: city list and picker
const CL = lib.loadQmlLib("code/cities.js").cities;
const CC = lib.loadQmlLib("code/cityconfig.js");
ok(CL.length > 800, "bundled city list has " + CL.length + " cities");
ok(CL.every(c => c.length === 7 && /^[a-z]{2}-[a-z0-9]+$/.test(c[0]) && typeof c[4] === "number" && typeof c[5] === "number"), "city entries well formed");
eq(new Set(CL.map(c => c[0])).size, CL.length, "city ids unique");
eq(CC.byId(CL, "on-143"), { id: "on-143", name: "Toronto", province: "ON", region: "City of Toronto", lat: 43.65, lon: -79.38 }, "byId Toronto");
eq(CC.byId(CL, "xx-1"), null, "byId unknown");
eq(CC.search(CL, "toronto", 5)[0].id, "on-143", "search: exact name first");
eq(CC.search(CL, "montreal", 5)[0].name, "Montréal", "search: accent-insensitive");
eq(CC.search(CL, "lloydminster").map(c => c.province).sort(), ["AB", "SK"], "search: same name in two provinces");
eq(CC.search(CL, "lloydminster sk").map(c => c.id), ["sk-56"], "search: province narrows");
eq(CC.search(CL, "  "), [], "search: blank query");
eq(CC.search(CL, "zzzz"), [], "search: no match");
ok(CC.search(CL, "a", 40).length === 40, "search: limit respected");
ok(CC.search(CL, "ottawa").length >= 1 && CC.search(CL, "Ottawa")[0].name.indexOf("Ottawa") === 0, "search: case-insensitive, prefix ranked first");
eq(CC.settingsFor(CC.byId(CL, "on-118")), { cityPageId: "on-118", alertBbox: "-75.710,45.385,-75.670,45.415",
    forecastPageUrl: "https://weather.gc.ca/en/location/index.html?coords=45.4,-75.69",
    alertsPageUrl: "https://weather.gc.ca/en/location/index.html?coords=45.4,-75.69" }, "settingsFor Ottawa");
eq(CC.label(CC.byId(CL, "qc-147")), "Montréal, QC", "label");
eq(CC.search(CL, "st johns", 3)[0].name, "St. John's", "search: periods and apostrophes ignored");
eq(CC.search(CL, "port-aux", 3)[0].name, "Channel-Port aux Basques", "search: hyphen in query matches a space");
eq(CC.search(CL, "grand falls-windsor", 3)[0].name, "Grand Falls-Windsor", "search: hyphenated names");
eq(CC.search(CL, "sault ste. marie", 3)[0].name, "Sault Ste. Marie", "search: query with periods still matches");

// ---------------------------------------------------------------- 9. update checks
const U = lib.loadQmlLib("code/updates.js");
const meta = JSON.parse(fs.readFileSync(require("path").join(lib.PKG, "..", "metadata.json"), "utf8"));
ok(U.isVersion(meta.KPlugin.Version), "metadata.json version is a plain decimal: " + meta.KPlugin.Version);
// Always two decimals (1.20, not 1.2): GitHub orders releases as semantic versions, which read 1.2 as minor 2
// and so put it below 1.12. With two decimals that order and the widget's numeric comparison agree.
ok(/^\d+\.\d\d$/.test(meta.KPlugin.Version), "metadata.json version has two decimals (X.YZ): " + meta.KPlugin.Version);
eq([U.isNewer("1.20", "1.12"), U.isNewer("1.21", "1.20"), U.isNewer("1.10", "1.1"), U.isNewer("1.2", "1.20"), U.isNewer("2.00", "1.99")],
    [true, true, false, false, true], "isNewer: two-decimal versions, and 1.2 equals 1.20");
eq([U.isNewer("1.1", "1.09"), U.isNewer("1.11", "1.1"), U.isNewer("2.0", "1.99"), U.isNewer("1.1", "1.1"), U.isNewer("1.0", "1.1")],
    [true, true, true, false, false], "isNewer compares decimals");
eq([U.isNewer("v1.2", "1.1"), U.isNewer("", "1.1"), U.isNewer("1.2", ""), U.isNewer("1.2.3", "1.1"), U.isNewer("abc", "1.0")],
    [true, false, false, false, false], "isNewer: v prefix ok, junk never newer");
const A = "https://github.com/gravitypump/plasma-ec-weather/releases/download/v1.2/plasma-ec-weather-1.2.plasmoid";
eq([U.isTrustedAsset(A),
    U.isTrustedAsset(A.replace("gravitypump", "someoneelse")),
    U.isTrustedAsset(A.replace(".plasmoid", ".sh")),
    U.isTrustedAsset(A + "?x=1"),
    U.isTrustedAsset(A.replace("plasma-ec-weather-1.2", "a$(rm -rf ~)")),
    U.isTrustedAsset("http://github.com/gravitypump/plasma-ec-weather/releases/download/v1.2/x.plasmoid")],
    [true, false, false, false, false, false], "only this repo's https .plasmoid assets are trusted");
const rel = U.parseRelease({ tag_name: "v1.2", html_url: "https://github.com/gravitypump/plasma-ec-weather/releases/tag/v1.2",
    body: "## What's new\n\n- **Faster** search\n- See [docs](https://x)\n", draft: false, prerelease: false,
    published_at: "2027-01-01T00:00:00Z",
    assets: [{ browser_download_url: "https://evil.example/x.plasmoid" }, { browser_download_url: A }] });
eq(rel, { version: "1.2", url: "https://github.com/gravitypump/plasma-ec-weather/releases/tag/v1.2",
    notes: "What's new\n\n• Faster search\n• See docs", asset: A, published: "2027-01-01T00:00:00Z" }, "parseRelease");
eq([U.parseRelease({ tag_name: "v1.3", draft: true }), U.parseRelease({ tag_name: "nightly" }), U.parseRelease(null)],
    [null, null, null], "parseRelease skips drafts, odd tags, junk");
eq(U.parseRelease({ tag_name: "1.2", html_url: "https://evil.example/" }).url, U.RELEASES_URL, "release url limited to this repo");
eq(U.parseRelease({ tag_name: "v1.30", assets: [{ browser_download_url: A }] }).asset, "",
    "an asset from another release (v1.2 file offered as v1.30) is refused");
eq([U.assetVersion(A), U.assetVersion("https://github.com/gravitypump/plasma-ec-weather/releases/download/v1.23/plasma-ec-weather.plasmoid"), U.assetVersion("x")],
    ["1.2", "1.23", ""], "assetVersion");
ok(U.installCommand(A).indexOf("--proto =https --proto-redir =https") !== -1 && U.installCommand(A).indexOf("--https-only") !== -1,
    "installCommand downloads over https only");
eq(U.parseMetadata(meta).version, meta.KPlugin.Version, "parseMetadata reads metadata.json");
const cmd = U.installCommand(A);
ok(cmd.indexOf('"' + A + '"') !== -1 && cmd.indexOf("kpackagetool6 -t Plasma/Applet -u") !== -1, "installCommand downloads and upgrades");
eq(U.installCommand("https://evil.example/x.plasmoid"), "", "installCommand refuses untrusted urls");
eq([U.ago("2027-01-01T00:00:00Z", Date.parse("2027-01-01T00:00:20Z")), U.ago("2027-01-01T00:00:00Z", Date.parse("2027-01-01T00:05:00Z")),
    U.ago("2027-01-01T00:00:00Z", Date.parse("2027-01-01T03:00:00Z")), U.ago("2027-01-01T00:00:00Z", Date.parse("2027-01-03T00:00:00Z")), U.ago("", 0)],
    ["just now", "5 minutes ago", "3 hours ago", "2 days ago", "never"], "ago");

// ---------------------------------------------------------------- 10. size setting
const SZ = lib.loadQmlLib("code/sizing.js");
eq([SZ.clamp(1), SZ.clamp(0.5), SZ.clamp(1.5), SZ.clamp(0.3), SZ.clamp(9), SZ.clamp(0.7000000001), SZ.clamp(1.04), SZ.clamp(1.05)],
    [1, 0.5, 1.5, 0.5, 1.5, 0.7, 1, 1.1], "clamp: range and 0.1 steps");
eq([SZ.clamp(undefined), SZ.clamp(null), SZ.clamp(""), SZ.clamp("abc"), SZ.clamp(NaN), SZ.clamp("1.2")],
    [1, 1, 1, 1, 1, 1.2], "clamp: junk gives 1, numeric strings read");
eq([SZ.step(1, 1), SZ.step(1, -1), SZ.step(1.5, 1), SZ.step(0.5, -1), SZ.step(0.7, 1)], [1.1, 0.9, 1.5, 0.5, 0.8], "step stays on 0.1s in range");
eq([SZ.cardSize(1), SZ.cardSize(0.5), SZ.cardSize(1.5), SZ.cardSize(0.7)],
    [{ width: 700, height: 560 }, { width: 350, height: 280 }, { width: 1050, height: 840 }, { width: 490, height: 392 }], "cardSize");
eq([SZ.label(1), SZ.label(0.5), SZ.label(1.5), SZ.label(1.2)], ["1.0×", "0.5×", "1.5×", "1.2×"], "label");
eq([0.5, 0.6, 0.7, 0.9, 1, 1.1, 1.3, 1.4, 1.5].map(SZ.describe),
    ["Compact", "Compact", "Smaller", "Smaller", "Default size", "Larger", "Larger", "Extra large", "Extra large"], "describe");
eq(SZ.stops(), [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5], "stops");
// Placement on a 1536x864 desktop; the card starts in the top-right corner like the author's.
const AREA = { width: 1536, height: 864 };
const TR = { x: 816, y: 32, width: 700, height: 560 };
eq(SZ.anchorFor(TR, AREA), { right: true, bottom: false }, "anchorFor: top-right card keeps top-right");
eq(SZ.anchorFor({ x: 20, y: 500, width: 300, height: 300 }, AREA), { right: false, bottom: true }, "anchorFor: bottom-left card");
eq(SZ.anchorFor({ x: 0, y: 0, width: 1536, height: 864 }, AREA), { right: false, bottom: false }, "anchorFor: ties go top-left");
eq(SZ.anchorFor({ x: 486, y: 0, width: 1050, height: 900 }, AREA), { right: true, bottom: false }, "anchorFor: overhang counts as no gap");
eq(SZ.resize(TR, SZ.cardSize(1.5), { right: true, bottom: false }), { x: 466, y: 32, width: 1050, height: 840 }, "resize keeps top-right");
eq(SZ.resize(TR, SZ.cardSize(0.5), { right: false, bottom: true }), { x: 816, y: 312, width: 350, height: 280 }, "resize keeps bottom-left");
eq(SZ.clampTo({ x: 466, y: 32, width: 1050, height: 840 }, AREA), { x: 466, y: 24, width: 1050, height: 840 }, "clampTo pulls the card on screen");
eq(SZ.clampTo({ x: -10, y: -5, width: 2000, height: 1000 }, AREA), { x: 0, y: 0, width: 2000, height: 1000 }, "clampTo: oversized card pinned top-left");
// Round trip 1.0 -> 1.5 -> 0.5 -> 1.0: the wanted rect is not clamped, so the card comes back exactly.
let want = TR;
const anc = SZ.anchorFor(TR, AREA);
for (const k of [1.5, 0.5, 0.8, 1.3, 1]) want = SZ.resize(want, SZ.cardSize(k), anc);
eq(SZ.clampTo(want, AREA), TR, "size round trip returns to the starting place");
const xml = fs.readFileSync(require("path").join(lib.PKG, "config", "main.xml"), "utf8");
ok(/<entry name="widgetScale" type="Double"><default>1\.0<\/default><min>0\.5<\/min><max>1\.5<\/max><\/entry>/.test(xml), "main.xml widgetScale entry");
const pageQml = fs.readFileSync(require("path").join(lib.PKG, "ui", "settings", "ConfigPage.qml"), "utf8");
ok(/property real cfg_widgetScale\n/.test(pageQml) && /property real cfg_widgetScaleDefault\n/.test(pageQml), "ConfigPage declares cfg_widgetScale");
const cfgQml = fs.readFileSync(require("path").join(lib.PKG, "config", "config.qml"), "utf8");
ok(cfgQml.indexOf('"ConfigLocation.qml"') < cfgQml.indexOf('"ConfigSize.qml"'), "Size page listed after Location");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
