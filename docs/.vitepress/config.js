import { defineConfig } from "vitepress";

export default defineConfig({
    title: "RandMatQuGeA",
    titleTemplate: ":title | RandMatQuGeA Docs",
    description: "Documentation for RandMatQuGeA v3.1.1: 245 math topics across 11 subjects in a Tauri 2 desktop app and an offline-ready web app.",
    base: "/",
    lang: "en-US",
    lastUpdated: true,
    themeConfig: {
        logo: "/icon-512.png",
        nav: [
            { text: "Home", link: "/" },
            { text: "Guide", link: "/guide/getting-started", activeMatch: "/guide/" },
            { text: "API", link: "/api/", activeMatch: "/api/" },
            { text: "Contributing", link: "/contributing" },
            { text: "Open App", link: "https://richie-rich90454.github.io/RandMatQuGeA/" },
        ],
        sidebar: {
            "/guide/": [
                {
                    text: "Guide",
                    items: [
                        { text: "What's New in 3.1.1", link: "/guide/whats-new" },
                        { text: "Getting Started", link: "/guide/getting-started" },
                        { text: "Usage", link: "/guide/usage" },
                        { text: "Architecture", link: "/guide/architecture" },
                        { text: "Deployment", link: "/guide/deployment" },
                    ],
                },
            ],
            "/api/": [
                {
                    text: "API Reference",
                    items: [
                        { text: "Overview", link: "/api/" },
                    ],
                },
            ],
            "/contributing": [
                {
                    text: "Project",
                    items: [
                        { text: "Contributing", link: "/contributing" },
                    ],
                },
            ],
        },
        outline: { level: [2, 3], label: "On this page" },
        search: { provider: "local" },
        editLink: {
            pattern: "https://github.com/richie-rich90454/RandMatQuGeA/edit/main/docs/:path",
            text: "Edit this page on GitHub",
        },
        socialLinks: [
            { icon: "github", link: "https://github.com/richie-rich90454/RandMatQuGeA" },
        ],
        lastUpdated: { text: "Last updated" },
        footer: {
            message: "Released under the Apache License 2.0.",
            copyright: "Copyright 2026 Richard's Blogs",
        },
    },
});
