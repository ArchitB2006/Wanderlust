const User = require("../models/user.js");
const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");
const ExpressError = require("../utils/ExpressError.js");

module.exports.renderSignup = (req, res) => {
    res.render("users/signup");
};

module.exports.signup = async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";

    if (!email || !password) {
        return res.status(400).render("users/signup", {
            error: "Email and password are required."
        });
    }

    let user;
    try {
        user = await User.register(new User({ email, name }), password);
    } catch (error) {
        if (error.name === "UserExistsError" || error.code === 11000) {
            return res.status(409).render("users/signup", {
                error: "An account with this email already exists."
            });
        }
        throw error;
    }

    await new Promise((resolve, reject) => {
        req.login(user, (error) => (error ? reject(error) : resolve()));
    });

    req.flash("success", "Welcome to Wanderlust!");
    res.redirect("/listings");
};

module.exports.renderLogin = (req, res) => {
    res.render("users/login");
};

module.exports.login = async (req, res) => {
    req.flash("success", "Welcome back to Wanderlust!");
    const target = res.locals.redirectUrl || "/listings";
    res.redirect(target);
};

module.exports.logout = (req, res, next) => {
    req.logout((error) => {
        if (error) return next(error);
        req.flash("success", "Logged out successfully.");
        res.redirect("/listings");
    });
};

module.exports.renderDashboard = async (req, res) => {
    const user = await User.findById(req.user._id).populate({
        path: "wishlist",
        populate: { path: "reviews", select: "rating" }
    });

    const hostedListings = await Listing.find({ owner: req.user._id })
        .populate("reviews", "rating")
        .sort({ createdAt: -1 });

    const confirmedTripsCount = await Booking.countDocuments({
        guest: req.user._id,
        status: "confirmed"
    });

    res.render("users/dashboard", {
        profileUser: user,
        hostedListings,
        wishlistListings: user?.wishlist || [],
        confirmedTripsCount
    });
};

module.exports.renderWishlist = async (req, res) => {
    const user = await User.findById(req.user._id).populate({
        path: "wishlist",
        populate: { path: "reviews", select: "rating" }
    });

    res.render("users/wishlist", {
        listings: user?.wishlist || []
    });
};

module.exports.toggleWishlist = async (req, res) => {
    const { listingId } = req.params;
    const listing = await Listing.findById(listingId);

    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }

    const user = await User.findById(req.user._id);
    const exists = user.wishlist.some((id) => id.equals(listing._id));

    if (exists) {
        user.wishlist.pull(listing._id);
    } else {
        user.wishlist.push(listing._id);
    }
    await user.save();

    if (req.headers.accept && req.headers.accept.includes("application/json")) {
        return res.json({ wishlisted: !exists });
    }

    req.flash("success", exists ? "Removed from wishlist." : "Saved to wishlist!");
    res.redirect(req.get("Referrer") || `/listings/${listingId}`);
};
