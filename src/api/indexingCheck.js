const express   = require('express');
const multer    = require('multer');
const { createJob, updateJob, getJob, cancelJob } = require('../utils/jobManager');
const xlsx      = require('xlsx');
const puppeteer = require('puppeteer');
const fs        = require('fs');
const path      = require('path');
const logger = require('../../logger');


const router = express.Router();
const upload = multer({ dest: 'uploads/' });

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

  return page.evaluate(() => {
    return Array.from(document.querySelectorAll('tr'))
      .map(tr => {
        const [u, idx] = tr.querySelectorAll('td');
        return u && idx
          ? { URL: u.innerText.trim(), Indexed: idx.innerText.trim() }
          : null;
      })
      .filter(x => x);
  });
}

router.post('/', upload.single('file'), (req, res) => {
  const jobId = createJob();
  res.status(202).json({ jobId });

  (async () => {
    const filePath = req.file.path;
    let workbook, data, sheetName, urlKey, idxKey;
    let total = 0;

    try {
      workbook  = xlsx.readFile(filePath);
      sheetName = workbook.SheetNames[0];
      data      = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

      const headers = Object.keys(data[0]).reduce((acc, k) => {
        acc[k.trim().toLowerCase()] = k;
        return acc;
      }, {});
      urlKey = headers.url;
      idxKey = headers.indexed;
      if (!urlKey || !idxKey) throw new Error('Missing URL or Indexed columns');

      const pending = data.filter(r => !r[idxKey]?.toString().trim());
      total = pending.length;

      updateJob(jobId, { total, progress: 0, status: 'pending' });
      console.log(`Job ${jobId}: total rows read = ${data.length}, pending rows = ${total}`);
      logger.info(`Job ${jobId}: total rows read = ${data.length}, pending rows = ${total}`);


      if (total === 0) {
        workbook.Sheets[sheetName] = xlsx.utils.json_to_sheet(data);
        const outPath = path.join('uploads', `result_${jobId}.xlsx`);
        xlsx.writeFile(workbook, outPath);
        updateJob(jobId, { status: 'done', progress: 100, filePath: outPath });
        fs.unlinkSync(filePath);
        return;
      }

      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        // userDataDir: null
      });

      const batchSize = 5;

      for (let i = 0; i < total; i += batchSize) {
        if (getJob(jobId)?.canceled) {
          console.log(`Job ${jobId} canceled`);
          logger.warn(`Job ${jobId} canceled by user`);
          workbook.Sheets[sheetName] = xlsx.utils.json_to_sheet(data);
          const outPath = path.join('uploads', `result_${jobId}.xlsx`);
          xlsx.writeFile(workbook, outPath);
          updateJob(jobId, { status: 'canceled', filePath: outPath });
          await browser.close();
          fs.unlinkSync(filePath);
          return;
        }

        const batchRows = pending.slice(i, i + batchSize);
        const urls = batchRows.map(r => r[urlKey]);

        try {
          const page = await browser.newPage();
          page.setDefaultNavigationTimeout(60000);
          const results = await checkBatch(page, urls);
          await page.close();

          results.forEach(({ URL, Indexed }) => {
            const row = data.find(r => r[urlKey] === URL);
            if (row) row[idxKey] = Indexed;
          });
        } catch (batchErr) {
          console.error(`Job ${jobId}, batch ${i / batchSize + 1} failed:`, batchErr.message);
          logger.error(`Job ${jobId}, batch ${i / batchSize + 1} failed: ${batchErr.message}`);

        }

        const done = Math.min(total, i + batchSize);
        const currentProgress = Math.round((done / total) * 100);
        updateJob(jobId, { progress: currentProgress });
      }

      await browser.close();
      workbook.Sheets[sheetName] = xlsx.utils.json_to_sheet(data);
      const outPath = path.join('uploads', `result_${jobId}.xlsx`);
      xlsx.writeFile(workbook, outPath);
      updateJob(jobId, { status: 'done', progress: 100, filePath: outPath });
    } catch (outerErr) {
      console.error(`Error in indexing job ${jobId}:`, outerErr.message);
      logger.error(`Job ${jobId} failed: ${outerErr.message}`);
      const completed = data?.filter?.(r => r[idxKey])?.length || 0;
      const currentProgress = total ? Math.round((completed / total) * 100) : 0;
      if (workbook && data) {
        workbook.Sheets[sheetName] = xlsx.utils.json_to_sheet(data);
        xlsx.writeFile(workbook, filePath);
      }
      updateJob(jobId, {
        status: 'error',
        error: outerErr.message,
        filePath: filePath,
        progress: currentProgress
      });
    } finally {
      fs.existsSync(filePath) && fs.unlinkSync(filePath);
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
  if (!job || !job.filePath || !fs.existsSync(job.filePath)) {
    return res.status(404).json({ error: 'Result not ready' });
  }
  res.download(job.filePath, 'updated_indexing.xlsx');
});

router.post('/cancel/:jobId', (req, res) => {
  const jobId = req.params.jobId;
  const success = cancelJob(jobId);
  if (success) {
    res.json({ message: 'Job cancellation requested' });
  } else {
    res.status(404).json({ error: 'Job not found or already finished' });
  }
});

module.exports = router;
