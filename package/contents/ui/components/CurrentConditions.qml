// Current conditions: big icon + temperature on the left, a 3x2 grid of
// details on the right.
import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

Item {
    id: cc
    property var st
    property var current: null
    property string place: ""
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
                font.pixelSize: st.fpx(72)
                // Plex has a generous line box; tighten it so the block sits compactly
                lineHeightMode: Text.FixedHeight
                lineHeight: Math.round(st.fpx(72) * 0.98)
            }
            Text {
                text: cc.current ? cc.current.condition : ""
                color: st.text
                font.family: st.family
                font.weight: Font.Medium
                font.pixelSize: st.fpx(20)
                elide: Text.ElideRight
                Layout.fillWidth: true
            }
            Text {
                visible: text !== ""
                text: {
                    if (!cc.current) return ""
                    if (cc.hasFeels) {
                        var k = cc.current.feelsLikeKind ? " (" + cc.current.feelsLikeKind + ")" : ""
                        return "Feels like " + st.temp(cc.current.feelsLikeC) + k
                    }
                    return ""
                }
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
            rowSpacing: st.px(12)
            columnSpacing: st.px(22)

            Detail {
                st: cc.st
                label: cc.current && st.isNum(cc.current.gustKmh) ? "Wind · gusts " + Math.round(cc.current.gustKmh) : "Wind"
                value: cc.current ? st.wind(cc.current.windKmh, cc.current.windDir) : "–"
            }
            Detail {
                st: cc.st
                label: "Humidity"
                value: cc.current && st.isNum(cc.current.humidity) ? Math.round(cc.current.humidity) + "%" : "–"
            }
            Detail {
                st: cc.st
                label: "Pressure"
                value: cc.current && st.isNum(cc.current.pressureKPa)
                    ? Number(cc.current.pressureKPa).toFixed(1) + " kPa" : "–"
                suffix: cc.current ? st.trendArrow(cc.current.pressureTrend) : ""
            }
            Detail {
                st: cc.st
                label: "Dew point"
                value: cc.current ? st.temp(cc.current.dewpointC) : "–"
            }
            Detail {
                st: cc.st
                label: "Sunrise"
                value: cc.current && cc.current.sunrise ? st.time(cc.current.sunrise) : "–"
            }
            Detail {
                st: cc.st
                label: "Sunset"
                value: cc.current && cc.current.sunset ? st.time(cc.current.sunset) : "–"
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
