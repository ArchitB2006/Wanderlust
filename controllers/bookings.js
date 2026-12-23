const Booking = require("../models/booking.js");
const Listing = require("../models/listing.js");
const ExpressError = require("../utils/ExpressError.js");

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const SERVICE_FEE_RATE = 0.12;

function normalizeUtcDate(input) {
    const date = new Date(input);
    date.setUTCHours(0, 0, 0, 0);
    return date;
}

module.exports.createBooking = async (req, res) => {
    const { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
        throw new ExpressError("Listing not found", 404);
    }

    if (listing.owner && listing.owner.equals(req.user._id)) {
        req.flash("error", "You cannot book your own listing.");
        return res.redirect(`/listings/${id}`);
    }

    const checkIn = normalizeUtcDate(req.body.booking.checkIn);
    const checkOut = normalizeUtcDate(req.body.booking.checkOut);
    const guests = Number(req.body.booking.guests);

    const today = normalizeUtcDate(new Date());
    if (checkIn < today) {
        req.flash("error", "Check-in date cannot be in the past.");
        return res.redirect(`/listings/${id}`);
    }

    const nights = Math.round((checkOut - checkIn) / MS_PER_DAY);
    if (nights < 1) {
        req.flash("error", "Check-out date must be at least one night after check-in.");
        return res.redirect(`/listings/${id}`);
    }

    const maxGuests = listing.maxGuests || 2;
    if (guests > maxGuests) {
        req.flash("error", `This stay allows a maximum of ${maxGuests} guests.`);
        return res.redirect(`/listings/${id}`);
    }

    const overlapping = await Booking.findOne({
        listing: listing._id,
        status: "confirmed",
        checkIn: { $lt: checkOut },
        checkOut: { $gt: checkIn }
    });

    if (overlapping) {
        req.flash("error", "Those dates are already booked. Please choose different dates.");
        return res.redirect(`/listings/${id}`);
    }

    const subtotal = listing.price * nights;
    const serviceFee = Math.round(subtotal * SERVICE_FEE_RATE);
    const totalPrice = subtotal + serviceFee;

    const booking = new Booking({
        listing: listing._id,
        guest: req.user._id,
        checkIn,
        checkOut,
        guests,
        nights,
        pricePerNight: listing.price,
        serviceFee,
        totalPrice,
        status: "confirmed"
    });

    await booking.save();
    req.flash("success", `Reservation confirmed for ${nights} night${nights > 1 ? "s" : ""}!`);
    res.redirect("/bookings");
};

module.exports.listBookings = async (req, res) => {
    const myTrips = await Booking.find({ guest: req.user._id })
        .populate("listing")
        .sort({ createdAt: -1 });

    const myListings = await Listing.find({ owner: req.user._id }).select("_id");
    const myListingIds = myListings.map((item) => item._id);

    const hostReservations = myListingIds.length > 0
        ? await Booking.find({ listing: { $in: myListingIds } })
            .populate("listing")
            .populate("guest")
            .sort({ checkIn: 1 })
        : [];

    res.render("bookings/index", {
        myTrips,
        hostReservations
    });
};

module.exports.cancelBooking = async (req, res) => {
    const { bookingId } = req.params;
    const booking = await Booking.findById(bookingId).populate("listing");

    if (!booking) {
        throw new ExpressError("Booking not found", 404);
    }

    const isGuest = booking.guest.equals(req.user._id);
    const isHost = booking.listing?.owner && booking.listing.owner.equals(req.user._id);

    if (!isGuest && !isHost) {
        req.flash("error", "You do not have permission to cancel this booking.");
        return res.redirect("/bookings");
    }

    booking.status = "cancelled";
    await booking.save();

    req.flash("success", "Booking cancelled.");
    res.redirect("/bookings");
};
