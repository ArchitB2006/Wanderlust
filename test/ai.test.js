const assert = require("node:assert/strict");
const test = require("node:test");
const { app } = require("../app");

test("AI page is available from the website", async (t) => {
    const server = app.listen(0);
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/ai`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(html, /Ask Wanderlust AI/);
    assert.match(html, /href="\/ai"/);
    assert.match(html, /\/js\/ai-chat\.js/);
});

test("AI chat rejects invalid input before calling Gemini", async (t) => {
    const server = app.listen(0);
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            message: "Help me plan a trip",
            history: [{ role: "invalid", text: "bad history" }]
        })
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
        error: "Invalid conversation history."
    });
});

test("AI chat reports when the Gemini API key is missing", async (t) => {
    const originalApiKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const server = app.listen(0);
    t.after(() => {
        if (originalApiKey === undefined) {
            delete process.env.GEMINI_API_KEY;
        } else {
            process.env.GEMINI_API_KEY = originalApiKey;
        }

        return new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    });

    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Help me plan a trip" })
    });

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
        error: "Gemini is not configured. Add GEMINI_API_KEY to your .env file and restart the server."
    });
});
