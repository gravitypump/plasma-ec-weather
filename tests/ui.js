#!/usr/bin/env node
// Tests for code/i18n.js (card strings, time formats, countdowns, chip rules). Run: node tests/ui.js
"use strict";
const lib = require("./lib");
const I = lib.loadQmlLib("code/i18n.js");

let pass = 0, fail = 0;
function ok(cond, msg) {
    if (cond) pass++;
    else { fail++; console.log("FAIL: " + msg); }
}
function eq(actual, expected, msg) {
    const a = JSON.stringify(actual), e = JSON.stringify(expected);
    ok(a === e, msg + "\n      got      " + a + "\n      expected " + e);
}
const NB = " ";

// ---- both tables cover the same keys
eq(Object.keys(I.fr).sort(), Object.keys(I.en).sort(), "fr and en tables have the same keys");
for (const k of Object.keys(I.en)) {
    const a = (I.en[k].match(/\{\d\}/g) || []).sort().join(), b = (I.fr[k].match(/\{\d\}/g) || []).sort().join();
    ok(a === b, "placeholders match for " + k);
}
eq(I.tr("en", "nope"), "nope", "unknown key returns the key");
eq(I.tr("de", "wind"), "Wind", "unknown language falls back to English");
eq(I.tr("fr", "normal", "2°", "−6°"), "Normale 2° / −6°", "French normals");

// ---- times (local time of a fixed date)
const d = new Date(2026, 11, 14, 16, 41);
const am = new Date(2026, 11, 14, 0, 5);
eq(I.time("en", false, d), "4:41 PM", "en 12h");
eq(I.time("en", true, d), "16:41", "en 24h");
eq(I.time("fr", true, d), "16" + NB + "h" + NB + "41", "fr 24h");
eq(I.time("fr", false, d), "4:41 PM", "fr 12h");
eq(I.time("en", false, am), "12:05 AM", "midnight 12h");
eq(I.time("en", true, am), "00:05", "midnight 24h");
eq(I.time("en", false, ""), "", "empty time");
eq(I.hour("en", false, d), "4 PM", "hour 12h");
eq(I.hour("en", true, d), "16:00", "hour 24h");
eq(I.hour("fr", true, d), "16" + NB + "h", "fr hour 24h");

// ---- dates
eq(I.longDate("en", "2026-12-14"), "Monday, December 14", "en long date");
eq(I.longDate("fr", "2026-12-14"), "lundi 14 décembre", "fr long date");
eq(I.weekdayLong("fr", "2026-12-14"), "Lundi", "fr weekday capitalised");
eq(I.monthDay("fr", "2026-12-14"), "14 décembre", "fr month day");
eq(I.monthDay("en", "2026-12-14"), "December 14", "en month day");
eq(I.weekday("fr", d), "lun.", "fr short weekday");
eq(I.dayTime("en", false, d, d.getTime()), "4:41 PM", "dayTime same day");
eq(I.dayTime("en", true, d, d.getTime() + 86400000), "Mon 16:41", "dayTime other day");

// ---- data age
const MIN = 60000;
eq(I.ageText("en", 20000), "updated just now", "age <1 min");
eq(I.ageText("en", -5 * MIN), "updated just now", "negative age");
eq(I.ageText("en", 12 * MIN), "updated 12 min ago", "age min");
eq(I.ageText("en", 119 * MIN), "updated 1 h ago", "age hours floor");
eq(I.ageText("en", 120 * MIN), "updated 2 h ago", "age 2 h");
eq(I.ageText("en", 50 * 60 * MIN), "updated 2 d ago", "age days");
eq(I.ageText("fr", 12 * MIN), "mis à jour il y a 12 min", "fr age min");
eq(I.ageText("fr", 3 * 60 * MIN), "mis à jour il y a 3 h", "fr age h");

// ---- countdown
eq(I.duration("en", 130 * MIN), "2 h 10 min", "duration h m");
eq(I.duration("fr", 130 * MIN), "2 h 10", "fr duration h m");
eq(I.duration("en", 45 * MIN), "45 min", "duration min");
eq(I.duration("fr", 45 * MIN), "45 min", "fr duration min");
eq(I.duration("en", 120 * MIN), "2 h", "duration whole hours");
eq(I.duration("en", 10000), "1 min", "duration rounds up");
eq(I.duration("en", 61 * MIN - 1), "1 h 1 min", "duration ceil boundary");

