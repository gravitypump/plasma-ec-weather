// Shared helpers for the node tests: load ecparse.js the way QML sees it, and validate the model shape.
"use strict";
process.env.TZ = process.env.TZ || "America/Toronto";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PKG = path.join(ROOT, "package", "contents");

function loadEcParse() {
    const file = path.join(PKG, "code", "ecparse.js");
    let src = fs.readFileSync(file, "utf8");
    const lines = src.split("\n");
    if (lines[0].trim() !== ".pragma library") throw new Error("ecparse.js must start with .pragma library");
    src = lines.slice(1).join("\n");
    const names = [];
    const re = /^function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
    let m;
    while ((m = re.exec(src)) !== null) names.push(m[1]);
    const body = src + "\nreturn {" + names.map(n => n + ": " + n).join(", ") + "};";
    // eslint-disable-next-line no-new-func
    return new Function(body)();
}

// Load any ".pragma library" JS file under package/contents (e.g. "code/cityconfig.js") and return its
// top-level functions and vars.
function loadQmlLib(rel) {
    let src = fs.readFileSync(path.join(PKG, rel), "utf8").replace(/^\.pragma library.*$/m, "");
    const names = [];
    const re = /^(?:function\s+|var\s+)([A-Za-z_$][\w$]*)/gm;
    let m;
    while ((m = re.exec(src)) !== null) names.push(m[1]);
    // eslint-disable-next-line no-new-func
    return new Function(src + "\nreturn {" + names.map(n => n + ": " + n).join(", ") + "};")();
}

// Load a QML-style fixture module (".pragma library" + "var data = {...};") and return its data.
function loadQmlFixture(name) {
    let src = fs.readFileSync(path.join(PKG, "fixtures", name), "utf8");
    src = src.replace(/^\.pragma library.*$/m, "");
    // eslint-disable-next-line no-new-func
    return new Function(src + "\nreturn data;")();
}

function loadJson(name) {
    return JSON.parse(fs.readFileSync(path.join(PKG, "fixtures", name), "utf8"));
}

// ---------------------------------------------------------------- shape checking

const T = {
    str: v => typeof v === "string",
    num: v => typeof v === "number" && isFinite(v),
    bool: v => typeof v === "boolean",
    numOrNull: v => v === null || (typeof v === "number" && isFinite(v)),
    strOrNull: v => v === null || typeof v === "string",
    iso: v => typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v),
    isoOrNull: v => v === null || (typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v)),
    icon: v => typeof v === "string" && /^weather-[a-z-]+$/.test(v),
    oneOf: list => v => list.indexOf(v) >= 0,
};

const PERIOD_SPEC = {
    name: T.str, isNight: T.bool, summary: T.str, text: T.str, iconName: T.icon,
    tempC: T.numOrNull, tempKind: T.oneOf(["high", "low"]),
    pop: T.num, popLabel: T.str, popInferred: T.bool, popRisk: T.bool,
    uv: v => v === null || (typeof v === "object" && T.numOrNull(v.index) && T.str(v.category)),
    windChill: v => v === null || (typeof v === "object" && T.numOrNull(v.value) && T.str(v.text)),
    precipType: T.oneOf(["rain", "snow", "mix", null]),
    rainMm: T.numOrNull, snowCm: T.numOrNull, amountText: T.str,
    windKmh: T.numOrNull, gustKmh: T.numOrNull, windDir: T.str,
};

const CURRENT_SPEC = {
    tempC: T.numOrNull, condition: T.str, iconName: T.icon,
    feelsLikeC: T.numOrNull, feelsLikeKind: T.oneOf(["humidex", "wind chill", null]),
    humidity: T.numOrNull, dewpointC: T.numOrNull,
    windKmh: T.numOrNull, gustKmh: T.numOrNull, windDir: T.str,
    pressureKPa: T.numOrNull, pressureTrend: T.oneOf(["rising", "falling", "steady", ""]),
    visibilityKm: T.numOrNull,
    sunrise: T.isoOrNull, sunset: T.isoOrNull,
    isNight: T.bool,
};

