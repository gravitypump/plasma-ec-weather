// Compact alert strip shown only when alerts exist. Shows the most severe
// alert; click opens the AlertOverlay with full text for all alerts.
import QtQuick
import QtQuick.Layouts

Rectangle {
    id: banner
    property var st
    property var alerts: []
    signal activated()

    readonly property var first: alerts && alerts.length ? alerts[0] : null
    readonly property color accent: st.alertColour(first ? first.colour : "grey")
    readonly property int extra: alerts ? Math.max(0, alerts.length - 1) : 0

    implicitHeight: st.px(42)
    radius: st.px(12)
    color: st.withAlpha(accent, mouse.containsMouse ? 0.22 : 0.15)
    border.width: 1
    border.color: st.withAlpha(accent, 0.45)
    Behavior on color { ColorAnimation { duration: 120 } }

    // Left accent bar
    Rectangle {
        anchors.left: parent.left
        anchors.leftMargin: st.px(6)
        anchors.verticalCenter: parent.verticalCenter
        width: st.px(4)
        height: parent.height - st.px(16)
        radius: width / 2
        color: banner.accent
    }

    RowLayout {
        anchors.fill: parent
        anchors.leftMargin: st.px(20)
        anchors.rightMargin: st.px(14)
        spacing: st.px(12)

        // "!" badge
        Rectangle {
            Layout.preferredWidth: st.px(24)
            Layout.preferredHeight: st.px(24)
            radius: width / 2
            color: banner.accent
            Text {
                anchors.centerIn: parent
                text: "!"
                color: "#15171C"
                font.family: st.family
                font.weight: Font.Bold
                font.pixelSize: st.fpx(16)
            }
        }

        // The title shortens first; the "until" time keeps its full width.
        Text {
            Layout.fillWidth: true
            Layout.maximumWidth: implicitWidth
            text: banner.first ? banner.first.title : ""
            color: st.text
            font.family: st.family
            font.weight: Font.DemiBold
            font.pixelSize: st.fpx(19)
            elide: Text.ElideRight
        }

        Text {
            Layout.fillWidth: true
            Layout.minimumWidth: implicitWidth
            text: {
                if (!banner.first) return ""
                if (banner.first.eventEnd) return st.tr("until", st.dayTime(banner.first.eventEnd))
                return banner.first.issued ? st.tr("issuedLower", st.dayTime(banner.first.issued)) : ""
            }
            color: st.text2
            font.family: st.family
            font.pixelSize: st.fpx(15, 14)
            elide: Text.ElideRight
        }

        Rectangle {
            visible: banner.extra > 0
            Layout.preferredHeight: st.px(26)
            Layout.preferredWidth: moreText.implicitWidth + st.px(18)
            radius: height / 2
            color: Qt.rgba(1, 1, 1, 0.08)
            border.width: 1
            border.color: Qt.rgba(1, 1, 1, 0.10)
            Text {
                id: moreText
                anchors.centerIn: parent
                text: st.tr("more", banner.extra)
                color: st.text2
                font.family: st.family
                font.weight: Font.Medium
                font.pixelSize: st.fpx(14, 14)
            }
        }

        Text {
            text: "›"
            color: st.text2
            font.family: st.family
            font.pixelSize: st.fpx(26)
            Layout.alignment: Qt.AlignVCenter
            Layout.topMargin: -st.px(3)
        }
    }

    MouseArea {
        id: mouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: banner.activated()
    }
}
