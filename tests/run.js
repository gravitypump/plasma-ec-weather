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
    // No-percent hedged wording is "Risk", not 70%+ (pop 30 so it still outranks a dry period).
    ["Cloudy. Risk of freezing drizzle. Low minus 1.", 30, "Risk", false, true],
    ["Mainly sunny. Risk of a thunderstorm. High 28.", 30, "Risk", false, true],
    ["Cloudy with chance of showers. Low 8.", 30, "Risk", false, true],
    ["Cloudy with a slight chance of flurries. Low minus 2.", 30, "Risk", false, true],
    ["Cloudy. Risk of freezing drizzle. Rain beginning in the afternoon. Low minus 1.", 70, "70%+", true],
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
for (const [text, pop, label, inferred, risk] of POP_CASES) {
    eq(E.parsePop(text), { pop: pop, popLabel: label, popInferred: inferred, popRisk: !!risk }, "parsePop(" + JSON.stringify(text) + ")");
}
eq(E.parsePop("Cloudy. Risk of freezing drizzle.", "fr"), { pop: 30, popLabel: "Risque", popInferred: false, popRisk: true }, "parsePop: French Risque");
eq(E.parsePop("Rain.", "fr").popLabel, "70%+", "parsePop: plain wording stays 70%+ in French");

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
const A = "https://github.com/gravitypump/plasma-gp-weather/releases/download/v1.2/plasma-gp-weather-1.2.plasmoid";
eq([U.isTrustedAsset(A),
    U.isTrustedAsset(A.replace("gravitypump", "someoneelse")),
    U.isTrustedAsset(A.replace(".plasmoid", ".sh")),
    U.isTrustedAsset(A + "?x=1"),
    U.isTrustedAsset(A.replace("plasma-gp-weather-1.2", "a$(rm -rf ~)")),
    U.isTrustedAsset("http://github.com/gravitypump/plasma-gp-weather/releases/download/v1.2/x.plasmoid")],
    [true, false, false, false, false, false], "only this repo's https .plasmoid assets are trusted");
const rel = U.parseRelease({ tag_name: "v1.2", html_url: "https://github.com/gravitypump/plasma-gp-weather/releases/tag/v1.2",
    body: "## What's new\n\n- **Faster** search\n- See [docs](https://x)\n", draft: false, prerelease: false,
    published_at: "2027-01-01T00:00:00Z",
    assets: [{ browser_download_url: "https://evil.example/x.plasmoid" }, { browser_download_url: A }] });
eq(rel, { version: "1.2", url: "https://github.com/gravitypump/plasma-gp-weather/releases/tag/v1.2",
    notes: "What's new\n\n• Faster search\n• See docs", asset: A, published: "2027-01-01T00:00:00Z" }, "parseRelease");
eq([U.parseRelease({ tag_name: "v1.3", draft: true }), U.parseRelease({ tag_name: "nightly" }), U.parseRelease(null)],
    [null, null, null], "parseRelease skips drafts, odd tags, junk");
eq(U.parseRelease({ tag_name: "1.2", html_url: "https://evil.example/" }).url, U.RELEASES_URL, "release url limited to this repo");
eq(U.parseRelease({ tag_name: "v1.30", assets: [{ browser_download_url: A }] }).asset, "",
    "an asset from another release (v1.2 file offered as v1.30) is refused");
