document.addEventListener("DOMContentLoaded", () => {
    const STORAGE_KEY = "theme-preference";
    let toggle = null;

    const readStoredTheme = () => {
        try {
            return localStorage.getItem(STORAGE_KEY);
        } catch {
            return null;
        }
    };

    const writeStoredTheme = (theme) => {
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            /* No persistent storage available; ignore. */
        }
    };

    const applyTheme = (theme) => {
        const nextTheme = theme === "light" ? "light" : "dark";
        document.documentElement.dataset.theme = nextTheme;

        if (toggle) {
            toggle.checked = nextTheme === "dark";
            toggle.setAttribute(
                "aria-label",
                nextTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"
            );
        }

        return nextTheme;
    };

    const storedTheme = readStoredTheme();
    const initialTheme = applyTheme(storedTheme ?? "dark");

    const header = document.querySelector("header");
    if (!header) {
        return;
    }

    const toggleContainer = document.createElement("div");
    toggleContainer.className = "theme-switcher";

    const toggleInput = document.createElement("input");
    toggleInput.type = "checkbox";
    toggleInput.id = "theme-toggle";
    toggleInput.className = "theme-switcher__checkbox";

    const track = document.createElement("label");
    track.className = "theme-switcher__track";
    track.setAttribute("for", toggleInput.id);
    track.title = "Toggle color theme";

    const thumb = document.createElement("span");
    thumb.className = "theme-switcher__thumb";
    track.appendChild(thumb);

    toggleContainer.append(toggleInput, track);
    header.appendChild(toggleContainer);

    toggle = toggleInput;
    applyTheme(initialTheme);

    toggleInput.addEventListener("change", (event) => {
        const isDark = event.currentTarget instanceof HTMLInputElement && event.currentTarget.checked;
        const theme = isDark ? "dark" : "light";
        const appliedTheme = applyTheme(theme);
        writeStoredTheme(appliedTheme);
    });
});
