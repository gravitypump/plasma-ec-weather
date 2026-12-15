// "Toronto Pearson · updated 12 min ago", optionally "· Sunset in 2 h 10 min", plus, on the right, a quiet
// "Update available" link (when a newer release exists) and the status indicator (updating / stale / offline).
import QtQuick
import QtQuick.Layouts
import "../../code/i18n.js" as I18n

Item {
    id: f
    property var st
    property var model: null
    property bool loading: false
    property bool stale: false
    property string error: ""
    property string updateVersion: ""      // newer release version, "" when none (or checks are off)
    property double nowMs: Date.now()      // ticked by WeatherView so the age and countdown stay current
    property bool showSun: false           // the sunrise/sunset countdown (Display setting, off by default)
    signal refreshRequested()
    signal updateClicked()

    implicitHeight: st.fpx(15, 14) * 1.5

    readonly property string status: error !== "" ? "error" : stale ? "stale" : loading ? "loading" : ""

    RowLayout {
        anchors.fill: parent
        spacing: f.st.px(14)

        // The station name shortens first when space is tight, then the sun countdown drops out; the data
        // age always shows.
        Row {
            id: left
            Layout.fillWidth: true
            Layout.alignment: Qt.AlignVCenter
            clip: true
            // Room the station name keeps before the sun countdown gives way: about a short name's worth.
            // (The data credit lives on the About & Updates page; the licence sets no placement.)
            TextMetrics {
                id: sourceMin
                text: "Toronto"
                font.family: f.st.family
                font.pixelSize: f.st.fpx(15, 14)
            }
            Text {
                id: sourceText
                width: Math.min(implicitWidth, parent.width - timeText.implicitWidth - (sunText.visible ? sunText.implicitWidth : 0))
                text: f.model && f.model.stationName ? f.st.shortStation(f.model.stationName) : ""
                color: f.st.footerText
                font.family: f.st.family
                font.pixelSize: f.st.fpx(15, 14)
                elide: Text.ElideRight
            }
            Text {
                id: timeText
                visible: text !== ""
                text: {
                    var iso = f.model && f.model.updated ? Date.parse(f.model.updated) : NaN
                    return isNaN(iso) ? "" : (sourceText.text !== "" ? "  ·  " : "") + I18n.ageText(f.st.lang, f.nowMs - iso)
                }
                color: f.st.footerText
                font.family: f.st.family
                font.pixelSize: f.st.fpx(15, 14)
            }
            Text {
                id: sunText
                readonly property string full: f.showSun && f.model && f.model.current
                    ? I18n.sunText(f.st.lang, f.model.current.sunrise, f.model.current.sunset, f.nowMs) : ""
                visible: full !== "" && left.width - timeText.implicitWidth - implicitWidth >= sourceMin.advanceWidth
                text: full !== "" ? "  ·  " + full : ""
                color: f.st.footerText
                font.family: f.st.family
                font.pixelSize: f.st.fpx(15, 14)
            }
        }

        // ---- Update available (subdued; brightens on hover) ----
        Item {
            visible: f.updateVersion !== ""
            Layout.alignment: Qt.AlignVCenter
            implicitWidth: updateRow.implicitWidth
            implicitHeight: updateRow.implicitHeight

            Row {
                id: updateRow
                spacing: f.st.px(5)
                opacity: updateMouse.containsMouse ? 1 : 0.85
                Text {
                    text: "↑"
                    color: f.st.rain
                    font.family: f.st.family
                    font.weight: Font.Medium
                    font.pixelSize: f.st.fpx(15, 14)
                }
                Text {
                    text: f.st.tr("updateAvailable")
                    color: updateMouse.containsMouse ? f.st.text : f.st.text2
                    font.family: f.st.family
                    font.pixelSize: f.st.fpx(15, 14)
                    font.underline: updateMouse.containsMouse
                }
            }
            MouseArea {
                id: updateMouse
                anchors.fill: parent
                anchors.margins: -f.st.px(6)
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: f.updateClicked()
            }
        }

        // ---- Status: updating / stale / error ----
        Item {
            visible: f.status !== ""
            Layout.alignment: Qt.AlignVCenter
            implicitWidth: statusRow.implicitWidth
            implicitHeight: statusRow.implicitHeight

            Row {
                id: statusRow
                spacing: f.st.px(7)

                Rectangle {
                    anchors.verticalCenter: parent.verticalCenter
                    width: f.st.px(8); height: width; radius: width / 2
                    color: f.status === "error" ? f.st.amber : f.status === "stale" ? "#C9A66B" : f.st.rain
                    SequentialAnimation on opacity {
                        running: f.status === "loading"
                        loops: Animation.Infinite
                        alwaysRunToEnd: true
                        NumberAnimation { from: 1; to: 0.25; duration: 600; easing.type: Easing.InOutSine }
                        NumberAnimation { from: 0.25; to: 1; duration: 600; easing.type: Easing.InOutSine }
                    }
                }
                Text {
                    anchors.verticalCenter: parent.verticalCenter
                    text: f.status === "error" ? f.error
                        : f.status === "stale" ? f.st.tr("stale")
                        : f.st.tr("updating")
                    color: f.status === "error" ? f.st.amber : f.st.text2
                    font.family: f.st.family
                    font.pixelSize: f.st.fpx(15, 14)
                    elide: Text.ElideRight
                    width: Math.min(implicitWidth, f.width * 0.45)
                }
            }
            MouseArea {
                anchors.fill: parent
                enabled: f.status === "error" || f.status === "stale"
                cursorShape: Qt.PointingHandCursor
                onClicked: f.refreshRequested()
            }
        }
    }
}
