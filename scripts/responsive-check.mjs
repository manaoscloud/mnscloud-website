import { chromium } from 'playwright';

const baseUrl = process.env.RESPONSIVE_CHECK_BASE_URL ?? 'http://localhost:4321';

const paths = [
  '/',
  '/modules/voip/',
  '/modules/hosting/',
  '/modules/monitoring/',
  '/modules/cyber-security/',
  '/modules/support/',
  '/modules/ged/',
  '/docs/',
  '/architecture/',
  '/company/',
  '/use-cases/',
  '/status/',
  '/changelog/',
  '/faq/',
  '/developers/',
  '/security/',
  '/blog/',
  '/contact/',
  '/trust/',
  '/legal/privacy/',
  '/legal/cookies/',
  '/legal/terms/',
  '/legal/data-processing/',
  '/legal/subprocessors/',
  '/404.html',
  '/en/',
  '/en/modules/ged/',
  '/en/architecture/',
  '/en/blog/secure-voip-infrastructure/',
  '/en/404.html',
  '/es/',
  '/es/modules/voip/',
  '/es/modules/ged/',
  '/es/legal/privacy/',
  '/es/404.html',
];

const viewports = [
  { name: 'mobile-320', width: 320, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

// Optional override for a locally cached browser build (e.g. CHROMIUM_EXECUTABLE_PATH=~/.cache/ms-playwright/...).
const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH || undefined;
const browser = await chromium.launch({ headless: true, executablePath });
const problems = [];

for (const viewport of viewports) {
  const page = await browser.newPage({ viewport });

  for (const path of paths) {
    await page.goto(new URL(path, baseUrl).toString(), { waitUntil: 'networkidle' });

    const result = await page.evaluate(() => {
      const documentWidth = document.documentElement.scrollWidth;
      const viewportWidth = document.documentElement.clientWidth;
      const ecosystemTrack = document.querySelector('.ecosystem-track');
      const ecosystemMark = document.querySelector('.ecosystem-mark');
      const overflowElements = [...document.querySelectorAll('body *')]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          const style = window.getComputedStyle(element);
          const allowsInternalScroll = ['auto', 'scroll'].includes(style.overflowX);
          const isInsideIntentionalMarquee = element.closest('.ecosystem-row');

          return (
            rect.width > 0 &&
            !allowsInternalScroll &&
            !isInsideIntentionalMarquee &&
            (rect.right > window.innerWidth + 2 || rect.left < -2)
          );
        })
        .slice(0, 10)
        .map((element) => ({
          tag: element.tagName.toLowerCase(),
          className: String(element.className),
          text: element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 90) ?? '',
        }));

      return {
        documentWidth,
        viewportWidth,
        overflow: documentWidth - viewportWidth,
        overflowElements,
        ecosystemTrackDisplay: ecosystemTrack ? window.getComputedStyle(ecosystemTrack).display : null,
        ecosystemMarkDisplay: ecosystemMark ? window.getComputedStyle(ecosystemMark).display : null,
      };
    });

    if (
      result.overflow > 2 ||
      result.overflowElements.length > 0 ||
      (['/', '/en/', '/es/'].includes(path) &&
        (result.ecosystemTrackDisplay !== 'flex' || result.ecosystemMarkDisplay !== 'grid'))
    ) {
      problems.push({ viewport: viewport.name, path, ...result });
    }
  }

  await page.close();
}

await browser.close();

if (problems.length > 0) {
  console.error(JSON.stringify({ ok: false, problems }, null, 2));
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      checkedPages: paths.length,
      checkedViewports: viewports.map((viewport) => viewport.name),
    },
    null,
    2,
  ),
);
