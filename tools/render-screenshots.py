#!/usr/bin/env python3
"""Render the README screenshots offscreen.

Draws WeatherView.qml (the whole card, no Plasma imports) with the fixture data in a few states, at the
Plasma scale the widget was designed for, and puts each on a plain dark background.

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
os.environ["QML_DISABLE_DISK_CACHE"] = "1"

from PyQt6.QtCore import QTimer, QUrl  # noqa: E402
from PyQt6.QtGui import QColor, QGuiApplication, QIcon  # noqa: E402
from PyQt6.QtQuick import QQuickView  # noqa: E402
from PIL import Image  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENTS = os.path.join(ROOT, "package", "contents")

# name -> (mode, description)
SHOTS = [
    ("card", "sample", "Sample data with a test snowfall warning"),
    ("real-data", "real", "Real EC data from the fixture, no alerts"),
    ("day-detail", "detail1", "Day sheet open"),
    ("alerts", "alerts", "Alert sheet open"),
    ("cold", "cold", "Cold day with wind chill"),
]

HARNESS = r"""
import QtQuick
import "%(ui)s/components"
import "%(fx)s/sampleModel.js" as Sample
import "%(code)s/ecparse.js" as EcParse
import "%(fx)s/citypageToronto.js" as CityFixture
import "%(fx)s/alertsTorontoEmpty.js" as AlertsEmpty

Item {
    id: h
    width: %(w)d; height: %(h)d
    property string mode: "%(mode)s"
    function clone(o) { return JSON.parse(JSON.stringify(o)) }
    function model() {
        if (mode === "real")
            return EcParse.buildModel(CityFixture.data, AlertsEmpty.data,
                Date.parse(CityFixture.data.properties.lastUpdated), { forecast: "", alerts: "" })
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
    tmp = tempfile.mkdtemp(prefix="ecweather-render-")
    views = []
    failed = []

    def run(i=0):
        if i >= len(SHOTS):
            app.quit()
            return
        name, mode, _ = SHOTS[i]
        qml = os.path.join(tmp, "Harness_%s.qml" % name)
        with open(qml, "w") as f:
            f.write(HARNESS % {
                "ui": file_url(os.path.join(CONTENTS, "ui")),
                "fx": file_url(os.path.join(CONTENTS, "fixtures")),
                "code": file_url(os.path.join(CONTENTS, "code")),
                "w": w, "h": h, "mode": mode,
            })
        v = QQuickView()
        v.setColor(QColor(0, 0, 0, 0))
        v.setSource(QUrl.fromLocalFile(qml))
        for e in v.errors():
            print("QML error:", e.toString(), file=sys.stderr)
            failed.append(name)
        v.show()
        views.append(v)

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