const DAY_SPEC = {
    key: v => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v),
    label: T.str, shortLabel: T.oneOf(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat",
        "dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."]),
    highC: T.numOrNull, lowC: T.numOrNull,
    pop: T.num, popLabel: T.str, popRisk: T.bool,
    uv: v => v === null || (typeof v === "object" && T.numOrNull(v.index) && T.str(v.category)),
    windChill: v => v === null || (typeof v === "object" && T.numOrNull(v.value) && T.str(v.text)),
    precipType: T.oneOf(["rain", "snow", "mix", null]),
    rainMm: T.numOrNull, snowCm: T.numOrNull, amountText: T.str,
    iconName: T.icon,
    day: v => v === null || typeof v === "object",
    night: v => v === null || typeof v === "object",
};

const AQHI_SPEC = {
    value: T.num, category: T.oneOf(["low", "moderate", "high", "very high"]), location: T.str,
    observed: T.iso, forecastMax: T.numOrNull,
};

const HOUR_SPEC = {
    time: T.iso, tempC: T.numOrNull, condition: T.str, iconName: T.icon,
    pop: T.num, windKmh: T.numOrNull, windDir: T.str, gustKmh: T.numOrNull,
};

const ALERT_SPEC = {
    kind: T.oneOf(["warning", "watch", "advisory", "statement"]),
    title: T.str, shortTitle: T.str,
    colour: T.oneOf(["red", "orange", "yellow", "grey"]),
    area: T.str, text: T.str, impact: T.str, confidence: T.str,
    issued: T.isoOrNull, expires: T.isoOrNull, eventEnd: T.isoOrNull, status: T.str,
};

function checkObj(obj, spec, where, errs, exact) {
    if (!obj || typeof obj !== "object") { errs.push(where + ": not an object"); return; }
    for (const k of Object.keys(spec)) {
        if (!(k in obj)) errs.push(where + "." + k + ": missing");
        else if (!spec[k](obj[k])) errs.push(where + "." + k + ": bad value " + JSON.stringify(obj[k]));
    }
    if (exact) for (const k of Object.keys(obj)) if (!(k in spec)) errs.push(where + "." + k + ": unexpected key");
}

// Returns an array of error strings (empty = OK).
function validateModel(m, opts) {
    opts = opts || {};
    const errs = [];
    if (!m || typeof m !== "object") return ["model is not an object"];
    checkObj(m, {
        lang: T.oneOf(["en", "fr"]),
        updated: T.isoOrNull, stationName: T.str, regionName: T.str,
        normals: v => v === null || (typeof v === "object" && T.numOrNull(v.highC) && T.numOrNull(v.lowC)),
        aqhi: v => v === null || (typeof v === "object" && Object.keys(AQHI_SPEC).every(k => k in v && AQHI_SPEC[k](v[k]))),
        current: v => typeof v === "object" && v !== null,
        days: Array.isArray, periods: Array.isArray, hourly: Array.isArray, alerts: Array.isArray,
        links: v => v && T.str(v.forecast) && T.str(v.alerts),
    }, "model", errs, true);
    checkObj(m.current, CURRENT_SPEC, "current", errs, true);
    (m.periods || []).forEach((p, i) => {
        checkObj(p, PERIOD_SPEC, "periods[" + i + "]", errs, true);
        if (p && p.pop > 0 && !p.popLabel) errs.push("periods[" + i + "]: pop>0 but empty popLabel");
        if (p && p.pop === 0 && p.popLabel) errs.push("periods[" + i + "]: pop 0 but popLabel");
    });
    if ((m.days || []).length > 6) errs.push("days: more than 6");
    (m.days || []).forEach((d, i) => {
        checkObj(d, DAY_SPEC, "days[" + i + "]", errs, true);
        if (d.day) checkObj(d.day, PERIOD_SPEC, "days[" + i + "].day", errs, true);
        if (d.night) checkObj(d.night, PERIOD_SPEC, "days[" + i + "].night", errs, true);
        if (!d.day && !d.night) errs.push("days[" + i + "]: no periods");
        if (d.day && m.periods.indexOf(d.day) < 0) errs.push("days[" + i + "].day is not the same object as in periods");
        if (d.night && m.periods.indexOf(d.night) < 0) errs.push("days[" + i + "].night is not the same object as in periods");
        if (i === 0 && d.label !== "Today" && d.label !== "Aujourd'hui") errs.push("days[0].label should be Today");
        if (i > 0 && d.label !== d.shortLabel) errs.push("days[" + i + "].label should equal shortLabel");
        if (i > 0 && m.days[i - 1].key >= d.key) errs.push("days not strictly increasing at " + i);
    });
    (m.hourly || []).forEach((h, i) => checkObj(h, HOUR_SPEC, "hourly[" + i + "]", errs, true));
    (m.alerts || []).forEach((a, i) => checkObj(a, ALERT_SPEC, "alerts[" + i + "]", errs, true));
    const rank = { warning: 0, watch: 1, advisory: 2, statement: 3 };
    for (let i = 1; i < (m.alerts || []).length; i++) {
        if (rank[m.alerts[i - 1].kind] > rank[m.alerts[i].kind]) errs.push("alerts not sorted at " + i);
    }
    if (opts.expectPeriods !== undefined && m.periods.length !== opts.expectPeriods)
        errs.push("expected " + opts.expectPeriods + " periods, got " + m.periods.length);
    if (opts.expectHourly !== undefined && m.hourly.length !== opts.expectHourly)
        errs.push("expected " + opts.expectHourly + " hourly, got " + m.hourly.length);
    return errs;
}

