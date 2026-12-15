// The whole card: current conditions, hourly strip, 5-day outlook, footer,
// plus the day-detail and alert sheets. Kept free of Plasma imports so it can
// be rendered standalone; main.qml feeds it from WeatherSource.
import QtQuick
import QtQuick.Layouts
import "../../code/i18n.js" as I18n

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

    // Display settings (main.qml passes the Plasmoid.configuration values)
    property bool use24Hour: false
    property string lang: "en"             // "en" or "fr": the card's own labels (the forecast text is already translated)
    property int uvMode: 0                 // 0 auto (April-October), 1 on, 2 off
    property int windChillMode: 0          // 0 auto (November-March), 1 on, 2 off
    property bool showAqhi: false
    property bool showNormals: false
    property bool showSunCountdown: false   // "Sunset in 2 h 10 min" in the footer
    property bool brightText: false
    property bool clickOpensBrowser: true

    // Wall clock for the footer ("updated 12 min ago", sun countdown) and the auto month.
    property double nowMs: Date.now()
    property int month: new Date().getMonth()
    Timer {
        interval: 30000
        running: true
        repeat: true
        onTriggered: { view.nowMs = Date.now(); view.month = new Date().getMonth() }
    }

    // The five bundled IBM Plex Sans weights. They all share one family name, so one result is enough; if any
    // fails to load, Style keeps the plain name and fontconfig substitutes the system default.
    FontLoader { id: fontLight; source: "../../fonts/IBMPlexSans-Light.ttf" }
    FontLoader { id: fontRegular; source: "../../fonts/IBMPlexSans-Regular.ttf" }
    FontLoader { id: fontMedium; source: "../../fonts/IBMPlexSans-Medium.ttf" }
    FontLoader { id: fontSemiBold; source: "../../fonts/IBMPlexSans-SemiBold.ttf" }
    FontLoader { id: fontBold; source: "../../fonts/IBMPlexSans-Bold.ttf" }
    readonly property bool fontsReady: fontLight.status === FontLoader.Ready && fontRegular.status === FontLoader.Ready
        && fontMedium.status === FontLoader.Ready && fontSemiBold.status === FontLoader.Ready
        && fontBold.status === FontLoader.Ready

    // Whether the day cards reserve a row for UV / wind chill chips: only when some day has one to show.
    readonly property bool uvOn: I18n.uvShown(uvMode, month)
    readonly property bool windChillOn: I18n.windChillShown(windChillMode, month)
    readonly property bool anyChips: {
        for (var i = 0; i < Math.min(5, days.length); i++) {
            var d = days[i]
            if (uvOn && d.uv && style.isNum(d.uv.index)) return true
            if (windChillOn && d.windChill && style.isNum(d.windChill.value)) return true
        }
        return false
    }

    // Small cards drop the hourly strip and give the room to the day cards.
    readonly property bool compact: style.s <= 0.7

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
        lang: view.lang === "fr" ? "fr" : "en"
        use24Hour: view.use24Hour
        brightText: view.brightText
        loadedFamily: view.fontsReady ? fontRegular.name : ""
    }

    GlassCard {
        anchors.fill: parent
        st: style
        glow: view.wx && view.wx.current && !view.wx.current.isNight ? "#7A6A48" : "#2F4C8C"
    }

    // Clicking any empty part of the card opens the EC forecast page (unless turned off in the Display settings;
    // day cards, alerts and the footer keep working either way).
    MouseArea {
        anchors.fill: parent
        enabled: view.clickOpensBrowser
        cursorShape: view.wx && view.clickOpensBrowser ? Qt.PointingHandCursor : Qt.ArrowCursor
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
            normals: view.showNormals && view.wx && view.wx.normals ? view.wx.normals : null
            aqhi: view.showAqhi && view.wx && view.wx.aqhi ? view.wx.aqhi : null
            place: view.wx && view.wx.regionName ? view.wx.regionName : ""
        }

        HourlyStrip {
            Layout.fillWidth: true
            Layout.fillHeight: true
            visible: !view.compact
            Layout.minimumHeight: style.px(96)
            Layout.preferredHeight: style.px(120)
            st: style
            hours: view.wx && view.wx.hourly ? view.wx.hourly : []
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.preferredHeight: style.px(188) + (view.anyChips ? style.px(20) : 0)
            Layout.minimumHeight: style.px(160) + (view.anyChips ? style.px(20) : 0)
            Layout.fillHeight: view.compact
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
                    showUv: view.uvOn
                    showWindChill: view.windChillOn
                    chipRow: view.anyChips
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
            nowMs: view.nowMs
            showSun: view.showSunCountdown
            onRefreshRequested: view.refreshRequested()
            onUpdateClicked: view.updateClicked()
        }
    }

    DayDetail {
        id: dayDetail
        anchors.fill: parent
        st: style
        days: view.days
        showUv: view.uvOn
        showWindChill: view.windChillOn
        forecastUrl: view.forecastUrl
        z: 10
        onPoked: idle.restart()
    }

    AlertOverlay {
        id: alertSheet
        anchors.fill: parent
        st: style
        alerts: view.alerts
        alertsUrl: view.alertsUrl
        z: 11
        onPoked: idle.restart()
    }

    // Sheets close by themselves after a minute without mouse movement over the card, so a TV or desk
    // display doesn't stay stuck on a sheet. Only runs while a sheet is open.
    Timer {
        id: idle
        interval: 60000
        running: dayDetail.open || alertSheet.open
        onTriggered: view.closeSheets()
    }
    HoverHandler {
        onPointChanged: if (idle.running) idle.restart()
    }

    // Close sheets if the data disappears underneath them.
    Connections {
        target: view
        function onWxChanged() {
            if (!view.wx) { dayDetail.open = false; alertSheet.open = false }
        }
    }
}
