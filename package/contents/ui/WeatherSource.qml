// WeatherSource.qml: fetches the Environment Canada city page + weather alerts, parses them with
// ecparse.js and exposes the `model` described in DESIGN.md.
//
// Public interface (do not change without updating DESIGN.md):
//   model (var|null), loading (bool), error (string), lastFetch (Date|null), stale (bool), refresh()
//
// Behaviour:
//   - Live mode (fixtureMode 0): both URLs fetched in parallel with XMLHttpRequest, 20 s watchdog (QML XHR has
//     no timeout). Refresh every refreshMinutes. On failure keep the last good model, set a short `error`, retry
//     with backoff 30 s, 60 s, 2 min, ... capped at the refresh interval (covers "network not up yet at login").
//   - If only the alerts request fails, the model is still built and alerts fall back to the city page
//     `warnings` array (see EcParse.parseCityPageWarnings: that shape is unverified).
//   - A 1-minute ticker notices wall-clock jumps (suspend/resume, clock changes) and refreshes shortly after.
//   - fixtureMode 1: fixtures/sampleModel.js as the model. 2: raw fixtures through EcParse.buildModel
//     ("now" pinned to the fixture's lastUpdated so the test alerts never expire).
//   - Reacts to changes of fixtureMode, cityPageId, alertBbox, refreshMinutes and the two link URLs.
import QtQuick
import org.kde.plasma.plasmoid

import "../code/ecparse.js" as EcParse
import "../fixtures/sampleModel.js" as SampleModel
import "../fixtures/citypageToronto.js" as CityFixture
import "../fixtures/alertsTorontoSample.js" as AlertsFixture