function fmtT(v) { return v === null || v === undefined ? "--" : (Math.round(v) + "°"); }

function summarize(m) {
    const out = [];
    const c = m.current;
    out.push(`${m.stationName} / ${m.regionName}, obs ${m.updated}: ${c.tempC}°C ${c.condition} [${c.iconName}]` +
        (c.feelsLikeC !== null ? `, feels ${c.feelsLikeC} (${c.feelsLikeKind})` : "") +
        `, wind ${c.windDir} ${c.windKmh}${c.gustKmh ? " g" + c.gustKmh : ""}, RH ${c.humidity}, ${c.pressureKPa} kPa ${c.pressureTrend}` +
        `, vis ${c.visibilityKm}, night ${c.isNight}`);
    for (const d of m.days) {
        out.push(`  ${d.label.padEnd(5)} ${d.key} hi ${fmtT(d.highC).padStart(4)} lo ${fmtT(d.lowC).padStart(4)}  pop ${(d.popLabel || "-").padEnd(5)} ` +
            `${(d.precipType || "").padEnd(4)} ${d.amountText || ""}${d.rainMm !== null ? " (rain " + d.rainMm + " mm)" : ""}${d.snowCm !== null ? " (snow " + d.snowCm + " cm)" : ""}  [${d.iconName}]`);
    }
    const h = m.hourly;
    if (h.length) out.push(`  hourly: ${h.length} h, ${h[0].time} ${h[0].tempC}° ${h[0].pop}% .. ${h[h.length - 1].time} ${h[h.length - 1].tempC}° ${h[h.length - 1].pop}%`);
    if (m.normals) out.push(`  normals: high ${m.normals.highC} low ${m.normals.lowC}`);
    if (m.aqhi) out.push(`  aqhi: ${m.aqhi.value} ${m.aqhi.category} at ${m.aqhi.location}, forecast max ${m.aqhi.forecastMax}`);
    if (!m.alerts.length) out.push("  alerts: none");
    for (const a of m.alerts) out.push(`  ALERT ${a.kind}/${a.colour}: ${a.title} (${a.area}) issued ${a.issued} expires ${a.expires}`);
    return out.join("\n");
}

module.exports = { loadEcParse, loadQmlLib, loadQmlFixture, loadJson, validateModel, summarize, PKG, ROOT };
