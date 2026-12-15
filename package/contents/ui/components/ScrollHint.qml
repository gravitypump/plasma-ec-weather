// Slim scroll position indicator for a Flickable (only when it overflows).
import QtQuick

Rectangle {
    id: h
    property var st
    property Flickable flick
    readonly property bool overflow: flick && flick.contentHeight > flick.height + 1
    visible: overflow
    x: flick ? flick.x + flick.width - width : 0
    width: st.px(4)
    radius: width / 2
    color: Qt.rgba(1, 1, 1, 0.22)
    height: overflow ? Math.max(st.px(24), flick.height * flick.visibleArea.heightRatio) : 0
    y: overflow ? flick.y + flick.visibleArea.yPosition * flick.height : 0
}
