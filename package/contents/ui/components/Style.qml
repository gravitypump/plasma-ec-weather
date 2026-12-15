// Shared palette, type scale and formatting helpers. One instance lives in
// main.qml and is passed to every component as `st`.
import QtQuick
import "../../code/i18n.js" as I18n

QtObject {
    id: st

    // Layout scale: 1.0 at the 700x560 design size.
    property real s: 1

    // Display settings, set by WeatherView.
    property string lang: "en"
    property bool use24Hour: false
    property bool brightText: false

    // IBM Plex Sans ships inside the package (contents/fonts) and WeatherView loads it with FontLoader, which
    // sets loadedFamily. If loading fails the name below is still used and fontconfig substitutes the default
    // sans font, so the layout still fits.
    property string loadedFamily: ""
    readonly property string family: loadedFamily !== "" ? loadedFamily : "IBM Plex Sans"

    // HDR friendly: nothing pure white, no large bright fills.
    // "Brighter small text" (for TVs) lifts the two quieter greys and the footer grey.
    readonly property color text: "#EDEFF2"
    readonly property color text2: brightText ? "#C6CDD8" : "#9AA4B2"
    readonly property color text3: brightText ? "#A3ACBA" : "#6E7887"
    readonly property color footerText: brightText ? "#B4BCC8" : Qt.rgba(0.53, 0.57, 0.63, 1)
    readonly property color hairline: Qt.rgba(1, 1, 1, 0.08)
    readonly property color rain: "#62AEFF"
    readonly property color snow: "#BDEBFF"
    readonly property color high: "#F2E6DA"
    readonly property color low: "#A9BEDD"
    readonly property color amber: "#E9B44C"

    function px(v) { return Math.round(v * s) }
    // Font pixel size with a floor so nothing becomes unreadable from the couch. The floor is set for the
    // default size; on a card made smaller in the Size settings it shrinks with the card, so the layout keeps
    // its proportions instead of overflowing.
    function fpx(v, minPx) {
        var m = (minPx === undefined) ? 13 : minPx
        return Math.round(Math.max(m * Math.min(1, s), v * s))
    }

    function isNum(v) { return v !== null && v !== undefined && v !== "" && !isNaN(v) }

    // 3 -> "3°", -4 -> "−4°" (U+2212), null -> "–"
    function temp(t) {
        if (!isNum(t)) return "–"
        var r = Math.round(Number(t))
        if (r === 0) return "0°"
        return (r < 0 ? "−" : "") + Math.abs(r) + "°"
    }

    function toDate(iso) {
        if (!iso) return null
        var d = new Date(iso)
        return isNaN(d.getTime()) ? null : d
    }

    // Strings and formats come from code/i18n.js so English and French stay in one place.
    function tr(key, a, b) { return I18n.tr(lang, key, a, b) }

    // "7:44 AM" or 24 h "07:44" (French "7 h 44")
    function time(iso) { return I18n.time(lang, use24Hour, iso) }

    // "9 PM" or "21:00"
    function hour(iso) { return I18n.hour(lang, use24Hour, iso) }

    function weekday(iso) { return I18n.weekday(lang, iso) }

    // "Mon 6:02 AM", or just "6:02 AM" when it is today
    function dayTime(iso) { return I18n.dayTime(lang, use24Hour, iso) }

    // "2026-12-14" -> "Monday, December 14"
    function longDate(key) { return I18n.longDate(lang, key) }
    function weekdayLong(key) { return I18n.weekdayLong(lang, key) }
    function monthDay(key) { return I18n.monthDay(lang, key) }

    function alertColour(c) {
        if (c === "red") return "#F0605D"
        if (c === "orange") return "#F2954A"
        if (c === "yellow") return "#EDCB4C"
        return "#A4AEBB"
    }

    // Dot colour for the AQHI line: Health Canada's low / moderate / high / very high bands.
    function aqhiColour(v) {
        var c = I18n.aqhiCategory(v)
        return c === "low" ? "#7FC48A" : c === "moderate" ? "#E9B44C" : c === "high" ? "#F2954A" : c === "very high" ? "#F0605D" : "transparent"
    }

    function precipColour(type) {
        return type === "snow" ? snow : rain
    }

    function withAlpha(c, a) { return Qt.rgba(c.r, c.g, c.b, a) }

    function shortStation(name) {
        if (!name) return ""
        return String(name).replace(/ Int'l Airport$/, "").replace(/ International Airport$/, "").replace(/ Airport$/, "")
    }

    function trendArrow(t) {
        if (t === "rising") return "↑"
        if (t === "falling") return "↓"
        if (t === "steady") return "→"
        return ""
    }

    function wind(kmh, dir, gust) { return I18n.wind(lang, kmh, dir) }
}
