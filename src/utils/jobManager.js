const logger = require('../../logger');

const jobState = new Map();

function createJob() {
  const jobId = Date.now().toString();
  jobState.set(jobId, { status: 'pending', progress: 0, total: 0, error: null });
  logger.info(`Job created: ${jobId}`);
  return jobId;
}

function updateJob(jobId, update) {
  const current = jobState.get(jobId);
  if (!current) {
    logger.warn(`Attempted to update non-existent job: ${jobId}`);
    return;
  }
  jobState.set(jobId, { ...current, ...update });
  logger.debug(`Job updated: ${jobId} -> ${JSON.stringify(update)}`);
}

function getJob(jobId) {
  const job = jobState.get(jobId);
  if (!job) {
    logger.warn(`Requested unknown job: ${jobId}`);
  }
  return job;
}

function cancelJob(jobId) {
  const job = jobState.get(jobId);
  if (job && job.status !== 'done') {
    job.canceled = true;
    jobState.set(jobId, job);
    logger.info(`Job canceled: ${jobId}`);
    return true;
  }
  logger.warn(`Cancel failed: Job not found or already completed - ${jobId}`);
  return false;
}

module.exports = { jobState, createJob, updateJob, getJob, cancelJob };
