// Next-24 h strip: smooth temperature curve with labels every 3 h, POP bars
// along the bottom (rain blue / snow ice), and hour labels. Midnight is shown
// as the weekday name with a faint divider.
import QtQuick
import QtQuick.Shapes

Item {
    id: strip
    property var st
    property var hours: []

    readonly property int n: hours ? hours.length : 0
    readonly property real padX: st.px(16)
    readonly property real step: n > 1 ? (width - 2 * padX) / (n - 1) : 0

    readonly property real tempFont: st.fpx(17, 14)
    readonly property real smallFont: st.fpx(14, 13)
    readonly property real timeH: smallFont + st.px(6)
    readonly property real popLabelH: smallFont + st.px(3)
    readonly property real barMax: Math.max(st.px(14), Math.min(st.px(30), height * 0.22))
    // bottom-up: time labels, POP labels, baseline, bars, curve
    readonly property real baseY: height - timeH - popLabelH - st.px(2)
    readonly property real curveTop: Math.round(tempFont * 1.35) + st.px(4)
    readonly property real curveBottom: Math.max(curveTop + st.px(16), baseY - barMax - st.px(6))

    readonly property var range: {
        var lo = 1e9, hi = -1e9
        for (var i = 0; i < n; i++) {
            var t = hours[i].tempC
            if (!st.isNum(t)) continue
            lo = Math.min(lo, t); hi = Math.max(hi, t)
        }
        if (lo > hi) { lo = 0; hi = 1 }
        if (hi - lo < 4) { var mid = (hi + lo) / 2; lo = mid - 2; hi = mid + 2 }
        return { lo: lo, hi: hi }
    }

    // Label every 3 h, phased so that midnight lands on a label.
    readonly property int phase: {
        for (var i = 0; i < n; i++) {
            var d = new Date(hours[i].time)
            if (d.getHours() === 0) return i % 3
        }
        return 0
    }
    function isTick(i) { return ((i - phase) % 3 + 3) % 3 === 0 }
    function isMidnight(i) { return new Date(hours[i].time).getHours() === 0 }
    function xAt(i) { return padX + i * step }
    function yAt(t) {
        if (!st.isNum(t)) return curveBottom
        return curveBottom - (t - range.lo) / (range.hi - range.lo) * (curveBottom - curveTop)
    }
    function isSnow(h) {
        return /snow|flurr|ice pellet/i.test(h.condition || "") && !/rain/i.test(h.condition || "")
    }

    // Catmull-Rom spline through the hourly points, as an SVG path.
    function curvePath(closed) {
        if (n < 2) return ""
        var p = []
        for (var i = 0; i < n; i++) p.push({ x: xAt(i), y: yAt(hours[i].tempC) })
        var d = "M " + p[0].x.toFixed(1) + " " + p[0].y.toFixed(1)
        for (var j = 0; j < n - 1; j++) {
            var p0 = p[Math.max(0, j - 1)], p1 = p[j], p2 = p[j + 1], p3 = p[Math.min(n - 1, j + 2)]
            var c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6
            var c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6
            d += " C " + c1x.toFixed(1) + " " + c1y.toFixed(1) + " " + c2x.toFixed(1) + " " + c2y.toFixed(1)
                + " " + p2.x.toFixed(1) + " " + p2.y.toFixed(1)
        }
        if (closed) {
            var bottom = curveBottom + st.px(14)
            d += " L " + p[n - 1].x.toFixed(1) + " " + bottom.toFixed(1)
                + " L " + p[0].x.toFixed(1) + " " + bottom.toFixed(1) + " Z"
        }
        return d
    }

    // Midnight divider
    Repeater {
        model: strip.n
        delegate: Rectangle {
            required property int index
            visible: strip.isMidnight(index)
            x: strip.xAt(index) - strip.step / 2
            y: strip.st.px(2)
            width: 1
            height: strip.height - strip.st.px(4)
            color: Qt.rgba(1, 1, 1, 0.09)
        }
    }

    // Area under the curve
    Shape {
        anchors.fill: parent
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: -1
            fillGradient: LinearGradient {
                x1: 0; y1: strip.curveTop
                x2: 0; y2: strip.curveBottom + strip.st.px(14)
                GradientStop { position: 0.0; color: Qt.rgba(0.95, 0.88, 0.80, 0.16) }
                GradientStop { position: 1.0; color: Qt.rgba(0.95, 0.88, 0.80, 0.0) }
            }
            PathSvg { path: strip.curvePath(true) }
        }
    }

    // Curve line
    Shape {
        anchors.fill: parent
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: Qt.rgba(0.95, 0.90, 0.84, 0.85)
            strokeWidth: Math.max(1.5, strip.st.px(2.2))
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            joinStyle: ShapePath.RoundJoin
            PathSvg { path: strip.curvePath(false) }
        }
    }

    // POP bars, every hour
    Repeater {
        model: strip.n
        delegate: Rectangle {
            required property int index
            readonly property var h: strip.hours[index]
            readonly property real pop: strip.st.isNum(h.pop) ? h.pop : 0
            visible: pop > 0
            width: Math.max(3, strip.step * 0.58)
            height: Math.max(2, strip.barMax * pop / 100)
            x: strip.xAt(index) - width / 2
            y: strip.baseY - height
            radius: Math.min(width / 2, strip.st.px(3))
            color: strip.st.withAlpha(strip.isSnow(h) ? strip.st.snow : strip.st.rain, 0.30 + 0.45 * pop / 100)
        }
    }

    // Baseline
    Rectangle {
        x: strip.padX - strip.step / 2
        width: strip.width - 2 * strip.padX + strip.step
        y: strip.baseY
        height: 1
        color: Qt.rgba(1, 1, 1, 0.10)
    }

    // Labels at ticks
    Repeater {
        model: strip.n
        delegate: Item {
            id: tick
            required property int index
            readonly property var h: strip.hours[index]
            readonly property bool isOn: strip.isTick(index)
            readonly property real cx: strip.xAt(index)
            readonly property real cy: strip.yAt(h.tempC)
            readonly property real pop: strip.st.isNum(h.pop) ? h.pop : 0
            visible: isOn
            anchors.fill: parent

            // point on curve
            Rectangle {
                width: strip.st.px(7); height: width; radius: width / 2
                x: tick.cx - width / 2
                y: tick.cy - height / 2
                color: "#F2E6DA"
                border.width: strip.st.px(2)
                border.color: "#1A1E26"
            }
            Text {
                text: strip.st.temp(tick.h.tempC)
                color: strip.st.text
                font.family: strip.st.family
                font.weight: Font.Medium
                font.pixelSize: strip.tempFont
                x: Math.max(0, Math.min(strip.width - width, tick.cx - width / 2 + strip.st.px(2)))
                y: tick.cy - height - strip.st.px(5)
            }
            Text {
                visible: tick.pop > 0
                text: Math.round(tick.pop) + "%"
                color: strip.isSnow(tick.h) ? strip.st.snow : strip.st.rain
                font.family: strip.st.family
                font.weight: Font.Medium
                font.pixelSize: strip.smallFont
                x: Math.max(0, Math.min(strip.width - width, tick.cx - width / 2))
                y: strip.baseY + strip.st.px(2)
            }
            Text {
                readonly property bool midnight: strip.isMidnight(tick.index)
                text: midnight ? strip.st.weekday(tick.h.time) : strip.st.hour(tick.h.time)
                color: midnight ? strip.st.text : strip.st.text2
                font.family: strip.st.family
                font.weight: midnight ? Font.DemiBold : Font.Normal
                font.pixelSize: strip.smallFont
                x: Math.max(0, Math.min(strip.width - width, tick.cx - width / 2))
                y: strip.baseY + strip.popLabelH + strip.st.px(1)
            }
        }
    }
}
