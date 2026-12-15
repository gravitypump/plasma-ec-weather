#!/usr/bin/env node
// Live smoke test against api.weather.gc.ca. Run: node tests/live.js [--save DIR]
// Toronto (city page + bbox alerts), a few other city pages for edge cases, and the national alert list.
"use strict";
const fs = require("fs");
const path = require("path");
const lib = require("./lib");
const E = lib.loadEcParse();

const BASE = "https://api.weather.gc.ca/collections";
const cityUrl = id => `${BASE}/citypageweather-realtime/items/${id}?f=json&lang=en`;
const alertsUrl = bbox => `${BASE}/weather-alerts/items?f=json&lang=en` + (bbox ? `&bbox=${bbox}` : "") + (bbox ? "" : "&limit=500");
const LINKS = { forecast: "https://weather.gc.ca/en/location/index.html?coords=43.655,-79.383",
    alerts: "https://weather.gc.ca/warnings/report_e.html?ON61" };
const saveIdx = process.argv.indexOf("--save");
const SAVE = saveIdx > 0 ? process.argv[saveIdx + 1] : null;

let failures = 0;

async function getJson(url) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 30000);
    try {
        const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
        if (!r.ok) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        return await r.json();
    } finally { clearTimeout(t); }
}

function save(name, obj) {
    if (!SAVE) return;
    fs.mkdirSync(SAVE, { recursive: true });
    fs.writeFileSync(path.join(SAVE, name), JSON.stringify(obj));
}

function check(label, m, opts) {
    const errs = lib.validateModel(m, opts);
    if (errs.length) { failures++; console.log(`SHAPE FAIL ${label}:\n  ` + errs.slice(0, 20).join("\n  ")); }
    else console.log(`shape OK ${label}`);
}

function periodLines(m) {
    return m.periods.map(p => `    ${p.name.padEnd(16)} ${String(p.tempC).padStart(4)} ${p.tempKind.padEnd(4)} pop ${(p.popLabel || "-").padEnd(5)} ` +
        `${(p.precipType || "").padEnd(4)} ${(p.amountText || "").padEnd(14)} [${p.iconName}]  ${p.text}`).join("\n");
}

