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
    property real cfg_widgetScale
    property bool cfg_use24Hour
    property string cfg_language
    property int cfg_uvMode
    property int cfg_windChillMode
    property bool cfg_showAqhi
    property bool cfg_showNormals
    property bool cfg_showSunCountdown
    property bool cfg_brightText
    property bool cfg_clickOpensBrowser
    property int cfg_fixtureMode
    property bool cfg_updateCheck
    property string cfg_latestVersion
    property string cfg_latestUrl
    property string cfg_latestNotes
    property string cfg_latestAsset
    property string cfg_lastUpdateCheck

    property string cfg_cityPageIdDefault
    property string cfg_alertBboxDefault
    property string cfg_alertsPageUrlDefault
    property string cfg_forecastPageUrlDefault
    property int cfg_refreshMinutesDefault
    property real cfg_widgetScaleDefault
    property bool cfg_use24HourDefault
    property string cfg_languageDefault
    property int cfg_uvModeDefault
    property int cfg_windChillModeDefault
    property bool cfg_showAqhiDefault
    property bool cfg_showNormalsDefault
    property bool cfg_showSunCountdownDefault
    property bool cfg_brightTextDefault
    property bool cfg_clickOpensBrowserDefault
    property int cfg_fixtureModeDefault
    property bool cfg_updateCheckDefault
    property string cfg_latestVersionDefault
    property string cfg_latestUrlDefault
    property string cfg_latestNotesDefault
    property string cfg_latestAssetDefault
    property string cfg_lastUpdateCheckDefault
}
