require("dotenv").config();

const mongoose = require("mongoose");
const { data } = require("./data.js");
const Listing = require("../models/listing.js");
const Review = require("../models/review.js");
const User = require("../models/user.js");
const Booking = require("../models/booking.js");

const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/wanderlust";

const LOCATION_METADATA = {
    "Malibu": { category: "Beachfront", maxGuests: 4, bedrooms: 2, bathrooms: 2, amenities: ["Wi-Fi", "Kitchen", "Ocean view", "Air conditioning", "Free parking"], geometry: { lat: 34.0259, lng: -118.7798 } },
    "New York City": { category: "Iconic Cities", maxGuests: 3, bedrooms: 1, bathrooms: 1, amenities: ["Wi-Fi", "Kitchen", "Workspace", "Air conditioning", "Self check-in"], geometry: { lat: 40.7128, lng: -74.006 } },
    "Aspen": { category: "Mountains", maxGuests: 6, bedrooms: 3, bathrooms: 2.5, amenities: ["Wi-Fi", "Kitchen", "Mountain view", "Fireplace", "Free parking"], geometry: { lat: 39.1911, lng: -106.8175 } },
    "Florence": { category: "Castles", maxGuests: 8, bedrooms: 4, bathrooms: 3, amenities: ["Wi-Fi", "Kitchen", "Pool", "Free parking", "Washer"], geometry: { lat: 43.7696, lng: 11.2558 } },
    "Portland": { category: "Cabins", maxGuests: 2, bedrooms: 1, bathrooms: 1, amenities: ["Wi-Fi", "Fireplace", "Pets allowed", "Self check-in"], geometry: { lat: 45.5152, lng: -122.6784 } },
    "Cancun": { category: "Beachfront", maxGuests: 4, bedrooms: 2, bathrooms: 2, amenities: ["Wi-Fi", "Pool", "Ocean view", "Air conditioning"], geometry: { lat: 21.1619, lng: -86.8515 } },
    "Lake Tahoe": { category: "Lakefront", maxGuests: 5, bedrooms: 2, bathrooms: 1.5, amenities: ["Wi-Fi", "Kitchen", "Fireplace", "Free parking", "Pets allowed"], geometry: { lat: 39.0968, lng: -120.0324 } },
    "Los Angeles": { category: "Iconic Cities", maxGuests: 4, bedrooms: 2, bathrooms: 2, amenities: ["Wi-Fi", "Kitchen", "Pool", "Air conditioning", "Workspace"], geometry: { lat: 34.0522, lng: -118.2437 } },
    "Verbier": { category: "Arctic", maxGuests: 6, bedrooms: 3, bathrooms: 2, amenities: ["Wi-Fi", "Kitchen", "Mountain view", "Fireplace"], geometry: { lat: 46.0961, lng: 7.2286 } },
    "Serengeti National Park": { category: "Camping", maxGuests: 4, bedrooms: 2, bathrooms: 2, amenities: ["Wi-Fi", "Free parking", "Self check-in"], geometry: { lat: -2.3333, lng: 34.8333 } },
    "Amsterdam": { category: "Iconic Cities", maxGuests: 4, bedrooms: 2, bathrooms: 1, amenities: ["Wi-Fi", "Kitchen", "Workspace", "Washer"], geometry: { lat: 52.3676, lng: 4.9041 } },
    "Fiji": { category: "Amazing Pools", maxGuests: 10, bedrooms: 5, bathrooms: 5, amenities: ["Wi-Fi", "Pool", "Ocean view", "Kitchen", "Air conditioning"], geometry: { lat: -17.7134, lng: 178.065 } },
    "Cotswolds": { category: "Farms", maxGuests: 4, bedrooms: 2, bathrooms: 1, amenities: ["Wi-Fi", "Kitchen", "Fireplace", "Free parking", "Pets allowed"], geometry: { lat: 51.833, lng: -1.8433 } },
    "Boston": { category: "Iconic Cities", maxGuests: 4, bedrooms: 2, bathrooms: 1.5, amenities: ["Wi-Fi", "Kitchen", "Workspace", "Air conditioning"], geometry: { lat: 42.3601, lng: -71.0589 } },
    "Bali": { category: "Beachfront", maxGuests: 4, bedrooms: 2, bathrooms: 2, amenities: ["Wi-Fi", "Pool", "Ocean view", "Air conditioning"], geometry: { lat: -8.3405, lng: 115.092 } },
    "Banff": { category: "Mountains", maxGuests: 5, bedrooms: 2, bathrooms: 1.5, amenities: ["Wi-Fi", "Kitchen", "Mountain view", "Fireplace", "Free parking"], geometry: { lat: 51.1784, lng: -115.5708 } },
    "Miami": { category: "Iconic Cities", maxGuests: 4, bedrooms: 1, bathrooms: 1, amenities: ["Wi-Fi", "Pool", "Air conditioning", "Ocean view"], geometry: { lat: 25.7617, lng: -80.1918 } },
    "Phuket": { category: "Amazing Pools", maxGuests: 6, bedrooms: 3, bathrooms: 3, amenities: ["Wi-Fi", "Pool", "Kitchen", "Ocean view", "Air conditioning"], geometry: { lat: 7.8804, lng: 98.3923 } },
    "Scottish Highlands": { category: "Castles", maxGuests: 8, bedrooms: 4, bathrooms: 3, amenities: ["Wi-Fi", "Kitchen", "Fireplace", "Mountain view", "Free parking"], geometry: { lat: 57.12, lng: -4.71 } },
    "Dubai": { category: "Amazing Pools", maxGuests: 6, bedrooms: 3, bathrooms: 3, amenities: ["Wi-Fi", "Pool", "Air conditioning", "Free parking"], geometry: { lat: 25.2048, lng: 55.2708 } },
    "Montana": { category: "Cabins", maxGuests: 5, bedrooms: 2, bathrooms: 1, amenities: ["Wi-Fi", "Kitchen", "Fireplace", "Pets allowed", "Mountain view"], geometry: { lat: 46.8797, lng: -110.3626 } },
    "Mykonos": { category: "Beachfront", maxGuests: 6, bedrooms: 3, bathrooms: 3, amenities: ["Wi-Fi", "Pool", "Ocean view", "Air conditioning"], geometry: { lat: 37.4467, lng: 25.3289 } },
    "Costa Rica": { category: "Camping", maxGuests: 3, bedrooms: 1, bathrooms: 1, amenities: ["Wi-Fi", "Ocean view", "Self check-in"], geometry: { lat: 9.7489, lng: -83.7534 } },
    "Charleston": { category: "Trending", maxGuests: 4, bedrooms: 2, bathrooms: 1.5, amenities: ["Wi-Fi", "Kitchen", "Air conditioning", "Workspace"], geometry: { lat: 32.7765, lng: -79.9311 } },
    "Tokyo": { category: "Iconic Cities", maxGuests: 3, bedrooms: 1, bathrooms: 1, amenities: ["Wi-Fi", "Kitchen", "Workspace", "Air conditioning", "Self check-in"], geometry: { lat: 35.6762, lng: 139.6503 } },
    "New Hampshire": { category: "Lakefront", maxGuests: 4, bedrooms: 2, bathrooms: 1, amenities: ["Wi-Fi", "Kitchen", "Fireplace", "Free parking"], geometry: { lat: 43.1939, lng: -71.5724 } },
    "Maldives": { category: "Amazing Pools", maxGuests: 4, bedrooms: 2, bathrooms: 2, amenities: ["Wi-Fi", "Pool", "Ocean view", "Air conditioning"], geometry: { lat: 3.2028, lng: 73.2207 } }
};

