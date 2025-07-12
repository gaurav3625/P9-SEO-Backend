const cron = require('node-cron');
const Backlink = require('../model/seo-db-schema');
const checkBacklinkStatus = require('../utils/checkBacklinkStatus');
const config = require('../../config');
const logger = require('../../logger');

cron.schedule(config.cronSchedule, async () => {
  try {
    const backlinks = await Backlink.find({});
    for (const backlink of backlinks) {
      const status = await checkBacklinkStatus(backlink.url);
      if (backlink.status !== status) {
        logger.debug(`Status changed for ${backlink.url}: ${backlink.status} → ${status}`);
        backlink.status = status;
        await backlink.save();
      }
    }
    // console.log('Backlink statuses updated.');
    logger.info(`Backlink status check completed. ${updatedCount} backlinks updated.`);
  } catch (err) {
    console.error('Cron error:', err.message);
    logger.error(`Cron job failed: ${err.message}`);
  }
});
