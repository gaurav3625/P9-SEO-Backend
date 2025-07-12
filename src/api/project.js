const express = require('express');
const router = express.Router();
const Project = require('../model/Project');

router.post('/', async (req, res) => {
  try {
    const { projectName, projectCode } = req.body;
    if (!projectName || !projectCode) {
      return res.status(400).json({ success: false, message: 'projectName and projectCode are required.' });
    }

    const existing = await Project.findOne({ projectCode });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Project with this code already exists.' });
    }

    const newProject = new Project({ projectName, projectCode });
    await newProject.save();

    res.status(201).json({ success: true, data: newProject });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const projects = await Project.find();
    res.status(200).json({ success: true, data: projects });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch projects' });
  }
});

module.exports = router;
