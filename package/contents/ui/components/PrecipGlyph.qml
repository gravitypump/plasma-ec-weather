// Tiny vector glyph: a raindrop ("rain"/"mix"/null) or a snowflake ("snow").
import QtQuick
import QtQuick.Shapes

Item {
    id: g
    property string type: "rain"
    property color color: "#62AEFF"
    property real size: 14
    implicitWidth: size
    implicitHeight: size

    readonly property bool flake: type === "snow"

    Shape {
        width: 10
        height: 12
        visible: !g.flake
        preferredRendererType: Shape.CurveRenderer
        // Drop in a 10x12 box, scaled to fit
        scale: g.size / 12
        transformOrigin: Item.TopLeft
        x: (g.size - 10 * g.size / 12) / 2
        ShapePath {
            strokeWidth: -1
            fillColor: g.color
            PathSvg { path: "M5 0 C5 0 0 5.6 0 8 A5 5 0 0 0 10 8 C10 5.6 5 0 5 0 Z" }
        }
    }

    Shape {
        anchors.fill: parent
        visible: g.flake
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: g.color
            strokeWidth: Math.max(1.2, g.size / 9)
            capStyle: ShapePath.RoundCap
            fillColor: "transparent"
            // three spokes through the centre
            PathMove { x: g.size / 2; y: 1 }
            PathLine { x: g.size / 2; y: g.size - 1 }
            PathMove { x: g.size / 2 - 0.866 * (g.size / 2 - 1); y: g.size / 2 - 0.5 * (g.size / 2 - 1) }
            PathLine { x: g.size / 2 + 0.866 * (g.size / 2 - 1); y: g.size / 2 + 0.5 * (g.size / 2 - 1) }
            PathMove { x: g.size / 2 - 0.866 * (g.size / 2 - 1); y: g.size / 2 + 0.5 * (g.size / 2 - 1) }
            PathLine { x: g.size / 2 + 0.866 * (g.size / 2 - 1); y: g.size / 2 - 0.5 * (g.size / 2 - 1) }
        }
    }
}
