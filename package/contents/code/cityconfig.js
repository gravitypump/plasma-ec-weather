.pragma library
// City picker helpers for the settings page. Pure functions over the list in cities.js
// (entries: [id, name, province, forecast region, lat, lon, search key]), so node can test them.

// Lower case without accents, matching the search keys tools/update-cities.py writes.
function fold(text) {
    var s = String(text || "").toLowerCase()
    if (s.normalize) {
        s = s.normalize("NFD").replace(/[̀-ͯ]/g, "")
    }
    return s
}

// For matching: folded, with periods and apostrophes dropped and hyphens/commas as spaces, so "st johns"
// finds St. John's and "port-aux" finds Channel-Port aux Basques.
function simplify(text) {
    return fold(text).replace(/[.'\u2019]/g, "").replace(/[-,\u2013]/g, " ").replace(/\s+/g, " ").trim()
}

function toCity(entry) {
    return { id: entry[0], name: entry[1], province: entry[2], region: entry[3], lat: entry[4], lon: entry[5] }
}

function byId(cities, id) {
    for (var i = 0; i < cities.length; i++) {
        if (cities[i][0] === id) {
            return toCity(cities[i])
        }
    }
    return null
}

// Cities whose name/province/region contain every word of the query, best matches first:
// name starts with the query, then a word of the name starts with it, then anything else.
function search(cities, query, limit) {
    var q = simplify(query)
    if (q === "") {
        return []
    }
    var words = q.split(/\s+/)
    var scored = []
    for (var i = 0; i < cities.length; i++) {
        var c = cities[i]
        var key = simplify(c[6])
        var ok = true
        for (var w = 0; w < words.length; w++) {
            if (key.indexOf(words[w]) === -1) {
                ok = false
                break
            }
        }
        if (!ok) {
            continue
        }
        var name = simplify(c[1])
        var score = name.indexOf(q) === 0 ? 0 : ((" " + name).indexOf(" " + words[0]) !== -1 ? 1 : 2)
        scored.push({ score: score, index: i })
    }
    scored.sort(function (a, b) { return a.score - b.score || a.index - b.index })
    var out = []
    var max = limit || 50
    for (var j = 0; j < scored.length && j < max; j++) {
        out.push(toCity(cities[scored[j].index]))
    }
    return out
}

function label(city) {
    return city ? city.name + ", " + city.province : ""
}

// Settings that follow from a city: a small alert box around its forecast point (about 3 km across,
// so it stays inside the city's alert region) and its weather.gc.ca page, which also lists its alerts.
function settingsFor(city) {
    var dLat = 0.015, dLon = 0.02
    function f(n) { return Number(n).toFixed(3) }
    var page = "https://weather.gc.ca/en/location/index.html?coords=" + city.lat + "," + city.lon
    return {
        cityPageId: city.id,
        alertBbox: [f(city.lon - dLon), f(city.lat - dLat), f(city.lon + dLon), f(city.lat + dLat)].join(","),
        forecastPageUrl: page,
        alertsPageUrl: page
    }
}
