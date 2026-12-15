// Settings page: pick the Environment Canada city, how often to refresh, and (Advanced) the alert box and
// weather.gc.ca links, which are filled in automatically from the chosen city.
import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts

import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

import "../code/cities.js" as Cities
import "../code/cityconfig.js" as CityConfig

KCM.SimpleKCM {
    id: page

    // Every key in main.xml, plus the *Default values the dialog hands in, so none are reported missing.
    property string cfg_cityPageId
    property alias cfg_alertBbox: bboxField.text
    property alias cfg_forecastPageUrl: forecastField.text
    property alias cfg_alertsPageUrl: alertsField.text
    property alias cfg_refreshMinutes: refreshSpin.value
    property int cfg_fixtureMode
    property string cfg_cityPageIdDefault
    property string cfg_alertBboxDefault
    property string cfg_forecastPageUrlDefault
    property string cfg_alertsPageUrlDefault
    property int cfg_refreshMinutesDefault
    property int cfg_fixtureModeDefault

    readonly property var currentCity: CityConfig.byId(Cities.cities, cfg_cityPageId)
    readonly property var results: CityConfig.search(Cities.cities, searchField.text, 40)
    readonly property bool bboxValid: /^\s*-?\d+(\.\d+)?(\s*,\s*-?\d+(\.\d+)?){3}\s*$/.test(bboxField.text)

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

    Kirigami.FormLayout {
        id: form

        ColumnLayout {
            Kirigami.FormData.label: "City:"
            spacing: 0
            QQC2.Label {
                text: page.currentCity ? CityConfig.label(page.currentCity) : page.cfg_cityPageId
                font.bold: true
            }
            QQC2.Label {
                visible: text !== ""
                text: page.currentCity ? page.currentCity.region : "Not in the bundled city list"
                opacity: 0.7
                font: Kirigami.Theme.smallFont
            }
        }

        Kirigami.SearchField {
            id: searchField
            objectName: "citySearch"
            // Off: auto-accept fires while typing, which would pick the top result before the user chooses.
            autoAccept: false
            Kirigami.FormData.label: "Change city:"
            Layout.fillWidth: true
            Layout.minimumWidth: Kirigami.Units.gridUnit * 18
            placeholderText: "Search " + Cities.cities.length + " Environment Canada cities"
            onAccepted: if (page.results.length > 0) page.choose(page.results[0])
        }

        QQC2.Frame {
            visible: page.results.length > 0
            Layout.fillWidth: true
            padding: 1

            ListView {
                id: resultList
                objectName: "cityResults"
                // Sized from its rows: up to 7 visible, the rest scroll.
                width: parent.width
                implicitHeight: Math.min(count, 7) * (Kirigami.Units.gridUnit * 2.6)
                height: implicitHeight
                clip: true
                model: page.results
                boundsBehavior: Flickable.StopAtBounds
                QQC2.ScrollBar.vertical: QQC2.ScrollBar {}

                delegate: QQC2.ItemDelegate {
                    required property var modelData
                    width: ListView.view.width
                    height: Kirigami.Units.gridUnit * 2.6
                    highlighted: modelData.id === page.cfg_cityPageId
                    onClicked: page.choose(modelData)
                    contentItem: ColumnLayout {
                        spacing: 0
                        QQC2.Label {
                            Layout.fillWidth: true
                            text: CityConfig.label(modelData)
                            elide: Text.ElideRight
                        }
                        QQC2.Label {
                            Layout.fillWidth: true
                            text: modelData.region
                            elide: Text.ElideRight
                            opacity: 0.7
                            font: Kirigami.Theme.smallFont
                        }
                    }
                }
            }
        }

        QQC2.Label {
            visible: searchField.text.trim() !== "" && page.results.length === 0
            text: "No cities match \"" + searchField.text.trim() + "\""
            opacity: 0.7
        }

        Kirigami.Separator {
            Kirigami.FormData.isSection: true
            Kirigami.FormData.label: "Updates"
        }

        RowLayout {
            Kirigami.FormData.label: "Refresh every:"
            QQC2.SpinBox {
                id: refreshSpin
                from: 5
                to: 180
                stepSize: 5
            }
            QQC2.Label { text: "minutes" }
        }

        Kirigami.Separator {
            Kirigami.FormData.isSection: true
            Kirigami.FormData.label: "Advanced"
        }

        QQC2.Label {
            Layout.fillWidth: true
            Layout.maximumWidth: Kirigami.Units.gridUnit * 26
            wrapMode: Text.Wrap
            opacity: 0.7
            font: Kirigami.Theme.smallFont
            text: "Filled in when you pick a city. Change them only if alerts from a neighbouring region show up, or you want different links."
        }

        QQC2.TextField {
            id: bboxField
            Kirigami.FormData.label: "Alert area:"
            Layout.fillWidth: true
            placeholderText: "west,south,east,north"
        }

        Kirigami.InlineMessage {
            Layout.fillWidth: true
            visible: !page.bboxValid
            type: Kirigami.MessageType.Warning
            text: "Use four numbers: west longitude, south latitude, east longitude, north latitude, e.g. -79.40,43.64,-79.37,43.67"
        }

        QQC2.TextField {
            id: forecastField
            Kirigami.FormData.label: "Forecast link:"
            Layout.fillWidth: true
        }

        QQC2.TextField {
            id: alertsField
            Kirigami.FormData.label: "Alerts link:"
            Layout.fillWidth: true
        }

        QQC2.Button {
            text: "Reset to this city's defaults"
            icon.name: "edit-undo"
            enabled: page.currentCity !== null
            onClicked: page.choose(page.currentCity)
        }
    }
}