(async function main() {
    // 1. Toronto, as the widget does it
    console.log("=== Toronto on-143 + bbox alerts");
    const city = await getJson(cityUrl("on-143"));
    let alerts = null;
    try { alerts = await getJson(alertsUrl("-79.40,43.64,-79.37,43.67")); }
    catch (e) { console.log("alerts fetch failed (" + e.message + "), using city page warnings fallback"); }
    save("on-143.json", city); if (alerts) save("alerts-toronto.json", alerts);
    const m = E.buildModel(city, alerts, Date.now(), LINKS);
    check("on-143", m, { expectHourly: 24 });
    console.log(lib.summarize(m));
    console.log(periodLines(m));
    if (Array.isArray(city.properties && city.properties.warnings) && city.properties.warnings.length)
        console.log("  NOTE city page warnings present (shape unverified!):", JSON.stringify(city.properties.warnings).slice(0, 600));

    // 1b. French display of the same page, and the AQHI queries the widget makes (bbox, latest=true; then the
    // nearest station's newest forecast run)
    console.log("\n=== Toronto in French + AQHI");
    const mf = E.buildModel(city, alerts, Date.now(), LINKS, { lang: "fr" });
    check("on-143 fr", mf, { expectHourly: 24 });
    console.log(`  ${mf.current.condition} | ${mf.days.map(d => d.label).join(" ")} | normals ${JSON.stringify(mf.normals)}`);
    const a2 = E.parseAlerts(alerts || { features: [] }, Date.now(), "fr");
    a2.slice(0, 3).forEach(a => console.log(`  alert fr: ${a.title} | impact ${a.impact} | confidence ${a.confidence}`));
    try {
        const TOR = { lat: 43.65, lon: -79.38 }, d = 0.35;
        const bbox = [TOR.lon - d, TOR.lat - d, TOR.lon + d, TOR.lat + d].map(n => n.toFixed(3)).join(",");
        const obs = await getJson(`${BASE}/aqhi-observations-realtime/items?f=json&latest=true&sortby=-observation_datetime&limit=60&bbox=${bbox}`);
        save("aqhi-toronto.json", obs);
        console.log(`  AQHI obs: ${obs.features.length} rows (latest=true keeps it to one per station)`);
        if (obs.features.length > 30) { failures++; console.log("  AQHI FAIL: the latest=true query returned too many rows"); }
        const id = E.aqhiStationId(obs, TOR.lat, TOR.lon, Date.now());
        let fc = null;
        if (id) {
            fc = await getJson(`${BASE}/aqhi-forecasts-realtime/items?f=json&sortby=-publication_datetime,forecast_datetime&limit=40&location_id=${id}`);
            save("aqhi-forecast-toronto.json", fc);
        }
        const aq = E.parseAqhi(obs, fc, TOR.lat, TOR.lon, "fr", Date.now());
        console.log("  AQHI:", JSON.stringify(aq), "station", id);
        const mq = E.buildModel(city, alerts, Date.now(), LINKS, { lang: "fr", aqhi: aq });
        check("on-143 fr + aqhi", mq);
        if (!aq) { failures++; console.log("  AQHI FAIL: no reading for Toronto"); }
    } catch (e) { failures++; console.log("  AQHI FAIL: " + e.message); }

    // 2. other city pages
    const others = process.argv.slice(2).filter(a => /^[a-z]{2}-\d+$/.test(a));
    const ids = others.length ? others : ["on-118", "ab-52", "nu-21", "bc-74", "qc-147", "nl-24", "yt-16"];
    for (const id of ids) {
        console.log(`\n=== ${id}`);
        let c;
        try { c = await getJson(cityUrl(id)); }
        catch (e) { console.log(`  ${id}: ${e.message}, skipped`); continue; }
        save(id + ".json", c);
        const mm = E.buildModel(c, null, Date.now(), LINKS);
        check(id, mm);
        console.log(lib.summarize(mm));
        console.log(periodLines(mm));
        const mmf = E.buildModel(c, null, Date.now(), LINKS, { lang: "fr" });
        check(id + " fr", mmf);
        const withUv = mm.periods.filter(p => p.uv).length, withWc = mm.periods.filter(p => p.windChill).length;
        console.log(`  uv on ${withUv} periods, wind chill on ${withWc}, risk wording on ${mm.periods.filter(p => p.popRisk).length}`);
        const w = c.properties && c.properties.warnings;
        if (w && (!Array.isArray(w) || w.length)) console.log("  city page warnings raw:", JSON.stringify(w).slice(0, 800));
    }

    // 3. national alert list (no bbox) to exercise alert parsing on real alerts
    console.log("\n=== national alerts (no bbox)");
    const nat = await getJson(alertsUrl(null));
    save("alerts-national.json", nat);
    const feats = (nat.features || []).length;
    const al = E.parseAlerts(nat, Date.now());
    const kinds = {};
    al.forEach(a => { kinds[a.kind] = (kinds[a.kind] || 0) + 1; });
    console.log(`  ${feats} features -> ${al.length} alerts after dedupe/expiry`, JSON.stringify(kinds));
    const errs = [];
    al.forEach((a, i) => lib.validateModel({ lang: "en", normals: null, aqhi: null, updated: null, stationName: "", regionName: "", current: m.current, days: [], periods: [], hourly: [], alerts: [a], links: LINKS })
        .forEach(e => errs.push(i + ": " + e)));
    if (errs.length) { failures++; console.log("  ALERT SHAPE FAIL\n  " + errs.slice(0, 10).join("\n  ")); }
    const colours = {}; (nat.features || []).forEach(f => { const c = f.properties && f.properties.risk_colour_en; colours[c] = (colours[c] || 0) + 1; });
    const statuses = {}; (nat.features || []).forEach(f => { const s = f.properties && f.properties.status_en; statuses[s] = (statuses[s] || 0) + 1; });
    console.log("  raw risk_colour_en:", JSON.stringify(colours), " raw status_en:", JSON.stringify(statuses));
    al.slice(0, 15).forEach(a => console.log(`  ${a.kind.padEnd(9)} ${a.colour.padEnd(6)} ${a.title} | ${a.shortTitle} | ${a.area.slice(0, 60)} | ${a.issued} -> ${a.expires}`));
    if (al.length > 15) console.log(`  ... ${al.length - 15} more`);

    console.log(failures ? `\nLIVE: ${failures} failure(s)` : "\nLIVE: all shapes OK");
    process.exit(failures ? 1 : 0);
})().catch(e => { console.error("live test crashed:", e); process.exit(2); });
