// Settings page: Display. How the card shows things: time format, language, which extras appear, and a few
// readability and click options. This page stays English even when the card is set to French.
import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts

import org.kde.kirigami as Kirigami

import "settings"

ConfigPage {
    id: page

    // Live examples of the current time in each format, refreshed while the page is open.
    property date now: new Date()
    Timer {
        interval: 15000
        running: true
        repeat: true
        onTriggered: page.now = new Date()
    }

    readonly property bool allDefault: cfg_use24Hour === cfg_use24HourDefault
        && cfg_language === cfg_languageDefault
        && cfg_uvMode === cfg_uvModeDefault
        && cfg_windChillMode === cfg_windChillModeDefault
        && cfg_showAqhi === cfg_showAqhiDefault
        && cfg_showNormals === cfg_showNormalsDefault
        && cfg_showSunCountdown === cfg_showSunCountdownDefault
        && cfg_brightText === cfg_brightTextDefault
        && cfg_clickOpensBrowser === cfg_clickOpensBrowserDefault

    function resetAll() {
        cfg_use24Hour = cfg_use24HourDefault
        cfg_language = cfg_languageDefault
        cfg_uvMode = cfg_uvModeDefault
        cfg_windChillMode = cfg_windChillModeDefault
        cfg_showAqhi = cfg_showAqhiDefault
        cfg_showNormals = cfg_showNormalsDefault
        cfg_showSunCountdown = cfg_showSunCountdownDefault
        cfg_brightText = cfg_brightTextDefault
        cfg_clickOpensBrowser = cfg_clickOpensBrowserDefault
    }

    readonly property var modeNames: ["Auto", "On", "Off"]

    // Summary card: the headline is language and clock ("English, 12-hour"); the line under it lists the extras.
    readonly property string headline: (cfg_language === "fr" ? "Français" : "English") + ", "
        + (cfg_use24Hour ? "24-hour" : "12-hour")
    readonly property string summary: {
        var names = ["auto", "on", "off"]
        var parts = ["UV " + (names[cfg_uvMode] || "auto"), "wind chill " + (names[cfg_windChillMode] || "auto")]
        if (cfg_showAqhi) parts.push("air quality")
        if (cfg_showNormals) parts.push("normals")
        if (cfg_showSunCountdown) parts.push("sunrise/sunset")
        if (cfg_brightText) parts.push("brighter text")
        if (!cfg_clickOpensBrowser) parts.push("no browser on click")
        return parts.join("  ·  ")
    }

    component Hint: QQC2.Label {
        Layout.fillWidth: true
        wrapMode: Text.Wrap
        opacity: 0.7
        font: Kirigami.Theme.smallFont
    }

    ColumnLayout {
        spacing: Kirigami.Units.largeSpacing * 1.5

        // ---------------------------------------------------------------- summary
        Rectangle {
            Layout.fillWidth: true
            implicitHeight: summaryRow.implicitHeight + Kirigami.Units.largeSpacing * 3
            radius: Kirigami.Units.cornerRadius * 2
            color: Qt.alpha(Kirigami.Theme.highlightColor, 0.08)
            border.color: Qt.alpha(Kirigami.Theme.highlightColor, 0.35)

            RowLayout {
                id: summaryRow
                anchors.fill: parent
                anchors.margins: Kirigami.Units.largeSpacing * 1.5
                spacing: Kirigami.Units.largeSpacing * 1.5

                Kirigami.Icon {
                    source: "preferences-desktop-display"
                    Layout.preferredWidth: Kirigami.Units.iconSizes.large
                    Layout.preferredHeight: Kirigami.Units.iconSizes.large
                    Layout.alignment: Qt.AlignVCenter
                }
                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 0
                    QQC2.Label {
                        text: "Display"
                        opacity: 0.7
                        font: Kirigami.Theme.smallFont
                    }
                    Kirigami.Heading {
                        Layout.fillWidth: true
                        level: 2
                        text: page.headline
                        elide: Text.ElideRight
                    }
                    QQC2.Label {
                        Layout.fillWidth: true
                        text: page.summary
                        opacity: 0.75
                        elide: Text.ElideRight
                    }
                }
                Rectangle {
                    visible: page.allDefault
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
                    objectName: "resetAll"
                    visible: !page.allDefault
                    Layout.alignment: Qt.AlignVCenter
                    text: "Reset"
                    icon.name: "edit-undo"
                    onClicked: page.resetAll()
                }
            }
        }

        // ---------------------------------------------------------------- time and language
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Time and language"
            }

            Kirigami.FormLayout {
                id: timeForm
                Layout.fillWidth: true
                twinFormLayouts: [dayForm]

                // Each pair has its own parent: sibling radio buttons are exclusive as one group, which made
                // picking 24-hour uncheck English.
                ColumnLayout {
                    Kirigami.FormData.label: "Time format:"
                    Kirigami.FormData.buddyFor: time12
                    spacing: 0
                    QQC2.RadioButton {
                        id: time12
                        objectName: "time12"
                        text: "12-hour  (" + Qt.formatTime(page.now, "h:mm AP") + ")"
                        checked: !cfg_use24Hour
                        onToggled: cfg_use24Hour = false
                    }
                    QQC2.RadioButton {
                        objectName: "time24"
                        text: "24-hour  (" + Qt.formatTime(page.now, "HH:mm") + ")"
                        checked: cfg_use24Hour
                        onToggled: cfg_use24Hour = true
                    }
                }

                ColumnLayout {
                    Kirigami.FormData.label: "Language:"
                    Kirigami.FormData.buddyFor: langEn
                    spacing: 0
                    QQC2.RadioButton {
                        id: langEn
                        objectName: "langEn"
                        text: "English"
                        checked: cfg_language !== "fr"
                        onToggled: cfg_language = "en"
                    }
                    QQC2.RadioButton {
                        objectName: "langFr"
                        text: "Français"
                        checked: cfg_language === "fr"
                        onToggled: cfg_language = "fr"
                    }
                }
            }

            Hint {
                text: "Language applies to the card, the forecast and alerts. These settings pages stay in English."
            }
        }

        // ---------------------------------------------------------------- day cards
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Day cards"
            }

            Kirigami.FormLayout {
                id: dayForm
                Layout.fillWidth: true
                twinFormLayouts: [timeForm]

                QQC2.ComboBox {
                    objectName: "uvMode"
                    Kirigami.FormData.label: "UV index:"
                    model: page.modeNames
                    currentIndex: Math.max(0, Math.min(2, cfg_uvMode))
                    onActivated: cfg_uvMode = currentIndex
                    Accessible.name: "UV index"
                }
                QQC2.ComboBox {
                    objectName: "windChillMode"
                    Kirigami.FormData.label: "Wind chill:"
                    model: page.modeNames
                    currentIndex: Math.max(0, Math.min(2, cfg_windChillMode))
                    onActivated: cfg_windChillMode = currentIndex
                    Accessible.name: "Wind chill"
                }
            }

            Hint {
                text: "Auto shows UV from April to October and wind chill from November to March, by your computer's date. On or Off overrides that. Environment Canada only gives them in some forecasts."
            }
        }

        // ---------------------------------------------------------------- current conditions
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Current conditions"
            }

            QQC2.CheckBox {
                objectName: "showAqhi"
                text: "Air quality (AQHI)"
                checked: cfg_showAqhi
                onToggled: cfg_showAqhi = checked
            }
            Hint {
                Layout.leftMargin: Kirigami.Units.gridUnit * 1.5
                text: "Needs an air quality station near your city. Adds two small requests to Environment Canada on each refresh. Hidden when there is no station."
            }

            QQC2.CheckBox {
                objectName: "showNormals"
                text: "Normal high and low"
                checked: cfg_showNormals
                onToggled: cfg_showNormals = checked
            }
            Hint {
                Layout.leftMargin: Kirigami.Units.gridUnit * 1.5
                text: "Adds one line with the normal high and low for the date, to compare with today."
            }

            QQC2.CheckBox {
                objectName: "showSunCountdown"
                text: "Next sunrise or sunset in the footer"
                checked: cfg_showSunCountdown
                onToggled: cfg_showSunCountdown = checked
            }
            Hint {
                Layout.leftMargin: Kirigami.Units.gridUnit * 1.5
                text: "Adds “Sunset in 2 h 10 min” after the update time. The card always shows today's sunrise and sunset times."
            }
        }

        // ---------------------------------------------------------------- appearance and clicks
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Readability and clicks"
            }

            QQC2.CheckBox {
                objectName: "brightText"
                text: "Brighter small text"
                checked: cfg_brightText
                onToggled: cfg_brightText = checked
            }
            Hint {
                Layout.leftMargin: Kirigami.Units.gridUnit * 1.5
                text: "Lighter secondary text, for TVs and bright rooms."
            }

            QQC2.CheckBox {
                objectName: "clickOpensBrowser"
                text: "Clicking the card opens weather.gc.ca"
                checked: cfg_clickOpensBrowser
                onToggled: cfg_clickOpensBrowser = checked
            }
            Hint {
                Layout.leftMargin: Kirigami.Units.gridUnit * 1.5
                text: "Turn off if you click the card by accident. Day cards, alerts and the footer still work."
            }
        }
    }
}
