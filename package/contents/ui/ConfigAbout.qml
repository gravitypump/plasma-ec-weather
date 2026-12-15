// Settings page: About & Updates. Shows the installed and latest versions, checks GitHub on demand, and can
// install the latest release with one click (download the .plasmoid, kpackagetool6 -u) and restart Plasma.
import QtQuick

import org.kde.plasma.plasmoid
import org.kde.plasma.plasma5support as P5Support

import "settings"
import "../code/updates.js" as Updates

ConfigPage {
    id: page

    property bool checking: false
    property string checkError: ""
    property string installState: ""
    property string installError: ""
    property string installCommand: ""
    property real nowMs: Date.now()

    function storeCheck(info) {
        var cfg = Plasmoid.configuration
        if (!info) {
            return   // a failed check isn't a check: the widget keeps retrying, and the page shows the error
        }
        cfg.latestVersion = cfg_latestVersion = info.version
        cfg.latestUrl = cfg_latestUrl = info.url
        cfg.latestNotes = cfg_latestNotes = info.notes
        cfg.latestAsset = cfg_latestAsset = info.asset
        cfg.lastUpdateCheck = cfg_lastUpdateCheck = new Date().toISOString()
        cfg.writeConfig()
        nowMs = Date.now()
    }

    function checkNow() {
        checking = true
        checkError = ""
        Updates.fetchLatest(function (info, err) {
            checking = false
            if (!info) {
                checkError = err
            }
            storeCheck(info)
        })
    }

    function installNow() {
        installCommand = Updates.installCommand(cfg_latestAsset)
        if (installCommand === "") {
            installState = "failed"
            installError = "This release has no package the widget can install."
            return
        }
        installError = ""
        installState = "installing"
        executable.connectSource(installCommand)
    }

    function restartPlasma() {
        executable.connectSource(Updates.RESTART_COMMAND)
    }

    P5Support.DataSource {
        id: executable
        engine: "executable"
        connectedSources: []
        onNewData: function (source, data) {
            disconnectSource(source)
            if (source !== page.installCommand) {
                return
            }
            if (data["exit code"] === 0) {
                page.installState = "installed"
            } else {
                var out = String(data.stderr || data.stdout || "").trim().split("\n")
                page.installError = out.length && out[out.length - 1] ? out[out.length - 1] + "." : "Exit code " + data["exit code"] + "."
                page.installState = "failed"
            }
        }
    }

    Timer {
        interval: 30000
        running: true
        repeat: true
        onTriggered: page.nowMs = Date.now()
    }

    // Check on open if the last check is over an hour old, so the page never shows stale news.
    Component.onCompleted: {
        var last = Date.parse(cfg_lastUpdateCheck || "")
        if (isNaN(last) || Date.now() - last > 3600 * 1000 || cfg_latestVersion === "") {
            checkNow()
        }
    }

    AboutView {
        installedVersion: Plasmoid.metaData.version
        // Author, licence and copyright come from metadata.json, as on Plasma's own About page.
        authorName: Plasmoid.metaData.authors.length > 0 && Plasmoid.metaData.authors[0].name
            ? Plasmoid.metaData.authors[0].name : "gravitypump"
        authorUrl: Plasmoid.metaData.authors.length > 0 && Plasmoid.metaData.authors[0].webAddress
            ? Plasmoid.metaData.authors[0].webAddress : "https://github.com/gravitypump"
        license: Plasmoid.metaData.license || "GPL-2.0-or-later"
        // metadata's Copyright also carries the data notice for Plasma's own About tab; this page shows that
        // notice in its Weather data row, so only the first line here.
        copyright: (Plasmoid.metaData.copyrightText || "\u00A9 2026 gravitypump").split("\n")[0]
        latestVersion: page.cfg_latestVersion
        latestNotes: page.cfg_latestNotes
        latestUrl: page.cfg_latestUrl
        hasPackage: Updates.isTrustedAsset(page.cfg_latestAsset)
        lastCheck: page.cfg_lastUpdateCheck
        nowMs: page.nowMs
        updateCheck: page.cfg_updateCheck
        checking: page.checking
        checkError: page.checkError
        installState: page.installState
        installError: page.installError
        onCheckNow: page.checkNow()
        onInstallNow: page.installNow()
        onRestartPlasma: page.restartPlasma()
        onUpdateCheckToggled: function (on) { page.cfg_updateCheck = on }
    }
}
