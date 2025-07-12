const jobState = new Map();

function createJob() {
  const jobId = Date.now().toString();
  jobState.set(jobId, { status: 'pending', progress: 0, total:0, error:null  });
  return jobId;
}

function updateJob(jobId, update) {
  const current = jobState.get(jobId);
  if (!current) return;
  jobState.set(jobId, { ...current, ...update });
}

function getJob(jobId) {
  return jobState.get(jobId);
}

function cancelJob(jobId) {
  const job = jobState.get(jobId);
  if (job && job.status !== 'done') {
    job.canceled = true;
    jobState.set(jobId, job);
    return true;
  }
  return false;
}


module.exports = { jobState, createJob, updateJob, getJob, cancelJob };
