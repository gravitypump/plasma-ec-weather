.pragma library
// Every string the card writes itself, in English and Canadian French, plus the small formatting helpers
// that depend on language and 12/24 hour time. Forecast and alert text comes from Environment Canada already
// translated (ecparse.js picks the language); only the labels around it live here. Pure, so node can test it.

var en = {
    ec: "Environment Canada",
    wind: "Wind",
    windGusts: "Wind · gusts {0}",
    calm: "Calm",
    humidity: "Humidity",
    pressure: "Pressure",
    dewPoint: "Dew point",
    sunrise: "Sunrise",
    sunset: "Sunset",
    feelsLike: "Feels like {0}",
    normal: "Normal {0} / {1}",
    airQuality: "Air quality {0} · {1}",
    airQualityShort: "Air quality {0}",
    aqhi_low: "Low risk",
    aqhi_moderate: "Moderate risk",
    aqhi_high: "High risk",
    aqhi_very_high: "Very high risk",
    uv: "UV {0}",
    windChill: "Windchill {0}",
    windChillShort: "WC {0}",
    windChillTip: "Windchill",
    updatedNow: "updated just now",
    updatedMin: "updated {0} min ago",
    updatedHour: "updated {0} h ago",
    updatedDay: "updated {0} d ago",
    sunsetIn: "Sunset in {0}",
    sunriseIn: "Sunrise in {0}",
    updating: "Updating…",
    stale: "Data may be out of date",
    updateAvailable: "Update available",
    loading: "Loading weather…",
    unavailable: "Weather unavailable",
    clickRetry: "click to retry",
    weatherAlert: "Weather alert",
    alertCount: "{0} weather alerts",
    issued: "Issued {0}",
    issuedLower: "issued {0}",
    until: "until {0}",
    more: "+{0} more",
    impact: "Impact",
    likelihood: "Likelihood",
    openAlerts: "Open on weather.gc.ca",
    fullForecast: "Full forecast on weather.gc.ca",
    day: "Day",
    night: "Night",
    high: "High {0}",
    low: "Low {0}",
    chance: "{0} chance",
    risk: "Risk",
    gusts: "gusts {0}",
    windLine: "Wind {0}",
    today: "Today",
    tonight: "Tonight"
}

var fr = {
    ec: "Environnement Canada",
    wind: "Vent",
    windGusts: "Vent · rafales {0}",
    calm: "Calme",
    humidity: "Humidité",
    pressure: "Pression",
    dewPoint: "Point de rosée",
    sunrise: "Lever",
    sunset: "Coucher",
    feelsLike: "Ressenti {0}",
    normal: "Normale {0} / {1}",
    airQuality: "Qualité de l'air {0} · {1}",
    airQualityShort: "Qualité de l'air {0}",
    aqhi_low: "Risque faible",
    aqhi_moderate: "Risque modéré",
    aqhi_high: "Risque élevé",
    aqhi_very_high: "Risque très élevé",
    uv: "UV {0}",
    windChill: "Refroid. {0}",
    windChillShort: "Refr. {0}",
    windChillTip: "Refroidissement éolien",
    updatedNow: "mis à jour à l'instant",
    updatedMin: "mis à jour il y a {0} min",
    updatedHour: "mis à jour il y a {0} h",
    updatedDay: "mis à jour il y a {0} j",
    sunsetIn: "Coucher du soleil dans {0}",
    sunriseIn: "Lever du soleil dans {0}",
    updating: "Mise à jour…",
    stale: "Données possiblement périmées",
    updateAvailable: "Mise à jour disponible",
    loading: "Chargement de la météo…",
    unavailable: "Météo indisponible",
    clickRetry: "cliquez pour réessayer",
    weatherAlert: "Alerte météo",
    alertCount: "{0} alertes météo",
    issued: "Émis {0}",
    issuedLower: "émis {0}",
    until: "jusqu'à {0}",
    more: "+{0} de plus",
    impact: "Impact",
    likelihood: "Probabilité",
    openAlerts: "Ouvrir sur meteo.gc.ca",
    fullForecast: "Prévisions complètes sur meteo.gc.ca",
    day: "Jour",
    night: "Nuit",
    high: "Max {0}",
    low: "Min {0}",
    chance: "Prob. {0}",
    risk: "Risque",
    gusts: "rafales {0}",
    windLine: "Vent {0}",
    today: "Aujourd'hui",
    tonight: "Ce soir"
}

var dayNames = {
    en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    fr: ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."]
}
var longDayNames = {
    en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"]
}
var monthNames = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
         "November", "December"],
    fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
         "novembre", "décembre"]
}

function norm(lang) { return lang === "fr" ? "fr" : "en" }

