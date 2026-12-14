#!/usr/bin/env node
/**
 * Captures monitoring evidence (Prometheus + Grafana) in Chromium via Playwright.
 *
 * Usage: node monitoring-screenshots.js <outDir> <phase>
 *   phase "healthy" - targets, query graph, alert rules (inactive), Grafana dashboard
 *   phase "outage"  - alerts firing and Grafana while the database is stopped
 *   phase "recovered" - Grafana after the database is back
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const [outDir = 'monitoring-evidence', phase = 'healthy'] = process.argv.slice(2);
const PROM = process.env.PROMETHEUS_URL || 'http://localhost:9090';
const GRAFANA = process.env.GRAFANA_URL || 'http://localhost:3001';
const DASHBOARD = `${GRAFANA}/d/sms-overview/student-management-system-overview?orgId=1&kiosk&refresh=5s`;

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const shot = async (name, fullPage = true) => {
    await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage });
    console.log(`  saved ${name}.png`);
  };
  const grafana = async (name) => {
    await page.goto(DASHBOARD, { waitUntil: 'networkidle' });
    await page.waitForTimeout(8000); // let every panel query and render
    await shot(name, false);
  };

  if (phase === 'healthy') {
    await page.goto(`${PROM}/targets`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await shot('m01-prometheus-targets-up');

    const expr = encodeURIComponent('sum by (route, method) (rate(http_requests_total[1m]))');
    await page.goto(`${PROM}/query?g0.expr=${expr}&g0.tab=graph&g0.range_input=5m`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(4000);
    await shot('m02-prometheus-request-rate-query');

    await page.goto(`${PROM}/alerts`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await shot('m03-prometheus-alert-rules-inactive');

    await grafana('m04-grafana-dashboard-healthy');
  } else if (phase === 'outage') {
    await page.goto(`${PROM}/alerts`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await shot('m05-prometheus-alert-firing-database-down');
    await grafana('m06-grafana-dashboard-database-down');
  } else {
    await grafana('m07-grafana-dashboard-recovered');
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
