require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const cookieParser = require("cookie-parser");
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");

const ExpressError = require("./utils/ExpressError.js");
const User = require("./models/user.js");
const userRouter = require("./routes/user.js");
const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const bookingRouter = require("./routes/booking.js");
const aiRouter = require("./routes/ai.js");

const app = express();
const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/wanderlust";
const PORT = process.env.PORT || 8080;

app.engine("ejs", ejsMate);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));

const sessionOptions = {
    secret: process.env.SESSION_SECRET || "development-only-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 24 * 7,
        httpOnly: true
    }
};

app.use(session(sessionOptions));
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
passport.use(new LocalStrategy({ usernameField: "email" }, User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use((req, res, next) => {
    res.locals.currentPath = req.path;
    res.locals.currentUser = req.user || null;
    res.locals.success = req.flash("success").join(" ");
    res.locals.error = req.flash("error").join(" ");
    res.locals.searchQuery = typeof req.query?.q === "string" ? req.query.q : "";
    next();
});

// Connect to MongoDB
async function connectDB() {
    await mongoose.connect(MONGO_URL);
    console.log("MongoDB connected");
}

// Routes
app.use("/api/ai", aiRouter);
app.use("/", userRouter);
app.use("/listings", listingRouter);
app.use("/listings/:id/reviews", reviewRouter);
app.use("/", bookingRouter);

app.get("/", (req, res) => {
    res.redirect("/listings");
});

app.get("/ai", (req, res) => {
    res.render("ai");
});

app.get("/privacy", (req, res) => {
    res.render("legal/privacy");
});

app.get("/terms", (req, res) => {
    res.render("legal/terms");
});

// 404 handler
app.all(/.*/, (req, res, next) => {
    next(new ExpressError("Page Not Found", 404));
});

// Error handling middleware
app.use((err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Something went wrong";

    if (err.name === "CastError") {
        statusCode = 404;
        message = "Requested resource was not found.";
    } else if (err.name === "ValidationError") {
        statusCode = 400;
    }

    if (req.headers.accept && req.headers.accept.includes("application/json")) {
        return res.status(statusCode).json({ error: message });
    }

    res.status(statusCode).render("error.ejs", {
        message,
        statusCode
    });
});

if (require.main === module) {
    connectDB()
        .then(() => {
            app.listen(PORT, () => {
                console.log(`Server is running on port ${PORT}`);
            });
        })
        .catch((err) => {
            console.error(err);
            process.exit(1);
        });
}

module.exports = {
    app,
    connectDB
};
