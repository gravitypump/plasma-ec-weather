// Base for the settings pages. Plasma's dialog hands every page a cfg_<key> (and cfg_<key>Default) for every
// key in main.xml and saves back the ones the page has, so all of them are declared once here.
import QtQuick

import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    property string cfg_cityPageId
    property string cfg_alertBbox
    property string cfg_alertsPageUrl
    property string cfg_forecastPageUrl
    property int cfg_refreshMinutes
    property int cfg_fixtureMode
    property bool cfg_updateCheck
    property string cfg_latestVersion
    property string cfg_latestUrl
    property string cfg_latestNotes
    property string cfg_latestAsset
    property string cfg_lastUpdateCheck
    property bool cfg_openAboutNext: false

    property string cfg_cityPageIdDefault
    property string cfg_alertBboxDefault
    property string cfg_alertsPageUrlDefault
    property string cfg_forecastPageUrlDefault
    property int cfg_refreshMinutesDefault
    property int cfg_fixtureModeDefault
    property bool cfg_updateCheckDefault
    property string cfg_latestVersionDefault
    property string cfg_latestUrlDefault
    property string cfg_latestNotesDefault
    property string cfg_latestAssetDefault
    property string cfg_lastUpdateCheckDefault
    property bool cfg_openAboutNextDefault
}