// ---- next sun event (local times; the dates of the inputs don't matter)
const rise = new Date(2026, 11, 14, 7, 45).toISOString(), set = new Date(2026, 11, 14, 16, 41).toISOString();
const at = (h, m, day) => new Date(2026, 11, day || 14, h, m).getTime();
eq(I.nextSun(rise, set, at(5, 0)).kind, "sunrise", "before dawn");
eq(I.nextSun(rise, set, at(12, 0)).kind, "sunset", "midday");
eq(I.nextSun(rise, set, at(12, 0)).inMs, (4 * 60 + 41) * MIN, "midday countdown");
eq(I.nextSun(rise, set, at(20, 0)).kind, "sunrise", "after dusk");
eq(I.nextSun(rise, set, at(20, 0)).inMs, (11 * 60 + 45) * MIN, "overnight countdown");
eq(I.nextSun(rise, set, at(1, 0, 15)).kind, "sunrise", "after midnight, stale model dates");
eq(I.nextSun(null, null, at(12, 0)), null, "no sun data");
eq(I.nextSun(null, set, at(20, 0)).kind, "sunset", "only sunset known");
eq(I.sunText("en", rise, set, at(14, 30)), "Sunset in 2 h 11 min", "sun text en");
eq(I.sunText("fr", rise, set, at(14, 30)), "Coucher du soleil dans 2 h 11", "sun text fr");
eq(I.sunText("fr", rise, set, at(6, 45)), "Lever du soleil dans 1 h", "sunrise text fr");

// ---- chips
eq([0, 3, 9, 10].map(m => I.uvShown(0, m)), [false, true, true, false], "UV auto by month");
eq([0, 2, 3, 10, 11].map(m => I.windChillShown(0, m)), [true, true, false, true, true], "wind chill auto by month");
ok(I.uvShown(1, 0) && !I.uvShown(2, 6), "UV On/Off override");
ok(I.windChillShown(1, 6) && !I.windChillShown(2, 0), "wind chill On/Off override");
eq(I.uvLabel("en", 3), "UV 3", "uv label");
eq(I.uvLabel("fr", 7.4), "UV 7", "uv label rounds");
eq(I.uvLabel("en", null), "", "uv label empty");
eq(I.windChillLabel("en", -21), "Windchill −21", "windchill label");
eq(I.windChillLabel("en", -21, true), "WC −21", "windchill short");
eq(I.windChillLabel("fr", -20.6), "Refroid. −21", "fr windchill rounds");
eq(I.windChillLabel("en", null), "", "windchill empty");
eq(I.windChillLabel("en", 0), "Windchill 0", "windchill zero");
eq(I.chipLabel("Windchill −21", "WC −21", 80, 90), "Windchill −21", "chip fits");
eq(I.chipLabel("Windchill −21", "WC −21", 95, 90), "WC −21", "chip falls back");

// ---- AQHI
eq([1, 3, 4, 6, 7, 10, 11, 14].map(I.aqhiCategory), ["low", "low", "moderate", "moderate", "high", "high", "very high", "very high"], "AQHI bands");
eq(I.aqhiCategory(0), "", "AQHI 0 invalid");
eq(I.aqhiValueText(12), "10+", "AQHI 10+");
eq(I.aqhiValueText(3), "3", "AQHI plain");
eq(I.aqhiLine("en", 3), "Air quality 3 · Low risk", "AQHI line en");
eq(I.aqhiLine("fr", 3), "Qualité de l'air 3 · Risque faible", "AQHI line fr");
eq(I.aqhiLine("en", 12), "Air quality 10+ · Very high risk", "AQHI very high");
eq(I.aqhiLine("en", null), "", "AQHI missing");

// ---- misc
eq(I.normalsLine("en", 2, -6), "Normal 2° / −6°", "normals en");
eq(I.normalsLine("fr", 2, -6), "Normale 2° / −6°", "normals fr");
eq(I.normalsLine("en", null, null), "", "normals none");
eq(I.wind("en", 20, "NW"), "NW 20 km/h", "wind en");
eq(I.wind("fr", 20, "NW"), "NO 20 km/h", "wind fr direction");
eq(I.wind("fr", 0, "N"), "Calme", "calm fr");
eq(I.wind("en", null, "N"), "–", "wind missing");
eq(I.feelsKind("fr", "wind chill"), "refroidissement éolien", "feels kind fr");
eq(I.feelsKind("fr", "humidex"), "humidex", "humidex fr");
eq(I.temp(-0.4), "0°", "temp zero");
eq(I.temp(-4), "−4°", "temp negative");

eq(I.aqhiShort("en", 7), "Air quality 7", "aqhiShort en");
eq(I.aqhiShort("fr", 12), "Qualité de l'air 10+", "aqhiShort fr");
eq(I.labelled("en", "Impact", "high"), "Impact: high", "labelled en");
eq(I.labelled("fr", "Impact", "élevé"), "Impact\u00A0: élevé", "labelled fr: no-break space before the colon");
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
