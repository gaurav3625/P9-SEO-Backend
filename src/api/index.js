const express = require('express');
const serverless = require('serverless-http');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');
const config = require('../../config');

const backlinkRoutes = require('./backlinks');
const scrapeRoutes = require('./scrape');
// const indexingCheckRoute = require('./indexingCheck');
const authRoute = require('./auth');
const projectBacklinkRoute = require('./projectBacklink');
const projectRoutes = require('./project');

const app = express();
app.use(cors({ origin: config.corsOrigin }));
app.use(bodyParser.json());

app.use('/api/scrape', scrapeRoutes);
// app.use('/api/indexingCheck', indexingCheckRoute);
app.use('/api/auth', authRoute);
app.use('/api/projects', projectRoutes);
app.use('/api/project-backlinks', projectBacklinkRoute);
app.use('/api/backlinks', backlinkRoutes);

mongoose.connect(config.mongoUri, {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

require('../cron/backlinkStatusCron');

module.exports = serverless(app);
