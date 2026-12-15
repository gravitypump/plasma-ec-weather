// Current conditions: big icon + temperature on the left, a 3x2 grid of
// details on the right.
import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import "../../code/i18n.js" as I18n

Item {
    id: cc
    property var st
    property var current: null
    property string place: ""
    property var normals: null             // { highC, lowC } when "Normals" is on, else null
    property var aqhi: null                // { value, ... } when "Air quality" is on and a station is near, else null
    signal headerClicked()

    implicitHeight: row.implicitHeight

    readonly property bool hasFeels: !!current && st.isNum(current.feelsLikeC)
        && Math.round(current.feelsLikeC) !== Math.round(current.tempC)

    RowLayout {
        id: row
        anchors.fill: parent
        spacing: st.px(18)

        // ---- Left: icon + temperature ----
        Kirigami.Icon {
            Layout.preferredWidth: st.px(96)
            Layout.preferredHeight: st.px(96)
            Layout.alignment: Qt.AlignVCenter
            source: cc.current && cc.current.iconName ? cc.current.iconName : "weather-none-available"
            smooth: true
        }

        ColumnLayout {
            Layout.alignment: Qt.AlignVCenter
            Layout.fillWidth: true
            Layout.minimumWidth: st.px(120)
            spacing: 0

            Text {
                text: cc.current ? st.temp(cc.current.tempC) : "–"
                color: st.text
                font.family: st.family
                font.weight: Font.Light
                // Shrinks a little when the condition below wraps, so the block keeps roughly the same height
                // and the hourly strip and day cards don't get squeezed.
                readonly property real size: conditionText.tier === 0 ? st.fpx(72) : (conditionText.tier === 1 ? st.fpx(62) : st.fpx(48))
                font.pixelSize: size
                // Plex has a generous line box; tighten it so the block sits compactly
                lineHeightMode: Text.FixedHeight
                lineHeight: Math.round(size * 0.98)
            }
            // Condition: one line at full size when it fits. Longer ones ("Light Rain and Drizzle") step down a
            // size and wrap to two lines; extreme ones step down again and get three. Eliding is a last resort.
            TextMetrics {
                id: conditionFull
                text: conditionText.text
                font.family: st.family
                font.weight: Font.Medium
                font.pixelSize: st.fpx(20)
            }
            TextMetrics {
                id: conditionSmaller
                text: conditionText.text
                font.family: st.family
                font.weight: Font.Medium
                font.pixelSize: st.fpx(17, 14)
            }
            Text {
                id: conditionText
                // 0 = one line full size, 1 = two lines smaller, 2 = three lines smallest.
                // Word wrap wastes some of each line, so allow ~1.8 lines' worth of text for two lines.
                readonly property int tier: conditionFull.advanceWidth <= width + 0.5 ? 0
                    : (conditionSmaller.advanceWidth <= width * 1.8 ? 1 : 2)
                text: (cc.current && cc.current.condition) || ""
                color: st.text
                font.family: st.family
                font.weight: Font.Medium
                font.pixelSize: tier === 0 ? st.fpx(20) : (tier === 1 ? st.fpx(17, 14) : st.fpx(15, 13))
                lineHeight: tier === 0 ? 0.95 : 0.88
                wrapMode: Text.WordWrap
                maximumLineCount: tier + 1
                elide: Text.ElideRight
                Layout.fillWidth: true
            }
            // Feels-like stays on one line: "(wind chill)" is dropped when the full text doesn't fit.
            TextMetrics {
                id: feelsMetrics
                text: feelsText.fullText
                font.family: st.family
                font.pixelSize: st.fpx(16, 14)
            }
            Text {
                id: feelsText
                readonly property string shortText: cc.hasFeels ? st.tr("feelsLike", st.temp(cc.current.feelsLikeC)) : ""
                readonly property string fullText: cc.hasFeels && cc.current.feelsLikeKind
                    ? shortText + " (" + I18n.feelsKind(st.lang, cc.current.feelsLikeKind) + ")" : shortText
                visible: text !== ""
                text: feelsMetrics.advanceWidth <= width + 0.5 ? fullText : shortText
                color: st.text2
                font.family: st.family
                font.pixelSize: st.fpx(16, 14)
                elide: Text.ElideRight
                Layout.fillWidth: true
                Layout.topMargin: st.px(2)
            }
        }

        // ---- Right: details grid ----
        GridLayout {
            Layout.alignment: Qt.AlignVCenter
            columns: 3
            rowSpacing: (cc.normals || cc.aqhi) ? st.px(8) : st.px(12)
            columnSpacing: st.px(22)

            Detail {
                st: cc.st
                label: cc.current && st.isNum(cc.current.gustKmh) ? st.tr("windGusts", Math.round(cc.current.gustKmh)) : st.tr("wind")
                value: cc.current ? st.wind(cc.current.windKmh, cc.current.windDir) : "–"
            }
            Detail {
                st: cc.st
                label: st.tr("humidity")
                value: cc.current && st.isNum(cc.current.humidity) ? Math.round(cc.current.humidity) + "%" : "–"
            }
            Detail {
                st: cc.st
                label: st.tr("pressure")
                value: cc.current && st.isNum(cc.current.pressureKPa)
                    ? Number(cc.current.pressureKPa).toFixed(1) + " kPa" : "–"
                suffix: cc.current ? st.trendArrow(cc.current.pressureTrend) : ""
            }
            Detail {
                st: cc.st
                label: st.tr("dewPoint")
                value: cc.current ? st.temp(cc.current.dewpointC) : "–"
            }
            Detail {
                st: cc.st
                label: st.tr("sunrise")
                value: cc.current && cc.current.sunrise ? st.time(cc.current.sunrise) : "–"
            }
            Detail {
                st: cc.st
                label: st.tr("sunset")
                value: cc.current && cc.current.sunset ? st.time(cc.current.sunset) : "–"
            }

            // Optional quiet line (Display settings): normals and air quality. Always ONE line, so the section
            // never grows and pushes the footer off the card: when both don't fit, the air quality drops its
            // category ("Air quality 7"), then the normals text elides.
            Item {
                id: extras
                visible: normalsText.text !== "" || aqhiRow.visible
                Layout.columnSpan: 3
                Layout.fillWidth: true
                Layout.preferredWidth: 0           // the three detail columns decide the width
                readonly property real gap: st.px(18)
                readonly property real lineH: st.fpx(14, 13) * 1.3
                readonly property bool both: normalsText.text !== "" && aqhiRow.visible
                // Full "Air quality 7 · High risk" when everything fits on the line, else just the number.
                readonly property bool shortAqhi: both
                    && normalsMetrics.advanceWidth + gap + aqhiDot.width + aqhiRow.spacing + aqhiFull.advanceWidth > width
                clip: true
                implicitHeight: lineH
                TextMetrics { id: normalsMetrics; text: normalsText.text; font: normalsText.font }
                TextMetrics { id: aqhiFull; text: cc.aqhi ? I18n.aqhiLine(st.lang, cc.aqhi.value) : ""; font: aqhiText.font }

                Text {
                    id: normalsText
                    visible: text !== ""
                    width: Math.min(implicitWidth, extras.both ? extras.width - extras.gap - aqhiRow.implicitWidth : extras.width)
                    text: cc.normals ? I18n.normalsLine(st.lang, cc.normals.highC, cc.normals.lowC) : ""
                    color: st.text2
                    font.family: st.family
                    font.pixelSize: st.fpx(14, 13)
                    elide: Text.ElideRight
                }
                Row {
                    id: aqhiRow
                    visible: aqhiText.text !== ""
                    x: extras.both ? normalsText.width + extras.gap : 0
                    spacing: st.px(6)
                    Rectangle {
                        id: aqhiDot
                        anchors.verticalCenter: parent.verticalCenter
                        width: Math.max(6, st.px(7)); height: width; radius: width / 2
                        color: st.aqhiColour(cc.aqhi ? cc.aqhi.value : 0)
                    }
                    Text {
                        id: aqhiText
                        text: !cc.aqhi ? "" : extras.shortAqhi ? I18n.aqhiShort(st.lang, cc.aqhi.value)
                            : I18n.aqhiLine(st.lang, cc.aqhi.value)
                        color: st.text2
                        font.family: st.family
                        font.pixelSize: st.fpx(14, 13)
                    }
                }
            }
        }
    }

    component Detail: ColumnLayout {
        id: d
        property var st
        property string label
        property string value
        property string suffix: ""
        spacing: d.st.px(1)
        Text {
            text: d.label
            color: d.st.text2
            font.family: d.st.family
            font.pixelSize: d.st.fpx(14, 13)
        }
        Row {
            spacing: d.st.px(4)
            Text {
                text: d.value
                color: d.st.text
                font.family: d.st.family
                font.weight: Font.Medium
                font.pixelSize: d.st.fpx(19, 14)
            }
            Text {
                visible: text !== ""
                text: d.suffix
                color: d.st.text2
                font.family: d.st.family
                font.weight: Font.Medium
                font.pixelSize: d.st.fpx(19, 14)
            }
        }
    }
}
