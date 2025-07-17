const express   = require('express');
const multer    = require('multer');
const os        = require('os');
const path      = require('path');
const fs        = require('fs');
const { createJob, updateJob, getJob, cancelJob } = require('../utils/jobManager');
const xlsx      = require('xlsx');
const puppeteer = require('puppeteer');
const logger    = require('../../logger');

const router = express.Router();

// keep uploads in RAM
const upload = multer({ storage: multer.memoryStorage() });

// helper to get a writable tmp path
function tmpFile(name) {
  const dir = path.join(os.tmpdir(), 'indexingCheck');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

async function checkBatch(page, urls) {
  await page.goto('https://w3speedup.com/tools/google-index-checker/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('textarea');
  await page.click('textarea');
  await page.keyboard.down('Control');
  await page.keyboard.press('A');
  await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  await page.type('textarea', urls.join('\n'));

  await page.$$eval('button', btns => {
    const btn = btns.find(b => b.textContent.toLowerCase().includes('check index'));
    if (btn) btn.click();
  });

  try {
    await page.waitForSelector('#result_table', { timeout: 15000 });
  } catch {
    await new Promise(r => setTimeout(r, 5000));
  }

  return page.evaluate(() =>
    Array.from(document.querySelectorAll('tr'))
      .map(tr => {
        const [u, idx] = tr.querySelectorAll('td');
        return u && idx
          ? { URL: u.innerText.trim(), Indexed: idx.innerText.trim() }
          : null;
      })
      .filter(x => x)
  );
}

router.post('/', upload.single('file'), (req, res) => {
  const jobId = createJob();
  res.status(202).json({ jobId });

  (async () => {
    let workbook, data, sheetName, urlKey, idxKey;
    const buffer = req.file.buffer;

    try {
      // read from the in-memory buffer
      workbook  = xlsx.read(buffer, { type: 'buffer' });
      sheetName = workbook.SheetNames[0];
      data      = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

      // detect URL and Indexed columns
      const headers = Object.keys(data[0] || {}).reduce((acc, k) => {
        acc[k.trim().toLowerCase()] = k;
        return acc;
      }, {});
      urlKey = headers.url;
      idxKey = headers.indexed;
      if (!urlKey || !idxKey) throw new Error('Missing URL or Indexed columns');

      const pending = data.filter(r => !r[idxKey]?.toString().trim());
      const total = pending.length;

      updateJob(jobId, { total, progress: 0, status: 'pending' });
      logger.info(`Job ${jobId}: ${data.length} rows, ${total} pending`);

      // if nothing to check, write and finish
      if (total === 0) {
        const outPath = tmpFile(`result_${jobId}.xlsx`);
        xlsx.writeFile(workbook, outPath);
        updateJob(jobId, { status: 'done', progress: 100, filePath: outPath });
        return;
      }

      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });

      const batchSize = 5;
      for (let i = 0; i < total; i += batchSize) {
        if (getJob(jobId)?.canceled) {
          logger.warn(`Job ${jobId} canceled`);
          break;
        }

        const batch = pending.slice(i, i + batchSize);
        const urls = batch.map(r => r[urlKey]);

        try {
          const page = await browser.newPage();
          page.setDefaultNavigationTimeout(60000);
          const results = await checkBatch(page, urls);
          await page.close();

          results.forEach(({ URL, Indexed }) => {
            const row = data.find(r => r[urlKey] === URL);
            if (row) row[idxKey] = Indexed;
          });
        } catch (err) {
          logger.error(`Job ${jobId}, batch ${i/batchSize+1} failed: ${err.message}`);
        }

        const done = Math.min(total, i + batchSize);
        const progress = Math.round((done / total) * 100);
        updateJob(jobId, { progress });
      }

      await browser.close();

      // write final workbook
      const outPath = tmpFile(`result_${jobId}.xlsx`);
      workbook.Sheets[sheetName] = xlsx.utils.json_to_sheet(data);
      xlsx.writeFile(workbook, outPath);
      updateJob(jobId, { status: 'done', progress: 100, filePath: outPath });

    } catch (err) {
      logger.error(`Job ${jobId} error: ${err.message}`);
      // attempt to save partial results
      if (workbook && data) {
        const errorPath = tmpFile(`error_${jobId}.xlsx`);
        workbook.Sheets[sheetName] = xlsx.utils.json_to_sheet(data);
        xlsx.writeFile(workbook, errorPath);
        updateJob(jobId, {
          status: 'error',
          error: err.message,
          filePath: errorPath,
          progress: data.length ? Math.round((data.filter(r => r[idxKey]).length / data.length) * 100) : 0
        });
      } else {
        updateJob(jobId, { status: 'error', error: err.message });
      }
    }
  })();
});

router.get('/status/:jobId', (req, res) => {
  const job = getJob(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(job);
});

router.get('/result/:jobId', (req, res) => {
  const job = getJob(req.params.jobId);
  if (!job?.filePath || !fs.existsSync(job.filePath)) {
    return res.status(404).json({ error: 'Result not ready' });
  }
  res.download(job.filePath, 'updated_indexing.xlsx');
});

router.post('/cancel/:jobId', (req, res) => {
  const success = cancelJob(req.params.jobId);
  if (success) return res.json({ message: 'Cancellation requested' });
  res.status(404).json({ error: 'Job not found or already finished' });
});

module.exports = router;
