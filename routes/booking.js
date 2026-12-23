const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { requireLogin, validateBooking } = require("../middleware.js");
const bookingController = require("../controllers/bookings.js");

router.post("/listings/:id/bookings", requireLogin, validateBooking, wrapAsync(bookingController.createBooking));
router.get("/bookings", requireLogin, wrapAsync(bookingController.listBookings));
router.post("/bookings/:bookingId/cancel", requireLogin, wrapAsync(bookingController.cancelBooking));

module.exports = router;
