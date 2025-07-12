const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');
const config = require("../config");

const backlinkRoutes = require('./api/backlinks'); // Create a new file later
const scrapeRoutes = require('./api/scrape');
const indexingCheckRoute = require('./api/indexingCheck');
const authRoute = require('./api/auth');
const projectBacklinkRoute = require('./api/projectBacklink');
const projectRoutes = require('./api/project');


const app = express();


app.use(cors({
    origin: config.corsOrigin
}));

// Middleware
app.use(bodyParser.json());
app.use('/api/scrape', scrapeRoutes);
app.use('/api/indexingCheck', indexingCheckRoute);
app.use("/api/auth", authRoute);
app.use('/api/projects', projectRoutes);
app.use('/api/project-backlinks', projectBacklinkRoute);

// MongoDB connection
mongoose.connect(config.mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log("MongoDB connected"))
.catch(err => console.error("Could not connect to MongoDB", err));

// Routes
app.use('/api/backlinks', backlinkRoutes);
require('./cron/backlinkStatusCron');

module.exports = app;