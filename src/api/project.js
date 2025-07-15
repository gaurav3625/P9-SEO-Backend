const express = require('express');
const router = express.Router();
const Project = require('../model/Project');
const logger = require('../../logger');

router.post('/', async (req, res) => {
  try {
    const { projectName, projectCode } = req.body;
    if (!projectName || !projectCode) {
      logger.warn('POST /api/project - Missing projectName or projectCode');
      return res.status(400).json({ success: false, message: 'projectName and projectCode are required.' });
    }

    const existing = await Project.findOne({ projectCode });
    if (existing) {
      logger.warn(`POST /api/project - Duplicate projectCode: ${projectCode}`);
      return res.status(400).json({ success: false, message: 'Project with this code already exists.' });
    }

    const newProject = new Project({ projectName, projectCode });
    await newProject.save();

    logger.info(`Project created: ${projectName} (${projectCode})`);
    res.status(201).json({ success: true, data: newProject });
  } catch (err) {
    logger.error(`POST /api/project - ${err.stack}`);
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const projects = await Project.find();
    logger.info('Fetched all projects');
    res.status(200).json({ success: true, data: projects });
  } catch (err) {
    logger.error(`GET /api/project - ${err.stack}`);
    res.status(500).json({ success: false, message: 'Failed to fetch projects' });
  }
});

module.exports = router;
