// GP Weather: Environment Canada forecast as a dark glass desktop card, sized to
// read from across a room. Data comes from WeatherSource (see DESIGN.md);
// the card itself is components/WeatherView.qml.
import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.kirigami as Kirigami

import "components"
import "../code/updates.js" as Updates
import "../code/sizing.js" as Sizing

PlasmoidItem {
    id: root

    Plasmoid.backgroundHints: PlasmaCore.Types.NoBackground
    preferredRepresentation: fullRepresentation
    switchWidth: Kirigami.Units.gridUnit * 6
    switchHeight: Kirigami.Units.gridUnit * 6

    WeatherSource { id: source }

    readonly property var wx: source.model

    // Card size from the Size settings page (0.5x to 1.5x of 700x560).
    readonly property var cardSize: Sizing.cardSize(Plasmoid.configuration.widgetScale)
    // Where the card wants to be (may overhang the screen), the corner it keeps, and where it was last put.
    // All reset from the card's real geometry the first time and whenever it has been moved by hand.
    property var wanted: null
    property var anchor: null
    property var applied: null

    // On the desktop the widget sits in a container that Plasma sizes once, when the widget is added, and then
    // only keeps above its minimum size. So the size is applied here: the container is set to the card size,
    // keeping one corner fixed (see sizing.js), kept on screen, and the geometry saved. Outside the desktop
    // (e.g. in a panel) there's no such container and the Layout sizes below do the job.
    function desktopContainer() {
        for (var p = root.parent; p; p = p.parent) {
            if (p.layout && typeof p.layout.save === "function" && p.editModeCondition !== undefined) {
                return p
            }
        }
        return null
    }
    function applySize() {
        var c = desktopContainer()
        if (!c || !c.layout) {
            return
        }
        var area = { width: c.layout.width, height: c.layout.height }
        if (area.width < 100 || area.height < 100) {
            sizeTimer.restart()   // the desktop isn't laid out yet (screen off or still starting): try again shortly
            return
        }
        var size = {
            width: cardSize.width + c.leftPadding + c.rightPadding,
            height: cardSize.height + c.topPadding + c.bottomPadding
        }
        var movedByHand = !applied || Math.abs(c.x - applied.x) > 1 || Math.abs(c.y - applied.y) > 1
        if (movedByHand) {
            // c.width/height may already be the new size if the desktop grew it to the new minimum, so use the
            // size we last set when there is one.
            var w = applied ? applied.width : c.width, h = applied ? applied.height : c.height
            wanted = { x: c.x, y: c.y, width: w, height: h }
            anchor = Sizing.anchorFor(wanted, area)
        }
        wanted = Sizing.resize(wanted, size, anchor)
        var r = Sizing.clampTo(wanted, area)
        applied = r
        if (r.x === c.x && r.y === c.y && r.width === c.width && r.height === c.height) {
            return
        }
        c.x = r.x
        c.y = r.y
        c.width = r.width
        c.height = r.height
        c.layout.save()
    }
    onCardSizeChanged: if (applied) Qt.callLater(applySize)
    // First placement once the desktop has restored the widget's saved geometry.
    Timer {
        id: sizeTimer
        interval: 1000
        running: true
        onTriggered: root.applySize()
    }

    readonly property string forecastUrl: {
        var u = String(wx && wx.links && wx.links.forecast ? wx.links.forecast : Plasmoid.configuration.forecastPageUrl)
        return /^https?:\/\//i.test(u) ? u : ""   // a web page only, never file: or another scheme
    }

    // ---- Update check (GitHub releases), at most every 12 hours; off when updateCheck is false ----
    readonly property string installedVersion: Plasmoid.metaData.version
    readonly property bool updateCheckOn: Plasmoid.configuration.updateCheck
    readonly property string updateVersion: updateCheckOn
        && Updates.isNewer(Plasmoid.configuration.latestVersion, installedVersion)
        ? Plasmoid.configuration.latestVersion : ""

    function checkForUpdates() {
        if (!updateCheckOn) {
            return
        }
        Updates.fetchLatest(function (info, err) {
            if (!info) {
                // No network yet, or GitHub is down: don't count it as a check; look again in 10 minutes.
                updateTimer.interval = Updates.RETRY_INTERVAL_MS
                updateTimer.restart()
                return
            }
            Plasmoid.configuration.latestVersion = info.version
            Plasmoid.configuration.latestUrl = info.url
            Plasmoid.configuration.latestNotes = info.notes
            Plasmoid.configuration.latestAsset = info.asset
            Plasmoid.configuration.lastUpdateCheck = new Date().toISOString()
            Plasmoid.configuration.writeConfig()
        })
    }

    function checkIfDue() {
        var last = Date.parse(Plasmoid.configuration.lastUpdateCheck || "")
        if (isNaN(last) || Date.now() - last >= Updates.CHECK_INTERVAL_MS) {
            checkForUpdates()
        }
    }

    // Opens settings, which always start on About & Updates (the first page in config.qml).
    function openAbout() {
        Plasmoid.internalAction("configure").trigger()
    }

    onUpdateCheckOnChanged: if (updateCheckOn) { updateTimer.interval = 90 * 1000; updateTimer.restart() }

    Timer {
        id: updateTimer
        interval: 90 * 1000          // first look a little after login, once the network is up
        running: root.updateCheckOn
        repeat: true
        onTriggered: {
            interval = 3600 * 1000   // then hourly, checking only when 12 h have passed
            root.checkIfDue()
        }
    }

    toolTipMainText: wx && wx.regionName ? wx.regionName + " weather" : "GP Weather"
    toolTipSubText: wx && wx.current && wx.current.tempC !== null
        ? Math.round(wx.current.tempC) + "\u00B0 " + (wx.current.condition || "") : ""

    Plasmoid.contextualActions: [
        PlasmaCore.Action {
            text: "Refresh now"
            icon.name: "view-refresh"
            onTriggered: source.refresh()
        },
        PlasmaCore.Action {
            text: "Open forecast on weather.gc.ca"
            icon.name: "internet-web-browser"
            onTriggered: if (root.forecastUrl) Qt.openUrlExternally(root.forecastUrl)
        }
    ]

    fullRepresentation: WeatherView {
        Layout.preferredWidth: root.cardSize.width
        Layout.preferredHeight: root.cardSize.height
        Layout.minimumWidth: root.cardSize.width
        Layout.minimumHeight: root.cardSize.height
        Layout.maximumWidth: root.cardSize.width
        Layout.maximumHeight: root.cardSize.height

        wx: source.model
        wxError: source.error
        loading: source.loading
        stale: source.stale
        fallbackForecastUrl: Plasmoid.configuration.forecastPageUrl
        fallbackAlertsUrl: Plasmoid.configuration.alertsPageUrl
        updateVersion: root.updateVersion
        use24Hour: Plasmoid.configuration.use24Hour
        lang: Plasmoid.configuration.language
        uvMode: Plasmoid.configuration.uvMode
        windChillMode: Plasmoid.configuration.windChillMode
        showAqhi: Plasmoid.configuration.showAqhi
        showNormals: Plasmoid.configuration.showNormals
        showSunCountdown: Plasmoid.configuration.showSunCountdown
        brightText: Plasmoid.configuration.brightText
        clickOpensBrowser: Plasmoid.configuration.clickOpensBrowser
        onRefreshRequested: source.refresh()
        onUpdateClicked: root.openAbout()
    }
}
