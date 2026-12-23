const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./review.js");

const CATEGORIES = [
    "Trending",
    "Beachfront",
    "Mountains",
    "Iconic Cities",
    "Cabins",
    "Castles",
    "Amazing Pools",
    "Camping",
    "Farms",
    "Lakefront",
    "Arctic"
];

const AMENITIES = [
    "Wi-Fi",
    "Kitchen",
    "Air conditioning",
    "Free parking",
    "Pool",
    "Workspace",
    "Washer",
    "Ocean view",
    "Mountain view",
    "Fireplace",
    "Pets allowed",
    "Self check-in"
];

const DEFAULT_LISTING_IMAGE =
    "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80";

const listingSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    image: {
        default: DEFAULT_LISTING_IMAGE,
        type: String,
        set: (v) => (!v || v.trim() === "" ? DEFAULT_LISTING_IMAGE : v.trim())
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    location: {
        type: String,
        required: true,
        trim: true
    },
    country: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        enum: CATEGORIES,
        default: "Trending"
    },
    maxGuests: {
        type: Number,
        default: 2,
        min: 1,
        max: 20
    },
    bedrooms: {
        type: Number,
        default: 1,
        min: 0,
        max: 20
    },
    bathrooms: {
        type: Number,
        default: 1,
        min: 0.5,
        max: 20
    },
    amenities: {
        type: [String],
        default: ["Wi-Fi", "Kitchen"]
    },
    geometry: {
        lat: { type: Number },
        lng: { type: Number }
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User"
    },
    reviews: [{
        type: Schema.Types.ObjectId,
        ref: "Review"
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

listingSchema.post("findOneAndDelete", async function (listing) {
    if (!listing) return;
    if (listing.reviews && listing.reviews.length > 0) {
        await Review.deleteMany({
            _id: { $in: listing.reviews }
        });
    }
    const Booking = mongoose.models.Booking;
    if (Booking) {
        await Booking.deleteMany({ listing: listing._id });
    }
    const User = mongoose.models.User;
    if (User) {
        await User.updateMany(
            { wishlist: listing._id },
            { $pull: { wishlist: listing._id } }
        );
    }
});

const Listing = mongoose.model("Listing", listingSchema);
module.exports = Listing;
module.exports.CATEGORIES = CATEGORIES;
module.exports.AMENITIES = AMENITIES;
module.exports.DEFAULT_LISTING_IMAGE = DEFAULT_LISTING_IMAGE;