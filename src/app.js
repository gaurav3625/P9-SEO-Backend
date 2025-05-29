const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const backlinkRoutes = require('./api/backlinks'); // Create a new file later

const app = express();

// Middleware
app.use(bodyParser.json());

// MongoDB connection
mongoose.connect('mongodb+srv://p9digitalaustralia:nYVChuxYdfQPLGJr@p9-cluster.trlui.mongodb.net/p9-seo', {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log("MongoDB connected"))
.catch(err => console.error("Could not connect to MongoDB", err));

// Routes
app.use('/api/backlinks', backlinkRoutes);

module.exports = app;