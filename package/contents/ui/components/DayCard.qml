// One day of the outlook: label, then a day half and a night half, each with
// icon, temperature, POP and expected rain/snow amount. Click opens detail.
import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

Item {
    id: card
    property var st
    property var day: null
    signal activated()

    readonly property real r: st.px(14)

    Rectangle {
        id: bg
        anchors.fill: parent
        radius: card.r
        color: mouse.pressed ? Qt.rgba(1, 1, 1, 0.10)
             : mouse.containsMouse ? Qt.rgba(1, 1, 1, 0.075) : Qt.rgba(1, 1, 1, 0.035)
        border.width: 1
        border.color: mouse.containsMouse ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(1, 1, 1, 0.07)
        Behavior on color { ColorAnimation { duration: 120 } }
    }

    // Night half: a faint deep-blue wash on the lower part of the card.
    Item {
        id: nightWash
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        anchors.margins: 1
        height: Math.max(0, card.height - 1 - (col.y + nightHalf.y - card.st.px(7)))
        clip: true
        Rectangle {
            anchors.fill: parent
            anchors.topMargin: -card.r
            radius: card.r - 1
            color: Qt.rgba(0.18, 0.26, 0.50, 0.14)
        }
    }

    ColumnLayout {
        id: col
        anchors.fill: parent
        anchors.leftMargin: card.st.px(10)
        anchors.rightMargin: card.st.px(8)
        anchors.topMargin: card.st.px(8)
        anchors.bottomMargin: card.st.px(8)
        spacing: 0

        RowLayout {
            Layout.fillWidth: true
            spacing: card.st.px(4)
            Text {
                Layout.fillWidth: true
                text: card.day ? card.day.label : ""
                color: card.st.text
                font.family: card.st.family
                font.weight: Font.DemiBold
                font.pixelSize: card.st.fpx(20, 15)
                elide: Text.ElideRight
            }
            Text {
                text: card.day && card.day.key ? String(Number(card.day.key.substr(8, 2))) : ""
                color: card.st.text3
                font.family: card.st.family
                font.pixelSize: card.st.fpx(16, 13)
                Layout.rightMargin: card.st.px(2)
            }
        }

        Item { Layout.fillHeight: true; Layout.minimumHeight: card.st.px(2) }

        Half {
            Layout.fillWidth: true
            st: card.st
            period: card.day ? card.day.day : null
            night: false
        }

        Item { Layout.fillHeight: true; Layout.minimumHeight: card.st.px(4) }
        Item { Layout.preferredHeight: card.st.px(10) }

        Half {
            id: nightHalf
            Layout.fillWidth: true
            st: card.st
            period: card.day ? card.day.night : null
            night: true
        }
    }

    MouseArea {
        id: mouse
        anchors.fill: parent
        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor
        onClicked: card.activated()
    }

    // ------------------------------------------------------------------
    component Half: Item {
        id: half
        property var st
        property var period: null
        property bool night: false

        readonly property real iconSize: st.px(36)
        readonly property bool hasPop: !!(period && period.popLabel)
        readonly property bool hasAmount: !!(period && period.amountText)

        implicitHeight: iconSize + st.px(4) + st.fpx(15, 13) * 1.3

        // Missing half (e.g. "Today" when only tonight remains)
        Text {
            visible: !half.period
            anchors.left: parent.left
            anchors.verticalCenter: parent.verticalCenter
            anchors.leftMargin: half.st.px(4)
            text: half.night ? "" : "—"
            color: half.st.text3
            font.family: half.st.family
            font.pixelSize: half.st.fpx(20)
        }

        Kirigami.Icon {
            id: icon
            visible: !!half.period
            width: half.iconSize
            height: half.iconSize
            x: -half.st.px(2)
            source: half.period && half.period.iconName ? half.period.iconName : "weather-none-available"
        }

        Column {
            visible: !!half.period
            anchors.left: icon.right
            anchors.leftMargin: half.st.px(6)
            anchors.right: parent.right
            anchors.verticalCenter: icon.verticalCenter
            spacing: -half.st.px(2)

            Text {
                text: half.period ? half.st.temp(half.period.tempC) : ""
                color: half.night ? half.st.low : half.st.high
                font.family: half.st.family
                font.weight: half.night ? Font.Medium : Font.DemiBold
                font.pixelSize: half.st.fpx(23, 16)
            }
            Row {
                visible: half.hasPop
                spacing: half.st.px(3)
                PrecipGlyph {
                    anchors.verticalCenter: parent.verticalCenter
                    size: half.period && half.period.precipType === "snow" ? half.st.fpx(13, 10) : half.st.fpx(11, 9)
                    type: half.period && half.period.precipType === "snow" ? "snow" : "rain"
                    color: half.st.precipColour(half.period ? half.period.precipType : null)
                }
                Text {
                    text: half.period ? half.period.popLabel : ""
                    color: half.st.precipColour(half.period ? half.period.precipType : null)
                    font.family: half.st.family
                    font.weight: Font.Medium
                    font.pixelSize: half.st.fpx(15, 13)
                }
            }
        }

        Text {
            visible: !!half.period
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.top: icon.bottom
            anchors.topMargin: half.st.px(3)
            text: half.hasAmount ? half.period.amountText : ""
            color: half.period && half.period.precipType === "snow" ? half.st.snow : half.st.text2
            font.family: half.st.family
            font.pixelSize: half.st.fpx(15, 13)
            elide: Text.ElideRight
        }
    }
}
