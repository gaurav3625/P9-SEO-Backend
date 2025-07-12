const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  projectCode: { type: String, required: true, unique: true },
  projectName: { type: String, required: true }
});

module.exports = mongoose.model('Project', projectSchema);
