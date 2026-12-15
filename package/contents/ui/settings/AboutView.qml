// About & Updates page content. No Plasma imports (ConfigAbout.qml feeds it), so it can also be rendered
// offscreen for screenshots.
import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts

import org.kde.kirigami as Kirigami

import "../../code/updates.js" as Updates

ColumnLayout {
    id: view

    property string installedVersion: ""
    property string authorName: "gravitypump"
    property string authorUrl: "https://github.com/gravitypump"
    property string license: "GPL-2.0-or-later"
    property string copyright: "\u00A9 2026 gravitypump"
    property string latestVersion: ""
    property string latestNotes: ""
    property string latestUrl: ""
    property bool hasPackage: false        // the release has an installable .plasmoid
    property string lastCheck: ""          // ISO time of the last check
    property real nowMs: Date.now()
    property bool updateCheck: true
    property bool checking: false
    property string checkError: ""
    property string installState: ""       // "" | "installing" | "installed" | "failed"
    property string installError: ""

    signal checkNow()
    signal installNow()
    signal restartPlasma()
    signal updateCheckToggled(bool on)

    readonly property bool updateAvailable: Updates.isNewer(latestVersion, installedVersion)
    readonly property string status: installState !== "" ? installState
        : checking ? "checking"
        : updateAvailable ? "available"
        : checkError !== "" ? "error"
        : latestVersion !== "" ? "current"
        : "unknown"
    property bool showManual: status === "failed"

    spacing: Kirigami.Units.largeSpacing * 1.5

    function copy(text) {
        clip.text = text
        clip.selectAll()
        clip.copy()
    }

    TextEdit { id: clip; visible: false }

    // ---------------------------------------------------------------- header
    RowLayout {
        Layout.fillWidth: true
        spacing: Kirigami.Units.largeSpacing * 1.5

        Kirigami.Icon {
            source: "weather-few-clouds"
            Layout.preferredWidth: Kirigami.Units.iconSizes.huge
            Layout.preferredHeight: Kirigami.Units.iconSizes.huge
        }
        ColumnLayout {
            spacing: Kirigami.Units.smallSpacing
            Layout.fillWidth: true
            Kirigami.Heading {
                text: "GP Weather"
                level: 1
            }
            QQC2.Label {
                Layout.fillWidth: true
                text: "Canadian weather for your Plasma desktop"
                wrapMode: Text.Wrap
                opacity: 0.75
            }
            RowLayout {
                Layout.topMargin: Kirigami.Units.smallSpacing
                spacing: Kirigami.Units.largeSpacing

            Rectangle {
                implicitWidth: versionLabel.implicitWidth + Kirigami.Units.largeSpacing * 2
                implicitHeight: versionLabel.implicitHeight + Kirigami.Units.smallSpacing * 2
                radius: height / 2
                color: Qt.alpha(Kirigami.Theme.highlightColor, 0.18)
                border.color: Qt.alpha(Kirigami.Theme.highlightColor, 0.45)
                QQC2.Label {
                    id: versionLabel
                    anchors.centerIn: parent
                    text: "Version " + (view.installedVersion || "?")
                    font.weight: Font.DemiBold
                }
            }

            // Byline: "by <avatar> gravitypump", opens the author's GitHub profile
            QQC2.Label {
                text: "by"
                opacity: 0.6
            }
            AuthorLink {}
            }
        }
    }

    // ---------------------------------------------------------------- update status card
    Rectangle {
        id: card
        Layout.fillWidth: true
        implicitHeight: cardBody.implicitHeight + Kirigami.Units.largeSpacing * 3
        radius: Kirigami.Units.cornerRadius * 2
        readonly property color tone: view.status === "available" || view.status === "installed" ? Kirigami.Theme.highlightColor
            : view.status === "failed" || view.status === "error" ? Kirigami.Theme.negativeTextColor
            : view.status === "current" ? Kirigami.Theme.positiveTextColor
            : Kirigami.Theme.disabledTextColor
        color: Qt.alpha(tone, 0.08)
        border.color: Qt.alpha(tone, 0.35)

        ColumnLayout {
            id: cardBody
            anchors.fill: parent
            anchors.margins: Kirigami.Units.largeSpacing * 1.5
            spacing: Kirigami.Units.largeSpacing

            RowLayout {
                Layout.fillWidth: true
                spacing: Kirigami.Units.largeSpacing

                Item {
                    Layout.preferredWidth: Kirigami.Units.iconSizes.medium
                    Layout.preferredHeight: Kirigami.Units.iconSizes.medium
                    Layout.alignment: Qt.AlignTop
                    QQC2.BusyIndicator {
                        anchors.fill: parent
                        running: visible
                        visible: view.status === "checking" || view.status === "installing"
                    }
                    Kirigami.Icon {
                        anchors.fill: parent
                        visible: !(view.status === "checking" || view.status === "installing")
                        source: view.status === "available" ? "update-high"
                            : view.status === "installed" ? "system-reboot"
                            : view.status === "current" ? "checkmark"
                            : view.status === "failed" || view.status === "error" ? "dialog-warning"
                            : "update-none"
                        color: card.tone
                        isMask: view.status === "current"
                    }
                }

                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: Kirigami.Units.smallSpacing / 2
                    Kirigami.Heading {
                        Layout.fillWidth: true
                        level: 3
                        wrapMode: Text.Wrap
                        text: view.status === "checking" ? "Checking GitHub for updates…"
                            : view.status === "available" ? "Version " + view.latestVersion + " is available"
                            : view.status === "installing" ? "Installing version " + view.latestVersion + "…"
                            : view.status === "installed" ? "Version " + view.latestVersion + " is installed"
                            : view.status === "failed" ? "The update didn't install"
                            : view.status === "error" ? "Couldn't check for updates"
                            : view.status === "current" ? "You're up to date"
                            : "Not checked yet"
                    }
                    QQC2.Label {
                        Layout.fillWidth: true
                        wrapMode: Text.Wrap
                        opacity: 0.75
                        text: view.status === "available" ? "You have version " + view.installedVersion + "."
                            : view.status === "installing" ? "Downloading from GitHub and upgrading the widget."
                            : view.status === "installed" ? "Restart Plasma to start using it. Your settings are kept."
                            : view.status === "failed" ? (view.installError || "Something went wrong.") + " You can update by hand instead (see below)."
                            : view.status === "error" ? view.checkError + "."
                            : view.status === "current" ? "Version " + view.installedVersion + " is the latest. Checked " + Updates.ago(view.lastCheck, view.nowMs) + "."
                            : view.status === "checking" ? "Looking at " + Updates.REPO + "."
                            : "Press Check now to look for a newer version."
                    }
                }
            }

            // What's new
            ColumnLayout {
                visible: view.status === "available" && view.latestNotes !== ""
                Layout.fillWidth: true
                spacing: Kirigami.Units.smallSpacing
                QQC2.Label {
                    text: "What's new"
                    font.weight: Font.DemiBold
                }
                QQC2.Label {
                    Layout.fillWidth: true
                    Layout.maximumHeight: Kirigami.Units.gridUnit * 9
                    clip: true
                    text: view.latestNotes
                    wrapMode: Text.Wrap
                    elide: Text.ElideRight
                    opacity: 0.85
                }
            }

            Flow {
                Layout.fillWidth: true
                spacing: Kirigami.Units.smallSpacing
                QQC2.Button {
                    visible: (view.status === "available" || view.status === "failed") && view.hasPackage
                    text: view.status === "failed" ? "Try again" : "Update now"
                    icon.name: "download"
                    highlighted: true
                    onClicked: view.installNow()
                }
                QQC2.Button {
                    visible: view.status === "installed"
                    text: "Restart Plasma now"
                    icon.name: "system-reboot"
                    highlighted: true
                    onClicked: view.restartPlasma()
                }
                QQC2.Button {
                    visible: (view.status === "available" || view.status === "failed") && view.latestUrl !== ""
                    text: "Release notes on GitHub"
                    icon.name: "internet-web-browser"
                    onClicked: Qt.openUrlExternally(view.latestUrl)
                }
                QQC2.Button {
                    visible: view.status === "current" || view.status === "error" || view.status === "unknown"
                    text: "Check now"
                    icon.name: "view-refresh"
                    onClicked: view.checkNow()
                }
            }
            QQC2.Label {
                visible: view.status === "installed"
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                opacity: 0.6
                font: Kirigami.Theme.smallFont
                text: "Restarting Plasma briefly reloads the panel and desktop. Logging out and back in works too."
            }
        }
    }

    QQC2.Switch {
        Layout.fillWidth: true
        checked: view.updateCheck
        text: "Check GitHub for updates and show “Update available” on the widget"
        onToggled: view.updateCheckToggled(checked)
    }

    // ---------------------------------------------------------------- manual update
    ColumnLayout {
        Layout.fillWidth: true
        spacing: Kirigami.Units.smallSpacing

        QQC2.ToolButton {
            text: "Update by hand"
            icon.name: view.showManual ? "arrow-down" : "arrow-right"
            onClicked: view.showManual = !view.showManual
        }

        ColumnLayout {
            visible: view.showManual
            Layout.fillWidth: true
            Layout.leftMargin: Kirigami.Units.gridUnit
            spacing: Kirigami.Units.largeSpacing

            QQC2.Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                text: "1. Download the .plasmoid file from the latest release."
            }
            QQC2.Button {
                text: "Open the releases page"
                icon.name: "internet-web-browser"
                onClicked: Qt.openUrlExternally(Updates.RELEASES_URL)
            }
            QQC2.Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                text: "2. Install it with Add or Manage Widgets… → Get New… → Install Widget From Local File…, or from a terminal:"
            }
            CommandRow {
                command: "kpackagetool6 -t Plasma/Applet -u ~/Downloads/plasma-gp-weather.plasmoid"
            }
            QQC2.Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                text: "Installed from a git clone? Update it in place instead:"
            }
            CommandRow {
                command: "git pull && kpackagetool6 -t Plasma/Applet -u package"
            }
            QQC2.Label {
                Layout.fillWidth: true
                wrapMode: Text.Wrap
                text: "3. Restart Plasma, or log out and back in."
            }
        }
    }

    Kirigami.Separator { Layout.fillWidth: true }

    // ---------------------------------------------------------------- details (what Plasma's own About page shows)
    Kirigami.Heading {
        level: 4
        text: "Details"
    }

    GridLayout {
        Layout.fillWidth: true
        columns: 2
        columnSpacing: Kirigami.Units.largeSpacing * 2
        rowSpacing: Kirigami.Units.smallSpacing * 1.5

        DetailLabel { text: "Author" }
        AuthorLink {}

        DetailLabel { text: "Website" }
        Kirigami.UrlButton {
            url: Updates.REPO_URL
            text: Updates.REPO_URL.replace("https://", "")
        }

        DetailLabel { text: "Get help" }
        Kirigami.UrlButton {
            url: Updates.ISSUES_URL
            text: "Report a problem"
        }

        DetailLabel { text: "Releases" }
        Kirigami.UrlButton {
            url: Updates.RELEASES_URL
            text: "All versions and release notes"
        }

        DetailLabel { text: "Licence" }
        RowLayout {
            spacing: Kirigami.Units.largeSpacing
            QQC2.Label {
                text: view.license === "GPL-2.0+" || view.license === "GPL-2.0-or-later"
                    ? "GNU GPL v2 or later" : view.license
            }
            Kirigami.UrlButton {
                url: Updates.REPO_URL + "/blob/main/LICENSE"
                text: "Read licence"
            }
        }

        DetailLabel { text: "Copyright" }
        QQC2.Label { text: view.copyright }

        DetailLabel {
            text: "Weather data"
            Layout.alignment: Qt.AlignRight | Qt.AlignTop
        }
        QQC2.Label {
            Layout.fillWidth: true
            wrapMode: Text.Wrap
            textFormat: Text.StyledText
            linkColor: Kirigami.Theme.linkColor
            text: "Data Source: Environment and Climate Change Canada, under the "
                + "<a href=\"https://eccc-msc.github.io/open-data/licence/readme_en\">ECCC Data Servers End-use Licence</a>. "
                + "Not affiliated with or endorsed by the Government of Canada."
            onLinkActivated: function (link) { Qt.openUrlExternally(link) }
            HoverHandler { cursorShape: parent.hoveredLink ? Qt.PointingHandCursor : Qt.ArrowCursor }
        }
    }

    component DetailLabel: QQC2.Label {
        Layout.alignment: Qt.AlignRight | Qt.AlignVCenter
        opacity: 0.6
    }

    // Small initials avatar plus the author's name, linking to their GitHub profile.
    component AuthorLink: RowLayout {
        spacing: Kirigami.Units.smallSpacing
        // Initials circle (drawn here so there's no extra library dependency)
        Rectangle {
            Layout.preferredWidth: Kirigami.Units.iconSizes.smallMedium
            Layout.preferredHeight: Kirigami.Units.iconSizes.smallMedium
            radius: width / 2
            color: Qt.alpha(Kirigami.Theme.highlightColor, 0.85)
            QQC2.Label {
                anchors.centerIn: parent
                text: view.authorName.charAt(0).toUpperCase()
                color: Kirigami.Theme.highlightedTextColor
                font.weight: Font.Bold
                font.pixelSize: parent.height * 0.55
            }
            MouseArea {
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: Qt.openUrlExternally(view.authorUrl)
            }
        }
        Kirigami.UrlButton {
            url: view.authorUrl
            text: view.authorName
        }
    }

    component CommandRow: RowLayout {
        id: cmdRow
        property string command
        Layout.fillWidth: true
        spacing: Kirigami.Units.smallSpacing
        QQC2.TextField {
            Layout.fillWidth: true
            readOnly: true
            text: cmdRow.command
            font.family: "monospace"
            selectByMouse: true
        }
        QQC2.Button {
            id: copyButton
            property bool copied: false
            icon.name: copied ? "checkmark" : "edit-copy"
            text: copied ? "Copied" : "Copy"
            onClicked: { view.copy(cmdRow.command); copied = true; copiedTimer.restart() }
            Timer { id: copiedTimer; interval: 1500; onTriggered: copyButton.copied = false }
        }
    }
}
