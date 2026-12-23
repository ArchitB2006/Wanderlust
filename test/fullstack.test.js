const assert = require("node:assert/strict");
const test = require("node:test");
const mongoose = require("mongoose");

process.env.MONGO_URL = "mongodb://127.0.0.1:27017/wanderlust_test";
const { app, connectDB } = require("../app");
const Listing = require("../models/listing");
const Booking = require("../models/booking");
const Review = require("../models/review");
const User = require("../models/user");

function extractCookies(response, jar = {}) {
    const setCookies = response.headers.getSetCookie
        ? response.headers.getSetCookie()
        : [];
    for (const raw of setCookies) {
        const pair = raw.split(";")[0];
        const eqIdx = pair.indexOf("=");
        if (eqIdx > 0) {
            jar[pair.slice(0, eqIdx).trim()] = pair.slice(eqIdx + 1).trim();
        }
    }
    return jar;
}

function cookieHeader(jar) {
    return Object.entries(jar)
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
}

async function startServer(t) {
    const server = app.listen(0);
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
    }));
    await new Promise((resolve) => server.once("listening", resolve));
    return `http://127.0.0.1:${server.address().port}`;
}

test("legal routes and unauthenticated route guards", async (t) => {
    const baseUrl = await startServer(t);

    const privacy = await fetch(`${baseUrl}/privacy`);
    assert.equal(privacy.status, 200);
    assert.match(await privacy.text(), /Privacy Policy/);

    const terms = await fetch(`${baseUrl}/terms`);
    assert.equal(terms.status, 200);
    assert.match(await terms.text(), /Terms of Service/);

    for (const protectedPath of ["/listings/new", "/bookings", "/dashboard", "/wishlist"]) {
        const res = await fetch(`${baseUrl}${protectedPath}`, { redirect: "manual" });
        assert.equal(res.status, 302, `${protectedPath} should redirect`);
        assert.equal(res.headers.get("location"), "/login");
    }

    const apiWishlist = await fetch(`${baseUrl}/wishlist/000000000000000000000000`, {
        method: "POST",
        headers: { Accept: "application/json" }
    });
    assert.equal(apiWishlist.status, 401);
});