async function getOrCreateUser(email, name, password) {
    let user = await User.findOne({ email });
    if (!user) {
        user = await User.register(new User({ email, name }), password);
    }
    return user;
}

async function initDB() {
    await mongoose.connect(MONGO_URL);
    console.log("MongoDB connected");

    try {
        await User.collection.dropIndex("username_1");
        console.log("Dropped stale username_1 index.");
    } catch (_) {
        // Index does not exist, safe to ignore
    }

    const hostUser = await getOrCreateUser("host@wanderlust.com", "Wanderlust Host", "wanderlust123");
    const travelerUser = await getOrCreateUser("traveler@wanderlust.com", "Aarav Traveler", "wanderlust123");

    await Booking.deleteMany({});
    await Review.deleteMany({});
    await Listing.deleteMany({});

    const enrichedListings = data.map((listing) => {
        const meta = LOCATION_METADATA[listing.location] || {
            category: "Trending",
            maxGuests: 4,
            bedrooms: 2,
            bathrooms: 1,
            amenities: ["Wi-Fi", "Kitchen", "Air conditioning"],
            geometry: undefined
        };

        return {
            ...listing,
            image: typeof listing.image === "string" ? listing.image : listing.image.url,
            owner: hostUser._id,
            category: meta.category,
            maxGuests: meta.maxGuests,
            bedrooms: meta.bedrooms,
            bathrooms: meta.bathrooms,
            amenities: meta.amenities,
            geometry: meta.geometry
        };
    });

    const insertedListings = await Listing.insertMany(enrichedListings);

    // Seed sample reviews on the first 8 listings
    const sampleComments = [
        { rating: 5, comment: "Absolutely breathtaking views and spotless interiors. Would love to stay again!" },
        { rating: 5, comment: "The host was super responsive and check-in was seamless. Great value." },
        { rating: 4, comment: "Wonderful location close to local cafes and scenic trails. Very cozy!" },
        { rating: 5, comment: "Exceeded all expectations—felt like a true home away from home." }
    ];

    for (let i = 0; i < Math.min(8, insertedListings.length); i++) {
        const sample = sampleComments[i % sampleComments.length];
        const review = await Review.create({
            rating: sample.rating,
            comment: sample.comment,
            author: travelerUser._id
        });
        insertedListings[i].reviews.push(review._id);
        await insertedListings[i].save();
    }

    console.log(`Seeded ${insertedListings.length} listings, sample reviews, and demo users.`);
}

initDB()
    .catch((err) => {
        console.error("Database initialization failed:", err.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });