const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const test = require("node:test");
const {
    parseJsChunkManifests,
    parseWebpackPublicPath,
} = require("../src/parse-webpack");
const { resolveChunkUrls } = require("../src/io");

function fixture(name) {
    return fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
}

test("extracts name.hash.js chunk filenames", () => {
    const manifests = parseJsChunkManifests(fixture("name-hash-runtime.js"));

    assert.deepEqual(manifests, [
        {
            type: "name.hash.js",
            filenames: [
                "account-settings.2031d5b7ae94.js",
                "checkout.69d0a8a11192.js",
            ],
        },
    ]);
});

test("extracts prefix.hash.js chunk filenames", () => {
    const manifests = parseJsChunkManifests(fixture("prefix-hash-runtime.js"));

    assert.deepEqual(manifests, [
        {
            type: "prefix.hash.js",
            filenames: [
                "globo.formbuilder.bundle.96a1dd120b54.js",
                "globo.formbuilder.bundle.2031d5b7ae94.js",
            ],
        },
    ]);
});

test("resolves chunk filenames relative to runtime URL directory", () => {
    const manifests = parseJsChunkManifests(fixture("prefix-hash-runtime.js"));

    assert.deepEqual(resolveChunkUrls(manifests, "https://cdn.example.com/assets/"), [
        "https://cdn.example.com/assets/globo.formbuilder.bundle.2031d5b7ae94.js",
        "https://cdn.example.com/assets/globo.formbuilder.bundle.96a1dd120b54.js",
    ]);
});

test("extracts parenthesized runtime parameters and public path", () => {
    const source = fixture("parenthesized-public-path-runtime.js");
    const manifests = parseJsChunkManifests(source);

    assert.equal(parseWebpackPublicPath(source), "/assets/");
    assert.deepEqual(manifests, [
        {
            type: "name.hash.js",
            filenames: [
                "dashboard.30eeaf10dd108d9f.js",
                "settings-panel.acc678ed6af0681c.js",
            ],
        },
    ]);
});
