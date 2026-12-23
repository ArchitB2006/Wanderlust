const express = require("express");
const passport = require("passport");
const wrapAsync = require("../utils/wrapAsync.js");
const { requireLogin, saveRedirectUrl } = require("../middleware.js");
const userController = require("../controllers/users.js");

const router = express.Router();

router.route("/signup")
    .get(userController.renderSignup)
    .post(wrapAsync(userController.signup));

router.route("/login")
    .get(userController.renderLogin)
    .post(
        saveRedirectUrl,
        passport.authenticate("local", {
            failureRedirect: "/login",
            failureFlash: true
        }),
        wrapAsync(userController.login)
    );

router.post("/logout", userController.logout);

router.get("/dashboard", requireLogin, wrapAsync(userController.renderDashboard));
router.get("/wishlist", requireLogin, wrapAsync(userController.renderWishlist));
router.post("/wishlist/:listingId", requireLogin, wrapAsync(userController.toggleWishlist));

module.exports = router;