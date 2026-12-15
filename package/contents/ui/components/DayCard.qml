// One day of the outlook: label, then a day half and a night half, each with
// icon, temperature, POP and expected rain/snow amount. Click opens detail.
import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import "../../code/i18n.js" as I18n

Item {
    id: card
    property var st
    property var day: null
    property bool showUv: false            // UV chip allowed by the Display setting (Auto/On/Off already resolved)
    property bool showWindChill: false
    property bool chipRow: false           // reserve a row for chips (set when any day shows one, so cards stay equal)
    signal activated()

    readonly property var uvIndex: showUv && day && day.uv && st.isNum(day.uv.index) ? day.uv.index : null
    readonly property var chillValue: showWindChill && day && day.windChill && st.isNum(day.windChill.value)
        ? day.windChill.value : null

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
                id: dayLabel
                // "Aujourd'hui" is wide: use "Auj." when it doesn't fit, at the same size as the other days.
                text: !card.day ? "" : (card.day.label === "Aujourd'hui" && fullLabel.advanceWidth > width) ? "Auj."
                    : card.day.label
                color: card.st.text
                font.family: card.st.family
                font.weight: Font.DemiBold
                font.pixelSize: card.st.fpx(20, 15)
                elide: Text.ElideRight
                TextMetrics { id: fullLabel; text: card.day ? card.day.label : ""; font: dayLabel.font }
            }
            Text {
                text: card.day && card.day.key ? String(Number(card.day.key.substr(8, 2))) : ""
                color: card.st.text3
                font.family: card.st.family
                font.pixelSize: card.st.fpx(16, 13)
                Layout.rightMargin: card.st.px(2)
            }
        }

        // UV and wind chill chips. The wind chill label drops to "WC -21" only when the long one doesn't fit
        // beside the UV chip.
        Item {
            id: chips
            visible: card.chipRow
            Layout.fillWidth: true
            Layout.preferredHeight: card.chipRow ? card.st.px(20) : 0
            Layout.topMargin: card.st.px(2)

            readonly property real pad: card.st.px(12)
            readonly property real gap: card.st.px(4)
            readonly property string uvText: card.uvIndex !== null ? I18n.uvLabel(card.st.lang, card.uvIndex) : ""
            readonly property string wcLong: card.chillValue !== null ? I18n.windChillLabel(card.st.lang, card.chillValue) : ""
            readonly property string wcShort: card.chillValue !== null ? I18n.windChillLabel(card.st.lang, card.chillValue, true) : ""
            readonly property real uvW: uvText !== "" ? uvMetrics.advanceWidth + pad : 0
            readonly property string wcShown: wcLong === "" ? ""
                : I18n.chipLabel(wcLong, wcShort, wcMetrics.advanceWidth + pad, width - (uvW > 0 ? uvW + gap : 0))

            TextMetrics { id: uvMetrics; text: chips.uvText; font.family: card.st.family; font.weight: Font.Medium; font.pixelSize: card.st.fpx(13, 11) }
            TextMetrics { id: wcMetrics; text: chips.wcLong; font.family: card.st.family; font.weight: Font.Medium; font.pixelSize: card.st.fpx(13, 11) }

            Row {
                spacing: chips.gap
                height: parent.height
                Chip { st: card.st; text: chips.uvText; accent: card.st.amber; pad: chips.pad }
                Chip { st: card.st; text: chips.wcShown; accent: "#8FB4E8"; pad: chips.pad }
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
    component Chip: Rectangle {
        id: chip
        property var st
        property string text: ""
        property color accent: "#E9B44C"
        property real pad: 12
        visible: text !== ""
        height: parent ? parent.height - chip.st.px(2) : 0
        width: label.advanceWidth + pad
        radius: height / 2
        color: chip.st.withAlpha(accent, 0.13)
        border.width: 1
        border.color: chip.st.withAlpha(accent, 0.30)
        TextMetrics { id: label; text: chip.text; font.family: chip.st.family; font.weight: Font.Medium; font.pixelSize: chip.st.fpx(13, 11) }
        Text {
            anchors.centerIn: parent
            text: chip.text
            color: chip.st.text
            font.family: chip.st.family
            font.weight: Font.Medium
            font.pixelSize: chip.st.fpx(13, 11)
        }
    }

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
                // "Risk" (no stated chance) is quieter than a percentage.
                Text {
                    readonly property bool risk: !!(half.period && half.period.popRisk)
                    text: half.period ? half.period.popLabel : ""
                    color: half.st.precipColour(half.period ? half.period.precipType : null)
                    opacity: risk ? 0.8 : 1
                    font.family: half.st.family
                    font.weight: risk ? Font.Normal : Font.Medium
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
