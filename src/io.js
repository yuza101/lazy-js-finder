const fs = require("fs");
const http = require("http");
const https = require("https");
const path = require("path");

function fetchText(url) {
    return new Promise((resolve, reject) => {
        const client = url.startsWith("https:") ? https : http;

        client
            .get(url, (response) => {
                if (
                    response.statusCode >= 300 &&
                    response.statusCode < 400 &&
                    response.headers.location
                ) {
                    response.resume();
                    resolve(fetchText(new URL(response.headers.location, url).toString()));
                    return;
                }

                if (response.statusCode !== 200) {
                    response.resume();
                    reject(new Error(`GET ${url} returned HTTP ${response.statusCode}`));
                    return;
                }

                response.setEncoding("utf8");
                let body = "";
                response.on("data", (chunk) => {
                    body += chunk;
                });
                response.on("end", () => resolve(body));
            })
            .on("error", reject);
    });
}

function resolveChunkUrls(manifests, baseUrl) {
    const urls = new Set();

    for (const manifest of manifests) {
        for (const filename of manifest.filenames) {
            urls.add(new URL(filename, baseUrl).toString());
        }
    }

    return [...urls].sort();
}

function sourceUrlsByFilename(urlsPath) {
    const urlsByFilename = new Map();
    const lines = fs.readFileSync(urlsPath, "utf8").split(/\r?\n/);

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) {
            continue;
        }

        try {
            const url = new URL(line);
            urlsByFilename.set(path.basename(url.pathname), line);
        } catch {
            continue;
        }
    }

    return urlsByFilename;
}

module.exports = {
    fetchText,
    resolveChunkUrls,
    sourceUrlsByFilename,
};
