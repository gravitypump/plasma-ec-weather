// Circular icon-ish button drawn with a text glyph (close, prev, next).
import QtQuick

Rectangle {
    id: b
    property var st
    property string glyph: ""
    property bool enabledState: true
    signal activated()

    width: st.px(40)
    height: width
    radius: width / 2
    opacity: enabledState ? 1 : 0.3
    color: m.pressed ? Qt.rgba(1, 1, 1, 0.16) : m.containsMouse ? Qt.rgba(1, 1, 1, 0.11) : Qt.rgba(1, 1, 1, 0.05)
    border.width: 1
    border.color: Qt.rgba(1, 1, 1, m.containsMouse ? 0.18 : 0.09)
    Behavior on color { ColorAnimation { duration: 110 } }

    Text {
        anchors.centerIn: parent
        anchors.verticalCenterOffset: -b.st.px(1)
        text: b.glyph
        color: b.st.text
        font.family: b.st.family
        font.pixelSize: b.st.fpx(24, 16)
    }

    MouseArea {
        id: m
        anchors.fill: parent
        hoverEnabled: true
        enabled: b.enabledState
        cursorShape: Qt.PointingHandCursor
        onClicked: b.activated()
    }
}
