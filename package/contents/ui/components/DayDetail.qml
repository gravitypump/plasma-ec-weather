// Detail sheet for one day: the full Environment Canada text for the day
// and night periods, with POP / amount / wind chips. Prev/next arrows step
// through the outlook days.
import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

Overlay {
    id: dd
    property var days: []
    property int index: -1
    property string forecastUrl: ""

    readonly property var day: (index >= 0 && days && index < days.length) ? days[index] : null

    function show(i) { index = i; open = true; flick.contentY = 0 }

    readonly property string longDate: day ? st.longDate(day.key) : ""
    title: {
        if (!day) return ""
        if (day.label === "Today" || day.label === "Tonight") return day.label
        var i = longDate.indexOf(",")
        return i > 0 ? longDate.substr(0, i) : day.label
    }
    // "Sunday, December 13" for Today, else "December 14"
    subtitle: {
        if (!day) return ""
        if (day.label === "Today" || day.label === "Tonight") return longDate
        var i = longDate.indexOf(", ")
        return i > 0 ? longDate.substr(i + 2) : longDate
    }

    headerExtras: [
        GlyphButton {
            st: dd.st
            glyph: "‹"
            enabledState: dd.index > 0
            onActivated: { dd.index = dd.index - 1; flick.contentY = 0 }
        },
        GlyphButton {
            st: dd.st
            glyph: "›"
            enabledState: !!(dd.days && dd.index < dd.days.length - 1)
            onActivated: { dd.index = dd.index + 1; flick.contentY = 0 }
        }
    ]

    Flickable {
        id: flick
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.bottom: link.top
        anchors.bottomMargin: dd.st.px(12)
        contentHeight: sections.implicitHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds

        ColumnLayout {
            id: sections
            width: flick.width - dd.st.px(10)
            spacing: dd.st.px(14)

            Section {
                Layout.fillWidth: true
                st: dd.st
                period: dd.day ? dd.day.day : null
                visible: !!period
            }
            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: 1
                color: dd.st.hairline
                visible: !!(dd.day && dd.day.day && dd.day.night)
            }
            Section {
                Layout.fillWidth: true
                st: dd.st
                period: dd.day ? dd.day.night : null
                visible: !!period
            }
        }
    }

    ScrollHint { st: dd.st; flick: flick }

    LinkButton {
        id: link
        st: dd.st
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        text: "Full forecast on weather.gc.ca"
        url: dd.forecastUrl
    }

    // ------------------------------------------------------------------
    component Section: ColumnLayout {
        id: sec
        property var st
        property var period: null
        spacing: sec.st.px(8)

        readonly property color pc: period ? st.precipColour(period.precipType) : st.rain

        RowLayout {
            spacing: sec.st.px(14)
            Kirigami.Icon {
                Layout.preferredWidth: sec.st.px(60)
                Layout.preferredHeight: sec.st.px(60)
                source: sec.period && sec.period.iconName ? sec.period.iconName : "weather-none-available"
            }
            ColumnLayout {
                spacing: sec.st.px(4)
                Layout.fillWidth: true
                RowLayout {
                    spacing: sec.st.px(12)
                    Text {
                        text: {
                            if (!sec.period) return ""
                            var n = sec.period.name || ""
                            if (/^(tonight|today|this afternoon|this evening)$/i.test(n)) return n
                            return sec.period.isNight ? "Night" : "Day"
                        }
                        color: sec.st.text
                        font.family: sec.st.family
                        font.weight: Font.DemiBold
                        font.pixelSize: sec.st.fpx(21, 16)
                    }
                    Text {
                        text: sec.period ? (sec.period.tempKind === "high" ? "High " : "Low ") + sec.st.temp(sec.period.tempC) : ""
                        color: sec.period && sec.period.tempKind === "high" ? sec.st.high : sec.st.low
                        font.family: sec.st.family
                        font.weight: Font.Medium
                        font.pixelSize: sec.st.fpx(21, 16)
                    }
                }
                Flow {
                    Layout.fillWidth: true
                    spacing: sec.st.px(8)
                    Chip {
                        st: sec.st
                        visible: !!(sec.period && sec.period.popLabel)
                        glyphType: sec.period && sec.period.precipType === "snow" ? "snow" : "rain"
                        accent: sec.pc
                        text: sec.period ? sec.period.popLabel + " chance" : ""
                    }
                    Chip {
                        st: sec.st
                        visible: !!(sec.period && sec.period.amountText)
                        accent: sec.pc
                        text: sec.period ? sec.period.amountText : ""
                    }
                    Chip {
                        st: sec.st
                        visible: !!(sec.period && sec.st.isNum(sec.period.windKmh) && sec.period.windKmh > 0)
                        accent: sec.st.text2
                        text: {
                            if (!sec.period) return ""
                            var t = "Wind " + sec.st.wind(sec.period.windKmh, sec.period.windDir)
                            if (sec.st.isNum(sec.period.gustKmh)) t += ", gusts " + Math.round(sec.period.gustKmh)
                            return t
                        }
                    }
                }
            }
        }

        Text {
            Layout.fillWidth: true
            text: sec.period ? sec.period.text : ""
            color: sec.st.text
            wrapMode: Text.WordWrap
            font.family: sec.st.family
            font.pixelSize: sec.st.fpx(19, 15)
            lineHeight: 1.18
        }
    }

    component Chip: Rectangle {
        id: chip
        property var st
        property string text: ""
        property string glyphType: ""
        property color accent: "#62AEFF"
        implicitWidth: row.implicitWidth + chip.st.px(20)
        implicitHeight: chip.st.px(28)
        width: implicitWidth
        height: implicitHeight
        radius: height / 2
        color: chip.st.withAlpha(accent, 0.12)
        border.width: 1
        border.color: chip.st.withAlpha(accent, 0.30)
        Row {
            id: row
            anchors.centerIn: parent
            spacing: chip.st.px(5)
            PrecipGlyph {
                visible: chip.glyphType !== ""
                anchors.verticalCenter: parent.verticalCenter
                size: chip.st.fpx(12, 10)
                type: chip.glyphType
                color: chip.accent
            }
            Text {
                text: chip.text
                color: chip.st.text
                font.family: chip.st.family
                font.weight: Font.Medium
                font.pixelSize: chip.st.fpx(15, 13)
            }
        }
    }
}
