.pragma library
// ecparse.js: Environment Canada city page + weather-alerts JSON -> widget model (see DESIGN.md).
// Pure JS, no QML imports. Shared by WeatherSource.qml and the node tests in ../../../tests/.
// Conservative syntax on purpose (var/function, no ?. / ?? / arrows / template strings) for QML's V4 engine.
// Nothing in here may throw on odd input: every section degrades to null / "" / [].
//
// Public functions:
//   buildModel(citypageJson, alertsJson|null, nowMs, links, opts) -> model (alertsJson null = use city page warnings;
//                                      opts: {lang: "en"|"fr", aqhi: parseAqhi() result or null})
//   parseCityPage(citypageJson, nowMs, lang)                 -> model without alerts/links
//   parseAlerts(alertsJson, nowMs, lang)                     -> alerts[]
//   parseCityPageWarnings(citypageJson, nowMs, lang)         -> alerts[] (fallback, shape unverified)
//   parseAqhi(obsJson, fcJson|null, lat, lon, lang, nowMs)   -> {value, category, location, observed, forecastMax}|null
//   aqhiStationId(obsJson, lat, lon, nowMs)                  -> location_id of the station parseAqhi would use ("" if none)
//   parsePeriod(forecastJson, lang)                          -> Period
//   parsePop(text, lang)  -> {pop, popLabel, popInferred, popRisk}
//
// Language: EC gives every text as {en, fr}. We always PARSE the English text (POP, amounts, kinds) and only
// DISPLAY the chosen language, so the rules never need a French twin.
//   parseAmounts(text)    -> {rain:{lo,hi,upTo}|null, snow:{...}|null}
//   precipTypeFromText(text, extraTypeWords[]) -> "rain"|"snow"|"mix"|null
//   formatRange(r, unit)  -> "10–20 mm" / "5 cm" / "up to 5 cm"
//   iconFor(ecIconCode, isNight) -> Breeze icon name
//   isNightAt(isoTime, sunriseIso, sunsetIso) -> bool|null
//   localDateKey(date) -> "YYYY-MM-DD" in the system's local time zone (the forecast city's zone in normal use)

// ---------------------------------------------------------------- small safe accessors

function get(obj, path) {
    var parts = path.split(".");
    var o = obj;
    for (var i = 0; i < parts.length; i++) {
        if (o === null || o === undefined || typeof o !== "object") return undefined;
        o = o[parts[i]];
    }
    return o;
}

// Unwrap {en, fr} / {value: ...} leaves down to a primitive.
function leaf(x) {
    var v = x;
    for (var i = 0; i < 5; i++) {
        if (v === null || v === undefined || typeof v !== "object" || Array.isArray(v)) break;
        if (v.en !== undefined) v = v.en;
        else if (v.value !== undefined) v = v.value;
        else return undefined;
    }
    return v;
}

function txt(x) {
    var v = leaf(x);
    if (v === null || v === undefined || typeof v === "object") return "";
    return String(v);
}

// Display text in `lang` ("fr" or anything else = English); falls back to English when the French is missing.
function L(x, lang) {
    if (lang === "fr" && x !== null && typeof x === "object" && !Array.isArray(x) && x.fr !== undefined) {
        var s = txt({ en: x.fr });
        if (s) return s;
    }
    return txt(x);
}

function num(x) {
    var v = leaf(x);
    if (v === null || v === undefined || v === "" || typeof v === "object" || typeof v === "boolean") return null;
    var n = typeof v === "number" ? v : parseFloat(String(v));
    return isFinite(n) ? n : null;
}

function asArray(x) {
    if (x === null || x === undefined) return [];
    if (Array.isArray(x)) return x;
    return [x];
}

