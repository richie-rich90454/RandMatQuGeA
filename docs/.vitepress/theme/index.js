import DefaultTheme from "vitepress/theme";
import "./vars.css";
import "./custom.css";
import HomeShowcase from "./components/HomeShowcase.vue";

export default {
    extends: DefaultTheme,
    enhanceApp({ app }) {
        app.component("HomeShowcase", HomeShowcase);
    },
};
