const fetch = require('node-fetch');
const logger = require('../../logger');

async function checkBacklinkStatus(url) {
    try {
        const res = await fetch(url, {
            method: 'GET',
            timeout: 30000,
            headers: {
                'User-Agent': 'Mozilla/5.0'
            }
        });
        // console.log(`${url} responded with status ${res.status}`);
        logger.debug(`${url} responded with status ${res.status}`);
        return res.ok ? 'Working' : 'Not Working';
    } catch (err) {
        // console.log(`Error fetching ${url}:`, err.message);
        logger.debug(`Error fetching ${url}:`, err.message);
        return 'Not Working';
    }
}


module.exports = checkBacklinkStatus;
