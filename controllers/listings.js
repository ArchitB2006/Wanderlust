const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");
const ExpressError = require("../utils/ExpressError.js");
const { CATEGORIES, AMENITIES } = Listing;

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeAmenities(raw) {
    if (!raw) return [];
    const list = Array.isArray(raw) ? raw : [raw];
    return list
        .map((item) => String(item).trim())
        .filter((item) => AMENITIES.includes(item));
}

function computeAvgRating(reviews) {
    if (!reviews || reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    return Number((sum / reviews.length).toFixed(1));
}

module.exports.index = async (req, res) => {
    const {
        q = "",
        category = "",
        minPrice = "",
        maxPrice = "",
        guests = "",
        sort = "featured"
    } = req.query;

    const filter = {};
    const searchTerm = typeof q === "string" ? q.trim() : "";

    if (searchTerm) {
        const regex = new RegExp(escapeRegex(searchTerm), "i");
        filter.$or = [
            { title: regex },
            { location: regex },
            { country: regex },
            { category: regex }
        ];
    }

    if (category && CATEGORIES.includes(category)) {
        filter.category = category;
    }

    const parsedMin = minPrice !== "" ? Number(minPrice) : null;
    const parsedMax = maxPrice !== "" ? Number(maxPrice) : null;
    if (
        (parsedMin !== null && !Number.isNaN(parsedMin) && parsedMin >= 0) ||
        (parsedMax !== null && !Number.isNaN(parsedMax) && parsedMax >= 0)
    ) {
        filter.price = {};
        if (parsedMin !== null && !Number.isNaN(parsedMin) && parsedMin >= 0) {
            filter.price.$gte = parsedMin;
        }
        if (parsedMax !== null && !Number.isNaN(parsedMax) && parsedMax >= 0) {
            filter.price.$lte = parsedMax;
        }
    }

    const parsedGuests = guests !== "" ? Number(guests) : null;
    if (parsedGuests !== null && !Number.isNaN(parsedGuests) && parsedGuests > 0) {
        filter.maxGuests = { $gte: parsedGuests };
    }

    let sortOption = { createdAt: -1 };
    if (sort === "price-asc") sortOption = { price: 1 };
    else if (sort === "price-desc") sortOption = { price: -1 };
    else if (sort === "newest") sortOption = { createdAt: -1 };

    const rawListings = await Listing.find(filter)
        .populate("reviews", "rating")
        .sort(sortOption);

    let listings = rawListings.map((doc) => {
        const obj = doc.toObject();
        obj.avgRating = computeAvgRating(obj.reviews);
        obj.reviewCount = obj.reviews ? obj.reviews.length : 0;
        return obj;
    });

    if (sort === "rating") {
        listings.sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
    }

    const wishlistIds = new Set(
        (req.user?.wishlist || []).map((id) => id.toString())
    );

    res.render("listings/index", {
        listings,
        categories: CATEGORIES,
        wishlistIds,
        filters: {
            q: searchTerm,
            category,
            minPrice,
            maxPrice,
            guests,
            sort
        }
    });
};

module.exports.renderNewForm = (req, res) => {
    res.render("listings/new", {
        categories: CATEGORIES,
        amenitiesList: AMENITIES
    });
};

module.exports.createListing = async (req, res) => {
    const payload = { ...req.body };
    payload.amenities = normalizeAmenities(req.body.amenities);
    payload.owner = req.user._id;

    const listing = new Listing(payload);
    await listing.save();
    req.flash("success", "Listing created successfully!");
    res.redirect(`/listings/${listing._id}`);
};

module.exports.showListing = async (req, res) => {
    const { id } = req.params;
    const listing = await Listing.findById(id)
        .populate("owner")
        .populate({
            path: "reviews",
            populate: { path: "author" }
        });

    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const upcomingBookings = await Booking.find({
        listing: listing._id,
        status: "confirmed",
        checkOut: { $gte: today }
    })
        .select("checkIn checkOut")
        .sort({ checkIn: 1 });

    const avgRating = computeAvgRating(listing.reviews);
    const isWishlisted = Boolean(
        req.user?.wishlist?.some((wid) => wid.toString() === listing._id.toString())
    );

    res.render("listings/show", {
        listing,
        avgRating,
        upcomingBookings,
        isWishlisted
    });
};

module.exports.renderEditForm = async (req, res) => {
    const { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }

    res.render("listings/edit", {
        listing,
        categories: CATEGORIES,
        amenitiesList: AMENITIES
    });
};

module.exports.updateListing = async (req, res) => {
    const { id } = req.params;
    const payload = { ...req.body };
    payload.amenities = normalizeAmenities(req.body.amenities);

    const listing = await Listing.findByIdAndUpdate(id, payload, {
        runValidators: true,
        new: true
    });

    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }

    req.flash("success", "Listing updated successfully!");
    res.redirect(`/listings/${id}`);
};

module.exports.destroyListing = async (req, res) => {
    const { id } = req.params;
    const listing = await Listing.findByIdAndDelete(id);

    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }

    req.flash("success", "Listing deleted successfully.");
    res.redirect("/listings");
};
