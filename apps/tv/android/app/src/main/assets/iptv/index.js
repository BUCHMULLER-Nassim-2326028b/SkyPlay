// MIT. IPTV live-TV provider.
var personal=(function(){var exports={};
"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __values = (this && this.__values) || function(o) {
    var s = typeof Symbol === "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length === "number") return {
        next: function () {
            if (o && i >= o.length) o = void 0;
            return { value: o && o[i++], done: !o };
        }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sourceFor = sourceFor;
exports.xtream = xtream;
var object = function (value) {
    return value && typeof value === 'object' && !Array.isArray(value)
        ? value
        : {};
};
var list = function (value) {
    if (!Array.isArray(value) || value.length > 20000)
        throw new Error('TV_RESPONSE_INVALID');
    return value.map(object);
};
var str = function (value) {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
};
function decoded(value) {
    var e_1, _a;
    var raw = str(value);
    if (!/^[a-zA-Z0-9+/]*={0,2}$/.test(raw))
        return raw;
    var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    var bits = 0;
    var buffer = 0;
    var percent = '';
    try {
        for (var _b = __values(raw.replace(/=+$/, '')), _c = _b.next(); !_c.done; _c = _b.next()) {
            var char = _c.value;
            buffer = (buffer << 6) | alphabet.indexOf(char);
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                percent += '%' + ('0' + ((buffer >> bits) & 255).toString(16)).slice(-2);
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
    try {
        return decodeURIComponent(percent);
    }
    catch (_d) {
        return raw;
    }
}
function sourceFor(host, sourceId) {
    var _a;
    if (!sourceId)
        return undefined;
    var source = (_a = host.sources) === null || _a === void 0 ? void 0 : _a.list().find(function (value) { return value.id === sourceId; });
    if (!source)
        throw new Error('TV_SOURCE_MISSING');
    return source;
}
function xtream(host, source) {
    var base = source.url
        .replace(/\/(?:player_api\.php|get\.php)\/?$/, '')
        .replace(/\/+$/, '');
    var credentials = "username=".concat(encodeURIComponent(source.username), "&password=").concat(encodeURIComponent(source.password));
    var get = function (action, extra, cacheSeconds) {
        if (action === void 0) { action = ''; }
        if (extra === void 0) { extra = ''; }
        if (cacheSeconds === void 0) { cacheSeconds = 300; }
        return JSON.parse(host.http.get("".concat(base, "/player_api.php?").concat(credentials).concat(action ? '&action=' + action : '').concat(extra), { cacheSeconds: cacheSeconds }));
    };
    var authenticate = function () {
        var user = object(object(get('', '', 120)).user_info);
        if (Number(user.auth) !== 1 || (user.status && user.status !== 'Active'))
            throw new Error('TV_AUTH_FAILED');
    };
    var categories = function () {
        authenticate();
        var rows = list(get('get_live_categories', '', 3600)).filter(function (row) {
            return /^[0-9]+$/.test(str(row.category_id));
        });
        var groups = rows.map(function (row) { return ({
            id: str(row.category_id),
            name: (str(row.category_name) || str(row.category_id)).slice(0, 60),
        }); });
        return groups.map(function (row) { return (__assign(__assign({}, row), { name: groups.filter(function (value) { return value.name === row.name; }).length > 1
                ? "".concat(row.name, " \u00B7 ").concat(row.id).slice(0, 80)
                : row.name })); });
    };
    return {
        authenticate: authenticate,
        channels: function (query) {
            var _a;
            var groups = categories();
            var filtered = query.group
                ? groups.filter(function (row) { return row.name === query.group; })
                : groups;
            var match = /^(\d+):(\d+)$/.exec((_a = query.cursor) !== null && _a !== void 0 ? _a : '0:0');
            if (!match)
                throw new Error('TV_QUERY_INVALID');
            var category = Number(match[1]);
            var offset = Number(match[2]);
            var tries = 0;
            var _loop_1 = function () {
                var selected = filtered[category];
                var rows = list(get('get_live_streams', '&category_id=' + encodeURIComponent(selected.id), 1800)).filter(function (row) {
                    return /^[0-9]+$/.test(str(row.stream_id)) &&
                        (!row.stream_type || row.stream_type === 'live');
                });
                var items = rows
                    .slice(offset, offset + 40)
                    .map(function (row) {
                    var streamId = str(row.stream_id);
                    var logo = str(row.stream_icon);
                    var streams = ['hls', 'mpegts'].map(function (format) { return ({
                        format: format,
                        url: "".concat(base, "/live/").concat(encodeURIComponent(source.username), "/").concat(encodeURIComponent(source.password), "/").concat(streamId, ".").concat(format === 'hls' ? 'm3u8' : 'ts'),
                    }); });
                    return __assign(__assign({ id: 'xc-' + streamId, sourceId: source.id, country: source.country, name: (str(row.name) || streamId).slice(0, 150), groups: [selected.name] }, (/^https:\/\//.test(logo) ? { logo: logo } : {})), { streams: streams });
                });
                var nextCursor = offset + 40 < rows.length
                    ? "".concat(category, ":").concat(offset + 40)
                    : category + 1 < filtered.length
                        ? "".concat(category + 1, ":0")
                        : null;
                if (items.length || !nextCursor)
                    return { value: {
                            items: items,
                            groups: groups.map(function (row) { return row.name; }).slice(0, 500),
                            nextCursor: nextCursor,
                            total: Math.min(20000, rows.length),
                        } };
                category++;
                offset = 0;
            };
            while (category < filtered.length && tries++ < 3) {
                var state_1 = _loop_1();
                if (typeof state_1 === "object")
                    return state_1.value;
            }
            return {
                items: [],
                groups: groups.map(function (row) { return row.name; }).slice(0, 500),
                total: 0,
                nextCursor: category < filtered.length ? "".concat(category, ":0") : null,
            };
        },
        guide: function (ids) {
            var successes = 0;
            var channels = ids.map(function (id) {
                var e_2, _a, e_3, _b;
                var _c, _d;
                var programs = [];
                if (!/^xc-\d+$/.test(id))
                    return { id: id, programs: programs };
                try {
                    var data = object(get('get_short_epg', '&stream_id=' + id.slice(3) + '&limit=12', 300));
                    try {
                        for (var _e = __values(list((_c = data.epg_listings) !== null && _c !== void 0 ? _c : [])), _f = _e.next(); !_f.done; _f = _e.next()) {
                            var row = _f.value;
                            var startsAt = Number(row.start_timestamp) * 1000;
                            var endsAt = Number((_d = row.stop_timestamp) !== null && _d !== void 0 ? _d : row.end_timestamp) * 1000;
                            if (!Number.isFinite(startsAt) ||
                                !Number.isFinite(endsAt) ||
                                startsAt < 0 ||
                                endsAt <= startsAt)
                                continue;
                            programs.push({
                                id: String(startsAt),
                                title: (decoded(row.title) || '—').slice(0, 150),
                                startsAt: startsAt,
                                endsAt: endsAt,
                                description: decoded(row.description).slice(0, 800),
                            });
                        }
                    }
                    catch (e_2_1) { e_2 = { error: e_2_1 }; }
                    finally {
                        try {
                            if (_f && !_f.done && (_a = _e.return)) _a.call(_e);
                        }
                        finally { if (e_2) throw e_2.error; }
                    }
                    successes++;
                }
                catch (_g) {
                    /* Missing EPG does not make the channel unavailable. */
                }
                var ordered = [];
                try {
                    for (var _h = __values(programs.sort(function (a, b) { return a.startsAt - b.startsAt; })), _j = _h.next(); !_j.done; _j = _h.next()) {
                        var program = _j.value;
                        if (!ordered.length ||
                            ordered[ordered.length - 1].endsAt <= program.startsAt)
                            ordered.push(program);
                    }
                }
                catch (e_3_1) { e_3 = { error: e_3_1 }; }
                finally {
                    try {
                        if (_j && !_j.done && (_b = _h.return)) _b.call(_h);
                    }
                    finally { if (e_3) throw e_3.error; }
                }
                return { id: id, programs: ordered };
            });
            return { channels: channels, unavailable: successes === 0 };
        },
    };
}

return exports;})();
function require(name){if(name==='./personal')return personal;throw Error('Module unavailable');}
var addon=(function(){var exports={};
"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __read = (this && this.__read) || function (o, n) {
    var m = typeof Symbol === "function" && o[Symbol.iterator];
    if (!m) return o;
    var i = m.call(o), r, ar = [], e;
    try {
        while ((n === void 0 || n-- > 0) && !(r = i.next()).done) ar.push(r.value);
    }
    catch (error) { e = { error: error }; }
    finally {
        try {
            if (r && !r.done && (m = i["return"])) m.call(i);
        }
        finally { if (e) throw e.error; }
    }
    return ar;
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
var __values = (this && this.__values) || function(o) {
    var s = typeof Symbol === "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length === "number") return {
        next: function () {
            if (o && i >= o.length) o = void 0;
            return { value: o && o[i++], done: !o };
        }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parsePlaylist = parsePlaylist;
exports.xmltvTime = xmltvTime;
exports.parseGuide = parseGuide;
exports.createIptvAddon = createIptvAddon;
var personal_1 = require("./personal");
var root = 'https://iptv-org.github.io';
var attr = function (value, name) {
    var _a;
    var match = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(value);
    return (_a = match === null || match === void 0 ? void 0 : match[1]) !== null && _a !== void 0 ? _a : match === null || match === void 0 ? void 0 : match[2];
};
var https = function (value) {
    return value &&
        value.length <= 2048 &&
        /^https:\/\/[^/?#@\s"<>]+(?:[/?#][^\s"<>]*)?$/i.test(value)
        ? value
        : undefined;
};
function safeUrl(host, value, personal) {
    if (personal === void 0) { personal = false; }
    var url = personal &&
        value &&
        value.length <= 2048 &&
        /^https?:\/\/[^\s"<>]+$/i.test(value)
        ? value
        : https(value);
    if (!url)
        return undefined;
    try {
        var parsed = host.url(url);
        return parsed.username ||
            parsed.password ||
            (!personal && parsed.port && parsed.port !== '443')
            ? undefined
            : parsed.href;
    }
    catch (_a) {
        return undefined;
    }
}
var text = function (value) {
    return value
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&(?:amp|lt|gt|quot|apos);/g, function (entity) {
        return ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }[entity]);
    })
        .replace(/&#(x[0-9a-f]+|\d+);/gi, function (_, code) {
        return String.fromCodePoint(Math.min(0x10ffff, parseInt(code[0] === 'x' ? code.slice(1) : code, code[0] === 'x' ? 16 : 10)));
    });
};
/** Country playlists already carry site groups; no global channel database scan. */
function parsePlaylist(raw, country, host, personal) {
    var e_1, _a;
    var _b;
    if (personal === void 0) { personal = false; }
    if (!raw.trim().startsWith('#EXTM3U'))
        throw new Error('TV_PLAYLIST_INVALID');
    var channels = new Map();
    var info = '';
    var referer;
    var userAgent;
    var _loop_1 = function (line) {
        if (line.startsWith('#EXTINF:')) {
            info = line;
            referer = (_b = attr(line, 'http-referrer')) !== null && _b !== void 0 ? _b : attr(line, 'http-referer');
            userAgent = attr(line, 'http-user-agent');
            return "continue";
        }
        if (line.startsWith('#EXTVLCOPT:http-referrer=')) {
            referer = line.slice(line.indexOf('=') + 1);
            return "continue";
        }
        if (line.startsWith('#EXTVLCOPT:http-user-agent=')) {
            userAgent = line.slice(line.indexOf('=') + 1);
            return "continue";
        }
        if (!info || !line || line[0] === '#')
            return "continue";
        var url = safeUrl(host, line, personal);
        var meta = info;
        info = '';
        if (!url ||
            (!personal && !/\.m3u8(?:[?#]|$)/i.test(url)) ||
            /\.(?:mp3|aac|ogg|mp4)(?:[?#]|$)/i.test(url) ||
            /^#EXTINF:[1-9]/.test(meta))
            return "continue";
        var quote = '';
        var separator = -1;
        for (var index = 0; index < meta.length; index++) {
            var character = meta[index];
            if (character === quote)
                quote = '';
            else if (!quote && (character === '"' || character === "'"))
                quote = character;
            else if (!quote && character === ',') {
                separator = index;
                break;
            }
        }
        if (separator < 0)
            return "continue";
        var name = text(meta.slice(separator + 1))
            .trim()
            .slice(0, 150);
        if (!name)
            return "continue";
        var providerId = attr(meta, 'tvg-id');
        // Keep feed suffixes: XMLTV commonly identifies a particular feed with @SD.
        var id = (providerId || name).slice(0, 150);
        var groups = (attr(meta, 'group-title') || '')
            .split(';')
            .map(function (value) { return value.trim(); })
            .filter(function (value) { return value && value !== 'Undefined'; })
            .slice(0, 12);
        var logo = safeUrl(host, attr(meta, 'tvg-logo'));
        var ref = safeUrl(host, referer, personal);
        var stream = __assign(__assign({ url: url, format: /\.m3u8(?:[?#]|$)/i.test(url)
                ? 'hls'
                : 'mpegts' }, (ref ? { referer: ref } : {})), (userAgent ? { userAgent: userAgent.slice(0, 512) } : {}));
        var existing = channels.get(id);
        if (existing) {
            if (existing.streams.length < 5 &&
                !existing.streams.some(function (value) { return value.url === url; }))
                existing.streams.push(stream);
            existing.groups = __spreadArray([], __read(new Set(__spreadArray(__spreadArray([], __read(existing.groups), false), __read(groups), false))), false).slice(0, 12);
        }
        else
            channels.set(id, __assign(__assign({ id: id, name: name, country: country, groups: groups }, (logo ? { logo: logo } : {})), { streams: [stream] }));
    };
    try {
        for (var _c = __values(raw.split(/[\r\n]+/).map(function (value) { return value.trim(); })), _d = _c.next(); !_d.done; _d = _c.next()) {
            var line = _d.value;
            _loop_1(line);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return __spreadArray([], __read(channels.values()), false).sort(function (a, b) { return a.name.localeCompare(b.name); });
}
function xmltvTime(value) {
    var match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-])(\d{2})(\d{2})$/.exec(value);
    if (!match)
        return NaN;
    if (+match[2] < 1 ||
        +match[2] > 12 ||
        +match[3] < 1 ||
        +match[3] > 31 ||
        +match[4] > 23 ||
        +match[5] > 59 ||
        +match[6] > 59 ||
        +match[8] > 23 ||
        +match[9] > 59)
        return NaN;
    var utc = Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +match[6]);
    return (utc - (match[7] === '+' ? 1 : -1) * (+match[8] * 60 + +match[9]) * 60000);
}
function parseGuide(raw, ids, now) {
    var _a, _b, _c, _d;
    if (!/<tv[\s>]/.test(raw))
        throw new Error('TV_GUIDE_INVALID');
    var rows = new Map(ids.map(function (id) { return [id, []]; }));
    var tag = function (body, name) {
        var _a, _b;
        return text((_b = (_a = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>').exec(body)) === null || _a === void 0 ? void 0 : _a[1]) !== null && _b !== void 0 ? _b : '').trim();
    };
    var pattern = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;
    var match;
    while ((match = pattern.exec(raw))) {
        var id = attr(match[1], 'channel');
        var programs = id ? rows.get(text(id)) : undefined;
        if (!programs || programs.length >= 288)
            continue;
        var startsAt = xmltvTime((_a = attr(match[1], 'start')) !== null && _a !== void 0 ? _a : '');
        var endsAt = xmltvTime((_b = attr(match[1], 'stop')) !== null && _b !== void 0 ? _b : '');
        if (!Number.isFinite(startsAt) ||
            !Number.isFinite(endsAt) ||
            endsAt <= startsAt ||
            endsAt <= now - 3 * 3600000 ||
            startsAt >= now + 24 * 3600000)
            continue;
        var title = tag(match[2], 'title').slice(0, 150);
        if (!title)
            continue;
        var imageUrl = https(attr((_d = (_c = /<icon\b([^>]*)/.exec(match[2])) === null || _c === void 0 ? void 0 : _c[1]) !== null && _d !== void 0 ? _d : '', 'src'));
        programs.push(__assign({ id: String(startsAt), title: title, startsAt: startsAt, endsAt: endsAt, description: tag(match[2], 'desc').slice(0, 1500), category: tag(match[2], 'category').slice(0, 80) }, (imageUrl ? { imageUrl: text(imageUrl) } : {})));
    }
    return {
        channels: __spreadArray([], __read(rows), false).map(function (_a) {
            var e_2, _b;
            var _c = __read(_a, 2), id = _c[0], programs = _c[1];
            var ordered = [];
            try {
                for (var _d = __values(programs.sort(function (a, b) { return a.startsAt - b.startsAt; })), _e = _d.next(); !_e.done; _e = _d.next()) {
                    var program = _e.value;
                    if (!ordered.length ||
                        ordered[ordered.length - 1].endsAt <= program.startsAt)
                        ordered.push(program);
                }
            }
            catch (e_2_1) { e_2 = { error: e_2_1 }; }
            finally {
                try {
                    if (_e && !_e.done && (_b = _d.return)) _b.call(_d);
                }
                finally { if (e_2) throw e_2.error; }
            }
            return { id: id, programs: ordered };
        }),
        unavailable: false,
    };
}
function createIptvAddon(host) {
    var get = function (url, cacheSeconds) {
        return host.http.get(url, { cacheSeconds: cacheSeconds });
    };
    return {
        tvCountries: function (query) {
            var e_3, _a;
            var source = (0, personal_1.sourceFor)(host, query === null || query === void 0 ? void 0 : query.sourceId);
            if (source) {
                if (source.type === 'xtream')
                    (0, personal_1.xtream)(host, source).authenticate();
                return [{ code: source.country, name: source.name }];
            }
            var input = JSON.parse(get("".concat(root, "/api/countries.json"), 86400));
            if (!Array.isArray(input) || input.length > 300)
                throw new Error('TV_COUNTRIES_INVALID');
            var result = [];
            try {
                for (var input_1 = __values(input), input_1_1 = input_1.next(); !input_1_1.done; input_1_1 = input_1.next()) {
                    var item = input_1_1.value;
                    if (!item || typeof item !== 'object')
                        continue;
                    var row = item;
                    if (typeof row.code === 'string' &&
                        /^[A-Z]{2}$/.test(row.code) &&
                        typeof row.name === 'string')
                        result.push({ code: row.code, name: row.name.slice(0, 100) });
                }
            }
            catch (e_3_1) { e_3 = { error: e_3_1 }; }
            finally {
                try {
                    if (input_1_1 && !input_1_1.done && (_a = input_1.return)) _a.call(input_1);
                }
                finally { if (e_3) throw e_3.error; }
            }
            return result;
        },
        tvChannels: function (query) {
            var _a, _b, _c, _d;
            var source = (0, personal_1.sourceFor)(host, query.sourceId);
            if ((source === null || source === void 0 ? void 0 : source.type) === 'xtream')
                return (0, personal_1.xtream)(host, source).channels(query);
            if (!/^[A-Z]{2}$/.test(query.country) ||
                (query.cursor && !/^\d{1,6}$/.test(query.cursor)))
                throw new Error('TV_QUERY_INVALID');
            var hours = Number((_b = (_a = host.settings) === null || _a === void 0 ? void 0 : _a.get('playlist_hours')) !== null && _b !== void 0 ? _b : 6);
            var channels = parsePlaylist(get((_c = source === null || source === void 0 ? void 0 : source.url) !== null && _c !== void 0 ? _c : "".concat(root, "/iptv/countries/").concat(query.country.toLowerCase(), ".m3u"), [6, 12, 24].includes(hours) ? hours * 3600 : 21600), query.country, host, !!source);
            if (source)
                channels.forEach(function (channel) {
                    channel.sourceId = source.id;
                });
            var groups = __spreadArray([], __read(new Set(channels.reduce(function (all, channel) { return all.concat(channel.groups); }, []))), false).sort();
            var selected = query.group
                ? channels.filter(function (channel) { return channel.groups.includes(query.group); })
                : channels;
            var start = Number((_d = query.cursor) !== null && _d !== void 0 ? _d : 0);
            var end = start + 40;
            return {
                items: selected.slice(start, end),
                groups: groups,
                nextCursor: end < selected.length ? String(end) : null,
                total: selected.length,
            };
        },
        tvGuide: function (query) {
            var _a, _b;
            var source = (0, personal_1.sourceFor)(host, query.sourceId);
            if ((source === null || source === void 0 ? void 0 : source.type) === 'xtream')
                return (0, personal_1.xtream)(host, source).guide(query.ids);
            if (!query.ids.length ||
                query.ids.length > 8 ||
                query.ids.some(function (id) { return typeof id !== 'string' || id.length > 150; }))
                throw new Error('TV_QUERY_INVALID');
            if (((_a = host.settings) === null || _a === void 0 ? void 0 : _a.get('guide_enabled')) === false ||
                (source && !source.epgUrl))
                return {
                    channels: query.ids.map(function (id) { return ({ id: id, programs: [] }); }),
                    unavailable: true,
                };
            try {
                var result = parseGuide(get((_b = source === null || source === void 0 ? void 0 : source.epgUrl) !== null && _b !== void 0 ? _b : 'https://broadcastatlas.com/guide.xml', 21600), query.ids, Date.now());
                // Keep Binder responses bounded even for verbose or five-minute guides.
                if (JSON.stringify(result).length > 230000)
                    result.channels.forEach(function (channel) {
                        return channel.programs.forEach(function (program) {
                            delete program.description;
                        });
                    });
                if (JSON.stringify(result).length > 230000)
                    result.channels.forEach(function (channel) {
                        return channel.programs.forEach(function (program) {
                            delete program.imageUrl;
                        });
                    });
                if (JSON.stringify(result).length > 230000)
                    result.channels.forEach(function (channel) {
                        channel.programs = channel.programs
                            .filter(function (program) { return program.endsAt > Date.now(); })
                            .slice(0, 48);
                    });
                return result;
            }
            catch (_c) {
                return {
                    channels: query.ids.map(function (id) { return ({ id: id, programs: [] }); }),
                    unavailable: true,
                };
            }
        },
    };
}

return exports.createIptvAddon(skyplay);})();