// "2026-12-13T19:02:12.164Z" -> "2026-12-13T19:02:12Z"; null when empty.
function isoNorm(s) {
    if (s === null || s === undefined || s === "") return null;
    var str = typeof s === "object" ? txt(s) : String(s);
    if (!str) return null;
    var d = new Date(str);
    if (isNaN(d.getTime())) return str;
    return d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function timeMs(s) {
    if (!s) return NaN;
    var d = new Date(s);
    return d.getTime();
}

function sentenceCase(s) {
    var t = String(s || "").replace(/\s+/g, " ").trim();
    if (!t) return "";
    return t.charAt(0).toUpperCase() + t.slice(1);
}

function pad2(n) { return (n < 10 ? "0" : "") + n; }

// Local (system time zone) calendar date key. Assumes the machine runs in the forecast city's time zone.
function localDateKey(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

var WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
var WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var WEEKDAYS_SHORT_FR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

// ---------------------------------------------------------------- icons

// EC icon codes (official list: dd.weather.gc.ca/today/citypage_weather/docs/
// forecast_conditions_icon_code_descriptions_e.csv and current_conditions_..._e.csv).
// 00-09 are day-only, 30-39 their night counterparts, the rest are day-and-night (no sun/moon).
// Each entry: [day icon, night icon]. All names exist in /usr/share/icons/breeze-dark/applets/48/.
var ICONS = {
    0: ["weather-clear", "weather-clear-night"],                       // Sunny
    1: ["weather-few-clouds", "weather-few-clouds-night"],             // Mainly sunny / a few clouds
    2: ["weather-clouds", "weather-clouds-night"],                     // Partly cloudy / mix of sun and cloud
    3: ["weather-clouds", "weather-clouds-night"],                     // Mostly cloudy / cloudy periods
    4: ["weather-clouds", "weather-clouds-night"],                     // Increasing cloudiness
    5: ["weather-few-clouds", "weather-few-clouds-night"],             // Clearing
    6: ["weather-showers-scattered-day", "weather-showers-scattered-night"], // Chance of showers / light rain shower
    7: ["weather-snow-rain", "weather-snow-rain"],                     // Rain showers or flurries
    8: ["weather-snow-scattered-day", "weather-snow-scattered-night"], // Chance of flurries / light flurries
    9: ["weather-showers-scattered-storm-day", "weather-showers-scattered-storm-night"], // Chance of thunderstorms
    10: ["weather-overcast", "weather-overcast"],                      // Cloudy / overcast
    11: ["weather-showers", "weather-showers"],                        // Precipitation / squalls
    12: ["weather-showers", "weather-showers"],                        // Showers / light rain
    13: ["weather-showers", "weather-showers"],                        // Rain / periods of rain / heavy rain
    14: ["weather-freezing-rain", "weather-freezing-rain"],            // Freezing rain / drizzle
    15: ["weather-snow-rain", "weather-snow-rain"],                    // Rain and snow
    16: ["weather-snow-scattered", "weather-snow-scattered"],          // Light snow / flurries
    17: ["weather-snow", "weather-snow"],                              // Snow / periods of snow / squalls
    18: ["weather-snow-storm", "weather-snow-storm"],                  // Heavy snow / blizzard
    19: ["weather-storm", "weather-storm"],                            // Thunderstorm (with rain)
    20: ["weather-fog", "weather-fog"],                                // Fog (forecast)
    21: ["weather-fog", "weather-fog"],                                // Fog (forecast)
    22: ["weather-clouds", "weather-clouds-night"],                    // A mix of sun and cloud
    23: ["weather-mist", "weather-mist"],                              // Haze
    24: ["weather-fog", "weather-fog"],                                // Fog / mist / ice fog
    25: ["weather-snow-storm", "weather-snow-storm"],                  // Drifting snow
    26: ["weather-snow-scattered", "weather-snow-scattered"],          // Ice crystals
    27: ["weather-hail", "weather-hail"],                              // Ice pellets / hail / snow pellets
    28: ["weather-showers-scattered", "weather-showers-scattered"],    // Drizzle / freezing drizzle / snow grains
    29: ["weather-none-available", "weather-none-available"],          // Not available
    30: ["weather-clear-night", "weather-clear-night"],                // Clear (night)
    31: ["weather-few-clouds-night", "weather-few-clouds-night"],      // Mainly clear / a few clouds (night)
    32: ["weather-clouds-night", "weather-clouds-night"],              // Partly cloudy / cloudy periods (night)
    33: ["weather-clouds-night", "weather-clouds-night"],              // Mostly cloudy / cloudy (night)
    34: ["weather-clouds-night", "weather-clouds-night"],              // Increasing cloudiness (night)
    35: ["weather-few-clouds-night", "weather-few-clouds-night"],      // Clearing (night)
    36: ["weather-showers-scattered-night", "weather-showers-scattered-night"], // Chance of showers (night)
    37: ["weather-snow-rain", "weather-snow-rain"],                    // Flurries or showers (night)
    38: ["weather-snow-scattered-night", "weather-snow-scattered-night"], // Chance of flurries (night)
    39: ["weather-showers-scattered-storm-night", "weather-showers-scattered-storm-night"], // Chance of thunderstorms (night)
    40: ["weather-snow-storm", "weather-snow-storm"],                  // Blowing snow
    41: ["weather-storm", "weather-storm"],                            // Funnel cloud
    42: ["weather-storm", "weather-storm"],                            // Tornado
    43: ["weather-clouds-wind", "weather-clouds-wind-night"],          // Windy
    44: ["weather-mist", "weather-mist"],                              // Smoke
    45: ["weather-mist", "weather-mist"],                              // Dust / sand / volcanic ash
    46: ["weather-storm", "weather-storm"],                            // Thunderstorm with hail
    47: ["weather-storm", "weather-storm"],                            // Thunderstorm with dust storm
    48: ["weather-storm", "weather-storm"]                             // Waterspout
};

function iconFor(code, isNight) {
    var c = num(code);
    if (c === null) return "weather-none-available";
    c = Math.round(c);
    var e = ICONS[c];
    if (!e) return "weather-none-available";
    if (c >= 30 && c <= 39) return e[1];
    if (c <= 9) return isNight ? e[1] : e[0];
    return isNight ? e[1] : e[0];
}

function allIconNames() {
    var out = [];
    for (var k in ICONS) {
        if (out.indexOf(ICONS[k][0]) < 0) out.push(ICONS[k][0]);
        if (out.indexOf(ICONS[k][1]) < 0) out.push(ICONS[k][1]);
    }
    if (out.indexOf("weather-none-available") < 0) out.push("weather-none-available");
    return out;
}

// Night if the UTC time-of-day of `iso` falls outside [sunrise, sunset) (times-of-day of the given ISO stamps).
// Works for any city since it compares minutes-of-day with wraparound. null if inputs missing.
function minutesOfDayUtc(iso) {
    var t = timeMs(iso);
    if (isNaN(t)) return null;
    var d = new Date(t);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function isNightAt(iso, sunriseIso, sunsetIso) {
    var m = minutesOfDayUtc(iso), r = minutesOfDayUtc(sunriseIso), s = minutesOfDayUtc(sunsetIso);
    if (m === null || r === null || s === null) return null;
    var isDay = r < s ? (m >= r && m < s) : (m >= r || m < s);
    return !isDay;
}

// ---------------------------------------------------------------- POP / precip text parsing

var PRECIP_WORDS = /\b(rain|showers?|drizzle|snow|flurr(?:y|ies)|sleet|ice pellets?|thunderstorms?|thundershowers?|hail|squalls?|precipitation)\b/i;
var PERCENT_RE = /(\d{1,3})\s*(?:percent|per cent|%)\s+chance\b/gi;
// "NN percent chance of X ..." up to the end of the sentence or a following "then" clause.
var PERCENT_PHRASE_RE = /\d{1,3}\s*(?:percent|per cent|%)\s+chance\s+of\s+(?:(?!\bthen\b)[^.])*/gi;
// Hedged phrases without a number: "chance of", "slight chance of", "risk of", "possibility of".
var HEDGE_PHRASE_RE = /\b(?:(?:slight|small|low)\s+)?(?:chance|risk|possibility)\s+of\s+(?:(?!\bthen\b)[^.])*/gi;
// Things that contain precip words but are not precipitation falling in this period.
var NON_PRECIP_RE = /\b(?:blowing|drifting)\s+snow\b|\bsnow\s*(?:melt\w*|cover|pack|on the ground)\b|\b(?:rainfall|snowfall|snow squall|freezing rain|thunderstorm)\s+(?:warning|watch|advisory)\b/gi;

function splitSentences(text) {
    // EC sentences end in ". "; numbers never contain a period followed by a space.
    var parts = String(text || "").split(/\.(?:\s+|$)/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
        var s = parts[i].trim();
        if (s) out.push(s);
    }
    return out;
}

function isAmountSentence(s) {
    return /\bamounts?\b[^.]*\d\s*(?:mm|cm)\b/i.test(s) || /\b(?:ice\s+)?accretion\b/i.test(s);
}

function isTemperatureOrWindSentence(s) {
    return /^(?:high|low|temperature|wind|winds|humidex|wind chill|uv index)\b/i.test(s);
}

// EC convention: "NN percent chance" gives the POP; precipitation stated with no qualifier means >= 70%.
// Hedged wording with no number at all ("Risk of freezing drizzle") is neither: it gets the label "Risk"
// (French "Risque"), popRisk true and pop 30 so it still sorts above dry periods but below a stated 40%+.
function parsePop(text, lang) {
    var res = { pop: 0, popLabel: "", popInferred: false, popRisk: false };
    try {
        var t = String(text || "");
        var explicit = -1, certain = false, hedged = false, m;
        var sentences = splitSentences(t);
        for (var i = 0; i < sentences.length; i++) {
            var s = sentences[i];
            if (isAmountSentence(s) || isTemperatureOrWindSentence(s)) continue;
            s = s.replace(NON_PRECIP_RE, " ");
            PERCENT_RE.lastIndex = 0;
            while ((m = PERCENT_RE.exec(s)) !== null) {
                var p = parseInt(m[1], 10);
                if (p >= 0 && p <= 100 && p > explicit) explicit = p;
            }
            var rest = s.replace(PERCENT_PHRASE_RE, " ");
            var hedgeMatches = rest.match(HEDGE_PHRASE_RE) || [];
            for (var h = 0; h < hedgeMatches.length; h++) {
                if (PRECIP_WORDS.test(hedgeMatches[h])) hedged = true;
            }
            rest = rest.replace(HEDGE_PHRASE_RE, " ");
            if (PRECIP_WORDS.test(rest)) certain = true;
        }
        if (!certain && hedged && explicit < 0) {
            res.pop = 30; res.popLabel = lang === "fr" ? "Risque" : "Risk"; res.popRisk = true;
        } else if (certain) {
            if (explicit > 70) {
                res.pop = explicit; res.popLabel = explicit + "%";
            } else {
                res.pop = 70; res.popLabel = "70%+"; res.popInferred = true;
            }
        } else if (explicit >= 0) {
            res.pop = explicit; res.popLabel = explicit > 0 ? explicit + "%" : "";
        }
    } catch (e) { /* degrade to dry */ }
    return res;
}

// Returns "rain" | "snow" | "mix" | null from wording (plus optional structured precipPeriods words).
function precipTypeFromText(text, extra) {
    var t = (String(text || "") + " . " + asArray(extra).join(" . ")).toLowerCase();
    t = t.replace(NON_PRECIP_RE, " ");
    var rain = false, snow = false, mix = false;
    if (/\bfreezing\s+(?:rain|drizzle)\b|\bice pellets?\b|\bsleet\b/.test(t)) mix = true;
    var t2 = t.replace(/\bfreezing\s+(?:rain|drizzle)\b|\bice pellets?\b|\bsleet\b/g, " ");
    if (/\b(?:rain|showers?|drizzle|thunderstorms?|thundershowers?|hail|rainfall)\b/.test(t2)) rain = true;
    if (/\b(?:snow|flurr(?:y|ies)|snowfall|squalls?)\b/.test(t2)) snow = true;
    if (mix || (rain && snow)) return "mix";
    if (rain) return "rain";
    if (snow) return "snow";
    return null;
}

var AMOUNT_RE = /\b(?:(rainfall|snowfall|ice pellet|freezing rain|local|total|additional)\s+)?amounts?\s+(?:of\s+)?(near|about|up to|of up to|)\s*(\d+(?:\.\d+)?)(?:\s*(?:to|-|–)\s*(\d+(?:\.\d+)?))?\s*(mm|cm)\b/i;

// Text amounts: "Amount 10 to 20 mm", "Snowfall amount 2 to 4 cm", "Amount near 5 mm", "Local amount 10 cm",
// "Snowfall amount 15 to 25 cm except 30 cm near Lake Ontario" (the "except" part is ignored).
// cm = snow, mm = rain. First mention of each kind wins.
function parseAmounts(text) {
    var out = { rain: null, snow: null };
    try {
        var sentences = splitSentences(text);
        for (var i = 0; i < sentences.length; i++) {
            var s = sentences[i].split(/\bexcept\b/i)[0];
            var m = AMOUNT_RE.exec(s);
            if (!m) continue;
            var lo = parseFloat(m[3]);
            var hi = m[4] !== undefined ? parseFloat(m[4]) : lo;
            if (!isFinite(lo) || !isFinite(hi)) continue;
            if (hi < lo) { var tmp = lo; lo = hi; hi = tmp; }
            var r = { lo: lo, hi: hi, upTo: /up to/i.test(m[2] || "") };
            var kind = m[5].toLowerCase() === "cm" ? "snow" : "rain";
            if (out[kind] === null) out[kind] = r;
        }
    } catch (e) { /* degrade */ }
    return out;
}

function fmtNum(n, lang) {
    var r = String(Math.round(n * 10) / 10);
    return lang === "fr" ? r.replace(".", ",") : r;
}

function formatRange(r, unit, lang) {
    if (!r) return "";
    if (r.upTo) return (lang === "fr" ? "jusqu'à " : "up to ") + fmtNum(r.hi, lang) + " " + unit;
    if (r.lo === r.hi) return fmtNum(r.lo, lang) + " " + unit;
    return fmtNum(r.lo, lang) + "–" + fmtNum(r.hi, lang) + " " + unit;
}

function joinAmountText(rainText, snowText) {
    if (rainText && snowText) return rainText + " + " + snowText;
    return rainText || snowText || "";
}

// ---------------------------------------------------------------- periods

function parseStructuredAccumulation(precip) {
    var out = { rain: null, snow: null };
    var accs = asArray(get(precip, "accumulation"));
    for (var i = 0; i < accs.length; i++) {
        var a = accs[i];
        var name = txt(get(a, "name")).toLowerCase();
        var units = txt(get(a, "amount.units")).toLowerCase();
        var v = num(get(a, "amount"));
        if (v === null) continue;
        var kind;
        if (units === "cm") kind = "snow";
        else if (units === "mm") kind = "rain";
        else kind = /snow|flurr|pellet/.test(name) ? "snow" : "rain";
        out[kind] = (out[kind] === null ? 0 : out[kind]) + v;
    }
    return out;
}

function parseWinds(winds) {
    var res = { windKmh: null, gustKmh: null, windDir: "" };
    var periods = asArray(get(winds, "periods"));
    if (!periods.length && winds && winds.speed !== undefined) periods = [winds];
    var best = -1;
    for (var i = 0; i < periods.length; i++) {
        var w = periods[i];
        var sp = num(get(w, "speed"));
        var g = num(get(w, "gust"));
        if (sp !== null && sp > best) {
            best = sp;
            res.windKmh = sp;
            res.windDir = txt(get(w, "direction"));
        }
        if (g !== null && g > 0 && (res.gustKmh === null || g > res.gustKmh)) res.gustKmh = g;
    }
    return res;
}

function parseTempFromText(text) {
    var m = /\b(high|low)\s+(?:(plus|minus)\s+)?(\d+|zero)\b/i.exec(String(text || ""));
    if (!m) return null;
    var v = m[3].toLowerCase() === "zero" ? 0 : parseInt(m[3], 10);
    if (m[2] && m[2].toLowerCase() === "minus") v = -v;
    return { tempC: v || 0, tempKind: m[1].toLowerCase() };   // "minus zero" -> 0, not -0
}

// UV block of a forecast period: {index, category} or null (EC leaves it out in winter).
function parseUv(uv, lang) {
    if (!uv || typeof uv !== "object") return null;
    var idx = num(uv.index);
    var cat = L(uv.category, lang);
    if (idx === null && !cat) return null;
    return { index: idx, category: cat };
}

// Wind chill block: {value, text} or null. `calculated` is the number, textSummary the sentence.
function parseWindChillBlock(wc, lang) {
    if (!wc || typeof wc !== "object") return null;
    var v = num(wc.calculated);
    var text = L(wc.textSummary, lang);
    if (v === null && !text) return null;
    return { value: v, text: text };
}

function parsePeriod(f, lang) {
    var p = {
        name: "", isNight: false, summary: "", text: "", iconName: "weather-none-available",
        tempC: null, tempKind: "",
        pop: 0, popLabel: "", popInferred: false, popRisk: false,
        precipType: null, rainMm: null, snowCm: null, amountText: "",
        windKmh: null, gustKmh: null, windDir: "",
        uv: null, windChill: null
    };
    try {
        var tfn = txt(get(f, "period.textForecastName"));
        var val = txt(get(f, "period.value"));
        p.name = L(get(f, "period.textForecastName"), lang) || L(get(f, "period.value"), lang);
        p.isNight = /\b(?:night|tonight|overnight)\b/i.test(tfn + " " + val);
        p._weekday = val; // used for day anchoring, removed before output
        var textEn = txt(get(f, "textSummary"));   // all parsing below reads the English text
        p.summary = L(get(f, "abbreviatedForecast.textSummary"), lang);
        p.text = L(get(f, "textSummary"), lang);
        p.iconName = iconFor(get(f, "abbreviatedForecast.icon"), p.isNight);

        var temps = asArray(get(f, "temperatures.temperature"));
        for (var i = 0; i < temps.length; i++) {
            var tv = num(temps[i]);
            if (tv !== null) {
                p.tempC = tv;
                p.tempKind = txt(get(temps[i], "class")).toLowerCase() || (p.isNight ? "low" : "high");
                break;
            }
        }
        if (p.tempC === null) {
            var tt = parseTempFromText(textEn);
            if (tt) { p.tempC = tt.tempC; p.tempKind = tt.tempKind; }
        }
        if (p.tempKind !== "high" && p.tempKind !== "low") p.tempKind = p.isNight ? "low" : "high";

        var pop = parsePop(textEn || txt(get(f, "abbreviatedForecast.textSummary")), lang);
        p.pop = pop.pop; p.popLabel = pop.popLabel; p.popInferred = pop.popInferred; p.popRisk = pop.popRisk;

        var ppWords = [];
        var pps = asArray(get(f, "precipitation.precipPeriods"));
        for (var j = 0; j < pps.length; j++) {
            var w = txt(get(pps[j], "value"));
            if (w) ppWords.push(w);
        }
        if (p.pop > 0) {
            p.precipType = precipTypeFromText(textEn || txt(get(f, "abbreviatedForecast.textSummary")), ppWords);
        }

        var textAmt = parseAmounts(textEn);
        var structAmt = parseStructuredAccumulation(get(f, "precipitation"));
        p._rainRange = textAmt.rain;
        p._snowRange = textAmt.snow;
        p.rainMm = structAmt.rain !== null ? structAmt.rain
            : (textAmt.rain ? (textAmt.rain.lo + textAmt.rain.hi) / 2 : null);
        p.snowCm = structAmt.snow !== null ? structAmt.snow
            : (textAmt.snow ? (textAmt.snow.lo + textAmt.snow.hi) / 2 : null);
        var rainText = textAmt.rain ? formatRange(textAmt.rain, "mm", lang) : (structAmt.rain !== null ? fmtNum(structAmt.rain, lang) + " mm" : "");
        var snowText = textAmt.snow ? formatRange(textAmt.snow, "cm", lang) : (structAmt.snow !== null ? fmtNum(structAmt.snow, lang) + " cm" : "");
        p.amountText = joinAmountText(rainText, snowText);
        if (p.precipType === null && (p.rainMm !== null || p.snowCm !== null)) {
            p.precipType = p.rainMm !== null && p.snowCm !== null ? "mix" : (p.rainMm !== null ? "rain" : "snow");
        }

        var wind = parseWinds(get(f, "winds"));
        p.windKmh = wind.windKmh; p.gustKmh = wind.gustKmh; p.windDir = wind.windDir;
        p.uv = parseUv(get(f, "uv"), lang);
        p.windChill = parseWindChillBlock(get(f, "windChill"), lang);
    } catch (e) { /* keep defaults */ }
    return p;
}

// ---------------------------------------------------------------- days

function sameRange(a, b) {
    return !!a && !!b && a.lo === b.lo && a.hi === b.hi && !!a.upTo === !!b.upTo;
}

// Combine one kind (rain|snow) across the day's periods. EC often repeats the same storm total in both halves
// ("Rainfall amount 10 to 20 mm" Monday AND Monday night): identical ranges count once.
function combineKind(periods, valueKey, rangeKey, unit, lang) {
    var parts = [];
    for (var i = 0; i < periods.length; i++) {
        var p = periods[i];
        if (p[valueKey] !== null || p[rangeKey]) parts.push({ v: p[valueKey], r: p[rangeKey] });
    }
    if (!parts.length) return { total: null, text: "" };
    if (parts.length === 2 && sameRange(parts[0].r, parts[1].r)) parts = [parts[0]];
    var total = null, lo = 0, hi = 0, anyRange = false, upTo = false;
    for (var j = 0; j < parts.length; j++) {
        var v = parts[j].v !== null ? parts[j].v : (parts[j].r ? (parts[j].r.lo + parts[j].r.hi) / 2 : null);
        if (v !== null) total = (total === null ? 0 : total) + v;
        if (parts[j].r) {
            anyRange = true;
            lo += parts[j].r.upTo ? 0 : parts[j].r.lo;
            hi += parts[j].r.hi;
            if (parts[j].r.upTo) upTo = true;
        } else if (v !== null) {
            lo += v; hi += v;
        }
    }
    var text;
    if (anyRange) text = formatRange({ lo: lo === 0 && upTo ? hi : lo, hi: hi, upTo: upTo && lo === 0 }, unit, lang);
    else text = total !== null ? fmtNum(total, lang) + " " + unit : "";
    if (total !== null) total = Math.round(total * 10) / 10;
    return { total: total, text: text };
}

function weekdayIndex(name) {
    var s = String(name || "").toLowerCase();
    for (var i = 0; i < WEEKDAYS.length; i++) {
        if (s.indexOf(WEEKDAYS[i]) === 0) return i;
    }
    return -1;
}

function addDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0);
}

// The more notable of a day's two halves: highest UV index, lowest wind chill (null when neither has one).
function notableUv(list) {
    var best = null;
    for (var i = 0; i < list.length; i++) {
        var u = list[i].uv;
        if (u && (best === null || (u.index !== null && (best.index === null || u.index > best.index)))) best = u;
    }
    return best;
}

function notableWindChill(list) {
    var best = null;
    for (var i = 0; i < list.length; i++) {
        var w = list[i].windChill;
        if (w && (best === null || (w.value !== null && (best.value === null || w.value < best.value)))) best = w;
    }
    return best;
}

function buildDays(periods, issueIso, nowMs, lang) {
    var days = [];
    if (!periods.length) return days;
    var anchorMs = timeMs(issueIso);
    if (isNaN(anchorMs)) anchorMs = nowMs;
    var issued = new Date(anchorMs);
    var d0 = new Date(issued.getFullYear(), issued.getMonth(), issued.getDate(), 12, 0, 0);
    // Anchor on the issue date, corrected by the first period's weekday name ("Sunday night"),
    // e.g. a "Tonight" period issued just after local midnight belongs to the previous date.
    var wd = weekdayIndex(periods[0]._weekday) >= 0 ? weekdayIndex(periods[0]._weekday) : weekdayIndex(periods[0].name);
    if (wd >= 0) {
        var offsets = [0, -1, 1];
        for (var o = 0; o < offsets.length; o++) {
            if (addDays(d0, offsets[o]).getDay() === wd) { d0 = addDays(d0, offsets[o]); break; }
        }
    }
    var groups = [];
    var cur = null;
    for (var i = 0; i < periods.length; i++) {
        var p = periods[i];
        // A day period always opens a new day; a night period joins the current day unless it already has one.
        if (cur === null || !p.isNight || cur.night !== null) {
            cur = { day: null, night: null };
            groups.push(cur);
        }
        if (p.isNight) cur.night = p; else cur.day = p;
    }
    for (var g = 0; g < groups.length && days.length < 6; g++) {
        var grp = groups[g];
        var date = addDays(d0, g);
        var list = [];
        if (grp.day) list.push(grp.day);
        if (grp.night) list.push(grp.night);
        var best = null;
        for (var k = 0; k < list.length; k++) {
            var lp = list[k];
            if (best === null || lp.pop > best.pop || (lp.pop === best.pop && lp.popInferred && !best.popInferred)) best = lp;
        }
        var types = [];
        for (var t = 0; t < list.length; t++) if (list[t].precipType) types.push(list[t].precipType);
        var precipType = null;
        for (var u = 0; u < types.length; u++) {
            if (precipType === null) precipType = types[u];
            else if (precipType !== types[u]) precipType = "mix";
        }
        var rain = combineKind(list, "rainMm", "_rainRange", "mm", lang);
        var snow = combineKind(list, "snowCm", "_snowRange", "cm", lang);
        var short = (lang === "fr" ? WEEKDAYS_SHORT_FR : WEEKDAYS_SHORT)[date.getDay()];
        days.push({
            key: localDateKey(date),
            label: g === 0 ? (lang === "fr" ? "Aujourd'hui" : "Today") : short,
            shortLabel: short,
            highC: grp.day ? grp.day.tempC : null,
            lowC: grp.night ? grp.night.tempC : null,
            pop: best && best.pop > 0 ? best.pop : 0,
            popLabel: best && best.pop > 0 ? best.popLabel : "",
            popRisk: !!(best && best.pop > 0 && best.popRisk),
            precipType: precipType,
            rainMm: rain.total,
            snowCm: snow.total,
            amountText: joinAmountText(rain.text, snow.text),
            iconName: grp.day ? grp.day.iconName : (grp.night ? grp.night.iconName : "weather-none-available"),
            uv: notableUv(list),
            windChill: notableWindChill(list),
            day: grp.day,
            night: grp.night
        });
    }
    return days;
}

// ---------------------------------------------------------------- current + hourly

function normTrend(s) {
    var t = String(s || "").toLowerCase();
    if (t.indexOf("ris") === 0) return "rising";
    if (t.indexOf("fall") === 0) return "falling";
    if (t.indexOf("stead") === 0) return "steady";
    return "";
}

function parseCurrent(cc, riseSet, lang) {
    var c = {
        tempC: null, condition: "", iconName: "weather-none-available",
        feelsLikeC: null, feelsLikeKind: null,
        humidity: null, dewpointC: null,
        windKmh: null, gustKmh: null, windDir: "",
        pressureKPa: null, pressureTrend: "",
        visibilityKm: null,
        sunrise: null, sunset: null,
        isNight: false
    };
    try { c.sunrise = isoNorm(get(riseSet, "sunrise")); c.sunset = isoNorm(get(riseSet, "sunset")); } catch (e0) {}
    if (!cc || typeof cc !== "object") return c;
    try {
        c.tempC = num(cc.temperature);
        c.condition = L(cc.condition, lang);
        c.humidity = num(cc.relativeHumidity);
        c.dewpointC = num(cc.dewpoint);
        c.windKmh = num(get(cc, "wind.speed"));
        var g = num(get(cc, "wind.gust"));
        c.gustKmh = g !== null && g > 0 ? g : null;
        c.windDir = txt(get(cc, "wind.direction"));
        c.pressureKPa = num(cc.pressure);
        c.pressureTrend = normTrend(txt(get(cc, "pressure.tendency")));
        c.visibilityKm = num(cc.visibility);
        // Field names unverified (absent in the Dec fixture); try the obvious spellings.
        var hx = num(cc.humidex);
        var wc = num(cc.windChill !== undefined ? cc.windChill : cc.windchill);
        if (wc !== null) { c.feelsLikeC = wc; c.feelsLikeKind = "wind chill"; }
        else if (hx !== null) { c.feelsLikeC = hx; c.feelsLikeKind = "humidex"; }

        var code = num(cc.iconCode);
        var obsIso = isoNorm(get(cc, "timestamp"));
        var night = null;
        if (code !== null && code >= 30 && code <= 39) night = true;
        else if (code !== null && code >= 0 && code <= 9) night = false;
        else night = isNightAt(obsIso || new Date().toISOString(), c.sunrise, c.sunset);
        c.isNight = night === true;
        c.iconName = iconFor(code, c.isNight);
    } catch (e) { /* partial current is fine */ }
    return c;
}

function parseHourly(hfg, sunrise, sunset, lang) {
    var out = [];
    var list = asArray(get(hfg, "hourlyForecasts"));
    for (var i = 0; i < list.length; i++) {
        try {
            var h = list[i];
            var time = isoNorm(get(h, "timestamp"));
            if (!time || isNaN(timeMs(time))) continue; // an hour without a time is useless to the strip
            var night = isNightAt(time, sunrise, sunset);
            var g = num(get(h, "wind.gust"));
            var pop = num(get(h, "lop"));
            out.push({
                time: time,
                tempC: num(get(h, "temperature")),
                condition: L(get(h, "condition"), lang),
                iconName: iconFor(get(h, "iconCode"), night === true),
                pop: pop === null ? 0 : pop,
                windKmh: num(get(h, "wind.speed")),
                windDir: txt(get(h, "wind.direction")),
                gustKmh: g !== null && g > 0 ? g : null
            });
        } catch (e) { /* skip bad hour */ }
    }
    return out;
}

// ---------------------------------------------------------------- alerts

var KIND_RANK = { warning: 0, watch: 1, advisory: 2, statement: 3 };

function normKind(s) {
    var t = String(s || "").toLowerCase();
    if (KIND_RANK[t] !== undefined) return t;
    if (t.indexOf("warn") >= 0) return "warning";
    if (t.indexOf("watch") >= 0) return "watch";
    if (t.indexOf("advis") >= 0) return "advisory";
    return "statement";
}

function colourFor(riskColour, kind) {
    var c = String(riskColour || "").toLowerCase().trim();
    if (c === "gray") c = "grey";
    if (c === "red" || c === "orange" || c === "yellow" || c === "grey") return c;
    if (kind === "warning") return "red";
    if (kind === "watch") return "yellow";
    return "grey";
}

var COLOUR_RANK = { red: 0, orange: 1, yellow: 2, grey: 3 };

function sortAlerts(list) {
    list.sort(function (a, b) {
        var ra = KIND_RANK[a.kind] !== undefined ? KIND_RANK[a.kind] : 9;
        var rb = KIND_RANK[b.kind] !== undefined ? KIND_RANK[b.kind] : 9;
        if (ra !== rb) return ra - rb;
        // Same kind: the more severe EC colour first (red, orange, yellow, grey), then the newest.
        var ca = COLOUR_RANK[a.colour] !== undefined ? COLOUR_RANK[a.colour] : 9;
        var cb = COLOUR_RANK[b.colour] !== undefined ? COLOUR_RANK[b.colour] : 9;
        if (ca !== cb) return ca - cb;
        var ta = timeMs(a.issued), tb = timeMs(b.issued);
        if (isNaN(ta)) ta = 0;
        if (isNaN(tb)) tb = 0;
        return tb - ta;
    });
    return list;
}

// True when a newer message with the same title lists every area this one does (a re-issue that grew from
// "A" to "A, B" replaces the old "A" message instead of showing beside it).
function coveredByNewer(a, list) {
    var t = timeMs(a.issued);
    for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (b === a || b._nk !== a._nk || !(timeMs(b.issued) > t)) continue;
        if (!a._areas.length) return true;
        var all = true;
        for (var j = 0; j < a._areas.length; j++) {
            if (b._areas.indexOf(a._areas[j]) < 0) { all = false; break; }
        }
        if (all) return true;
    }
    return false;
}

