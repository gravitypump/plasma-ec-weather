// Full-card sheet that fades/scales in over the main content. Clicking the
// empty part of the sheet (or the close button) dismisses it.
import QtQuick

Item {
    id: ov
    property var st
    property bool open: false
    property string title: ""
    property string subtitle: ""
    property color accent: "transparent"
    default property alias content: body.data
    // Extra controls placed left of the close button (e.g. prev/next).
    property alias headerExtras: extras.data
    // Something happened inside the sheet (scrolling); the card uses it to restart the auto-close timer.
    signal poked()

    visible: opacity > 0.01
    opacity: open ? 1 : 0
    scale: open ? 1 : 0.985
    Behavior on opacity { NumberAnimation { duration: 170; easing.type: Easing.OutCubic } }
    Behavior on scale { NumberAnimation { duration: 170; easing.type: Easing.OutCubic } }

    // Swallow everything underneath; background click closes.
    MouseArea {
        anchors.fill: parent
        hoverEnabled: true
        // Left click only: a right click goes through to Plasma's context menu.
        acceptedButtons: Qt.LeftButton
        onClicked: ov.open = false
        onWheel: function(wheel) { wheel.accepted = true }
    }

    Rectangle {
        anchors.fill: parent
        radius: ov.st.px(18)
        color: Qt.rgba(0.045, 0.052, 0.072, 0.93)
        border.width: 1
        border.color: Qt.rgba(1, 1, 1, 0.12)
    }
    // accent hairline along the top
    Rectangle {
        anchors.top: parent.top
        anchors.topMargin: 1
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.leftMargin: ov.st.px(18)
        anchors.rightMargin: ov.st.px(18)
        height: ov.st.px(2)
        visible: ov.accent.a > 0
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0.0; color: "transparent" }
            GradientStop { position: 0.5; color: ov.accent }
            GradientStop { position: 1.0; color: "transparent" }
        }
    }

    // Header
    Item {
        id: header
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.leftMargin: ov.st.px(24)
        anchors.rightMargin: ov.st.px(14)
        anchors.topMargin: ov.st.px(16)
        height: Math.max(titleCol.height, ov.st.px(40))

        Column {
            id: titleCol
            anchors.left: parent.left
            anchors.right: extras.left
            anchors.rightMargin: ov.st.px(12)
            anchors.verticalCenter: parent.verticalCenter
            spacing: 0
            Text {
                width: parent.width
                text: ov.title
                color: ov.st.text
                font.family: ov.st.family
                font.weight: Font.DemiBold
                font.pixelSize: ov.st.fpx(26, 18)
                elide: Text.ElideRight
            }
            Text {
                width: parent.width
                visible: text !== ""
                text: ov.subtitle
                color: ov.st.text2
                font.family: ov.st.family
                font.pixelSize: ov.st.fpx(16, 14)
                elide: Text.ElideRight
            }
        }

        Row {
            id: extras
            anchors.right: closeBtn.left
            anchors.rightMargin: ov.st.px(6)
            anchors.verticalCenter: parent.verticalCenter
            spacing: ov.st.px(6)
        }

        GlyphButton {
            id: closeBtn
            st: ov.st
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            glyph: "\u00D7"
            onActivated: ov.open = false
        }
    }

    Item {
        id: body
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: header.bottom
        anchors.bottom: parent.bottom
        anchors.leftMargin: ov.st.px(24)
        anchors.rightMargin: ov.st.px(20)
        anchors.topMargin: ov.st.px(12)
        anchors.bottomMargin: ov.st.px(16)
    }
}
