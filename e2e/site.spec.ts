import { expect, test } from "@playwright/test";

for (const path of ["/", "/about", "/articles"]) {
	test(`${path} renders without browser failures`, async ({ page }) => {
		const problems: string[] = [];
		const record = (message: string) => problems.push(message);

		page.on("console", (message) => {
			if (message.type() === "error") record(`console: ${message.text()}`);
		});
		page.on("pageerror", (error) => record(`page: ${error.message}`));
		page.on("requestfailed", (request) =>
			record(`request: ${request.method()} ${request.url()}`),
		);
		page.on("response", (response) => {
			if (response.status() >= 400) {
				record(`response: ${response.status()} ${response.url()}`);
			}
		});

		const response = await page.goto(path);
		expect(response?.ok(), `${path} returned ${response?.status()}`).toBe(true);
		// The heading is server-rendered. Wait for hydration before navigating away.
		await expect(
			page.getByRole("button", { name: /^Switch to .* mode$/ }),
		).toBeVisible();
		async function checkLayout(label: string) {
			await expect(page.locator("h1")).toBeVisible();
			const overflow = await page.evaluate(async () => {
				await document.fonts.ready;
				return (
					document.documentElement.scrollWidth -
					document.documentElement.clientWidth
				);
			});
			expect(overflow, `${label} overflows horizontally`).toBeLessThanOrEqual(
				1,
			);
		}

		await checkLayout(path);
		if (path === "/articles") {
			const newestArticle = page.locator('a[href^="/articles/"]').first();
			await expect(newestArticle).toBeVisible();
			await newestArticle.click();
			await expect(page).toHaveURL(/\/articles\/[^/]+\/?$/);
			await checkLayout("newest article");
		}
		expect(problems, problems.join("\n")).toEqual([]);
	});
}
