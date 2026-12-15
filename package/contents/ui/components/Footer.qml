// "Environment Canada · Toronto Pearson · updated 8:00 PM" plus a quiet
// status indicator on the right (updating / stale / offline).
import QtQuick
import QtQuick.Layouts

Item {
    id: f
    property var st
    property var model: null
    property bool loading: false
    property bool stale: false
    property string error: ""
    signal refreshRequested()

    implicitHeight: st.fpx(15, 14) * 1.5

    readonly property string status: error !== "" ? "error" : stale ? "stale" : loading ? "loading" : ""

    RowLayout {
        anchors.fill: parent
        spacing: f.st.px(10)

        Text {
            Layout.fillWidth: true
            text: {
                var parts = ["Environment Canada"]
                if (f.model && f.model.stationName) parts.push(f.st.shortStation(f.model.stationName))
                if (f.model && f.model.updated) parts.push("updated " + f.st.time(f.model.updated))
                return parts.join("  ·  ")
            }
            color: Qt.rgba(0.53, 0.57, 0.63, 1)
            font.family: f.st.family
            font.pixelSize: f.st.fpx(15, 14)
            elide: Text.ElideRight
        }

        Row {
            id: statusRow
            visible: f.status !== ""
            spacing: f.st.px(7)
            Layout.alignment: Qt.AlignVCenter

            Rectangle {
                id: dot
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
                width: Math.min(implicitWidth, f.width * 0.5)
            }
        }
    }

    MouseArea {
        anchors.fill: parent
        anchors.leftMargin: parent.width - statusRow.width - f.st.px(10)
        enabled: f.status === "error" || f.status === "stale"
        cursorShape: Qt.PointingHandCursor
        onClicked: f.refreshRequested()
    }
}
