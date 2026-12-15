// The whole card: current conditions, hourly strip, 5-day outlook, footer,
// plus the day-detail and alert sheets. Kept free of Plasma imports so it can
// be rendered standalone; main.qml feeds it from WeatherSource.
import QtQuick
import QtQuick.Layouts

Item {
    id: view

    // Data (from WeatherSource)
    property var wx: null
    property string wxError: ""
    property bool loading: false
    property bool stale: false
    property string fallbackForecastUrl: ""
    property string fallbackAlertsUrl: ""
    property string updateVersion: ""      // shown as a quiet "Update available" in the footer
    signal refreshRequested()
    signal updateClicked()

    readonly property var alerts: wx && wx.alerts ? wx.alerts : []
    readonly property var days: wx && wx.days ? wx.days : []
    // Links come from settings, so only web pages are opened (never file: or other schemes).
    function webUrl(u) { return /^https?:\/\//i.test(String(u || "")) ? String(u) : "" }
    readonly property string forecastUrl: webUrl(wx && wx.links && wx.links.forecast ? wx.links.forecast : fallbackForecastUrl)
    readonly property string alertsUrl: webUrl(wx && wx.links && wx.links.alerts ? wx.links.alerts : fallbackAlertsUrl)

    function openForecast() {
        if (forecastUrl) Qt.openUrlExternally(forecastUrl)
    }
    function showDay(i) { dayDetail.show(i) }
    function showAlerts() { alertSheet.show() }
    function closeSheets() { dayDetail.open = false; alertSheet.open = false }

    Style {
        id: style
        // The Size setting (0.5x to 1.5x) sets the card's size, and everything scales with it.
        s: Math.max(0.5, Math.min(1.5, Math.min(view.width / 700, view.height / 560)))
    }

    GlassCard {
        anchors.fill: parent
        st: style
        glow: view.wx && view.wx.current && !view.wx.current.isNight ? "#7A6A48" : "#2F4C8C"
    }

    // Clicking any empty part of the card opens the EC forecast page.
    MouseArea {
        anchors.fill: parent
        cursorShape: view.wx ? Qt.PointingHandCursor : Qt.ArrowCursor
        onClicked: if (view.wx) view.openForecast()
    }

    LoadingView {
        anchors.fill: parent
        anchors.margins: style.px(22)
        visible: !view.wx
        st: style
        error: view.wxError
        onRetry: view.refreshRequested()
    }

    ColumnLayout {
        id: content
        visible: !!view.wx && opacity > 0.01
        // Fade the page out while a sheet covers it, so nothing ghosts through.
        opacity: 1 - Math.max(dayDetail.opacity, alertSheet.opacity)
        anchors.fill: parent
        anchors.leftMargin: style.px(20)
        anchors.rightMargin: style.px(20)
        anchors.topMargin: style.px(18)
        anchors.bottomMargin: style.px(12)
        spacing: style.px(10)

        AlertBanner {
            Layout.fillWidth: true
            Layout.preferredHeight: implicitHeight
            visible: view.alerts.length > 0
            st: style
            alerts: view.alerts
            onActivated: alertSheet.show()
        }

        CurrentConditions {
            Layout.fillWidth: true
            Layout.bottomMargin: style.px(4)
            Layout.preferredHeight: implicitHeight
            st: style
            current: view.wx ? view.wx.current : null
            place: view.wx && view.wx.regionName ? view.wx.regionName : ""
        }

        HourlyStrip {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: style.px(96)
            Layout.preferredHeight: style.px(120)
            st: style
            hours: view.wx && view.wx.hourly ? view.wx.hourly : []
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.preferredHeight: style.px(188)
            Layout.minimumHeight: style.px(160)
            spacing: style.px(10)

            Repeater {
                model: Math.min(5, view.days.length)
                delegate: DayCard {
                    required property int index
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.preferredWidth: 100
                    st: style
                    day: view.days[index]
                    onActivated: dayDetail.show(index)
                }
            }
        }

        Footer {
            Layout.fillWidth: true
            Layout.preferredHeight: implicitHeight
            st: style
            model: view.wx
            loading: view.loading
            stale: view.stale
            error: view.wxError
            updateVersion: view.updateVersion
            onRefreshRequested: view.refreshRequested()
            onUpdateClicked: view.updateClicked()
        }
    }

    DayDetail {
        id: dayDetail
        anchors.fill: parent
        st: style
        days: view.days
        forecastUrl: view.forecastUrl
        z: 10
    }

    AlertOverlay {
        id: alertSheet
        anchors.fill: parent
        st: style
        alerts: view.alerts
        alertsUrl: view.alertsUrl
        z: 11
    }

    // Close sheets if the data disappears underneath them.
    Connections {
        target: view
        function onWxChanged() {
            if (!view.wx) { dayDetail.open = false; alertSheet.open = false }
        }
    }
}
