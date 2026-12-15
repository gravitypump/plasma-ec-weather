// Settings page: Location. Pick the Environment Canada city and how often to refresh; Advanced holds the alert
// box and weather.gc.ca links, which are filled in from the chosen city.
import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts

import org.kde.kirigami as Kirigami

import "settings"
import "../code/cities.js" as Cities
import "../code/cityconfig.js" as CityConfig

ConfigPage {
    id: page

    readonly property var currentCity: CityConfig.byId(Cities.cities, cfg_cityPageId)
    readonly property bool isDefaultCity: cfg_cityPageId !== "" && cfg_cityPageId === cfg_cityPageIdDefault
    readonly property var results: CityConfig.search(Cities.cities, searchField.text, 40)
    readonly property bool bboxValid: /^\s*-?\d+(\.\d+)?(\s*,\s*-?\d+(\.\d+)?){3}\s*$/.test(cfg_alertBbox)
    property bool showAdvanced: false

    function choose(city) {
        if (!city) {
            return
        }
        // The defaults in main.xml are hand-tuned for the default city (e.g. Toronto's ON61 warnings page).
        var s = city.id === cfg_cityPageIdDefault && cfg_cityPageIdDefault !== ""
            ? { cityPageId: city.id, alertBbox: cfg_alertBboxDefault,
                forecastPageUrl: cfg_forecastPageUrlDefault, alertsPageUrl: cfg_alertsPageUrlDefault }
            : CityConfig.settingsFor(city)
        cfg_cityPageId = s.cityPageId
        cfg_alertBbox = s.alertBbox
        cfg_forecastPageUrl = s.forecastPageUrl
        cfg_alertsPageUrl = s.alertsPageUrl
        searchField.text = ""
    }

    // Refresh choices; a value set some other way still shows as its own entry.
    readonly property var refreshChoices: {
        var base = [10, 15, 30, 60, 120]
        if (base.indexOf(cfg_refreshMinutes) === -1 && cfg_refreshMinutes > 0) {
            base.push(cfg_refreshMinutes)
            base.sort(function (a, b) { return a - b })
        }
        return base
    }
    function refreshLabel(m) {
        return m === 60 ? "Every hour" : m === 120 ? "Every 2 hours"
            : m % 60 === 0 ? "Every " + (m / 60) + " hours" : "Every " + m + " minutes"
    }

    Component.onCompleted: if (!bboxValid) showAdvanced = true

    ColumnLayout {
        spacing: Kirigami.Units.largeSpacing * 1.5

        // ---------------------------------------------------------------- current city
        Rectangle {
            Layout.fillWidth: true
            implicitHeight: cityRow.implicitHeight + Kirigami.Units.largeSpacing * 3
            radius: Kirigami.Units.cornerRadius * 2
            color: Qt.alpha(Kirigami.Theme.highlightColor, 0.08)
            border.color: Qt.alpha(Kirigami.Theme.highlightColor, 0.35)

            RowLayout {
                id: cityRow
                anchors.fill: parent
                anchors.margins: Kirigami.Units.largeSpacing * 1.5
                spacing: Kirigami.Units.largeSpacing * 1.5

                Kirigami.Icon {
                    source: "mark-location"
                    Layout.preferredWidth: Kirigami.Units.iconSizes.large
                    Layout.preferredHeight: Kirigami.Units.iconSizes.large
                    Layout.alignment: Qt.AlignVCenter
                }
                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 0
                    QQC2.Label {
                        text: "Showing weather for"
                        opacity: 0.7
                        font: Kirigami.Theme.smallFont
                    }
                    Kirigami.Heading {
                        Layout.fillWidth: true
                        level: 2
                        text: page.currentCity ? CityConfig.label(page.currentCity) : (page.cfg_cityPageId || "No city")
                        elide: Text.ElideRight
                    }
                    QQC2.Label {
                        Layout.fillWidth: true
                        text: page.currentCity ? page.currentCity.region : "This city page isn't in the bundled list"
                        opacity: 0.75
                        elide: Text.ElideRight
                    }
                }
                Rectangle {
                    visible: page.isDefaultCity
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
            }
        }

        // ---------------------------------------------------------------- change city
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            Kirigami.Heading {
                level: 4
                text: "Change city"
            }

            Kirigami.SearchField {
                id: searchField
                objectName: "citySearch"
                Layout.fillWidth: true
                placeholderText: "Search " + Cities.cities.length + " Environment Canada cities"
                // Off: auto-accept fires while typing, which would pick the top result before the user chooses.
                autoAccept: false
                onAccepted: if (page.results.length > 0) page.choose(page.results[0])
                Keys.onDownPressed: if (resultList.count > 0) { resultList.forceActiveFocus(); resultList.currentIndex = 0 }
            }

            QQC2.Label {
                visible: searchField.text.trim() === ""
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                opacity: 0.6
                font: Kirigami.Theme.smallFont
                text: "Type a city name. Accents don't matter, and adding the province narrows it down (“london on”)."
            }

            QQC2.Frame {
                visible: page.results.length > 0
                Layout.fillWidth: true
                padding: 1

                ListView {
                    id: resultList
                    objectName: "cityResults"
                    // Sized from its rows: up to 6 visible, the rest scroll.
                    readonly property real rowHeight: Kirigami.Units.gridUnit * 2.8
                    width: parent.width
                    implicitHeight: Math.min(count, 6) * rowHeight
                    height: implicitHeight
                    clip: true
                    model: page.results
                    boundsBehavior: Flickable.StopAtBounds
                    keyNavigationEnabled: true
                    QQC2.ScrollBar.vertical: QQC2.ScrollBar {}
                    Keys.onReturnPressed: if (currentIndex >= 0) page.choose(page.results[currentIndex])
                    Keys.onEnterPressed: if (currentIndex >= 0) page.choose(page.results[currentIndex])

                    delegate: QQC2.ItemDelegate {
                        id: row
                        required property var modelData
                        required property int index
                        readonly property bool isCurrent: modelData.id === page.cfg_cityPageId
                        width: ListView.view.width
                        height: resultList.rowHeight
                        highlighted: ListView.isCurrentItem && resultList.activeFocus
                        onClicked: page.choose(modelData)

                        contentItem: RowLayout {
                            spacing: Kirigami.Units.largeSpacing
                            Kirigami.Icon {
                                source: row.isCurrent ? "checkmark" : "mark-location"
                                Layout.preferredWidth: Kirigami.Units.iconSizes.smallMedium
                                Layout.preferredHeight: Kirigami.Units.iconSizes.smallMedium
                                opacity: row.isCurrent ? 1 : 0.55
                            }
                            ColumnLayout {
                                Layout.fillWidth: true
                                spacing: 0
                                QQC2.Label {
                                    Layout.fillWidth: true
                                    text: row.modelData.name
                                    font.weight: Font.DemiBold
                                    elide: Text.ElideRight
                                }
                                QQC2.Label {
                                    Layout.fillWidth: true
                                    text: row.modelData.region
                                    elide: Text.ElideRight
                                    opacity: 0.7
                                    font: Kirigami.Theme.smallFont
                                }
                            }
                            Rectangle {
                                implicitWidth: provLabel.implicitWidth + Kirigami.Units.largeSpacing
                                implicitHeight: provLabel.implicitHeight + Kirigami.Units.smallSpacing
                                radius: height / 2
                                color: Qt.alpha(Kirigami.Theme.textColor, 0.1)
                                QQC2.Label {
                                    id: provLabel
                                    anchors.centerIn: parent
                                    text: row.modelData.province
                                    font: Kirigami.Theme.smallFont
                                }
                            }
                        }
                    }
                }
            }

            QQC2.Label {
                visible: searchField.text.trim() !== "" && page.results.length === 0
                text: "No cities match “" + searchField.text.trim() + "”"
                opacity: 0.7
            }
        }

        // ---------------------------------------------------------------- refresh
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing
            Kirigami.Heading {
                level: 4
                text: "Refresh"
            }
            RowLayout {
                Layout.fillWidth: true
                spacing: Kirigami.Units.largeSpacing
                QQC2.ComboBox {
                    model: page.refreshChoices.map(page.refreshLabel)
                    currentIndex: page.refreshChoices.indexOf(page.cfg_refreshMinutes)
                    onActivated: function (i) { page.cfg_refreshMinutes = page.refreshChoices[i] }
                }
                QQC2.Label {
                    Layout.fillWidth: true
                    wrapMode: Text.Wrap
                    opacity: 0.6
                    font: Kirigami.Theme.smallFont
                    text: "Environment Canada updates observations about once an hour and forecasts a few times a day."
                }
            }
        }

        // ---------------------------------------------------------------- advanced
        ColumnLayout {
            Layout.fillWidth: true
            spacing: Kirigami.Units.smallSpacing

            QQC2.ToolButton {
                text: "Advanced"
                icon.name: page.showAdvanced ? "arrow-down" : "arrow-right"
                onClicked: page.showAdvanced = !page.showAdvanced
            }

            Kirigami.FormLayout {
                visible: page.showAdvanced
                Layout.fillWidth: true

                QQC2.Label {
                    Layout.fillWidth: true
                    Layout.maximumWidth: Kirigami.Units.gridUnit * 24
                    wrapMode: Text.Wrap
                    opacity: 0.7
                    font: Kirigami.Theme.smallFont
                    text: "Filled in when you pick a city. Change them only if alerts from a neighbouring region show up, or you want different links."
                }
                QQC2.TextField {
                    Kirigami.FormData.label: "Alert area:"
                    Layout.fillWidth: true
                    text: page.cfg_alertBbox
                    placeholderText: "west,south,east,north"
                    onTextEdited: page.cfg_alertBbox = text
                }
                Kirigami.InlineMessage {
                    Layout.fillWidth: true
                    visible: !page.bboxValid
                    type: Kirigami.MessageType.Warning
                    text: "Use four numbers: west longitude, south latitude, east longitude, north latitude, e.g. -79.40,43.64,-79.37,43.67"
                }
                QQC2.TextField {
                    Kirigami.FormData.label: "Forecast link:"
                    Layout.fillWidth: true
                    text: page.cfg_forecastPageUrl
                    onTextEdited: page.cfg_forecastPageUrl = text
                }
                QQC2.TextField {
                    Kirigami.FormData.label: "Alerts link:"
                    Layout.fillWidth: true
                    text: page.cfg_alertsPageUrl
                    onTextEdited: page.cfg_alertsPageUrl = text
                }
                QQC2.Button {
                    text: "Reset to this city's defaults"
                    icon.name: "edit-undo"
                    enabled: page.currentCity !== null
                    onClicked: page.choose(page.currentCity)
                }
            }
        }
    }
}
