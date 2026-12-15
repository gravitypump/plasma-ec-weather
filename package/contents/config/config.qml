import QtQuick

import org.kde.plasma.configuration

// About & Updates is always first, so it's what the settings dialog opens on (Plasma opens the first page),
// including from the widget's "Update available" link.
ConfigModel {
    ConfigCategory {
        name: "About & Updates"
        icon: "update-none"
        source: "ConfigAbout.qml"
    }
    ConfigCategory {
        name: "Location"
        icon: "mark-location"
        source: "ConfigLocation.qml"
    }
    ConfigCategory {
        name: "Size"
        icon: "transform-scale"
        source: "ConfigSize.qml"
    }
    ConfigCategory {
        name: "Display"
        icon: "preferences-desktop-display"
        source: "ConfigDisplay.qml"
    }
}
