// EC Weather: Environment Canada forecast as a dark glass desktop card, sized to
// read from across a room. Data comes from WeatherSource (see DESIGN.md);
// the card itself is components/WeatherView.qml.
import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.kirigami as Kirigami

import "components"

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
        onRefreshRequested: source.refresh()
    }
}
