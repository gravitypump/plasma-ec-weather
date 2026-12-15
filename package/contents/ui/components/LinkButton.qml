// Pill-shaped "Open on weather.gc.ca" style link.
import QtQuick

Rectangle {
    id: l
    property var st
    property string text: ""
    property string url: ""
    property color accent: st.rain

    implicitWidth: label.implicitWidth + st.px(30)
    implicitHeight: st.px(38)
    radius: height / 2
    color: m.pressed ? st.withAlpha(accent, 0.26) : m.containsMouse ? st.withAlpha(accent, 0.20) : st.withAlpha(accent, 0.12)
    border.width: 1
    border.color: st.withAlpha(accent, m.containsMouse ? 0.6 : 0.35)
    Behavior on color { ColorAnimation { duration: 110 } }

    Text {
        id: label
        anchors.centerIn: parent
        text: l.text + "  ↗"
        color: l.st.text
        font.family: l.st.family
        font.weight: Font.Medium
        font.pixelSize: l.st.fpx(16, 14)
    }

    MouseArea {
        id: m
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: if (l.url) Qt.openUrlExternally(l.url)
    }
}
