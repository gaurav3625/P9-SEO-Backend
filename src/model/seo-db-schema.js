const mongoose = require("mongoose");

const Schema = mongoose.Schema;

const backlinkSchema = new mongoose.Schema({
    url: { type: String, required: true },
    domainAuthority: { type: Number, required: true },
    spamScore: { type: Number, required: true },
    backlinkType: { type: String, required: true }, // e.g., "Social Bookmarking", "Business Listing"
    isWorking: {type: Boolean, default: true} 
}, { timestamps: true });

const Backlink = mongoose.model('Backlink', backlinkSchema);

module.exports = Backlink;
