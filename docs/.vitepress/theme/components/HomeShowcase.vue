<script setup>
import { computed, ref } from "vue";
import { withBase } from "vitepress";

const appUrl = "https://richie-rich90454.github.io/RandMatQuGeA/";
const docsUrl = "https://richie-rich90454.github.io/RandMatQuGeA/docs/";
const releasesUrl = "https://github.com/richie-rich90454/RandMatQuGeA/releases";
const repoUrl = "https://github.com/richie-rich90454/RandMatQuGeA";

const samples = [
    {
        label: "Algebra",
        prompt: "If 3x + 7 = 22, what is x?",
        accepted: ["5", "x=5"],
        answerText: "x = 5",
        explanation: "Subtract 7 from both sides to get 3x = 15, then divide by 3.",
    },
    {
        label: "Calculus",
        prompt: "What is the derivative of x^3 at x = 2?",
        accepted: ["12"],
        answerText: "12",
        explanation: "The power rule gives 3x^2. At x = 2, that is 3 times 4 = 12.",
    },
    {
        label: "Statistics",
        prompt: "A fair coin is flipped twice. What is the probability of two heads?",
        accepted: ["1/4", "0.25", "25%"],
        answerText: "1/4",
        explanation: "The flips are independent, so multiply 1/2 by 1/2 to get 1/4.",
    },
];

const sampleIndex = ref(0);
const current = computed(() => samples[sampleIndex.value]);
const response = ref("");
const checked = ref(false);
const revealed = ref(false);
const isCorrect = computed(() => {
    let normalized = response.value.trim().toLowerCase().replace(/\s+/g, "");
    return current.value.accepted.some((accepted) => accepted === normalized);
});

function chooseSample(index) {
    sampleIndex.value = index;
    response.value = "";
    checked.value = false;
    revealed.value = false;
}

function checkSample() {
    if (!response.value.trim()) return;
    checked.value = true;
    revealed.value = true;
}

function revealSample() {
    checked.value = true;
    revealed.value = true;
}

const whatsNew = [
    {
        title: "Curriculum at 245 topics",
        detail: "AP Calculus BC coverage, 22 calculus topics, plus dedicated statistics, multivariable calculus, and differential equations subjects.",
    },
    {
        title: "Worksheet authoring",
        detail: "Form A/B generation, custom questions, presentation mode, PNG export, worked solutions, graph paper, and configurable answer keys.",
    },
    {
        title: "Mental math hub",
        detail: "Focus, Sprint, Timed Quiz, and Competition modes with UIL Number Sense and MATHCOUNTS presets, ten frames, number bonds, and soroban drills.",
    },
    {
        title: "Pages and releases",
        detail: "The app and docs deploy together through GitHub Actions, and desktop updates read a signed latest.json from GitHub Releases.",
    },
];

const deploymentPaths = [
    { label: "Web app", url: appUrl, path: "/RandMatQuGeA/" },
    { label: "Docs", url: docsUrl, path: "/RandMatQuGeA/docs/" },
];
</script>

<template>
    <section class="home-showcase" aria-labelledby="showcase-heading">
        <div class="showcase-live">
            <div class="showcase-live-copy">
                <p class="showcase-eyebrow">Version 3.1.0 · Released December 2026</p>
                <h2 id="showcase-heading">Practice in the browser, or take the desktop app offline</h2>
                <p>
                    Both builds come from one codebase and share the same generators, answer grader, worksheet engine,
                    and privacy rules. The web app runs at the root of this GitHub Pages site, and these docs live beside
                    it under <code>/RandMatQuGeA/docs/</code>.
                </p>
                <div class="showcase-actions">
                    <a class="showcase-button primary" :href="appUrl">Open the Web App</a>
                    <a class="showcase-button" :href="releasesUrl">Download Desktop</a>
                    <a class="showcase-button" :href="repoUrl">View Source</a>
                </div>
            </div>
            <dl class="showcase-paths">
                <div v-for="item in deploymentPaths" :key="item.label" class="showcase-path">
                    <dt>{{ item.label }}</dt>
                    <dd><code>{{ item.path }}</code></dd>
                    <dd><a :href="item.url">{{ item.url }}</a></dd>
                </div>
            </dl>
        </div>

        <div class="showcase-grid">
            <div class="showcase-card showcase-demo">
                <div class="showcase-card-heading">
                    <p class="showcase-eyebrow">Try the flow</p>
                    <h3>A sample question</h3>
                    <p>
                        Every question in the app is generated from a seeded computation, so the printed problem and the
                        graded answer always describe the same mathematics.
                    </p>
                </div>
                <div class="showcase-demo-tabs" role="tablist" aria-label="Sample subjects">
                    <button
                        v-for="(sample, index) in samples"
                        :key="sample.label"
                        type="button"
                        role="tab"
                        class="showcase-tab"
                        :class="{ active: index === sampleIndex }"
                        :aria-selected="index === sampleIndex"
                        @click="chooseSample(index)"
                    >
                        {{ sample.label }}
                    </button>
                </div>
                <div class="showcase-demo-body">
                    <p class="showcase-prompt">{{ current.prompt }}</p>
                    <div class="showcase-demo-form">
                        <label class="showcase-sr-only" for="showcase-answer">Your answer</label>
                        <input
                            id="showcase-answer"
                            v-model="response"
                            class="showcase-input"
                            type="text"
                            autocomplete="off"
                            placeholder="Type your answer"
                            @keyup.enter="checkSample"
                        >
                        <button type="button" class="showcase-button primary" @click="checkSample">Check</button>
                        <button type="button" class="showcase-button" @click="revealSample">Reveal</button>
                    </div>
                    <div class="showcase-feedback" aria-live="polite">
                        <template v-if="checked">
                            <p class="showcase-verdict" :class="{ correct: isCorrect, incorrect: !isCorrect }">
                                {{ isCorrect ? "Correct." : "Not quite." }} The answer is <strong>{{ current.answerText }}</strong>.
                            </p>
                            <p v-if="revealed" class="showcase-explanation">{{ current.explanation }}</p>
                        </template>
                        <p v-else class="showcase-placeholder">
                            In the app you can also step through a hint ladder and open a full worked solution.
                        </p>
                    </div>
                </div>
            </div>

            <div class="showcase-card">
                <div class="showcase-card-heading">
                    <p class="showcase-eyebrow">What's new</p>
                    <h3>Highlights of 3.1.0</h3>
                    <p>
                        The release closes the curriculum expansion, worksheet authoring, mental math paradigms, updater
                        hardening, and deployment alignment in one place.
                    </p>
                </div>
                <ul class="showcase-news">
                    <li v-for="item in whatsNew" :key="item.title">
                        <strong>{{ item.title }}</strong>
                        <span>{{ item.detail }}</span>
                    </li>
                </ul>
                <a class="showcase-link" :href="withBase('/guide/whats-new.html')">
                    Read the full 3.1.0 release tour
                </a>
            </div>
        </div>
    </section>
</template>
