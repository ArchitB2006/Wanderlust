const Listing = require("./models/listing.js");
const Review = require("./models/review.js");
const ExpressError = require("./utils/ExpressError.js");
const { listingSchema, reviewSchema, bookingSchema } = require("./schema.js");

module.exports.requireLogin = (req, res, next) => {
    if (!req.isAuthenticated()) {
        if (req.method === "GET") {
            req.session.redirectUrl = req.originalUrl;
        }
        if (req.headers.accept && req.headers.accept.includes("application/json")) {
            return res.status(401).json({ error: "You must be signed in to continue." });
        }
        req.flash("error", "You must be signed in to continue.");
        return res.redirect("/login");
    }
    next();
};

module.exports.saveRedirectUrl = (req, res, next) => {
    if (req.session.redirectUrl) {
        res.locals.redirectUrl = req.session.redirectUrl;
        delete req.session.redirectUrl;
    }
    next();
};

module.exports.isListingOwner = async (req, res, next) => {
    const { id } = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }
    if (listing.owner && !listing.owner.equals(req.user._id)) {
        req.flash("error", "You do not have permission to modify this listing.");
        return res.redirect(`/listings/${id}`);
    }
    next();
};

module.exports.isReviewAuthor = async (req, res, next) => {
    const { id, reviewId } = req.params;
    const review = await Review.findById(reviewId);
    if (!review) {
        throw new ExpressError("Review not found", 404);
    }
    if (review.author && !review.author.equals(req.user._id)) {
        req.flash("error", "You do not have permission to delete this review.");
        return res.redirect(`/listings/${id}`);
    }
    next();
};

module.exports.validateListing = (req, _, next) => {
    const { error } = listingSchema.validate(req.body, { abortEarly: false });
    if (error) {
        return next(new ExpressError(
            error.details.map((detail) => detail.message).join(", "),
            400
        ));
    }
    next();
};

module.exports.validateReview = (req, _, next) => {
    const { error } = reviewSchema.validate(req.body, { abortEarly: false });
    if (error) {
        return next(new ExpressError(
            error.details.map((el) => el.message).join(", "),
            400
        ));
    }
    next();
};

module.exports.validateBooking = (req, _, next) => {
    const { error } = bookingSchema.validate(req.body, { abortEarly: false });
    if (error) {
        return next(new ExpressError(
            error.details.map((el) => el.message).join(", "),
            400
        ));
    }
    next();
};
