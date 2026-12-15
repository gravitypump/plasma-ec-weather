.pragma library
// Update checks against the project's GitHub releases. Pure functions plus one fetch helper, shared by the
// widget (background check) and the About & Updates settings page (Check now / Update now).

var REPO = "gravitypump/plasma-gp-weather"
var REPO_URL = "https://github.com/" + REPO
var RELEASES_URL = REPO_URL + "/releases"
var ISSUES_URL = REPO_URL + "/issues"
var LATEST_API = "https://api.github.com/repos/" + REPO + "/releases/latest"
// Fallback when the API is unavailable (rate limit, no releases yet): the version on the main branch.
var METADATA_RAW = "https://raw.githubusercontent.com/" + REPO + "/main/package/metadata.json"

var CHECK_INTERVAL_MS = 12 * 3600 * 1000
// After a failed check (no network yet at login, GitHub down) try again this soon instead of waiting 12 hours.
var RETRY_INTERVAL_MS = 10 * 60 * 1000

// Versions are decimals with two places ("1.10", "1.21", "2.00") compared numerically, so 1.20 > 1.12. Older
// one-place versions ("1.1", "1.2") still compare correctly: 1.1 equals 1.10.
function isVersion(v) {
    return typeof v === "string" && /^\d+(\.\d+)?$/.test(v)
}

function normalize(v) {
    var s = String(v || "").trim()
    if (s.charAt(0) === "v" || s.charAt(0) === "V") {
        s = s.substring(1)
    }
    return isVersion(s) ? s : ""
}

function isNewer(candidate, current) {
    var a = normalize(candidate), b = normalize(current)
    if (a === "" || b === "") {
        return false
    }
    return parseFloat(a) > parseFloat(b) + 1e-9
}

// Only release assets of this repository may be installed by the one-click updater.
function isTrustedAsset(url) {
    return typeof url === "string"
        && /^https:\/\/github\.com\/gravitypump\/plasma-gp-weather\/releases\/download\/v\d+(\.\d+)?\/[A-Za-z0-9._-]+\.plasmoid$/.test(url)
}

// ".../releases/download/v1.23/plasma-gp-weather.plasmoid" -> "1.23"
function assetVersion(url) {
    var m = /\/releases\/download\/v(\d+(?:\.\d+)?)\//.exec(String(url || ""))
    return m ? m[1] : ""
}

// GitHub "latest release" JSON -> { version, url, notes, asset, published } or null.
function parseRelease(json) {
    if (!json || typeof json !== "object") {
        return null
    }
    var version = normalize(json.tag_name || json.name)
    if (version === "" || json.draft || json.prerelease) {
        return null
    }
    var asset = ""
    var assets = json.assets || []
    for (var i = 0; i < assets.length; i++) {
        var u = assets[i] && assets[i].browser_download_url
        // The asset must belong to this very release: a tampered response can't offer an older package
        // under a newer version number.
        if (isTrustedAsset(u) && assetVersion(u) === version) {
            asset = u
            break
        }
    }
    return {
        version: version,
        url: typeof json.html_url === "string" && json.html_url.indexOf(REPO_URL + "/releases/") === 0
            ? json.html_url : RELEASES_URL,
        notes: cleanNotes(json.body),
        asset: asset,
        published: json.published_at || ""
    }
}

// metadata.json from the main branch -> the same shape, without notes or asset.
function parseMetadata(json) {
    var version = normalize(json && json.KPlugin && json.KPlugin.Version)
    if (version === "") {
        return null
    }
    return { version: version, url: RELEASES_URL, notes: "", asset: "", published: "" }
}

// Release notes are Markdown; keep them readable as plain text.
function cleanNotes(body) {
    var s = String(body || "").replace(/\r/g, "")
    s = s.replace(/^#{1,6}\s*/gm, "")            // headings
    s = s.replace(/\*\*([^*]+)\*\*/g, "$1")       // bold
    s = s.replace(/`([^`]+)`/g, "$1")             // code
    s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links
    s = s.replace(/^[ \t]*[-*][ \t]+/gm, "• ")    // bullets
    s = s.replace(/\n{3,}/g, "\n\n").trim()
    return s.length > 1500 ? s.substring(0, 1500).trim() + "…" : s
}

// Shell command for Plasma's executable engine: download the release package and upgrade the installed widget.
// The URL is checked against isTrustedAsset, which only allows characters that are safe inside double quotes.
function installCommand(assetUrl) {
    if (!isTrustedAsset(assetUrl)) {
        return ""
    }
    return 'f="$(mktemp --suffix=.plasmoid)" && trap \'rm -f "$f"\' EXIT && '
        // HTTPS only, redirects included (GitHub redirects downloads to its object storage).
        + '{ if command -v curl >/dev/null 2>&1; then curl -fsSL --proto =https --proto-redir =https --max-time 180 -o "$f" "' + assetUrl + '"; '
        + 'else wget -q --https-only -T 180 -O "$f" "' + assetUrl + '"; fi; } && '
        + 'kpackagetool6 -t Plasma/Applet -u "$f"'
}

// Restart through systemd when plasmashell runs as its user service (restarting an inactive unit would start a
// second shell beside the running one), otherwise quit and start it directly.
var RESTART_COMMAND = "if systemctl --user is-active --quiet plasma-plasmashell.service; then "
    + "systemctl --user restart plasma-plasmashell.service; else kquitapp6 plasmashell; kstart plasmashell; fi"

// "5 minutes ago" style text for the last check.
function ago(iso, nowMs) {
    var t = Date.parse(iso || "")
    if (isNaN(t)) {
        return "never"
    }
    var mins = Math.max(0, Math.round(((nowMs || Date.now()) - t) / 60000))
    if (mins < 1) return "just now"
    if (mins < 60) return mins + (mins === 1 ? " minute ago" : " minutes ago")
    var hours = Math.round(mins / 60)
    if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago")
    var days = Math.round(hours / 24)
    return days + (days === 1 ? " day ago" : " days ago")
}

function getJson(url, cb) {
    var xhr = new XMLHttpRequest()
    var done = false
    xhr.onreadystatechange = function () {
        if (xhr.readyState !== XMLHttpRequest.DONE || done) {
            return
        }
        done = true
        if (xhr.status !== 200) {
            cb(null, xhr.status)
            return
        }
        try {
            cb(JSON.parse(xhr.responseText), 200)
        } catch (e) {
            cb(null, -1)
        }
    }
    xhr.open("GET", url)
    xhr.setRequestHeader("Accept", "application/vnd.github+json, application/json")
    xhr.send()
    return xhr
}

// Fetch the latest published version: the releases API first, metadata.json on main as a fallback.
// cb(info or null, errorText)
function fetchLatest(cb) {
    getJson(LATEST_API, function (json, status) {
        var info = parseRelease(json)
        if (info) {
            cb(info, "")
            return
        }
        getJson(METADATA_RAW, function (meta, status2) {
            var fallback = parseMetadata(meta)
            if (fallback) {
                cb(fallback, "")
            } else {
                cb(null, status2 === 0 || status === 0 ? "Can't reach GitHub" : "GitHub didn't return a version")
            }
        })
    })
}
