import {defineConfig, devices} from "@playwright/test";
export default defineConfig({
    testDir: "./e2e",
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    workers: 4,
    reporter: [["list"]],
    // A test timeout, not a `use` option: Playwright ignores it inside `use`, so
    // the suite silently ran on the 30s default while four workers competed for
    // the same cores.
    timeout: 45000,
    projects: [
        {
            // No browser channel is requested, so the suite runs on the
            // Chromium build Playwright itself installs. Pinning the Chrome
            // channel made the desktop project depend on a separately
            // installed browser that continuous integration does not provide.
            name: "desktop",
            headless: true,
            use: { viewport: { width: 1440, height: 900 } },
        },
        {
            name: "mobile-chrome",
            use: { ...devices["Pixel 7"] },
        },
        {
            name: "mobile-safari",
            use: { ...devices["iPhone 14"] },
        },
    ],
    use: {
        baseURL: "http://localhost:1331",
        actionTimeout: 15000,
        trace: "retain-on-failure",
    },
    webServer: {
        command: "pnpm run dev",
        url: "http://localhost:1331",
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
    },
});