eq([U.assetVersion(A), U.assetVersion("https://github.com/gravitypump/plasma-gp-weather/releases/download/v1.23/plasma-gp-weather.plasmoid"), U.assetVersion("x")],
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

// ---------------------------------------------------------------- 11. language (fr display, English parsing)
const mfr = E.buildModel(city, alertsSample, fixtureNow, LINKS, { lang: "fr" });
eq(lib.validateModel(mfr, { expectPeriods: 12, expectHourly: 24 }), [], "French fixture model shape");
eq([m.lang, mfr.lang, E.buildModel(city, null, fixtureNow, LINKS).lang, E.buildModel(city, null, fixtureNow, LINKS, { lang: "de" }).lang],
    ["en", "fr", "en", "en"], "model.lang (default and unknown -> en)");
eq([mfr.stationName, mfr.regionName], ["Aéroport int. Pearson de Toronto", "ville de Toronto"], "French station and region");
eq(mfr.current.condition, city.properties.currentConditions.condition.fr, "French current condition");
eq(mfr.hourly[0].condition, city.properties.hourlyForecastGroup.hourlyForecasts[0].condition.fr, "French hourly condition");
eq(mfr.days.map(d => d.label), ["Aujourd'hui", "lun.", "mar.", "mer.", "jeu.", "ven."], "French day labels");
eq(mfr.days.map(d => d.shortLabel), ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven."], "French short labels");
eq(mfr.days.map(d => d.key), m.days.map(d => d.key), "day keys are language-free");
eq(mfr.periods[0].name, city.properties.forecastGroup.forecasts[0].period.textForecastName.fr, "French period name");
eq(mfr.periods[0].text, city.properties.forecastGroup.forecasts[0].textSummary.fr, "French period text");
eq(mfr.periods[0].summary, city.properties.forecastGroup.forecasts[0].abbreviatedForecast.textSummary.fr, "French period summary");
// Parsing is language-independent: everything but the display strings is identical.
function stripText(model) {
    const c = JSON.parse(JSON.stringify(model));
    delete c.lang; delete c.stationName; delete c.regionName; delete c.current.condition;
    c.hourly.forEach(h => delete h.condition);
    c.periods.forEach(p => { delete p.name; delete p.summary; delete p.text; if (p.uv) delete p.uv.category; if (p.windChill) delete p.windChill.text; });
    c.days.forEach(d => { delete d.label; delete d.shortLabel;
        for (const k of ["day", "night"]) if (d[k]) { delete d[k].name; delete d[k].summary; delete d[k].text; } });
    c.alerts.forEach(a => { delete a.title; delete a.shortTitle; delete a.text; delete a.area; delete a.impact; delete a.confidence; });
    return c;
}
eq(stripText(mfr), stripText(m), "French and English models differ only in display strings");
eq(mfr.days.map(d => [d.pop, d.popLabel, d.precipType, d.amountText]), m.days.map(d => [d.pop, d.popLabel, d.precipType, d.amountText]),
    "POP/type/amounts parsed from English in French mode");
ok(mfr.days.every((d, i) => d.day === null || mfr.periods.indexOf(d.day) >= 0), "French days share period objects");
eq(E.formatRange({ lo: 0, hi: 2.5, upTo: true }, "cm", "fr"), "jusqu'à 2,5 cm", "formatRange French");
eq(E.formatRange({ lo: 10, hi: 20, upTo: false }, "mm", "fr"), "10–20 mm", "formatRange French range");
// Alerts in French (flat *_fr fields), falling back to English when the French is empty
const frFeat = feat({ alert_name_fr: "avertissement de pluie", alert_short_name_fr: "Pluie", alert_text_fr: "Texte fr",
    feature_name_fr: "ville de Toronto", impact_en: "Moderate", impact_fr: "modéré", confidence_en: "High", confidence_fr: "élevée" });
const alFr = E.parseAlerts({ features: [frFeat] }, NOW, "fr")[0];
eq([alFr.title, alFr.shortTitle, alFr.text, alFr.area, alFr.impact, alFr.confidence],
    ["Avertissement de pluie", "Pluie", "Texte fr", "ville de Toronto", "modéré", "élevée"], "alert in French");
const alEn = E.parseAlerts({ features: [frFeat] }, NOW, "en")[0];
eq([alEn.title, alEn.shortTitle, alEn.text, alEn.area, alEn.impact, alEn.confidence],
    ["Rainfall warning", "Rainfall", "x", "City of Toronto", "moderate", "high"], "alert impact/confidence in English (lower case)");
const alNo = E.parseAlerts({ features: [feat({})] }, NOW, "fr")[0];
eq([alNo.title, alNo.area, alNo.text, alNo.impact, alNo.confidence], ["Rainfall warning", "City of Toronto", "x", "", ""],
    "French alert with no French fields falls back to English");
eq(cw2.map(a => [a.impact, a.confidence]), [["", ""], ["", ""], ["", ""]], "city page warnings have empty impact/confidence");
const cwFr = E.parseCityPageWarnings({ properties: { region: { en: "Greater Victoria", fr: "Grand Victoria" }, warnings: [
    { type: { en: "warning" }, alertColourLevel: { en: "yellow" }, description: { en: "YELLOW WARNING - WIND", fr: "AVERTISSEMENT JAUNE - VENT" } }] } }, NOW, "fr");
eq([cwFr[0].title, cwFr[0].area, cwFr[0].colour], ["Avertissement jaune - vent", "Grand Victoria", "yellow"], "city page warning in French");

// ---------------------------------------------------------------- 12. risk wording in a model
function lp(tfn, value, text, extra) {   // like fp(), plus uv/windChill blocks and French text
    const f = fp(tfn, value, text, extra);
    if (extra && extra.uv) f.uv = { category: { en: extra.uv[1], fr: extra.uv[2] }, index: { en: String(extra.uv[0]), fr: String(extra.uv[0]) },
        textSummary: { en: "UV index " + extra.uv[0], fr: "Indice UV " + extra.uv[0] } };
    if (extra && extra.wc !== undefined) f.windChill = { textSummary: { en: "Wind chill minus " + (-extra.wc) + ".", fr: "Refroidissement éolien moins " + (-extra.wc) + "." },
        calculated: { en: String(extra.wc), fr: String(extra.wc) } };
    return f;
}
syn = { properties: { forecastGroup: { timestamp: { en: "2026-12-14T10:00:00Z" }, forecasts: [
    lp("Today", "Monday", "Cloudy. Risk of freezing drizzle. High 1.", { temp: 1, uv: [2, "low", "bas"] }),
    lp("Tonight", "Monday night", "Cloudy. Low minus 4.", { temp: -4, cls: "low", wc: -9 }),
    lp("Tuesday", "Tuesday", "Sunny. High minus 2.", { temp: -2, icon: 0, uv: [5, "moderate", "modéré"], wc: -12 }),
    lp("Tuesday night", "Tuesday night", "Clear. Low minus 15.", { temp: -15, cls: "low", wc: -24 }),
    lp("Wednesday", "Wednesday", "Cloudy. High 0.", { temp: 0 }),
] } } };
sm = E.buildModel(syn, null, Date.parse("2026-12-14T10:00:00Z"), LINKS);
eq(lib.validateModel(sm), [], "uv/windChill synthetic model shape");
eq([sm.periods[0].popLabel, sm.periods[0].pop, sm.periods[0].popRisk, sm.days[0].popLabel, sm.days[0].pop, sm.days[0].popRisk],
    ["Risk", 30, true, "Risk", 30, true], "Risk wording reaches period and day");
eq(sm.periods[1].popRisk, false, "dry period popRisk false");
eq(E.buildModel(syn, null, Date.parse("2026-12-14T10:00:00Z"), LINKS, { lang: "fr" }).days[0].popLabel, "Risque", "Risque in French day");
eq(sm.periods[0].uv, { index: 2, category: "low" }, "period uv");
eq(sm.periods[0].windChill, null, "no wind chill block -> null");
eq(sm.periods[1].uv, null, "no uv block -> null");
eq(sm.periods[1].windChill, { value: -9, text: "Wind chill minus 9." }, "period windChill");
eq(sm.days[0].uv, { index: 2, category: "low" }, "day uv");
eq(sm.days[0].windChill, { value: -9, text: "Wind chill minus 9." }, "day windChill from the night half");
eq([sm.days[1].uv.index, sm.days[1].windChill.value], [5, -24], "day takes highest uv and lowest wind chill of its halves");
eq([sm.days[2].uv, sm.days[2].windChill], [null, null], "day with neither -> null");
const smFr = E.buildModel(syn, null, Date.parse("2026-12-14T10:00:00Z"), LINKS, { lang: "fr" });
eq([smFr.days[1].uv, smFr.days[1].windChill], [{ index: 5, category: "modéré" }, { value: -24, text: "Refroidissement éolien moins 24." }], "uv/windChill in French");
// odd shapes never throw
const odd = E.parsePeriod({ uv: { index: { en: "abc" } }, windChill: { calculated: { en: "" } } }, "en");
eq([odd.uv, odd.windChill], [null, null], "unusable uv/windChill -> null");
eq(E.parsePeriod({ uv: { category: { en: "low", fr: "bas" } } }, "fr").uv, { index: null, category: "bas" }, "uv with category only");

// ---------------------------------------------------------------- 13. normals
eq(m.normals, { highC: 2, lowC: -6 }, "normals from the Toronto fixture");
eq(mfr.normals, { highC: 2, lowC: -6 }, "normals in French mode");
eq(E.buildModel({ properties: { forecastGroup: { regionalNormals: { temperature: [{ class: { en: "low" }, value: { en: -12 } }] } } } }, null, NOW, null).normals,
    { highC: null, lowC: -12 }, "normals with only a low");
eq(E.buildModel({ properties: { forecastGroup: { forecasts: [] } } }, null, NOW, null).normals, null, "no normals -> null");

// ---------------------------------------------------------------- 14. AQHI
const aqhiObs = lib.loadJson("aqhi-toronto.json");
const aqhiFc = lib.loadJson("aqhi-forecast-toronto.json");
const TOR = { lat: 43.65, lon: -79.38 };
const aqNow = Date.parse("2026-12-15T04:15:00Z");
const aq = E.parseAqhi(aqhiObs, aqhiFc, TOR.lat, TOR.lon, "en", aqNow);
eq(lib.validateModel(Object.assign({}, m, { aqhi: aq })), [], "model with aqhi validates");
eq([aq.value, aq.category, aq.location, aq.observed], [2, "low", "Toronto Downtown", "2026-12-15T03:00:00Z"], "live sample: nearest station, newest reading");
ok(aq.forecastMax !== null && aq.forecastMax >= 1, "live sample: forecast max present (" + aq.forecastMax + ")");
eq(E.parseAqhi(aqhiObs, aqhiFc, TOR.lat, TOR.lon, "fr", aqNow).location, "centre-ville de Toronto", "French station name");
eq([E.aqhiStationId(aqhiObs, TOR.lat, TOR.lon, aqNow), E.aqhiStationId(aqhiObs, 43.45, -79.71, aqNow), E.aqhiStationId(null, 1, 2, aqNow)],
    ["FCWYG", "FCGKZ", ""], "aqhiStationId follows parseAqhi");
eq(E.parseAqhi(aqhiObs, null, TOR.lat, TOR.lon, "en", aqNow).forecastMax, null, "no forecast -> forecastMax null");
eq(E.parseAqhi(aqhiObs, aqhiFc, 43.45, -79.71, "en", aqNow).location, "Oakville", "nearest station follows the city");
eq(E.parseAqhi(aqhiObs, aqhiFc, TOR.lat, TOR.lon, "en", aqNow + 7 * 3600000), null, "readings older than 6 h are ignored");
eq(E.buildModel(city, null, fixtureNow, LINKS, { lang: "en", aqhi: aq }).aqhi, aq, "buildModel passes opts.aqhi through");
eq(m.aqhi, null, "model.aqhi null by default");
function ao(id, name, lon, lat, time, v) {
    return { geometry: { coordinates: [lon, lat] }, properties: { location_id: id, location_name_en: name, observation_datetime: time, aqhi: v } };
}
const T0 = "2026-12-15T03:00:00Z";
const synObs = { features: [ao("A", "Far", -79.0, 43.65, T0, 9.2), ao("B", "Near", -79.37, 43.66, "2026-12-15T02:00:00Z", 4.4),
    ao("B", "Near", -79.37, 43.66, T0, 6.6), ao("C", "Nowhere", -79.38, 43.65, T0, null)] };
eq(E.parseAqhi(synObs, null, 43.65, -79.38, "en", aqNow), { value: 7, category: "high", location: "Near", observed: T0, forecastMax: null },
    "synthetic: nearest station with a value, newest reading, rounds 6.6 to 7");
eq([2.4, 3.4, 3.5, 6.4, 6.5, 10.4, 10.5, 14].map(v => E.parseAqhi({ features: [ao("A", "A", -79.38, 43.65, T0, v)] }, null, 43.65, -79.38, "en", aqNow).category),
    ["low", "low", "moderate", "moderate", "high", "high", "very high", "very high"], "category bands");
eq(E.parseAqhi({ features: [ao("A", "A", -79.38, 43.65, T0, 0.3)] }, null, 43.65, -79.38, "en", aqNow).value, 1, "value never below 1");
eq(E.parseAqhi({ features: [ao("A", "A", -79.38, 43.65, T0, 12.4)] }, null, 43.65, -79.38, "en", aqNow).value, 12, "11+ kept as the number (card shows 10+)");
const synFc = { features: [
    { properties: { location_id: "B", publication_datetime: "2026-12-14T22:00:00Z", forecast_datetime: "2026-12-15T10:00:00Z", aqhi: 3 } },
    { properties: { location_id: "B", publication_datetime: "2026-12-14T22:00:00Z", forecast_datetime: "2026-12-15T16:00:00Z", aqhi: 5 } },
    { properties: { location_id: "B", publication_datetime: "2026-12-14T22:00:00Z", forecast_datetime: "2026-12-17T16:00:00Z", aqhi: 9 } },  // beyond 24 h
    { properties: { location_id: "B", publication_datetime: "2026-12-12T11:00:00Z", forecast_datetime: "2026-12-15T11:00:00Z", aqhi: 8 } },  // old publication
    { properties: { location_id: "A", publication_datetime: "2026-12-14T22:00:00Z", forecast_datetime: "2026-12-15T11:00:00Z", aqhi: 10 } },  // other station
] };
eq(E.parseAqhi(synObs, synFc, 43.65, -79.38, "en", aqNow).forecastMax, 5, "forecastMax: this station, newest publication, next 24 h");
for (const bad of [null, undefined, {}, [], "x", { features: [null, {}, { properties: {} }, { properties: { aqhi: "n/a" } }] }]) {
    eq(E.parseAqhi(bad, bad, 43.65, -79.38, "en", aqNow), null, "parseAqhi(" + JSON.stringify(bad) + ") -> null");
}

// ---------------------------------------------------------------- 15. bundled sample model (fixtureMode 1)
const sample = lib.loadJson("sample-model.json");
eq(JSON.stringify(lib.loadQmlFixture("sampleModel.js")), JSON.stringify(sample), "sampleModel.js == sample-model.json");
(function () {
    // The JSON copies of day.day/night are separate objects; relink them to the periods so the shape check applies.
    const sm2 = JSON.parse(JSON.stringify(sample));
    sm2.days.forEach(d => ["day", "night"].forEach(k => {
        if (d[k]) d[k] = sm2.periods.find(p => JSON.stringify(p) === JSON.stringify(d[k])) || d[k];
    }));
    eq(lib.validateModel(sm2, { expectPeriods: 12 }), [], "sample model shape");
})();
ok(sample.days.some(d => d.uv) && sample.days.some(d => d.windChill) && sample.normals && sample.aqhi, "sample shows uv, wind chill, normals and aqhi");
ok(sample.alerts.some(a => a.impact && a.confidence) && sample.days.some(d => d.popRisk), "sample shows alert impact/confidence and a Risk day");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