// Display text of an alerts-API field in `lang` (fields are flat: name_en / name_fr); English when the French is empty.
function alertField(pr, base, lang) {
    var v = lang === "fr" ? String(pr[base + "_fr"] || "").trim() : "";
    return v || String(pr[base + "_en"] || "").trim();
}

function parseAlerts(alertsJson, nowMs, lang) {
    var out = [];
    try {
        var feats = asArray(get(alertsJson, "features"));
        var byKey = {};
        var now = typeof nowMs === "number" ? nowMs : Date.now();
        for (var i = 0; i < feats.length; i++) {
            var pr = get(feats[i], "properties");
            if (!pr || typeof pr !== "object") continue;
            var status = String(pr.status_en || "").toLowerCase();
            if (status === "ended" || status === "cancelled" || status === "canceled") continue;
            var exp = timeMs(pr.expiration_datetime);
            if (!isNaN(exp) && exp <= now) continue;
            var evEnd = timeMs(pr.event_end_datetime);
            if (!isNaN(evEnd) && evEnd <= now) continue;
            var nameEn = String(pr.alert_name_en || pr.alert_short_name_en || "").trim();
            if (!nameEn) continue;
            var name = alertField(pr, "alert_name", lang) || nameEn;
            if (name === name.toUpperCase()) name = name.toLowerCase();
            var shortName = alertField(pr, "alert_short_name", lang) || name;
            // Dedupe on the English name and area so the rules don't depend on the display language.
            var nk = nameEn.toLowerCase();
            var key = nk + "|" + String(pr.publication_datetime || "");
            var areaEn = String(pr.feature_name_en || "").trim();
            var area = alertField(pr, "feature_name", lang);
            if (byKey[key]) {
                var existing = byKey[key];
                if (areaEn && existing._areas.indexOf(areaEn) < 0) {
                    existing._areas.push(areaEn);
                    existing._areasDisp.push(area);
                    existing.area = existing._areasDisp.join(", ");
                }
                continue;
            }
            var kind = normKind(pr.alert_type);
            var a = {
                kind: kind,
                title: sentenceCase(name),
                shortTitle: sentenceCase(shortName),
                colour: colourFor(pr.risk_colour_en, kind),
                area: area,
                text: lang === "fr" && pr.alert_text_fr ? String(pr.alert_text_fr) : String(pr.alert_text_en || ""),
                impact: alertField(pr, "impact", lang).toLowerCase(),
                confidence: alertField(pr, "confidence", lang).toLowerCase(),
                issued: isoNorm(pr.publication_datetime),
                expires: isoNorm(pr.expiration_datetime),
                eventEnd: isoNorm(pr.event_end_datetime),
                status: status,
                _nk: nk,
                _areas: areaEn ? [areaEn] : [],
                _areasDisp: areaEn ? [area] : []
            };
            byKey[key] = a;
            out.push(a);
        }
        // EC re-issues an alert (new publication time) while the old message is still unexpired:
        // keep only the newest message per alert name + area.
        var newest = {};
        for (var j = 0; j < out.length; j++) {
            var k2 = out[j]._nk + "|" + out[j]._areas.join(",");
            if (!newest[k2] || timeMs(out[j].issued) > timeMs(newest[k2].issued)) newest[k2] = out[j];
        }
        var deduped = [];
        for (var q = 0; q < out.length; q++) {
            var k3 = out[q]._nk + "|" + out[q]._areas.join(",");
            if (newest[k3] === out[q] && !coveredByNewer(out[q], out)) deduped.push(out[q]);
        }
        for (var r = 0; r < deduped.length; r++) {
            delete deduped[r]._areas; delete deduped[r]._areasDisp; delete deduped[r]._nk;
        }
        out = deduped;
    } catch (e) { /* degrade */ }
    return sortAlerts(out);
}

