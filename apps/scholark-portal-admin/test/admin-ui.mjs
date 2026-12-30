/* global document, scrollY, innerWidth */
// Run with the local admin and API, a seeded admin account and Playwright installed.
// ADMIN_EMAIL=... ADMIN_PASSWORD=... node test/admin-ui.mjs
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.ADMIN_URL || 'http://127.0.0.1:3002';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
	const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
	page.setDefaultTimeout(15000);
	const button = (name) => page.getByRole('button', { name, exact: true });
	const go = (path) => page.goto(origin + path);
	const rows = page.locator('tbody tr');
	const search = page.getByLabel('Search institutions', { exact: true });
	const size = page.getByLabel('Rows per page');
	const top = page.locator('.admin-table-pager').first();
	const waitForRows = (count) => page.waitForFunction((n) => document.querySelectorAll('tbody tr').length === n, count);
	await go('/institutions');
	await page.getByLabel('Email address').fill(process.env.ADMIN_EMAIL);
	await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD);
	await button('Sign in').click();
	await button('Add institution').waitFor();
	await page.route('**/api/v1/admin/**', (route) => route.request().method() === 'GET' ? route.continue() : route.abort());

	// Use a real first institution for the detail round trip and deterministic pages for the list states.
	await rows.first().waitFor();
	const id = (await rows.first().locator('a').first().getAttribute('href')).split('/').pop();
	const records = Array.from({ length: 155 }, (_, i) => ({
		id: i === 24 ? id : 'test-' + i, status: 'active', name: 'Test ' + String(i).padStart(3, '0'),
	}));
	let fail = false;
	let hold;
	await page.route((url) => url.pathname.endsWith('/admin/institutions'), async (route) => {
		const params = new URL(route.request().url()).searchParams;
		const offset = Number(params.get('offset'));
		const limit = Number(params.get('limit'));
		const items = params.get('q') ? [] : params.get('sort') === 'name-desc' ? records.toReversed() : records;
		await hold;
		if (fail) return route.fulfill({ status: 503, json: {} });
		await route.fulfill({ json: { institutionList: items.slice(offset, offset + limit), totalItemCount: items.length } });
	});
	await go('/institutions');
	await waitForRows(25);
	const institution = rows.last().locator('a').first();
	await institution.scrollIntoViewIfNeeded();
	const scroll = await page.evaluate(() => scrollY);
	await institution.click();
	await page.waitForURL('**/institutions/' + id);
	await page.goBack();
	await waitForRows(25);
	await page.waitForFunction((y) => Math.abs(scrollY - y) < 4, scroll);
	assert.equal(await institution.evaluate((link) => document.activeElement === link), true);

	await page.locator('.admin-table-bottom').getByRole('button', { name: 'Next page' }).click();
	await rows.first().getByText('Test 025').waitFor();
	await page.waitForFunction(() => document.querySelector('.admin-table-pager').getBoundingClientRect().top >= 58);
	const jump = top.getByLabel('Go to page');
	await jump.fill('4');
	await jump.press('Enter');
	await rows.first().getByText('Test 075').waitFor();

	let release;
	hold = new Promise((resolve) => { release = resolve; });
	await button('Sort by Institution').click();
	await page.locator('.admin-list-updating').waitFor();
	assert.equal(await page.locator('th').first().getAttribute('aria-sort'), 'ascending');
	assert.equal(await rows.count(), 25);
	release();
	await rows.first().getByText('Test 154').waitFor();
	assert.equal(await page.locator('th').first().getAttribute('aria-sort'), 'descending');
	fail = true;
	await size.selectOption('50');
	await button('Try again').waitFor();
	assert.equal(await size.inputValue(), '25');
	assert.equal(await rows.count(), 25);
	fail = false;
	await button('Try again').click();
	await waitForRows(50);
	assert.equal(await size.inputValue(), '50');

	await search.fill('no results');
	await page.getByText('No matching institutions').waitFor();
	hold = new Promise((resolve) => { release = resolve; });
	await search.clear();
	await page.locator('.admin-empty-updating').waitFor();
	assert.equal(await page.locator('.table-loading').count(), 0);
	release();
	await waitForRows(50);
	await go('/institutions?offset=99999');
	await waitForRows(5);
	assert.equal(new URL(page.url()).searchParams.get('offset'), '150');
	await page.unrouteAll({ behavior: 'wait' });
	await page.route('**/api/v1/admin/**', (route) => route.request().method() === 'GET' ? route.continue() : route.abort());

	await go('/section-game-listings?pricing=missing');
	const menu = page.locator('.listing-row-menu').first();
	await menu.locator('summary').click();
	await menu.getByRole('link', { name: 'Edit listing' }).click();
	await page.getByRole('dialog').waitFor();
	await page.keyboard.press('Escape');
	await page.getByRole('dialog').waitFor({ state: 'hidden' });
	await page.getByRole('link', { name: 'Back to section listings' }).click();
	await menu.waitFor();
	await page.waitForFunction(() => document.activeElement?.matches('.listing-row-menu summary'));
	assert.equal(new URL(page.url()).searchParams.get('pricing'), 'missing');
	await button('Clear filters').click();
	await page.waitForURL('**/section-game-listings');
	await button('Filters').click();
	await button('Game: All games').click();
	await page.locator('.admin-find-modal').waitFor();
	await page.keyboard.press('Escape');

	await go('/publishers');
	await rows.first().locator('a').first().click();
	await page.getByRole('link', { name: 'Agreements' }).click();
	await button('Add revision').click();
	const revision = page.getByRole('dialog').locator('input').nth(1);
	await revision.fill('Test revision');
	await page.getByLabel('Publish and lock this revision').check();
	await button('Publish and lock').waitFor();
	await page.keyboard.press('Escape');
	await button('Keep editing').click();
	assert.equal(await revision.inputValue(), 'Test revision');
	await page.keyboard.press('Escape');
	await button('Discard changes').click();
	await page.getByRole('dialog').waitFor({ state: 'hidden' });

	for (const width of [1366, 390]) {
		await page.setViewportSize({ width, height: 844 });
		for (const [path, action, picker] of [
			['/section-game-listings', 'Add listing', 'Section: Choose a section'],
			['/acquisition-codes', 'Generate batch', 'Institution: Select an institution'],
		]) {
			await go(path);
			await button(action).click();
			await button(picker).click();
			const dialog = page.locator('.admin-find-modal');
			await dialog.locator('h3').first().waitFor();
			const input = dialog.locator('input');
			const searchBox = await input.boundingBox();
			const heading = await dialog.locator('h3').first().boundingBox();
			assert.ok(searchBox.y + searchBox.height < heading.y, 'Search must not overlap results');
			await input.fill('second search');
			await dialog.locator('section[inert]').first().waitFor({ state: 'attached' });
			await input.clear();
			await page.keyboard.press('Escape');
			await dialog.waitFor({ state: 'hidden' });
			assert.equal(await button(picker).evaluate((b) => document.activeElement === b), true);
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
		}
	}
	console.log('Admin list, navigation, agreement and picker checks passed');
} finally {
	await browser.close();
}
