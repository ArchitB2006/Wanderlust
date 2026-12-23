const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ejs = require("ejs");

const viewsDirectory = path.join(__dirname, "..", "views");

function getEjsFiles(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            return getEjsFiles(entryPath);
        }
        return entry.name.endsWith(".ejs") ? [entryPath] : [];
    });
}

test("all EJS templates compile", () => {
    for (const filename of getEjsFiles(viewsDirectory)) {
        assert.doesNotThrow(
            () => ejs.compile(fs.readFileSync(filename, "utf8"), { filename }),
            `Template failed to compile: ${path.relative(viewsDirectory, filename)}`
        );
    }
});
