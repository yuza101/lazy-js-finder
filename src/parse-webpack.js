function parseMap(mapSource) {
    const entries = new Map();
    const entryPattern = /([0-9]+)\s*:\s*"([^"]+)"/g;

    for (const match of mapSource.matchAll(entryPattern)) {
        entries.set(match[1], match[2]);
    }

    return entries;
}

function overlapsConsumedRange(index, ranges) {
    return ranges.some(([start, end]) => index >= start && index < end);
}

function parseWebpackPublicPath(source) {
    const match = source.match(/\b[\w$]+\.p\s*=\s*"([^"]*)"/);
    return match ? match[1] : null;
}

function parseJsChunkManifests(source) {
    const manifests = [];
    const consumedRanges = [];

    const namedHashPattern =
        /(?:\b[\w$]+\.u|\b[\w$]+)\s*=\s*\(?\s*([\w$]+)\s*\)?\s*=>\s*""\s*\+\s*\(?\{([\s\S]*?)\}\)?\[\1\]\s*\+\s*"\."\s*\+\s*\(?\{([\s\S]*?)\}\)?\[\1\]\s*\+\s*"\.js"/g;

    for (const match of source.matchAll(namedHashPattern)) {
        const names = parseMap(match[2]);
        const hashes = parseMap(match[3]);
        const filenames = [];

        for (const [chunkId, chunkName] of names.entries()) {
            const hash = hashes.get(chunkId);
            if (hash) {
                filenames.push(`${chunkName}.${hash}.js`);
            }
        }

        manifests.push({
            type: "name.hash.js",
            filenames,
        });
        consumedRanges.push([match.index, match.index + match[0].length]);
    }

    const hashOnlyPattern =
        /(?:\b[\w$]+\.u|\b[\w$]+)\s*=\s*\(?\s*([\w$]+)\s*\)?\s*=>\s*"([^"]*)"\s*\+\s*\(?\{([\s\S]*?)\}\)?\[\1\]\s*\+\s*"\.js"/g;

    for (const match of source.matchAll(hashOnlyPattern)) {
        if (overlapsConsumedRange(match.index, consumedRanges)) {
            continue;
        }

        const prefix = match[2];
        const hashes = parseMap(match[3]);
        const filenames = [...hashes.values()].map((hash) => `${prefix}${hash}.js`);

        manifests.push({
            type: "prefix.hash.js",
            filenames,
        });
    }

    return manifests;
}

module.exports = {
    parseJsChunkManifests,
    parseWebpackPublicPath,
    parseMap,
};
