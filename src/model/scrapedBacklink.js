const mongoose = require('mongoose');

const scrapedBacklinkSchema = new mongoose.Schema({
    url: { type: String, required: true, unique: true },
    anchor: String,
    backlinkType: {
        type: String,
        required: function () { return !this.rejected; },
        default: ''
    },
    domainAuthority: {
        type: Number,
        required: function () { return !this.rejected; },
        default: 0
    },
    spamScore: {
        type: Number,
        required: function () { return !this.rejected; },
        default: 0
    },
    niche: {
        type: String,
        required: function () { return !this.rejected; },
        default: ''
    },
    status: {
        type: String,
        required: function () { return !this.rejected; },
        default: ''
    },
    rejected: { type: Boolean, default: false }
});


module.exports = mongoose.model('ScrapedBacklink', scrapedBacklinkSchema);
