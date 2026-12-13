#!/usr/bin/env node
/**
 * Drives the deployed application in a real Chromium browser (Playwright) and
 * captures screenshots of every function, as deployment evidence for Task 7.
 *
 * Usage: node ui-screenshots.js <baseUrl> <outDir> <phase>
 *   phase "initial" - add, view, update and delete students on the first release
 *   phase "updated" - verify the updated release (new version, data kept, search)
 */
/* global document -- used inside callbacks that run in the browser */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const [base = 'http://localhost:8080', outDir = 'screenshots', phase = 'initial'] = process.argv.slice(2);

const students = [
  { name: 'Syed Mughees Ali', email: 'mughees@example.com', enrollmentNo: '02-131232-017', program: 'BSE', semester: '7' },
  { name: 'Ayesha Khan', email: 'ayesha@example.com', enrollmentNo: '02-131232-001', program: 'BSE', semester: '7' },
  { name: 'Bilal Ahmed', email: 'bilal@example.com', enrollmentNo: '02-131232-002', program: 'BSCS', semester: '5' },
];

async function fillForm(page, s) {
  await page.fill('#name', s.name);
  await page.fill('#email', s.email);
  await page.fill('#enrollmentNo', s.enrollmentNo);
  await page.fill('#program', s.program);
  await page.selectOption('#semester', s.semester);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const shot = async (page, name) => {
    await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: true });
    console.log(`  saved ${name}.png`);
  };

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await page.goto(base);
  await page.waitForFunction(() => /^v\d/.test(document.getElementById('version').textContent));
  const version = await page.textContent('#version');
  console.log(`Phase "${phase}" against ${base} (${version})`);

  if (phase === 'initial') {
    await shot(page, '01-home-empty');

    // 1. Add a student
    await fillForm(page, students[0]);
    await shot(page, '02-add-student-form-filled');
    await page.click('#submit-btn');
    await page.waitForSelector('#message.success');
    await shot(page, '03-add-student-success');

    for (const s of students.slice(1)) {
      await fillForm(page, s);
      await page.click('#submit-btn');
      await page.waitForFunction((n) => document.querySelectorAll('#student-rows tr').length === n,
        students.indexOf(s) + 1);
    }

    // 2. View all students
    await shot(page, '04-view-all-students');

    // 3. Update a student
    await page.locator('#student-rows tr', { hasText: 'Ayesha Khan' }).getByRole('button', { name: 'Edit' }).click();
    await page.fill('#program', 'BSCS');
    await page.selectOption('#semester', '8');
    await shot(page, '05-update-student-form');
    await page.click('#submit-btn');
    await page.waitForSelector('#message.success');
    await shot(page, '06-update-student-success');

    // 4. Delete a student
    page.once('dialog', (d) => d.accept());
    await page.locator('#student-rows tr', { hasText: 'Bilal Ahmed' }).getByRole('button', { name: 'Delete' }).click();
    await page.waitForFunction(() => document.querySelectorAll('#student-rows tr').length === 2);
    await shot(page, '07-delete-student-success');
  } else {
    // Updated release: version changed, data persisted in PostgreSQL, new search feature
    await page.waitForFunction(() => document.querySelectorAll('#student-rows tr').length > 0);
    await shot(page, '08-updated-version-deployed');
    await page.fill('#search', 'ayesha');
    await page.waitForFunction(() => document.querySelectorAll('#student-rows tr').length === 1);
    await shot(page, '09-updated-version-search-feature');
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
