import QtQuick

import org.kde.plasma.configuration
import org.kde.plasma.plasmoid

// Plasma's settings dialog always opens on the first page. When the widget's "Update available" link set
// openAboutNext, About & Updates goes first for that one opening; the flag is cleared straight away (this
// runs before the dialog creates its pages).
ConfigModel {
    id: model
    property bool aboutFirst: false

    Component.onCompleted: {
        aboutFirst = Plasmoid.configuration.openAboutNext === true
        if (aboutFirst) {
            Plasmoid.configuration.openAboutNext = false
            Plasmoid.configuration.writeConfig()
        }
    }

    ConfigCategory {
        name: model.aboutFirst ? "About & Updates" : "Location"
        icon: model.aboutFirst ? "update-none" : "mark-location"
        source: model.aboutFirst ? "ConfigAbout.qml" : "ConfigLocation.qml"
    }
    ConfigCategory {
        name: model.aboutFirst ? "Location" : "About & Updates"
        icon: model.aboutFirst ? "mark-location" : "update-none"
        source: model.aboutFirst ? "ConfigLocation.qml" : "ConfigAbout.qml"
    }
}
