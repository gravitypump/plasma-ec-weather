// Shared palette, type scale and formatting helpers. One instance lives in
// main.qml and is passed to every component as `st`.
import QtQuick

QtObject {
    id: st

    // Layout scale: 1.0 at the 700x560 design size.
    property real s: 1

    // Designed with IBM Plex Sans (not bundled: install fonts-ibm-plex or similar). Without it, fontconfig
    // substitutes the default sans font and the layout still fits.
    readonly property string family: "IBM Plex Sans"

    // HDR friendly: nothing pure white, no large bright fills.
    readonly property color text: "#EDEFF2"
    readonly property color text2: "#9AA4B2"
    readonly property color text3: "#6E7887"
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

    // "7:44 AM"
    function time(iso) {
        var d = (iso instanceof Date) ? iso : toDate(iso)
        if (!d) return ""
        var h = d.getHours(), m = d.getMinutes()
        var ap = h < 12 ? "AM" : "PM"
        h = h % 12; if (h === 0) h = 12
        return h + ":" + (m < 10 ? "0" : "") + m + " " + ap
    }

    // "9 PM"
    function hour(iso) {
        var d = toDate(iso)
        if (!d) return ""
        var h = d.getHours()
        var ap = h < 12 ? "AM" : "PM"
        h = h % 12; if (h === 0) h = 12
        return h + " " + ap
    }

    readonly property var dayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    readonly property var longDayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    readonly property var monthNames: ["January", "February", "March", "April", "May", "June", "July",
                                    "August", "September", "October", "November", "December"]

    function weekday(iso) {
        var d = toDate(iso)
        return d ? dayNames[d.getDay()] : ""
    }

    // "Mon 6:02 AM", or just "6:02 AM" when it is today
    function dayTime(iso) {
        var d = toDate(iso)
        if (!d) return ""
        var now = new Date()
        if (d.toDateString() === now.toDateString()) return time(d)
        return dayNames[d.getDay()] + " " + time(d)
    }

    // "2026-12-14" -> "Monday, December 14"
    function longDate(key) {
        if (!key || key.length < 10) return ""
        var d = new Date(Number(key.substr(0, 4)), Number(key.substr(5, 2)) - 1, Number(key.substr(8, 2)))
        if (isNaN(d.getTime())) return ""
        return longDayNames[d.getDay()] + ", " + monthNames[d.getMonth()] + " " + d.getDate()
    }

    function alertColour(c) {
        if (c === "red") return "#F0605D"
        if (c === "orange") return "#F2954A"
        if (c === "yellow") return "#EDCB4C"
        return "#A4AEBB"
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

    function wind(kmh, dir, gust) {
        if (!isNum(kmh)) return "–"
        if (Math.round(kmh) === 0) return "Calm"
        var d = (dir && dir !== "VR") ? dir + " " : ""
        return d + Math.round(kmh) + " km/h"
    }
}
