const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const passportLocalMongoose = require("passport-local-mongoose");
const passportLocalMongoosePlugin = passportLocalMongoose.default || passportLocalMongoose;

const UserSchema = new Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    name: {
        type: String,
        trim: true,
        default: ""
    },
    wishlist: [{
        type: Schema.Types.ObjectId,
        ref: "Listing"
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

UserSchema.virtual("displayName").get(function () {
    if (this.name && this.name.trim()) {
        return this.name.trim();
    }
    return this.email ? this.email.split("@")[0] : "Guest";
});

UserSchema.plugin(passportLocalMongoosePlugin, { usernameField: "email" });
module.exports = mongoose.model("User", UserSchema);