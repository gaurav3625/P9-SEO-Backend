const puppeteer = require('puppeteer');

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
          } catch {}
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
      } catch {}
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
              await page.goto(href, { waitUntil: 'networkidle2' });
              await expandAndScroll();
              await collectOrigins();
            } catch (e) {
              console.error('Pagination load failed:', href, e.message);
            }
          }
        }
        return Array.from(linkSet);
      })(),
      timeoutPromise
    ]);
    await browser.close();
    return result;
  } catch (err) {
    await browser.close();
    throw err;
  }
};
