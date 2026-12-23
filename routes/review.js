const express = require("express");
const router = express.Router({ mergeParams: true });
const wrapAsync = require("../utils/wrapAsync.js");
const { requireLogin, isReviewAuthor, validateReview } = require("../middleware.js");
const reviewController = require("../controllers/reviews.js");

router.post("/", requireLogin, validateReview, wrapAsync(reviewController.createReview));

router.delete("/:reviewId", requireLogin, isReviewAuthor, wrapAsync(reviewController.destroyReview));

module.exports = router;
