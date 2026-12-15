// Placeholder shown before the first model arrives (or when the very first
// fetch failed): a softly breathing icon, a line of text and ghost cards.
import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

Item {
    id: lv
    property var st
    property string error: ""
    signal retry()

    SequentialAnimation {
        running: lv.visible
        loops: Animation.Infinite
        NumberAnimation { target: lv; property: "pulse"; from: 0.35; to: 0.8; duration: 1100; easing.type: Easing.InOutSine }
        NumberAnimation { target: lv; property: "pulse"; from: 0.8; to: 0.35; duration: 1100; easing.type: Easing.InOutSine }
    }
    property real pulse: 0.5

    ColumnLayout {
        anchors.fill: parent
        spacing: lv.st.px(16)

        // ghost current-conditions block
        RowLayout {
            Layout.fillWidth: true
            spacing: lv.st.px(18)
            Kirigami.Icon {
                Layout.preferredWidth: lv.st.px(96)
                Layout.preferredHeight: lv.st.px(96)
                source: lv.error !== "" ? "weather-none-available-symbolic" : "weather-few-clouds"
                isMask: lv.error !== ""
                color: lv.st.text3
                opacity: lv.error !== "" ? 0.9 : lv.pulse
            }
            ColumnLayout {
                spacing: lv.st.px(6)
                Text {
                    text: lv.error !== "" ? lv.st.tr("unavailable") : lv.st.tr("loading")
                    color: lv.st.text
                    font.family: lv.st.family
                    font.weight: Font.Medium
                    font.pixelSize: lv.st.fpx(24, 17)
                }
                Text {
                    text: lv.error !== "" ? lv.error + "  ·  " + lv.st.tr("clickRetry") : lv.st.tr("ec")
                    color: lv.error !== "" ? lv.st.amber : lv.st.text2
                    font.family: lv.st.family
                    font.pixelSize: lv.st.fpx(16, 14)
                }
            }
            Item { Layout.fillWidth: true }
        }

        // ghost hourly: a faint wave
        Item {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: lv.st.px(60)
            Repeater {
                model: 24
                delegate: Rectangle {
                    required property int index
                    width: Math.max(3, parent.width / 24 * 0.55)
                    height: lv.st.px(10) + lv.st.px(26) * (0.5 + 0.5 * Math.sin(index / 3.2))
                    x: index * parent.width / 24 + (parent.width / 24 - width) / 2
                    y: parent.height - height - lv.st.px(8)
                    radius: lv.st.px(3)
                    color: Qt.rgba(1, 1, 1, 0.03 + 0.04 * lv.pulse)
                }
            }
        }

        // ghost day cards
        RowLayout {
            Layout.fillWidth: true
            Layout.preferredHeight: lv.st.px(184)
            Layout.maximumHeight: lv.st.px(184)
            spacing: lv.st.px(10)
            Repeater {
                model: 5
                delegate: Rectangle {
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.preferredWidth: 100
                    radius: lv.st.px(14)
                    color: Qt.rgba(1, 1, 1, 0.02 + 0.03 * lv.pulse)
                    border.width: 1
                    border.color: Qt.rgba(1, 1, 1, 0.05)
                }
            }
        }
    }

    MouseArea {
        anchors.fill: parent
        enabled: lv.error !== ""
        cursorShape: Qt.PointingHandCursor
        onClicked: lv.retry()
    }
}
