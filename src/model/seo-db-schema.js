const mongoose = require("mongoose");

const Schema = mongoose.Schema;

const backlinkSchema = new mongoose.Schema({
    url: { type: String, required: true, unique : true},
    backlinkType: { type: String, required: true }, // e.g., "Social Bookmarking", "Business Listing"
    domainAuthority: { type: Number, required: true },
    spamScore: { type: Number, required: true },
    niche : {type: String, required : true},
    status: {type: String, required: true}, // e.g  Verified, Not verified, Working, Not Working
    createdBy: {type: String, required : true},
    createdAt: {type: Date, default : Date.now},
    notes: { type: String },
}, { timestamps: true });

const Backlink = mongoose.model('Backlink', backlinkSchema);

module.exports = Backlink;
