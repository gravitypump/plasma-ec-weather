// "Environment Canada · Toronto Pearson · updated 8:00 PM" plus, on the right, a quiet
// "Update available" link (when a newer release exists) and the status indicator (updating / stale / offline).
import QtQuick
import QtQuick.Layouts

Item {
    id: f
    property var st
    property var model: null
    property bool loading: false
    property bool stale: false
    property string error: ""
    property string updateVersion: ""      // newer release version, "" when none (or checks are off)
    signal refreshRequested()
    signal updateClicked()

    implicitHeight: st.fpx(15, 14) * 1.5

    readonly property string status: error !== "" ? "error" : stale ? "stale" : loading ? "loading" : ""

    RowLayout {
        anchors.fill: parent
        spacing: f.st.px(14)

        // Source and station shorten first when space is tight; the update time always shows.
        Row {
            Layout.fillWidth: true
            Layout.alignment: Qt.AlignVCenter
            clip: true
            Text {
                id: sourceText
                width: Math.min(implicitWidth, parent.width - timeText.implicitWidth)
                text: {
                    var parts = ["Environment Canada"]
                    if (f.model && f.model.stationName) parts.push(f.st.shortStation(f.model.stationName))
                    return parts.join("  ·  ")
                }
                color: Qt.rgba(0.53, 0.57, 0.63, 1)
                font.family: f.st.family
                font.pixelSize: f.st.fpx(15, 14)
                elide: Text.ElideRight
            }
            Text {
                id: timeText
                visible: text !== ""
                text: f.model && f.model.updated ? "  ·  updated " + f.st.time(f.model.updated) : ""
                color: sourceText.color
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
                    text: "Update available"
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
                        : f.status === "stale" ? "Data may be out of date"
                        : "Updating…"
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
