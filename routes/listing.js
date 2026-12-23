const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { requireLogin, isListingOwner, validateListing } = require("../middleware.js");
const listingController = require("../controllers/listings.js");

router.route("/")
    .get(wrapAsync(listingController.index))
    .post(requireLogin, validateListing, wrapAsync(listingController.createListing));

router.get("/new", requireLogin, listingController.renderNewForm);

router.route("/:id")
    .get(wrapAsync(listingController.showListing))
    .put(requireLogin, isListingOwner, validateListing, wrapAsync(listingController.updateListing))
    .delete(requireLogin, isListingOwner, wrapAsync(listingController.destroyListing));

router.get("/:id/edit", requireLogin, isListingOwner, wrapAsync(listingController.renderEditForm));

module.exports = router;
