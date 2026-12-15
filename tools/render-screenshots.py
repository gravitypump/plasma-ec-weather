#!/usr/bin/env python3
"""Render the README screenshots offscreen.

Draws WeatherView.qml (the whole card, no Plasma imports) with the fixture data in a few states, at the
Plasma scale the widget was designed for, and puts each on a plain dark background. Also renders the
settings pages (Location with a search typed in, Size, Display, and About & Updates showing an available
update) in the current Plasma colour scheme.

Usage:  python3 tools/render-screenshots.py [--size 700x560] [--out screenshots]
Needs:  PyQt6 (system Qt 6 with Breeze icons), Pillow.
"""
import argparse
import os
import sys
import tempfile

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
os.environ.setdefault("QT_SCALE_FACTOR", "1.25")
os.environ.setdefault("QT_QPA_PLATFORMTHEME", "kde")
os.environ.setdefault("QT_QUICK_CONTROLS_STYLE", "org.kde.desktop")
os.environ["QML_DISABLE_DISK_CACHE"] = "1"

from PyQt6.QtCore import QTimer, QUrl  # noqa: E402
from PyQt6.QtGui import QColor, QGuiApplication, QIcon  # noqa: E402
from PyQt6.QtQuick import QQuickView  # noqa: E402
from PIL import Image  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENTS = os.path.join(ROOT, "package", "contents")

# name -> (mode, description, size override or None)
SHOTS = [
    ("card", "sample", "Sample data with a test snowfall warning", None),
    ("real-data", "real", "Real EC data from the fixture, no alerts", None),
    ("day-detail", "detail1", "Day sheet open", None),
    ("alerts", "alerts", "Alert sheet open", None),
    ("cold", "cold", "Cold day with wind chill", None),
    ("card-fr", "fr", "French card, 24-hour clock", None),
    ("card-compact", "compact", "Size 0.6x: compact layout, no hourly strip", (420, 336)),
    ("card-extras", "extras", "UV, wind chill, air quality and normals on", None),
]

# Settings pages: name -> (width, height, QML body, text to type in the city search or None)
SETTINGS = [
    ("settings-location", 720, 760, r"""
    Ui.ConfigLocation {
        anchors.fill: parent
        cfg_cityPageId: "on-143"; cfg_cityPageIdDefault: "on-143"
        cfg_alertBbox: "-79.40,43.64,-79.37,43.67"; cfg_alertBboxDefault: "-79.40,43.64,-79.37,43.67"
        cfg_forecastPageUrl: "https://weather.gc.ca/en/location/index.html?coords=43.655,-79.383"
        cfg_forecastPageUrlDefault: "https://weather.gc.ca/en/location/index.html?coords=43.655,-79.383"
        cfg_alertsPageUrl: "https://weather.gc.ca/warnings/report_e.html?ON61"
        cfg_alertsPageUrlDefault: "https://weather.gc.ca/warnings/report_e.html?ON61"
        cfg_refreshMinutes: 15
    }""", "lon"),
    ("settings-size", 720, 760, r"""
    Ui.ConfigSize {
        anchors.fill: parent
        cfg_widgetScale: 0.8; cfg_widgetScaleDefault: 1.0
    }""", None),
    ("settings-display", 720, 820, r"""
    Ui.ConfigDisplay {
        anchors.fill: parent
        cfg_use24Hour: true; cfg_use24HourDefault: false
        cfg_language: "en"; cfg_languageDefault: "en"
        cfg_uvMode: 0; cfg_uvModeDefault: 0
        cfg_windChillMode: 0; cfg_windChillModeDefault: 0
        cfg_showAqhi: true; cfg_showAqhiDefault: false
        cfg_showNormals: true; cfg_showNormalsDefault: false
        cfg_showSunCountdown: false; cfg_showSunCountdownDefault: false
        cfg_brightText: false; cfg_brightTextDefault: false
        cfg_clickOpensBrowser: true; cfg_clickOpensBrowserDefault: true
    }""", None),
    ("settings-about", 720, 760, r"""
    Flickable {
        anchors.fill: parent
        contentHeight: about.implicitHeight + 40
        Settings.AboutView {
            id: about
            x: 20; y: 20; width: parent.width - 40
            installedVersion: "2.01"
            latestVersion: "2.10"
            latestNotes: "\u2022 Sample release notes for the screenshot\n\u2022 Shown here when a newer version is published"
            latestUrl: "https://github.com/gravitypump/plasma-gp-weather/releases"
            hasPackage: true
            lastCheck: new Date().toISOString()
        }
    }""", None),
]

SETTINGS_HARNESS = r"""
import QtQuick
import org.kde.kirigami as Kirigami
import "%(ui)s" as Ui
import "%(ui)s/settings" as Settings

Rectangle {
    width: %(w)d; height: %(h)d
    color: Kirigami.Theme.backgroundColor
    %(body)s
}
"""

