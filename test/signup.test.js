const assert = require("node:assert/strict");
const test = require("node:test");
const { app } = require("../app");

async function startServer(t) {
    const server = app.listen(0);
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    await new Promise((resolve) => server.once("listening", resolve));
    return `http://127.0.0.1:${server.address().port}`;
}

test("signup page renders the signup form", async (t) => {
    const baseUrl = await startServer(t);
    const response = await fetch(`${baseUrl}/signup`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(html, /name="email"/);
    assert.match(html, /action="\/signup"/);
});

test("login page renders the login form", async (t) => {
    const baseUrl = await startServer(t);
    const response = await fetch(`${baseUrl}/login`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(html, /name="email"/);
    assert.match(html, /name="password"/);
    assert.match(html, /action="\/login"/);
    assert.match(html, /href="\/login">Log in<\/a>/);
});

test("signup rejects missing email or password", async (t) => {
    const baseUrl = await startServer(t);
    const response = await fetch(`${baseUrl}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "email="
    });
    const html = await response.text();

    assert.equal(response.status, 400);
    assert.match(html, /Email and password are required/);
});