// Look up a string and fill {0}, {1}... A missing key falls back to English, then to the key itself.
function tr(lang, key) {
    var table = norm(lang) === "fr" ? fr : en
    var s = table[key]
    if (s === undefined) s = en[key]
    if (s === undefined) return key
    for (var i = 2; i < arguments.length; i++) s = s.split("{" + (i - 2) + "}").join(String(arguments[i]))
    return s
}

function toDate(v) {
    if (v instanceof Date) return v
    if (!v) return null
    var d = new Date(v)
    return isNaN(d.getTime()) ? null : d
}

function pad2(n) { return (n < 10 ? "0" : "") + n }

// Clock time. 12 h: "4:41 PM" in both languages (Quebec and EC French pages write it that way too).
// 24 h: English "16:41"; French "16 h 41", the Canadian convention (a thin no-break space is not worth the
// font risk, so a plain no-break space is used between the number and the "h").
function time(lang, use24, v) {
    var d = toDate(v)
    if (!d) return ""
    var h = d.getHours(), m = d.getMinutes()
    if (use24) {
        if (norm(lang) === "fr") return h + " h " + pad2(m)
        return pad2(h) + ":" + pad2(m)
    }
    var ap = h < 12 ? "AM" : "PM"
    h = h % 12; if (h === 0) h = 12
    return h + ":" + pad2(m) + " " + ap
}

// Hour label for the hourly strip: "9 PM", or 24 h "21:00" / French "21 h".
function hour(lang, use24, v) {
    var d = toDate(v)
    if (!d) return ""
    var h = d.getHours()
    if (use24) return norm(lang) === "fr" ? h + " h" : pad2(h) + ":00"
    var ap = h < 12 ? "AM" : "PM"
    h = h % 12; if (h === 0) h = 12
    return h + " " + ap
}

function weekday(lang, v) {
    var d = toDate(v)
    return d ? dayNames[norm(lang)][d.getDay()] : ""
}

function keyDate(key) {
    if (!key || String(key).length < 10) return null
    var d = new Date(Number(key.substr(0, 4)), Number(key.substr(5, 2)) - 1, Number(key.substr(8, 2)))
    return isNaN(d.getTime()) ? null : d
}

function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.substr(1) : s }

// "2026-12-14" -> "Monday, December 14" / "lundi 14 décembre"
function longDate(lang, key) {
    var d = keyDate(key)
    if (!d) return ""
    var l = norm(lang)
    if (l === "fr") return longDayNames.fr[d.getDay()] + " " + d.getDate() + " " + monthNames.fr[d.getMonth()]
    return longDayNames.en[d.getDay()] + ", " + monthNames.en[d.getMonth()] + " " + d.getDate()
}

// "Monday" / "Lundi"
function weekdayLong(lang, key) {
    var d = keyDate(key)
    return d ? capFirst(longDayNames[norm(lang)][d.getDay()]) : ""
}

// "December 14" / "14 décembre"
function monthDay(lang, key) {
    var d = keyDate(key)
    if (!d) return ""
    return norm(lang) === "fr" ? d.getDate() + " " + monthNames.fr[d.getMonth()]
                               : monthNames.en[d.getMonth()] + " " + d.getDate()
}

// "Mon 6:02 AM", or just "6:02 AM" when it is today.
function dayTime(lang, use24, v, nowMs) {
    var d = toDate(v)
    if (!d) return ""
    var now = new Date(nowMs === undefined ? Date.now() : nowMs)
    if (d.toDateString() === now.toDateString()) return time(lang, use24, d)
    return weekday(lang, d) + " " + time(lang, use24, d)
}

// "updated 12 min ago" from an age in milliseconds. Negative ages (clock skew) count as just now.
function ageText(lang, ageMs) {
    var min = Math.floor(Math.max(0, ageMs) / 60000)
    if (min < 1) return tr(lang, "updatedNow")
    if (min < 60) return tr(lang, "updatedMin", min)
    var h = Math.floor(min / 60)
    if (h < 24) return tr(lang, "updatedHour", h)
    return tr(lang, "updatedDay", Math.floor(h / 24))
}

// "2 h 10 min" / French "2 h 10"; under an hour "45 min" in both (matching "updated 12 min ago").
// Rounds up so it never says 0.
function duration(lang, ms) {
    var total = Math.max(1, Math.ceil(ms / 60000))
    var h = Math.floor(total / 60), m = total % 60
    var fr_ = norm(lang) === "fr"
    if (h === 0) return m + " min"
    if (m === 0) return h + " h"
    return fr_ ? h + " h " + m : h + " h " + m + " min"
}

