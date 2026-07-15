const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);
const cliPath = path.join(__dirname, "..", "bin", "lazy-js-finder.js");
const fixturePath = path.join(
    __dirname,
    "fixtures",
    "parenthesized-public-path-runtime.js",
);
const expectedUrls = [
    "http://127.0.0.1:9999/assets/dashboard.30eeaf10dd108d9f.js",
    "http://127.0.0.1:9999/assets/settings-panel.acc678ed6af0681c.js",
];

async function runCli(args) {
    const { stdout } = await execFileAsync(process.execPath, [cliPath, ...args]);
    return stdout.trim().split("\n").filter(Boolean);
}

function createRuntimeServer() {
    const runtimeSource = fs.readFileSync(fixturePath);
    const server = http.createServer((request, response) => {
        if (request.url === "/app/runtime.js") {
            response.writeHead(200, { "content-type": "application/javascript" });
            response.end(runtimeSource);
            return;
        }

        response.writeHead(404);
        response.end("not found");
    });

    return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            resolve(server);
        });
    });
}

test("CLI returns the same URLs for runtime URL, local file, and JS directory modes", async (t) => {
    const server = await createRuntimeServer();
    t.after(() => server.close());

    const { port } = server.address();
    const runtimeUrl = `http://127.0.0.1:${port}/app/runtime.js`;
    const expected = expectedUrls.map((url) =>
        url.replace("127.0.0.1:9999", `127.0.0.1:${port}`),
    );

    const urlMode = await runCli(["--url", runtimeUrl, "--quiet"]);
    const fileMode = await runCli([
        "--file",
        fixturePath,
        "--base-url",
        runtimeUrl,
        "--quiet",
    ]);

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "lazy-js-finder-"));
    t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

    const jsDir = path.join(tempDir, "js-files");
    const urlsPath = path.join(tempDir, "js-urls.txt");
    fs.mkdirSync(jsDir);
    fs.copyFileSync(fixturePath, path.join(jsDir, "runtime.js"));
    fs.writeFileSync(urlsPath, `${runtimeUrl}\n`);

    const dirMode = await runCli([
        "--js-dir",
        jsDir,
        "--urls",
        urlsPath,
        "--quiet",
    ]);

    assert.deepEqual(urlMode, expected);
    assert.deepEqual(fileMode, expected);
    assert.deepEqual(dirMode, expected);
});
