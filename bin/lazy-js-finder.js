#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const {
    parseJsChunkManifests,
    parseWebpackPublicPath,
} = require("../src/parse-webpack");
const { fetchText, resolveChunkUrls, sourceUrlsByFilename } = require("../src/io");

function printHelp() {
    console.log(`Usage:
  lazy-js-finder --js-dir <dir> --urls <file> [--out <file>]
  lazy-js-finder --file <runtime.js> --base-url <url> [--out <file>]
  lazy-js-finder --url <runtime-url> [--out <file>]

Options:
  --js-dir <dir>      Directory of downloaded JavaScript files to scan.
  --urls <file>       Text file containing original JavaScript URLs, one per line.
  --file <file>       Single local runtime JavaScript file to scan.
  --base-url <url>    Base URL used to resolve chunks for --file mode.
  --url <url>         Runtime JavaScript URL to download and scan.
  --out <file>        Write discovered URLs to a file instead of stdout.
  --json              Print JSON output.
  --quiet             Suppress review output on stderr.
  --help              Show this help text.
`);
}

function parseArgs(argv) {
    const options = {
        json: false,
        quiet: false,
    };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];

        if (arg === "--json") {
            options.json = true;
        } else if (arg === "--quiet") {
            options.quiet = true;
        } else if (arg === "--help" || arg === "-h") {
            options.help = true;
        } else if (arg.startsWith("--")) {
            const value = argv[i + 1];
            if (!value || value.startsWith("--")) {
                throw new Error(`${arg} requires a value`);
            }
            options[arg.slice(2).replace(/-/g, "_")] = value;
            i += 1;
        } else {
            throw new Error(`Unexpected argument: ${arg}`);
        }
    }

    return options;
}

function directoryUrl(url) {
    return url.slice(0, url.lastIndexOf("/") + 1);
}

function chunkBaseUrl(source, fallbackBaseUrl) {
    const publicPath = parseWebpackPublicPath(source);
    return publicPath ? new URL(publicPath, fallbackBaseUrl).toString() : fallbackBaseUrl;
}

function outputResult(result, options) {
    if (!options.quiet) {
        for (const line of result.review) {
            console.error(line);
        }
    }

    const body = options.json
        ? `${JSON.stringify(result, null, 2)}\n`
        : result.urls.length
          ? `${result.urls.join("\n")}\n`
          : "";

    if (options.out) {
        fs.writeFileSync(options.out, body);
        if (!options.quiet) {
            console.error(`Wrote ${result.urls.length} URL(s) to ${options.out}`);
        }
        return;
    }

    process.stdout.write(body);
}

function scanSource(source, baseUrl, label) {
    const manifests = parseJsChunkManifests(source);
    const resolvedBaseUrl = chunkBaseUrl(source, baseUrl);
    const urls = resolveChunkUrls(manifests, resolvedBaseUrl);

    const review = manifests.length
        ? [
              `${label}: found ${manifests.length} webpack/rspack chunk manifest(s), added ${urls.length} URL(s)`,
          ]
        : [`${label}: no webpack/rspack chunk manifest found`];

    return {
        urls,
        review,
        files: [
            {
                label,
                baseUrl: resolvedBaseUrl,
                manifestsFound: manifests.length,
                chunksFound: urls.length,
            },
        ],
    };
}

async function run(options) {
    if (options.help) {
        printHelp();
        return;
    }

    if (options.url) {
        const source = await fetchText(options.url);
        outputResult(scanSource(source, directoryUrl(options.url), options.url), options);
        return;
    }

    if (options.file) {
        if (!options.base_url) {
            throw new Error("--file mode requires --base-url");
        }

        const source = fs.readFileSync(options.file, "utf8");
        outputResult(scanSource(source, options.base_url, options.file), options);
        return;
    }

    if (options.js_dir || options.urls) {
        if (!options.js_dir || !options.urls) {
            throw new Error("--js-dir mode requires both --js-dir and --urls");
        }

        const urlsByFilename = sourceUrlsByFilename(options.urls);
        const foundUrls = new Set();
        const review = [];
        const files = [];
        const jsFiles = fs
            .readdirSync(options.js_dir)
            .filter((file) => file.endsWith(".js"))
            .sort();

        for (const file of jsFiles) {
            const filePath = path.join(options.js_dir, file);
            const sourceUrl = urlsByFilename.get(file);
            const source = fs.readFileSync(filePath, "utf8");
            const manifests = parseJsChunkManifests(source);

            if (!manifests.length) {
                review.push(`${file}: no webpack/rspack chunk manifest found`);
                files.push({
                    label: file,
                    baseUrl: null,
                    manifestsFound: 0,
                    chunksFound: 0,
                });
                continue;
            }

            if (!sourceUrl) {
                review.push(
                    `${file}: found ${manifests.length} manifest(s), but no matching source URL in ${options.urls}`,
                );
                files.push({
                    label: file,
                    baseUrl: null,
                    manifestsFound: manifests.length,
                    chunksFound: 0,
                });
                continue;
            }

            const resolvedBaseUrl = chunkBaseUrl(source, sourceUrl);
            const resolved = resolveChunkUrls(manifests, resolvedBaseUrl);
            const countBefore = foundUrls.size;
            for (const url of resolved) {
                foundUrls.add(url);
            }

            const added = foundUrls.size - countBefore;
            review.push(
                `${file}: found ${manifests.length} webpack/rspack chunk manifest(s), added ${added} URL(s)`,
            );
            files.push({
                label: file,
                baseUrl: resolvedBaseUrl,
                manifestsFound: manifests.length,
                chunksFound: added,
            });
        }

        outputResult(
            {
                urls: [...foundUrls].sort(),
                review,
                files,
            },
            options,
        );
        return;
    }

    throw new Error("No input provided. Use --help for usage.");
}

run(parseArgs(process.argv.slice(2))).catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
});
