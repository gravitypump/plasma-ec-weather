// Full text of every active alert, most severe first, with a link to the
// Environment Canada warnings page.
import QtQuick
import QtQuick.Layouts
import "../../code/i18n.js" as I18n

Overlay {
    id: ao
    property var alerts: []
    property string alertsUrl: ""

    readonly property var first: alerts && alerts.length ? alerts[0] : null
    accent: st.alertColour(first ? first.colour : "grey")
    title: alerts && alerts.length > 1 ? st.tr("alertCount", alerts.length) : (first ? first.title : st.tr("weatherAlert"))
    // The area when every alert shares it; otherwise each entry shows its own.
    subtitle: {
        if (!first || !first.area) return ""
        for (var i = 1; i < alerts.length; i++) {
            if (alerts[i].area !== first.area) return ""
        }
        return first.area
    }

    function show() { open = true; flick.contentY = 0 }

    Flickable {
        id: flick
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.bottom: link.top
        anchors.bottomMargin: ao.st.px(12)
        contentHeight: list.implicitHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds
        onContentYChanged: ao.poked()

        ColumnLayout {
            id: list
            width: flick.width - ao.st.px(12)
            spacing: ao.st.px(18)

            Repeater {
                model: ao.alerts ? ao.alerts.length : 0
                delegate: Item {
                    id: entry
                    required property int index
                    readonly property var a: ao.alerts[index]
                    readonly property color c: ao.st.alertColour(a.colour)
                    Layout.fillWidth: true
                    implicitHeight: col.implicitHeight

                    Rectangle {
                        width: ao.st.px(4)
                        height: parent.height
                        radius: width / 2
                        color: entry.c
                    }

                    ColumnLayout {
                        id: col
                        anchors.left: parent.left
                        anchors.right: parent.right
                        anchors.leftMargin: ao.st.px(16)
                        spacing: ao.st.px(4)

                        Text {
                            Layout.fillWidth: true
                            visible: ao.alerts.length > 1
                            text: entry.a.title
                            color: ao.st.text
                            font.family: ao.st.family
                            font.weight: Font.DemiBold
                            font.pixelSize: ao.st.fpx(21, 16)
                            wrapMode: Text.WordWrap
                        }
                        Text {
                            Layout.fillWidth: true
                            text: {
                                var parts = []
                                if (entry.a.issued) parts.push(ao.st.tr("issued", ao.st.dayTime(entry.a.issued)))
                                if (entry.a.eventEnd) parts.push(ao.st.tr("until", ao.st.dayTime(entry.a.eventEnd)))
                                if (ao.alerts.length > 1 && entry.a.area && entry.a.area !== ao.subtitle) parts.push(entry.a.area)
                                return parts.join("  ·  ")
                            }
                            color: entry.c
                            font.family: ao.st.family
                            font.weight: Font.Medium
                            font.pixelSize: ao.st.fpx(15, 14)
                            wrapMode: Text.WordWrap
                        }
                        // EC's impact and likelihood, when the alert carries them. The values are EC's own words
                        // in the chosen language ("moderate", "likely"), so only the labels are ours.
                        Text {
                            Layout.fillWidth: true
                            visible: text !== ""
                            text: {
                                var parts = []
                                if (entry.a.impact) parts.push(I18n.labelled(ao.st.lang, ao.st.tr("impact"), entry.a.impact))
                                if (entry.a.confidence) parts.push(I18n.labelled(ao.st.lang, ao.st.tr("likelihood"), entry.a.confidence))
                                return parts.join("  ·  ")
                            }
                            color: ao.st.text2
                            font.family: ao.st.family
                            font.pixelSize: ao.st.fpx(15, 14)
                            wrapMode: Text.WordWrap
                        }
                        Text {
                            Layout.fillWidth: true
                            Layout.topMargin: ao.st.px(4)
                            text: (entry.a.text || "").replace(/\n{3,}/g, "\n\n")
                            color: ao.st.text
                            font.family: ao.st.family
                            font.pixelSize: ao.st.fpx(18, 15)
                            lineHeight: 1.18
                            wrapMode: Text.WordWrap
                        }
                    }
                }
            }
        }
    }

    ScrollHint { st: ao.st; flick: flick }

    LinkButton {
        id: link
        st: ao.st
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        accent: ao.accent
        text: ao.st.tr("openAlerts")
        url: ao.alertsUrl
    }
}