test("full Airbnb flow: signup, create listing, search/filter, ownership guard, booking & overlap, review, wishlist", async (t) => {
    await connectDB();
    await mongoose.connection.dropDatabase();

    t.after(async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });

    const baseUrl = await startServer(t);
    const hostJar = {};
    const guestJar = {};

    // 1. Signup Host
    const hostSignup = await fetch(`${baseUrl}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            name: "Host Priya",
            email: "host_test@wanderlust.com",
            password: "password123"
        }),
        redirect: "manual"
    });
    assert.equal(hostSignup.status, 302);
    extractCookies(hostSignup, hostJar);

    // 2. Signup Guest
    const guestSignup = await fetch(`${baseUrl}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            name: "Guest Kabir",
            email: "guest_test@wanderlust.com",
            password: "password123"
        }),
        redirect: "manual"
    });
    assert.equal(guestSignup.status, 302);
    extractCookies(guestSignup, guestJar);

    // 3. Host creates listing
    const createBody = new URLSearchParams({
        title: "Cliffside Villa Goa",
        price: "4000",
        category: "Beachfront",
        maxGuests: "4",
        bedrooms: "2",
        bathrooms: "2",
        description: "Sunset views over the Arabian Sea.",
        location: "Anjuna, Goa",
        country: "India",
        image: ""
    });
    createBody.append("amenities", "Wi-Fi");
    createBody.append("amenities", "Pool");

    const createRes = await fetch(`${baseUrl}/listings`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Cookie: cookieHeader(hostJar)
        },
        body: createBody,
        redirect: "manual"
    });
    assert.equal(createRes.status, 302);
    const createdLocation = createRes.headers.get("location");
    assert.match(createdLocation, /^\/listings\/[a-f0-9]{24}$/);
    const listingId = createdLocation.split("/").pop();

    // 4. Search & category filter on /listings
    const searchHit = await fetch(`${baseUrl}/listings?q=Anjuna&category=Beachfront`);
    assert.equal(searchHit.status, 200);
    assert.match(await searchHit.text(), /Cliffside Villa Goa/);

    const searchMiss = await fetch(`${baseUrl}/listings?category=Arctic`);
    assert.equal(searchMiss.status, 200);
    assert.doesNotMatch(await searchMiss.text(), /Cliffside Villa Goa/);

    // 5. Ownership guard: Guest cannot delete Host's listing
    const unauthorizedDel = await fetch(`${baseUrl}/listings/${listingId}?_method=DELETE`, {
        method: "POST",
        headers: { Cookie: cookieHeader(guestJar) },
        redirect: "manual"
    });
    assert.equal(unauthorizedDel.status, 302);
    assert.ok(await Listing.findById(listingId), "Listing must still exist after unauthorized delete");

    // 6. Guest books the stay (3 nights)
    const today = new Date();
    const checkInDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 10));
    const checkOutDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 13));
    const checkInStr = checkInDate.toISOString().split("T")[0];
    const checkOutStr = checkOutDate.toISOString().split("T")[0];

    const bookRes = await fetch(`${baseUrl}/listings/${listingId}/bookings`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Cookie: cookieHeader(guestJar)
        },
        body: new URLSearchParams({
            "booking[checkIn]": checkInStr,
            "booking[checkOut]": checkOutStr,
            "booking[guests]": "2"
        }),
        redirect: "manual"
    });
    assert.equal(bookRes.status, 302);
    assert.equal(bookRes.headers.get("location"), "/bookings");

    const bookings = await Booking.find({ listing: listingId });
    assert.equal(bookings.length, 1);
    assert.equal(bookings[0].nights, 3);
    assert.equal(bookings[0].serviceFee, 1440);
    assert.equal(bookings[0].totalPrice, 13440);
    assert.equal(bookings[0].status, "confirmed");

    // 7. Overlapping booking must be rejected
    const overlapRes = await fetch(`${baseUrl}/listings/${listingId}/bookings`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Cookie: cookieHeader(guestJar)
        },
        body: new URLSearchParams({
            "booking[checkIn]": checkInStr,
            "booking[checkOut]": checkOutStr,
            "booking[guests]": "2"
        }),
        redirect: "manual"
    });
    assert.equal(overlapRes.status, 302);
    assert.equal(overlapRes.headers.get("location"), `/listings/${listingId}`);
    assert.equal(await Booking.countDocuments({ listing: listingId }), 1);

    // 8. Guest views /bookings and cancels reservation
    const tripsPage = await fetch(`${baseUrl}/bookings`, {
        headers: { Cookie: cookieHeader(guestJar) }
    });
    assert.equal(tripsPage.status, 200);
    assert.match(await tripsPage.text(), /Cliffside Villa Goa/);

    const cancelRes = await fetch(`${baseUrl}/bookings/${bookings[0]._id}/cancel`, {
        method: "POST",
        headers: { Cookie: cookieHeader(guestJar) },
        redirect: "manual"
    });
    assert.equal(cancelRes.status, 302);
    const updatedBooking = await Booking.findById(bookings[0]._id);
    assert.equal(updatedBooking.status, "cancelled");

    // 9. Guest posts a review and Host cannot delete it, but Guest can
    const reviewRes = await fetch(`${baseUrl}/listings/${listingId}/reviews`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Cookie: cookieHeader(guestJar)
        },
        body: new URLSearchParams({
            "review[rating]": "5",
            "review[comment]": "Amazing sunset view and pool!"
        }),
        redirect: "manual"
    });
    assert.equal(reviewRes.status, 302);

    const listingWithReview = await Listing.findById(listingId);
    assert.equal(listingWithReview.reviews.length, 1);
    const reviewId = listingWithReview.reviews[0].toString();

    await fetch(`${baseUrl}/listings/${listingId}/reviews/${reviewId}?_method=DELETE`, {
        method: "POST",
        headers: { Cookie: cookieHeader(hostJar) },
        redirect: "manual"
    });
    assert.ok(await Review.findById(reviewId), "Host should not delete guest review");

    // 10. Wishlist toggle
    const wishOn = await fetch(`${baseUrl}/wishlist/${listingId}`, {
        method: "POST",
        headers: {
            Accept: "application/json",
            Cookie: cookieHeader(guestJar)
        }
    });
    assert.equal(wishOn.status, 200);
    assert.deepEqual(await wishOn.json(), { wishlisted: true });

    const guestDoc = await User.findOne({ email: "guest_test@wanderlust.com" });
    assert.equal(guestDoc.wishlist.length, 1);
});