// Fallback when the alerts API fails: the city page `warnings` array. Seen live (Dec 2026):
//   { type: {en: "warning"}, alertColourLevel: {en: "yellow"}, description: {en: "YELLOW WARNING - WIND"},
//     expiryTime: {en: "..."}, url: {en: "..."} }   (statements have no alertColourLevel)
// Older shapes from the XML feed ("SNOWFALL WARNING IN EFFECT", eventIssue/dateTime) are still accepted.
// "YELLOW WARNING - WIND" -> "Wind warning" (the alerts API's wording); "SNOWFALL WARNING IN EFFECT" ->
// "Snowfall warning"; "SPECIAL WEATHER STATEMENT" -> "Special weather statement".
function warningTitle(desc) {
    var d = String(desc || "").replace(/\s+in effect\s*$/i, "").trim();
    var m = /^(?:red|orange|yellow|grey|gray)\s+(warning|watch|advisory|statement)\s*[-\u2013\u2014:]\s*(.+)$/i.exec(d);
    if (m) d = m[2] + " " + m[1];
    return sentenceCase(d.toLowerCase());
}

function parseCityPageWarnings(citypageJson, nowMs, lang) {
    var out = [];
    try {
        var p = get(citypageJson, "properties") || citypageJson;
        var w = get(p, "warnings");
        var items = [];
        if (Array.isArray(w)) items = w;
        else if (w && typeof w === "object") items = asArray(w.event || w.events || w.warnings || w);
        var region = L(get(p, "region"), lang);
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || typeof it !== "object") continue;
            var desc = txt(it.description) || txt(it.title) || txt(it.name) || txt(it.alert_name_en) || txt(it.type);
            if (!desc) continue;
            if (/\b(?:ended|cancelled|canceled)\b/i.test(desc)) continue;
            var kind = normKind(txt(it.type) || desc);
            var title = warningTitle(desc);
            if (lang === "fr") {
                // The French wording isn't parsed; show EC's own text.
                var descFr = L(it.description, "fr") || L(it.title, "fr") || L(it.name, "fr");
                if (descFr) title = sentenceCase(descFr.toLowerCase());
            }
            var issued = isoNorm(leaf(it.eventIssue) || leaf(it.issued) || leaf(it.dateTime) || leaf(it.timestamp) || null);
            var expires = isoNorm(leaf(it.expiryTime) || leaf(it.expires) || null);
            if (expires && timeMs(expires) <= nowMs) continue;
            out.push({
                kind: kind,
                title: title,
                shortTitle: lang === "fr" ? title : title.replace(/\s+(?:warning|watch|advisory|statement)$/i, ""),
                colour: colourFor(txt(it.alertColourLevel) || txt(it.colour) || txt(it.riskColour), kind),
                area: region,
                text: L(it.text, lang) || L(it.textSummary, lang) || "",
                impact: "",
                confidence: "",
                issued: issued,
                expires: expires,
                eventEnd: null,
                status: txt(it.status).toLowerCase() || "new"
            });
        }
    } catch (e) { /* degrade */ }
    return sortAlerts(out);
}