// The next sunrise or sunset after nowMs, from today's times (older or newer days are fine: only the time of
// day is used, so it still works after midnight or from a slightly stale model).
// Returns { kind: "sunrise" | "sunset", inMs } or null.
function nextSun(sunrise, sunset, nowMs) {
    var cands = []
    var base = new Date(nowMs)
    var pairs = [["sunrise", toDate(sunrise)], ["sunset", toDate(sunset)]]
    for (var p = 0; p < pairs.length; p++) {
        var d = pairs[p][1]
        if (!d) continue
        for (var off = -1; off <= 1; off++) {
            var t = new Date(base.getFullYear(), base.getMonth(), base.getDate() + off,
                             d.getHours(), d.getMinutes(), d.getSeconds()).getTime()
            if (t > nowMs) cands.push({ kind: pairs[p][0], inMs: t - nowMs })
        }
    }
    if (!cands.length) return null
    cands.sort(function (a, b) { return a.inMs - b.inMs })
    return cands[0]
}

function sunText(lang, sunrise, sunset, nowMs) {
    var n = nextSun(sunrise, sunset, nowMs)
    if (!n) return ""
    return tr(lang, n.kind === "sunrise" ? "sunriseIn" : "sunsetIn", duration(lang, n.inMs))
}

// ---- Day card chips ----

// mode: 0 auto, 1 on, 2 off. month is 0-11 (Date.getMonth()).
function uvShown(mode, month) {
    if (Number(mode) === 1) return true
    if (Number(mode) === 2) return false
    return month >= 3 && month <= 9          // April to October
}
function windChillShown(mode, month) {
    if (Number(mode) === 1) return true
    if (Number(mode) === 2) return false
    return month >= 10 || month <= 2         // November to March
}

function minus(n) { return (n < 0 ? "−" : "") + Math.abs(n) }

function uvLabel(lang, index) {
    if (index === null || index === undefined || isNaN(index)) return ""
    return tr(lang, "uv", Math.round(Number(index)))
}

// "Windchill −21", or the short form "WC −21" when the long one doesn't fit.
function windChillLabel(lang, value, short) {
    if (value === null || value === undefined || value === "" || isNaN(value)) return ""
    return tr(lang, short ? "windChillShort" : "windChill", minus(Math.round(Number(value))))
}

// Pick the long label if its measured width fits, else the short one. fitWidth and the widths come from
// TextMetrics in the card; kept here so the rule can be tested.
function chipLabel(longText, shortText, longWidth, fitWidth) {
    return longWidth <= fitWidth ? longText : shortText
}

// ---- Misc card strings ----

function temp(v) {
    if (v === null || v === undefined || v === "" || isNaN(v)) return "–"
    var r = Math.round(Number(v))
    if (r === 0) return "0°"
    return (r < 0 ? "−" : "") + Math.abs(r) + "°"
}

// Wind direction: EC English letters to French (West is Ouest: W -> O).
function windDir(lang, dir) {
    if (norm(lang) !== "fr" || !dir) return dir || ""
    return String(dir).replace(/W/g, "O")
}

function wind(lang, kmh, dir) {
    if (kmh === null || kmh === undefined || kmh === "" || isNaN(kmh)) return "–"
    if (Math.round(kmh) === 0) return tr(lang, "calm")
    var d = (dir && dir !== "VR") ? windDir(lang, dir) + " " : ""
    return d + Math.round(kmh) + " km/h"
}

// The model keeps feelsLikeKind in English ("wind chill" / "humidex").
function feelsKind(lang, kind) {
    if (norm(lang) === "fr" && kind === "wind chill") return "refroidissement éolien"
    return kind || ""
}

function normalsLine(lang, highC, lowC) {
    var hasH = highC !== null && highC !== undefined && !isNaN(highC)
    var hasL = lowC !== null && lowC !== undefined && !isNaN(lowC)
    if (!hasH && !hasL) return ""
    return tr(lang, "normal", temp(highC), temp(lowC))
}

// Health Canada bands: 1-3 low, 4-6 moderate, 7-10 high, above 10 very high.
function aqhiCategory(value) {
    var v = Math.round(Number(value))
    if (!isFinite(v) || v < 1) return ""
    if (v <= 3) return "low"
    if (v <= 6) return "moderate"
    if (v <= 10) return "high"
    return "very high"
}

function aqhiValueText(value) {
    var v = Math.round(Number(value))
    return v > 10 ? "10+" : String(v)
}

// "Air quality 7" without the category, for when the line is short of room.
function aqhiShort(lang, value) {
    return aqhiCategory(value) ? tr(lang, "airQualityShort", aqhiValueText(value)) : ""
}

// Label and value joined the way each language writes it: "Impact: high", French "Impact : élevé".
function labelled(lang, label, value) {
    return label + (norm(lang) === "fr" ? "\u00A0: " : ": ") + value
}

function aqhiLine(lang, value) {
    var cat = aqhiCategory(value)
    if (!cat) return ""
    return tr(lang, "airQuality", aqhiValueText(value), tr(lang, "aqhi_" + cat.replace(" ", "_")))
}
