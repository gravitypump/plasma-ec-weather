// Dark frosted-glass card. Desktop widgets get no compositor blur, so the
// "frost" is faked with a translucent fill, a soft top sheen, a faint cool
// glow and a 1 px light rim. A soft drop shadow lifts it off the wallpaper.
import QtQuick

Item {
    id: card
    property var st
    property real radius: st ? st.px(18) : 18
    // Optional accent tint for the glow (e.g. alert colour or night blue).
    property color glow: "#3A5A9A"

    // Soft shadow drawn as concentric 1 px rings OUTSIDE the card only, so the
    // wallpaper still shows through the translucent body.
    Repeater {
        model: 18
        delegate: Rectangle {
            required property int index
            readonly property int d: index + 1
            x: -d
            y: -d + Math.min(3, d - 1)
            width: card.width + 2 * d
            height: card.height + 2 * d
            radius: card.radius + d
            color: "transparent"
            border.width: 1
            border.color: Qt.rgba(0, 0, 0, 0.20 * Math.pow(1 - index / 18, 2))
        }
    }

    // Body
    Rectangle {
        id: fill
        anchors.fill: parent
        radius: card.radius
        color: Qt.rgba(0.055, 0.065, 0.09, 0.80)
        border.width: 1
        border.color: Qt.rgba(1, 1, 1, 0.11)

        gradient: Gradient {
            GradientStop { position: 0.0; color: Qt.rgba(0.10, 0.12, 0.16, 0.82) }
            GradientStop { position: 0.45; color: Qt.rgba(0.06, 0.07, 0.10, 0.80) }
            GradientStop { position: 1.0; color: Qt.rgba(0.04, 0.045, 0.065, 0.84) }
        }
    }

    // Faint coloured glow in the upper-left corner (behind the big icon).
    Rectangle {
        anchors.fill: parent
        anchors.margins: 1
        radius: card.radius - 1
        opacity: 0.16
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0.0; color: card.glow }
            GradientStop { position: 0.55; color: "transparent" }
        }
    }

    // Top sheen
    Rectangle {
        anchors.fill: parent
        anchors.margins: 1
        radius: card.radius - 1
        gradient: Gradient {
            GradientStop { position: 0.0; color: Qt.rgba(1, 1, 1, 0.075) }
            GradientStop { position: 0.30; color: Qt.rgba(1, 1, 1, 0.015) }
            GradientStop { position: 0.31; color: "transparent" }
        }
    }

    // Brighter rim along the top edge only
    Rectangle {
        anchors.top: parent.top
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.leftMargin: card.radius
        anchors.rightMargin: card.radius
        height: 1
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0.0; color: "transparent" }
            GradientStop { position: 0.5; color: Qt.rgba(1, 1, 1, 0.20) }
            GradientStop { position: 1.0; color: "transparent" }
        }
    }
}