// ---------------------------------------------------------------- top level

// regionalNormals.temperature[] -> {highC, lowC} or null.
function parseNormals(rn) {
    var temps = asArray(get(rn, "temperature"));
    var out = { highC: null, lowC: null };
    for (var i = 0; i < temps.length; i++) {
        var cls = txt(get(temps[i], "class")).toLowerCase();
        var v = num(temps[i]);
        if (v === null) continue;
        if (cls === "high" && out.highC === null) out.highC = v;
        else if (cls === "low" && out.lowC === null) out.lowC = v;
    }
    return out.highC === null && out.lowC === null ? null : out;
}

function parseCityPage(citypageJson, nowMs, lang) {
    var m = {
        updated: null, stationName: "", regionName: "", normals: null,
        current: parseCurrent(null, null, lang),
        days: [], periods: [], hourly: []
    };
    var now = typeof nowMs === "number" ? nowMs : Date.now();
    var p = get(citypageJson, "properties");
    if (!p || typeof p !== "object") p = citypageJson;
    if (!p || typeof p !== "object") return m;
    try {
        var cc = p.currentConditions;
        m.updated = isoNorm(get(cc, "timestamp")) || isoNorm(p.lastUpdated);
        m.stationName = L(get(cc, "station.value"), lang) || txt(get(cc, "station"));
        m.regionName = L(p.region, lang) || L(p.name, lang);
    } catch (e1) {}
    try { m.current = parseCurrent(p.currentConditions, p.riseSet, lang); } catch (e2) {}
    try { m.normals = parseNormals(get(p, "forecastGroup.regionalNormals")); } catch (e5) {}
    try {
        var fc = asArray(get(p, "forecastGroup.forecasts"));
        for (var i = 0; i < fc.length; i++) m.periods.push(parsePeriod(fc[i], lang));
        var issue = isoNorm(get(p, "forecastGroup.timestamp")) || isoNorm(p.lastUpdated);
        m.days = buildDays(m.periods, issue, now, lang);
    } catch (e3) {}
    try { m.hourly = parseHourly(p.hourlyForecastGroup, m.current.sunrise, m.current.sunset, lang); } catch (e4) {}
    // strip internal helper fields (periods are shared with days, so this cleans both)
    for (var j = 0; j < m.periods.length; j++) {
        delete m.periods[j]._weekday;
        delete m.periods[j]._rainRange;
        delete m.periods[j]._snowRange;
    }
    return m;
}

