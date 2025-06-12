const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');

const backlinkRoutes = require('./api/backlinks'); // Create a new file later

const app = express();

app.use(cors({
    origin: 'http://localhost:3000'
}));

// Middleware
app.use(bodyParser.json());

// MongoDB connection
mongoose.connect('mongodb://localhost:27017/p9-seo', {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log("MongoDB connected"))
.catch(err => console.error("Could not connect to MongoDB", err));

// Routes
app.use('/api/backlinks', backlinkRoutes);

module.exports = app;