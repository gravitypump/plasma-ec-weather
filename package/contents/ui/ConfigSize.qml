// Settings page: Size. Scales the whole card, text and layout together, from 0.5× to 1.5× of the 700x560 design
// size in steps of 0.1. The preview draws the real card with the sample forecast at the chosen size, next to an
// outline of the default size.
import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts

import org.kde.kirigami as Kirigami

import "settings"
import "components"
import "../code/sizing.js" as Sizing
import "../fixtures/sampleModel.js" as Sample

ConfigPage {
    id: page

    readonly property real value: Sizing.clamp(cfg_widgetScale)
    readonly property real defaultValue: Sizing.clamp(cfg_widgetScaleDefault)
    readonly property var size: Sizing.cardSize(value)

    function set(v) {
        cfg_widgetScale = Sizing.clamp(v)
    }

    ColumnLayout {
        spacing: Kirigami.Units.largeSpacing * 1.5

        // ---------------------------------------------------------------- current size
        Rectangle {
            Layout.fillWidth: true
            implicitHeight: sizeRow.implicitHeight + Kirigami.Units.largeSpacing * 3
            radius: Kirigami.Units.cornerRadius * 2
            color: Qt.alpha(Kirigami.Theme.highlightColor, 0.08)
            border.color: Qt.alpha(Kirigami.Theme.highlightColor, 0.35)

            RowLayout {
                id: sizeRow
                anchors.fill: parent
                anchors.margins: Kirigami.Units.largeSpacing * 1.5
                spacing: Kirigami.Units.largeSpacing * 1.5

                Kirigami.Icon {
                    source: "transform-scale"
                    Layout.preferredWidth: Kirigami.Units.iconSizes.large
                    Layout.preferredHeight: Kirigami.Units.iconSizes.large
                    Layout.alignment: Qt.AlignVCenter
                }
                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 0
                    QQC2.Label {
                        text: "Card size"
                        opacity: 0.7
                        font: Kirigami.Theme.smallFont
                    }
                    Kirigami.Heading {
                        objectName: "sizeValue"
                        Layout.fillWidth: true
                        level: 2
                        text: Sizing.label(page.value)
                    }
                    QQC2.Label {
                        Layout.fillWidth: true
                        text: Sizing.describe(page.value) + "  ·  " + page.size.width + " × " + page.size.height
                        opacity: 0.75
                        elide: Text.ElideRight
                    }
                }
                Rectangle {
                    visible: page.value === page.defaultValue
                    Layout.alignment: Qt.AlignTop
                    implicitWidth: defaultLabel.implicitWidth + Kirigami.Units.largeSpacing * 1.5
                    implicitHeight: defaultLabel.implicitHeight + Kirigami.Units.smallSpacing * 1.5
                    radius: height / 2
                    color: Qt.alpha(Kirigami.Theme.textColor, 0.08)
                    QQC2.Label {
                        id: defaultLabel
                        anchors.centerIn: parent
                        text: "Default"
                        font: Kirigami.Theme.smallFont
                        opacity: 0.8
                    }
                }
                QQC2.Button {
                    visible: page.value !== page.defaultValue
                    Layout.alignment: Qt.AlignVCenter
                    text: "Reset"
                    icon.name: "edit-undo"
                    onClicked: page.set(page.defaultValue)
                }
            }
        }

        // ---------------------------------------------------------------- slider
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Size"
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: Kirigami.Units.smallSpacing

                QQC2.ToolButton {
                    icon.name: "zoom-out"
                    enabled: page.value > Sizing.MIN
                    onClicked: page.set(Sizing.step(page.value, -1))
                    QQC2.ToolTip.text: "Smaller"
                    QQC2.ToolTip.visible: hovered
                    QQC2.ToolTip.delay: Kirigami.Units.toolTipDelay
                    Accessible.name: "Smaller"
                }

                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 0

                    QQC2.Slider {
                        id: slider
                        objectName: "sizeSlider"
                        Layout.fillWidth: true
                        from: Sizing.MIN
                        to: Sizing.MAX
                        stepSize: Sizing.STEP
                        snapMode: QQC2.Slider.SnapAlways
                        value: page.value
                        onMoved: page.set(value)
                        Accessible.name: "Card size"
                    }

                    // Tick marks under the slider track, one per 0.1, longer at 0.5×, 1.0× and 1.5×.
                    Item {
                        id: ticks
                        Layout.fillWidth: true
                        implicitHeight: tickLabelMin.implicitHeight + Kirigami.Units.smallSpacing * 2
                        readonly property real inset: slider.leftPadding + (slider.handle ? slider.handle.width / 2 : 0)
                        readonly property real track: width - inset - slider.rightPadding - (slider.handle ? slider.handle.width / 2 : 0)

                        Repeater {
                            model: Sizing.stops()
                            delegate: Rectangle {
                                required property real modelData
                                required property int index
                                readonly property bool major: index % 5 === 0
                                readonly property bool current: Math.abs(modelData - page.value) < 0.001
                                x: Math.round(ticks.inset + ticks.track * index / 10 - width / 2)
                                y: 0
                                width: 1
                                height: major ? Kirigami.Units.smallSpacing * 1.5 : Kirigami.Units.smallSpacing
                                color: current ? Kirigami.Theme.highlightColor : Kirigami.Theme.textColor
                                opacity: current ? 1 : (major ? 0.45 : 0.25)
                            }
                        }
                        QQC2.Label {
                            id: tickLabelMin
                            x: Math.round(ticks.inset - width / 2)
                            anchors.bottom: parent.bottom
                            text: Sizing.label(Sizing.MIN)
                            font: Kirigami.Theme.smallFont
                            opacity: 0.6
                        }
                        QQC2.Label {
                            x: Math.round(ticks.inset + ticks.track / 2 - width / 2)
                            anchors.bottom: parent.bottom
                            text: Sizing.label(1)
                            font: Kirigami.Theme.smallFont
                            opacity: 0.6
                        }
                        QQC2.Label {
                            x: Math.round(ticks.inset + ticks.track - width / 2)
                            anchors.bottom: parent.bottom
                            text: Sizing.label(Sizing.MAX)
                            font: Kirigami.Theme.smallFont
                            opacity: 0.6
                        }
                    }
                }

                QQC2.ToolButton {
                    icon.name: "zoom-in"
                    enabled: page.value < Sizing.MAX
                    onClicked: page.set(Sizing.step(page.value, 1))
                    QQC2.ToolTip.text: "Larger"
                    QQC2.ToolTip.visible: hovered
                    QQC2.ToolTip.delay: Kirigami.Units.toolTipDelay
                    Accessible.name: "Larger"
                }
            }

            QQC2.Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                opacity: 0.6
                font: Kirigami.Theme.smallFont
                text: "Text, icons and spacing all scale with the card. It keeps the corner nearest the screen edges in place, so a card in the top-right corner grows down and to the left, and it always stays on screen."
            }
        }

        // ---------------------------------------------------------------- preview
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Preview"
            }

            // A strip of "desktop" sized for the largest card, with the card in the top-right corner as it usually
            // sits. The card is laid out at its real size and then shrunk, so the text wraps just as it will.
            Rectangle {
                id: stage
                Layout.fillWidth: true
                implicitHeight: Math.round(width * 0.66)
                radius: Kirigami.Units.cornerRadius * 2
                clip: true
                gradient: Gradient {
                    GradientStop { position: 0; color: "#283042" }
                    GradientStop { position: 1; color: "#0E121C" }
                }
                border.color: Qt.alpha(Kirigami.Theme.textColor, 0.15)

                readonly property real pad: Kirigami.Units.largeSpacing * 1.5
                readonly property var maxSize: Sizing.cardSize(Sizing.MAX)
                readonly property real fit: Math.min((width - 2 * pad) / maxSize.width,
                                                     (height - 2 * pad) / maxSize.height)
                readonly property var oneX: Sizing.cardSize(1)

                // The card, drawn first so the default-size outline sits on top of it.
                Item {
                    enabled: false            // a picture, not a second working widget
                    x: stage.width - stage.pad - width * stage.fit
                    y: stage.pad
                    width: page.size.width
                    height: page.size.height
                    transformOrigin: Item.TopLeft
                    scale: stage.fit

                    Behavior on width { NumberAnimation { duration: Kirigami.Units.shortDuration; easing.type: Easing.OutCubic } }
                    Behavior on height { NumberAnimation { duration: Kirigami.Units.shortDuration; easing.type: Easing.OutCubic } }

                    WeatherView {
                        anchors.fill: parent
                        wx: {
                            var m = JSON.parse(JSON.stringify(Sample.data))
                            m.alerts = []
                            return m
                        }
                    }
                }

                // Default size, for comparison.
                Rectangle {
                    visible: page.value !== 1
                    x: stage.width - stage.pad - width
                    y: stage.pad
                    width: Math.round(stage.oneX.width * stage.fit)
                    height: Math.round(stage.oneX.height * stage.fit)
                    color: "transparent"
                    radius: Kirigami.Units.cornerRadius
                    border.width: 1
                    border.color: Qt.rgba(1, 1, 1, 0.45)

                    QQC2.Label {
                        anchors.left: parent.left
                        anchors.top: parent.bottom
                        anchors.topMargin: Kirigami.Units.smallSpacing
                        visible: page.value < 1
                        text: "Default size"
                        color: "#C9D1DC"
                        font: Kirigami.Theme.smallFont
                    }
                }
            }

            QQC2.Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                opacity: 0.6
                font: Kirigami.Theme.smallFont
                text: "Sample forecast at " + Math.round(stage.fit * 100) + "% of its real size."
                    + (page.value > 1 ? " The outline shows the default size." : "")
            }
        }
    }
}