HARNESS = r"""
import QtQuick
import "%(ui)s/components"
import "%(fx)s/sampleModel.js" as Sample
import "%(code)s/ecparse.js" as EcParse
import "%(fx)s/citypageToronto.js" as CityFixture
import "%(fx)s/alertsTorontoEmpty.js" as AlertsEmpty
import "%(fx)s/alertsTorontoSample.js" as AlertsSample

Item {
    id: h
    width: %(w)d; height: %(h)d
    property string mode: "%(mode)s"
    function clone(o) { return JSON.parse(JSON.stringify(o)) }
    function model() {
        if (mode === "real")
            return EcParse.buildModel(CityFixture.data, AlertsEmpty.data,
                Date.parse(CityFixture.data.properties.lastUpdated), { forecast: "", alerts: "" })
        if (mode === "fr")
            return EcParse.buildModel(CityFixture.data, AlertsSample.data,
                Date.parse(CityFixture.data.properties.lastUpdated), { forecast: "", alerts: "" }, { lang: "fr" })
        // "extras" uses the sample model, which carries UV, wind chill, normals and air quality.
        var m = clone(Sample.data)
        if (mode === "cold") {
            m.alerts = []
            m.current.tempC = -17.6; m.current.feelsLikeC = -27; m.current.feelsLikeKind = "wind chill"
            m.current.gustKmh = 45; m.current.windKmh = 30; m.current.windDir = "NW"
            m.current.pressureTrend = "falling"; m.current.condition = "Light Snow"
            m.current.iconName = "weather-snow"
            for (var i = 0; i < m.hourly.length; i++) { m.hourly[i].tempC = -14 - i %% 7; m.hourly[i].condition = "Flurries" }
        }
        return m
    }
    WeatherView {
        id: v
        anchors.fill: parent
        wx: h.model()
        wxError: ""
        stale: false
        loading: false
        // Pin the clock to 12 minutes after the data was issued, so the footer reads "updated 12 min ago" rather
        // than the fixture's real age; and to January, so Auto shows wind chill and not UV.
        nowMs: wx && wx.updated ? Date.parse(wx.updated) + 12 * 60000 : Date.now()
        month: 0
        use24Hour: h.mode === "fr"
        lang: h.mode === "fr" ? "fr" : "en"
        uvMode: h.mode === "extras" ? 1 : 0
        windChillMode: h.mode === "extras" ? 1 : 0
        showAqhi: h.mode === "extras"
        showNormals: h.mode === "extras"
        showSunCountdown: h.mode === "extras"
    }
    Component.onCompleted: {
        if (mode.indexOf("detail") === 0) v.showDay(Number(mode.substr(6)))
        if (mode === "alerts") v.showAlerts()
    }
}
"""


def file_url(path):
    return QUrl.fromLocalFile(path).toString()


def background(w, h):
    """Plain dark blue-grey vertical gradient."""
    top, bottom = (40, 48, 66), (14, 18, 28)
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--size", default="700x560", help="card size in logical px, WxH")
    ap.add_argument("--out", default=os.path.join(ROOT, "screenshots"))
    args = ap.parse_args()
    w, h = (int(v) for v in args.size.lower().split("x"))
    os.makedirs(args.out, exist_ok=True)

    app = QGuiApplication(sys.argv[:1])
    QIcon.setThemeName("breeze-dark")
    tmp = tempfile.mkdtemp(prefix="gpweather-render-")
    views = []
    failed = []

    urls = {
        "ui": file_url(os.path.join(CONTENTS, "ui")),
        "fx": file_url(os.path.join(CONTENTS, "fixtures")),
        "code": file_url(os.path.join(CONTENTS, "code")),
    }
    jobs = [(name, HARNESS % dict(urls, w=(sz or (w, h))[0], h=(sz or (w, h))[1], mode=mode), None)
            for name, mode, _, sz in SHOTS]
    jobs += [(name, SETTINGS_HARNESS % dict(urls, w=sw, h=sh, body=body), search)
             for name, sw, sh, body, search in SETTINGS]

    def run(i=0):
        if i >= len(jobs):
            app.quit()
            return
        name, text, search = jobs[i]
        qml = os.path.join(tmp, "Harness_%s.qml" % name)
        with open(qml, "w") as f:
            f.write(text)
        v = QQuickView()
        v.setColor(QColor(0, 0, 0, 0))
        v.setSource(QUrl.fromLocalFile(qml))
        for e in v.errors():
            print("QML error:", e.toString(), file=sys.stderr)
            failed.append(name)
        v.show()
        views.append(v)
        if search:
            from PyQt6.QtCore import QObject
            field = v.rootObject().findChild(QObject, "citySearch")
            if field is not None:
                field.setProperty("text", search)

        def grab():
            raw = os.path.join(tmp, name + ".png")
            v.grabWindow().save(raw)
            v.close()
            card = Image.open(raw).convert("RGBA")
            m = 28
            base = background(card.width + 2 * m, card.height + 2 * m).convert("RGBA")
            base.alpha_composite(card, (m, m))
            out = os.path.join(args.out, name + ".png")
            base.convert("RGB").save(out, optimize=True)
            print(out)
            run(i + 1)

        QTimer.singleShot(800, grab)

    run()
    app.exec()
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