Item {
    id: root

    // ------------------------------------------------------------ public interface
    property var model: null
    property bool loading: false
    property string error: ""
    property var lastFetch: null
    readonly property bool stale: cfgMode === 0 && lastFetch !== null
        && (nowMs - lastFetch.getTime()) > 3 * cfgRefreshMin * 60000

    function refresh() {
        failCount = 0
        refreshNow()
    }

    // ------------------------------------------------------------ configuration
    readonly property int cfgMode: Plasmoid.configuration.fixtureMode || 0
    readonly property string cfgCityId: String(Plasmoid.configuration.cityPageId || "on-143").trim()
    // Four numbers (west,south,east,north) or nothing; anything else (e.g. a hand-edited config) skips the alerts
    // request and falls back to the city page's warnings.
    readonly property string cfgBbox: {
        var b = String(Plasmoid.configuration.alertBbox || "").replace(/\s+/g, "")
        return /^-?\d+(\.\d+)?(,-?\d+(\.\d+)?){3}$/.test(b) ? b : ""
    }
    readonly property int cfgRefreshMin: Math.max(1, Plasmoid.configuration.refreshMinutes || 15)
    readonly property string cfgForecastUrl: String(Plasmoid.configuration.forecastPageUrl || "")
    readonly property string cfgAlertsUrl: String(Plasmoid.configuration.alertsPageUrl || "")

    onCfgModeChanged: configDebounce.restart()
    onCfgCityIdChanged: configDebounce.restart()
    onCfgBboxChanged: configDebounce.restart()
    onCfgRefreshMinChanged: configDebounce.restart()
    onCfgForecastUrlChanged: configDebounce.restart()
    onCfgAlertsUrlChanged: configDebounce.restart()

    // ------------------------------------------------------------ internal state
    readonly property string apiBase: "https://api.weather.gc.ca/collections"
    property real nowMs: Date.now()          // updated by the ticker; drives `stale`
    property real lastTickMs: 0
    property real lastAttemptMs: 0
    property int failCount: 0
    property int generation: 0               // bumps on every new fetch/abort; stale XHR callbacks are ignored
    property var activeXhrs: []
    property var currentReq: null            // the in-flight request record (see startFetch)
    property int lastMode: -1
    property string lastPlace: ""            // city + alert area the model belongs to

    function links() {
        return { forecast: cfgForecastUrl, alerts: cfgAlertsUrl }
    }

    function cityUrl() {
        return apiBase + "/citypageweather-realtime/items/" + encodeURIComponent(cfgCityId) + "?f=json&lang=en"
    }

    function alertsUrl() {
        return apiBase + "/weather-alerts/items?f=json&lang=en&bbox=" + encodeURIComponent(cfgBbox)
    }

    function scheduleNext(ms) {
        refreshTimer.stop()
        refreshTimer.interval = Math.max(1000, Math.round(ms))
        refreshTimer.start()
    }

    function abortPending() {
        generation++
        watchdog.stop()
        var list = activeXhrs
        activeXhrs = []
        currentReq = null
        for (var i = 0; i < list.length; i++) {
            try { list[i].abort() } catch (e) { }
        }
        loading = false
    }

    function refreshNow() {
        refreshTimer.stop()
        lastAttemptMs = Date.now()
        if (lastMode !== cfgMode) {
            // never let fixture data linger as if it were live (or the other way round)
            if (lastMode !== -1) {
                model = null
                lastFetch = null
                error = ""
            }
            lastMode = cfgMode
        }
        var place = cfgCityId + "|" + cfgBbox
        if (lastPlace !== place) {
            // A different city: don't keep showing the old one's weather while (or if) the new one fails to load.
            if (lastPlace !== "") {
                model = null
                lastFetch = null
                error = ""
            }
            lastPlace = place
        }
        if (cfgMode === 1) {
            abortPending()
            model = SampleModel.data
            lastFetch = new Date()
            error = ""
            return
        }
        if (cfgMode === 2) {
            abortPending()
            try {
                var fixtureNow = Date.parse(CityFixture.data.properties.lastUpdated)
                model = EcParse.buildModel(CityFixture.data, AlertsFixture.data, fixtureNow, links())
                lastFetch = new Date()
                error = ""
            } catch (e) {
                error = "Fixture parse failed: " + e
            }
            return
        }
        startFetch()
    }

    // GET url, call cb(status, json|null, kind) exactly once; kind: "" ok | "network" | "http" | "parse".
    function httpGet(url, cb) {
        var xhr = new XMLHttpRequest()
        var settled = false
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || settled) {
                return
            }
            settled = true
            var status = xhr.status
            if (status === 200) {
                var json = null
                try {
                    json = JSON.parse(xhr.responseText)
                } catch (e) {
                    cb(status, null, "parse")
                    return
                }
                cb(status, json, "")
            } else {
                cb(status, null, status === 0 ? "network" : "http")
            }
        }
        xhr.open("GET", url)
        xhr.setRequestHeader("Accept", "application/json, application/geo+json")
        xhr.send()
        return xhr
    }

    function errorText(req) {
        if (req.timedOut) {
            return "Environment Canada is not responding"
        }
        if (req.cityKind === "network") {
            return "Can't reach Environment Canada"
        }
        if (req.cityKind === "parse") {
            return "Unexpected data from Environment Canada"
        }
        if (req.cityStatus === 404) {
            return "Unknown city page \"" + cfgCityId + "\""
        }
        return "Environment Canada error (HTTP " + req.cityStatus + ")"
    }

    function startFetch() {
        abortPending()
        var gen = generation
        var req = {
            gen: gen, timedOut: false,
            city: null, cityDone: false, cityStatus: 0, cityKind: "",
            alerts: null, alertsDone: false
        }
        loading = true
        watchdog.restart()
        var xhrs = []
        xhrs.push(httpGet(cityUrl(), function (status, json, kind) {
            if (gen !== root.generation) {
                return
            }
            req.city = json
            req.cityStatus = status
            req.cityKind = kind
            req.cityDone = true
            root.finishFetch(req)
        }))
        if (cfgBbox.length > 0) {
            xhrs.push(httpGet(alertsUrl(), function (status, json, kind) {
                if (gen !== root.generation) {
                    return
                }
                if (kind !== "" || !json || !json.features) {
                    console.warn("ecweather: alerts request failed (" + (kind || "no features") + ", HTTP " + status
                                 + "), using city page warnings")
                    json = null
                }
                req.alerts = json
                req.alertsDone = true
                root.finishFetch(req)
            }))
        } else {
            req.alertsDone = true
        }
        activeXhrs = xhrs
        currentReq = req
    }

    function finishFetch(req) {
        if (req.gen !== generation || !req.cityDone || !req.alertsDone) {
            return
        }
        watchdog.stop()
        activeXhrs = []
        currentReq = null
        loading = false
        if (req.city) {
            var built = null
            try {
                // req.alerts === null makes buildModel fall back to the city page warnings
                built = EcParse.buildModel(req.city, req.alerts, Date.now(), links())
            } catch (e) {
                console.warn("ecweather: buildModel threw: " + e)
                built = null
            }
            // A page with current conditions but no forecast (EC backend hiccup) must not blank the forecast we
            // have; it's only good enough when there's nothing else to show.
            if (built && (built.periods.length > 0 || (model === null && built.current.tempC !== null))) {
                model = built
                lastFetch = new Date()
                error = ""
                failCount = 0
                scheduleNext(cfgRefreshMin * 60000)
                return
            }
            req.cityKind = "parse"
        }
        fail(errorText(req))
    }

    function fail(msg) {
        error = msg
        failCount++
        var delay = Math.min(30000 * Math.pow(2, failCount - 1), cfgRefreshMin * 60000)
        console.warn("ecweather: " + msg + "; retry in " + Math.round(delay / 1000) + " s")
        scheduleNext(delay)
    }

    function handleWatchdog() {
        var req = currentReq
        // Abort what is still open; bumping the generation makes their callbacks no-ops.
        var list = activeXhrs
        activeXhrs = []
        generation++
        for (var i = 0; i < list.length; i++) {
            try { list[i].abort() } catch (e) { }
        }
        loading = false
        if (req && req.cityDone && req.city) {
            // City page arrived, only the alerts call hung: build with the city page warnings fallback.
            console.warn("ecweather: alerts request timed out, using city page warnings")
            req.alerts = null
            req.alertsDone = true
            req.gen = generation
            finishFetch(req)
            return
        }
        fail(errorText(req && req.cityDone ? req : { timedOut: true }))
    }

    function tick() {
        var now = Date.now()
        var gap = now - lastTickMs
        nowMs = now
        lastTickMs = now
        if (cfgMode !== 0) {
            return
        }
        if (gap > 3 * 60000 || gap < -60000) {
            // woke from suspend or the clock jumped: refresh soon (give the network a few seconds to return)
            failCount = 0
            scheduleNext(5000)
            return
        }
        // Safety net: timers run on a monotonic clock that stops during suspend, so make sure we never go
        // much longer than the refresh interval without trying.
        if (!loading && lastAttemptMs > 0 && now - lastAttemptMs > cfgRefreshMin * 60000 + 120000) {
            refreshNow()
        }
    }

    Timer {
        id: refreshTimer
        repeat: false
        onTriggered: root.refreshNow()
    }

    Timer {
        id: watchdog
        interval: 20000
        repeat: false
        onTriggered: root.handleWatchdog()
    }

    Timer {
        id: ticker
        interval: 60000
        repeat: true
        running: true
        onTriggered: root.tick()
    }

    Timer {
        id: configDebounce
        interval: 500
        repeat: false
        onTriggered: {
            root.failCount = 0
            root.refreshNow()
        }
    }

    Component.onCompleted: {
        lastTickMs = Date.now()
        nowMs = lastTickMs
        refreshNow()
    }

    Component.onDestruction: abortPending()
}
