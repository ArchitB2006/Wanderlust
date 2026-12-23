const Joi = require("joi");
const { CATEGORIES } = require("./models/listing.js");

module.exports.listingSchema = Joi.object({
    title: Joi.string().trim().required(),
    description: Joi.string().trim().required(),
    price: Joi.number().required().min(0),
    location: Joi.string().trim().required(),
    country: Joi.string().trim().required(),
    image: Joi.string().trim().uri().allow("").optional(),
    category: Joi.string().valid(...CATEGORIES).optional(),
    maxGuests: Joi.number().integer().min(1).max(20).optional(),
    bedrooms: Joi.number().integer().min(0).max(20).optional(),
    bathrooms: Joi.number().min(0.5).max(20).optional(),
    amenities: Joi.alternatives().try(
        Joi.array().items(Joi.string().trim()),
        Joi.string().trim()
    ).optional()
}).required();

module.exports.reviewSchema = Joi.object({
    review: Joi.object({
        rating: Joi.number().required().min(1).max(5).messages({
            "any.required": "Rating is required.",
            "number.base": "Rating must be a number.",
            "number.min": "Rating must be between 1 and 5.",
            "number.max": "Rating must be between 1 and 5."
        }),
        comment: Joi.string().trim().required().min(3).messages({
            "any.required": "Review comment is required.",
            "string.empty": "Review comment is required.",
            "string.min": "Review comment must be at least 3 characters long."
        })
    }).required().messages({
        "any.required": "Review details are required."
    })
}).required().messages({
    "any.required": "Review data is required."
});

module.exports.bookingSchema = Joi.object({
    booking: Joi.object({
        checkIn: Joi.date().required().messages({
            "any.required": "Check-in date is required.",
            "date.base": "Please select a valid check-in date."
        }),
        checkOut: Joi.date().required().greater(Joi.ref("checkIn")).messages({
            "any.required": "Check-out date is required.",
            "date.base": "Please select a valid check-out date.",
            "date.greater": "Check-out date must be after check-in date."
        }),
        guests: Joi.number().integer().min(1).required().messages({
            "any.required": "Guest count is required.",
            "number.min": "At least 1 guest is required."
        })
    }).required()
}).required();