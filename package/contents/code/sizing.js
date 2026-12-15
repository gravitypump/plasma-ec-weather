.pragma library
// Card size setting (widgetScale in main.xml). Pure helpers shared by main.qml and the Size settings page,
// so node can test them.

var BASE_WIDTH = 700
var BASE_HEIGHT = 560
var MIN = 0.5
var MAX = 1.5
var STEP = 0.1

// Any stored value -> a multiple of 0.1 between 0.5 and 1.5. Missing or broken values give 1.
function clamp(v) {
    var n = Number(v)
    if (v === null || v === undefined || v === "" || !isFinite(n)) {
        return 1
    }
    var r = Math.round(n * 10) / 10
    return Math.min(MAX, Math.max(MIN, r))
}

// One step up or down (dir = +1 or -1), staying in range.
function step(v, dir) {
    return clamp(clamp(v) + (dir < 0 ? -STEP : STEP))
}

// Card size in logical pixels for a scale: { width, height }.
function cardSize(v) {
    var k = clamp(v)
    return { width: Math.round(BASE_WIDTH * k), height: Math.round(BASE_HEIGHT * k) }
}

// 1 -> "1.0×", 0.5 -> "0.5×"
function label(v) {
    return clamp(v).toFixed(1) + "×"
}

// A word for the size, shown under the number on the settings page.
function describe(v) {
    var k = clamp(v)
    if (k === 1) return "Default size"
    if (k <= 0.6) return "Compact"
    if (k < 1) return "Smaller"
    if (k >= 1.4) return "Extra large"
    return "Larger"
}

// The ticks along the slider: [0.5, 0.6, ... 1.5].
function stops() {
    var out = []
    for (var i = Math.round(MIN * 10); i <= Math.round(MAX * 10); i++) {
        out.push(i / 10)
    }
    return out
}

// Placement on the desktop. Plasma resizes a desktop widget from its top-left corner; the card instead keeps
// one corner fixed, so a card in the top-right corner grows down and to the left. Rects are { x, y, width, height }
// and areas { width, height }, in logical pixels.

// Which corner to keep for a card at rect: the side with the smaller gap to the area's edge, top/left on a tie.
// Gaps count as 0 when the card already overhangs that edge. Returns { right: bool, bottom: bool }.
function anchorFor(rect, area) {
    var left = Math.max(0, rect.x), right = Math.max(0, area.width - rect.x - rect.width)
    var top = Math.max(0, rect.y), bottom = Math.max(0, area.height - rect.y - rect.height)
    return { right: right < left, bottom: bottom < top }
}

// rect resized to size, keeping the anchor corner where it is. Not limited to the area: this is where the card
// would like to be, so returning to the old size returns it to exactly where it was.
function resize(rect, size, anchor) {
    return {
        x: anchor.right ? rect.x + rect.width - size.width : rect.x,
        y: anchor.bottom ? rect.y + rect.height - size.height : rect.y,
        width: size.width,
        height: size.height
    }
}

// rect moved inside the area (its top-left corner wins when it's larger than the area), whole pixels.
function clampTo(rect, area) {
    return {
        x: Math.round(Math.max(0, Math.min(rect.x, area.width - rect.width))),
        y: Math.round(Math.max(0, Math.min(rect.y, area.height - rect.height))),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
    }
}