// ---------------------------------------------------------------- air quality (AQHI)

// Health Canada bands: 1-3 low, 4-6 moderate, 7-10 high, 11+ very high.
function aqhiCategory(v) {
    if (v <= 3) return "low";
    if (v <= 6) return "moderate";
    if (v <= 10) return "high";
    return "very high";
}

function aqhiRound(x) {
    var v = num(x);
    return v === null ? null : Math.max(1, Math.round(v));
}

// Squared distance in degrees, longitude scaled by latitude so east-west and north-south compare fairly.
function degDist2(lat1, lon1, lat2, lon2) {
    var k = Math.cos(lat1 * Math.PI / 180);
    var dy = lat1 - lat2, dx = (lon1 - lon2) * k;
    return dx * dx + dy * dy;
}

var AQHI_MAX_OBS_AGE_MS = 6 * 3600000;   // an older reading says nothing about the air now
var AQHI_FORECAST_HOURS = 24;

// Station and reading to show: the station nearest (lat, lon) that has a fresh reading, and its newest reading.
function pickAqhiStation(obsJson, lat, lon, now) {
    var feats = asArray(get(obsJson, "features"));
    var best = null;
    for (var i = 0; i < feats.length; i++) {
        var pr = get(feats[i], "properties");
        var co = get(feats[i], "geometry.coordinates");
        if (!pr || typeof pr !== "object") continue;
        var v = num(pr.aqhi);
        var t = timeMs(pr.observation_datetime);
        if (v === null || isNaN(t) || t > now + 3600000 || now - t > AQHI_MAX_OBS_AGE_MS) continue;
        var d = Array.isArray(co) && co.length >= 2 && isFinite(lat) && isFinite(lon)
            ? degDist2(lat, lon, Number(co[1]), Number(co[0])) : 0;
        if (best === null || d < best.d - 1e-12 || (Math.abs(d - best.d) <= 1e-12 && t > best.t)) {
            best = { d: d, t: t, v: v, pr: pr };
        }
    }
    return best;
}

