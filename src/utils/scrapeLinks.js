const puppeteer = require('puppeteer');
const logger = require('../../logger');

module.exports = async function scrapeLinks(pageUrl) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox']
  });

  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(60000);
  page.setDefaultTimeout(60000);

  const linkSet = new Set();
  const visited = new Set([pageUrl]);

  async function expandAndScroll() {
    let clicked;
    do {
      clicked = false;
      for (const btn of await page.$$('button, a')) {
        const text = (await page.evaluate(el => el.innerText, btn)).trim();
        if (/more/i.test(text)) {
          try {
            await btn.click();
            await page.waitForTimeout(1000);
            clicked = true;
          } catch (e) {
            logger.debug(`Failed to click button: ${e.message}`);
          }
        }
      }
    } while (clicked);

    await page.evaluate(async () => {
      const distance = 500;
      const delay = 100;
      while (document.scrollingElement.scrollTop + window.innerHeight < document.scrollingElement.scrollHeight) {
        document.scrollingElement.scrollBy(0, distance);
        await new Promise(r => setTimeout(r, delay));
      }
    });
  }

  async function collectOrigins() {
    const hrefs = await page.$$eval('a[href]', as =>
      as
        .map(a => a.href.trim())
        .filter(h => /^https?:\/\//.test(h) && !/\.(pdf|jpg|png)(?:\?.*)?$/i.test(h))
    );
    for (const h of hrefs) {
      try {
        linkSet.add(new URL(h).origin);
      } catch (e) {
        logger.debug(`Invalid URL skipped: ${h}`);
      }
    }
  }

  async function getPaginationLinks() {
    return await page.$$eval('a[href]', as =>
      Array.from(new Set(
        as
          .filter(a => {
            const t = a.innerText.trim().toLowerCase();
            return /^\d+$/.test(t) || /^(next|>)$/.test(t);
          })
          .map(a => a.href.trim())
      ))
    );
  }

  const timeoutMs = 120000;
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Scraper timed out')), timeoutMs)
  );

  try {
    logger.info(`Scraping started for ${pageUrl}`);
    const result = await Promise.race([
      (async () => {
        await page.goto(pageUrl, { waitUntil: 'networkidle2' });
        await expandAndScroll();
        await collectOrigins();

        const pageLinks = await getPaginationLinks();
        for (const href of pageLinks) {
          if (!visited.has(href)) {
            visited.add(href);
            try {
              logger.debug(`Visiting pagination link: ${href}`);
              await page.goto(href, { waitUntil: 'networkidle2' });
              await expandAndScroll();
              await collectOrigins();
            } catch (e) {
              logger.warn(`Pagination load failed: ${href} | ${e.message}`);
            }
          }
        }
        logger.info(`Scraping completed. ${linkSet.size} unique domains found.`);
        return Array.from(linkSet);
      })(),
      timeoutPromise
    ]);
    await browser.close();
    return result;
  } catch (err) {
    logger.error(`Scraping error for ${pageUrl}: ${err.message}`);
    await browser.close();
    throw err;
  }
};
