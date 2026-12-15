#!/usr/bin/env node
// Print buildModel() JSON for the fixtures (what fixtureMode 2 shows in the widget).
// Usage: node tests/dump-model.js [sample|empty|none] [--summary] [--fr]
//   sample (default): citypage-toronto.json + alerts-toronto-sample.json
//   empty:            citypage-toronto.json + alerts-toronto-empty.json
//   none:             citypage-toronto.json + null alerts (city page warnings fallback)
// "now" is pinned to the fixture's lastUpdated so the test alerts never expire.
"use strict";
const lib = require("./lib");
const E = lib.loadEcParse();

const which = process.argv.find(a => ["sample", "empty", "none"].indexOf(a) >= 0) || "sample";
const city = lib.loadJson("citypage-toronto.json");
const alerts = which === "sample" ? lib.loadJson("alerts-toronto-sample.json")
    : which === "empty" ? lib.loadJson("alerts-toronto-empty.json") : null;
const links = { forecast: "https://weather.gc.ca/en/location/index.html?coords=43.655,-79.383",
    alerts: "https://weather.gc.ca/warnings/report_e.html?ON61" };
const lang = process.argv.indexOf("--fr") >= 0 ? "fr" : "en";
const m = E.buildModel(city, alerts, Date.parse(city.properties.lastUpdated), links, { lang: lang });

if (process.argv.indexOf("--summary") >= 0) console.log(lib.summarize(m));
else console.log(JSON.stringify(m, null, 1));