// location_id of that station ("" if none): WeatherSource asks for just its forecast.
function aqhiStationId(obsJson, lat, lon, nowMs) {
    try {
        var now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
        var b = pickAqhiStation(obsJson, lat, lon, now);
        return b && b.pr.location_id !== undefined && b.pr.location_id !== null ? String(b.pr.location_id) : "";
    } catch (e) { return ""; }
}

// obsJson: GeoJSON from aqhi-observations-realtime (any number of stations near the city, any number of readings).
// fcJson: optional aqhi-forecasts-realtime rows. Picks the station nearest (lat, lon), its newest reading, and the
// highest forecast value in the next 24 h from that station's newest forecast. null when nothing usable.
function parseAqhi(obsJson, fcJson, lat, lon, lang, nowMs) {
    try {
        var now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
        var best = pickAqhiStation(obsJson, lat, lon, now);
        if (best === null) return null;
        var value = Math.max(1, Math.round(best.v));
        var pr0 = best.pr;
        var location = (lang === "fr" ? String(pr0.location_name_fr || "") : "") || String(pr0.location_name_en || "");
        var res = {
            value: value,
            category: aqhiCategory(value),
            location: location,
            observed: isoNorm(pr0.observation_datetime),
            forecastMax: null
        };
        // Forecast rows of the same station, newest publication only, from now to +24 h.
        var rows = asArray(get(fcJson, "features"));
        var pub = -1, i2;
        for (i2 = 0; i2 < rows.length; i2++) {
            var fp = get(rows[i2], "properties");
            if (!fp || fp.location_id !== pr0.location_id) continue;
            var pt = timeMs(fp.publication_datetime);
            if (!isNaN(pt) && pt > pub) pub = pt;
        }
        var fmax = null;
        for (i2 = 0; i2 < rows.length; i2++) {
            var q = get(rows[i2], "properties");
            if (!q || q.location_id !== pr0.location_id || timeMs(q.publication_datetime) !== pub) continue;
            var ft = timeMs(q.forecast_datetime);
            var fv = aqhiRound(q.aqhi);
            if (fv === null || isNaN(ft) || ft < now - 1800000 || ft > now + AQHI_FORECAST_HOURS * 3600000) continue;
            if (fmax === null || fv > fmax) fmax = fv;
        }
        res.forecastMax = fmax;
        return res;
    } catch (e) { return null; }
}

function buildModel(citypageJson, alertsJson, nowMs, links, opts) {
    var now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
    var lang = opts && opts.lang === "fr" ? "fr" : "en";
    var m = parseCityPage(citypageJson, now, lang);
    var alerts = [];
    try {
        if (alertsJson !== null && alertsJson !== undefined) alerts = parseAlerts(alertsJson, now, lang);
        else alerts = parseCityPageWarnings(citypageJson, now, lang);
    } catch (e) { alerts = []; }
    return {
        lang: lang,
        updated: m.updated,
        stationName: m.stationName,
        regionName: m.regionName,
        current: m.current,
        normals: m.normals,
        days: m.days,
        periods: m.periods,
        hourly: m.hourly,
        alerts: alerts,
        aqhi: opts && opts.aqhi ? opts.aqhi : null,
        links: {
            forecast: String(get(links, "forecast") || ""),
            alerts: String(get(links, "alerts") || "")
        }
    };
}
