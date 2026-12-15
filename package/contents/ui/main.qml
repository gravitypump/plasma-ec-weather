// EC Weather: Environment Canada forecast as a dark glass desktop card, sized to
// read from across a room. Data comes from WeatherSource (see DESIGN.md);
// the card itself is components/WeatherView.qml.
import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.kirigami as Kirigami

import "components"
import "../code/updates.js" as Updates

PlasmoidItem {
    id: root

    Plasmoid.backgroundHints: PlasmaCore.Types.NoBackground
    preferredRepresentation: fullRepresentation
    switchWidth: Kirigami.Units.gridUnit * 6
    switchHeight: Kirigami.Units.gridUnit * 6

    WeatherSource { id: source }

    readonly property var wx: source.model
    readonly property string forecastUrl: wx && wx.links && wx.links.forecast
        ? wx.links.forecast : Plasmoid.configuration.forecastPageUrl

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
            if (info) {
                Plasmoid.configuration.latestVersion = info.version
                Plasmoid.configuration.latestUrl = info.url
                Plasmoid.configuration.latestNotes = info.notes
                Plasmoid.configuration.latestAsset = info.asset
            }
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

    // Opens settings on the About & Updates page (config.qml puts it first for this one opening).
    function openAbout() {
        Plasmoid.configuration.openAboutNext = true
        Plasmoid.internalAction("configure").trigger()
    }

    onUpdateCheckOnChanged: if (updateCheckOn) updateTimer.restart()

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

    toolTipMainText: wx && wx.regionName ? wx.regionName + " weather" : "EC Weather"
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
        Layout.preferredWidth: 700
        Layout.preferredHeight: 560
        Layout.minimumWidth: 480
        Layout.minimumHeight: 380

        wx: source.model
        wxError: source.error
        loading: source.loading
        stale: source.stale
        fallbackForecastUrl: Plasmoid.configuration.forecastPageUrl
        fallbackAlertsUrl: Plasmoid.configuration.alertsPageUrl
        updateVersion: root.updateVersion
        onRefreshRequested: source.refresh()
        onUpdateClicked: root.openAbout()
    }
}
