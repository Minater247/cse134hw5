"use strict";

(function () {
    const STORAGE_KEYS = {
        projects: "carddemo-projects",
        notes: "carddemo-notes"
    };
    const SEED_URL = "/res/cards.json";
    const ATTRIBUTE_MAP = {
        title: "title",
        href: "href",
        tagline: "tagline",
        preview: "preview",
        image: "image",
        alt: "alt",
        imgClass: "img-class",
        srcset: "srcset",
        date: "date"
    };
    const FIELD_CONFIG = [
        { name: "title", label: "Title", required: true },
        { name: "href", label: "Link", required: true },
        { name: "tagline", label: "Tagline" },
        { name: "preview", label: "Preview", multiline: true, span: 2 },
        { name: "image", label: "Image URL" },
        { name: "alt", label: "Alt Text" },
        { name: "imgClass", label: "Image Class" },
        { name: "srcset", label: "Srcset" },
        { name: "date", label: "Date" }
    ];

    let currentMode = "projects";
    let popoverCounter = 0;

    document.addEventListener("DOMContentLoaded", () => {
        const container = document.querySelector("[data-card-target]");
        const statusNode = document.querySelector("[data-status]");
        const modeToggle = document.getElementById("mode-notes");
        const modeLabel = document.querySelector("[data-mode-label]");
        const addForm = document.getElementById("card-create-form");
        const reloadButton = document.getElementById("load-storage");
        const resetButton = document.getElementById("reset-storage");

        if (!container || !addForm || !modeToggle || !modeLabel || !reloadButton || !resetButton) {
            console.warn("Card demo bootstrap aborted: missing required elements.");
            return;
        }

        if (!ensureStorageAvailable(statusNode)) {
            return;
        }

        seedFromJson(statusNode).finally(() => {
            renderAll();
        });

        modeToggle.addEventListener("change", () => {
            currentMode = modeToggle.checked ? "notes" : "projects";
            updateModeLabel(modeLabel);
            renderAll();
            const statusMessage = currentMode === "notes" ? "Switched to notes." : "Switched to projects.";
            showStatus(statusNode, statusMessage);
        });

        addForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const formData = new FormData(addForm);
            const record = formDataToRecord(formData);

            if (!record.title || !record.href) {
                showStatus(statusNode, "Title and link are required for each card.", true);
                return;
            }

            const list = loadCollection(currentMode);
            list.push(record);
            storeCollection(currentMode, list);
            addForm.reset();
            renderAll();
            showStatus(statusNode, `Added ${record.title} to ${currentMode}.`);
        });

        addForm.addEventListener("reset", () => {
            showStatus(statusNode, "Add form cleared.");
        });

        reloadButton.addEventListener("click", () => {
            renderAll();
            showStatus(statusNode, `Reloaded ${currentMode} from localStorage.`);
        });

        resetButton.addEventListener("click", async () => {
            try {
                await seedFromJson(statusNode, true);
                renderAll();
                showStatus(statusNode, "localStorage reset from seed data.");
            } catch (error) {
                console.error("Reset failed", error);
                showStatus(statusNode, "Unable to reset from seed data.", true);
            }
        });

        function renderAll() {
            const list = loadCollection(currentMode);
            updateModeLabel(modeLabel);
            renderCards(container, list, statusNode);
        }
    });

    function ensureStorageAvailable(statusNode) {
        try {
            const testKey = "carddemo-test";
            window.localStorage.setItem(testKey, "1");
            window.localStorage.removeItem(testKey);
            return true;
        } catch (error) {
            console.warn("localStorage unavailable", error);
            showStatus(statusNode, "localStorage disabled or not available.", true);
            return false;
        }
    }

    async function seedFromJson(statusNode, force) {
        const existingProjects = window.localStorage.getItem(STORAGE_KEYS.projects);
        const existingNotes = window.localStorage.getItem(STORAGE_KEYS.notes);

        if (!force && existingProjects && existingNotes) {
            return;
        }

        try {
            const response = await fetch(SEED_URL, { cache: "no-store" });
            if (!response.ok) {
                throw new Error(`Seed request failed with status ${response.status}`);
            }

            const payload = await response.json();
            const projects = Array.isArray(payload?.projects) ? payload.projects : [];
            const notes = Array.isArray(payload?.notes) ? payload.notes : [];

            if (projects.length > 0 || force || !existingProjects) {
                window.localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
            }

            if (notes.length > 0 || force || !existingNotes) {
                window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
            }
        } catch (error) {
            console.error("Seed failed", error);
            showStatus(statusNode, "Seed data could not be loaded.", true);
            throw error;
        }
    }

    function loadCollection(mode) {
        const key = STORAGE_KEYS[mode] ?? STORAGE_KEYS.projects;
        const raw = window.localStorage.getItem(key);
        if (!raw) {
            return [];
        }

        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.warn("Failed to parse", key, error);
            return [];
        }
    }

    function storeCollection(mode, list) {
        const key = STORAGE_KEYS[mode] ?? STORAGE_KEYS.projects;
        window.localStorage.setItem(key, JSON.stringify(list));
    }

    function renderCards(container, list, statusNode) {
        if (!container) {
            return;
        }

        popoverCounter = 0;

        if (!Array.isArray(list) || list.length === 0) {
            const empty = document.createElement("p");
            empty.className = "card-empty";
            empty.textContent = "No cards stored yet.";
            container.replaceChildren(empty);
            return;
        }

        const fragment = document.createDocumentFragment();

        list.forEach((cardData, index) => {
            const item = document.createElement("article");
            item.className = "card-demo-item";
            item.dataset.index = String(index);

            const cardElement = document.createElement("project-card");
            applyAttributes(cardElement, cardData);

            const actionRow = document.createElement("div");
            actionRow.className = "card-demo-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "card-edit-button";
            const popoverId = `card-edit-${currentMode}-${popoverCounter++}`;
            editButton.setAttribute("popovertarget", popoverId);
            editButton.textContent = "Edit";

            const popover = createEditPopover(popoverId, index, cardData, statusNode, container);
            if (typeof popover.showPopover !== "function") {
                editButton.addEventListener("click", () => {
                    popover.classList.add("open");
                });
            }

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "card-delete-button";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", () => {
                handleDelete(index, statusNode, container);
            });

            actionRow.append(editButton, deleteButton);

            item.append(cardElement, actionRow, popover);
            fragment.append(item);
        });

        container.replaceChildren(fragment);
    }

    function applyAttributes(cardElement, cardData) {
        Object.entries(ATTRIBUTE_MAP).forEach(([key, attribute]) => {
            const value = cardData?.[key];
            if (value !== undefined && value !== null && String(value).trim() !== "") {
                cardElement.setAttribute(attribute, String(value));
            } else {
                cardElement.removeAttribute(attribute);
            }
        });
    }

    function createEditPopover(popoverId, index, cardData, statusNode, container) {
        const popover = document.createElement("div");
        popover.id = popoverId;
        popover.className = "card-edit-popover";
        popover.setAttribute("popover", "auto");

        const form = document.createElement("form");
        form.className = "card-edit-form";
        form.dataset.index = String(index);

        FIELD_CONFIG.forEach((field) => {
            const wrapper = document.createElement("label");
            wrapper.className = "card-edit-field";
            if (field.span === 2) {
                wrapper.classList.add("card-edit-field-wide");
            }

            const span = document.createElement("span");
            span.textContent = field.label;
            wrapper.append(span);

            if (field.multiline) {
                const textarea = document.createElement("textarea");
                textarea.name = field.name;
                textarea.rows = field.rows ?? 3;
                textarea.value = cardData?.[field.name] ?? "";
                wrapper.append(textarea);
            } else {
                const input = document.createElement("input");
                input.name = field.name;
                input.value = cardData?.[field.name] ?? "";
                if (field.required) {
                    input.required = true;
                }
                if (field.name === "date") {
                    input.type = "date";
                }
                wrapper.append(input);
            }

            form.append(wrapper);
        });

        const actions = document.createElement("div");
        actions.className = "card-edit-actions";

        const saveButton = document.createElement("button");
        saveButton.type = "submit";
        saveButton.textContent = "Save";

        const cancelButton = document.createElement("button");
        cancelButton.type = "reset";
        cancelButton.textContent = "Cancel";

        actions.append(saveButton, cancelButton);
        form.append(actions);

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const indexValue = Number(form.dataset.index);
            const formData = new FormData(form);
            const record = formDataToRecord(formData);

            if (!record.title || !record.href) {
                showStatus(statusNode, "Title and link are required for each card.", true);
                return;
            }

            const list = loadCollection(currentMode);
            if (!list[indexValue]) {
                showStatus(statusNode, "Card not found.", true);
                return;
            }

            list[indexValue] = record;
            storeCollection(currentMode, list);
            renderCards(container, list, statusNode);
            showStatus(statusNode, `Updated ${record.title}.`);
            hidePopover(popover);
        });

        form.addEventListener("reset", (event) => {
            event.preventDefault();
            hidePopover(popover);
        });

        popover.append(form);
        return popover;
    }

    function handleDelete(index, statusNode, container) {
        const list = loadCollection(currentMode);
        if (!list[index]) {
            showStatus(statusNode, "Card not found.", true);
            return;
        }

        const [removed] = list.splice(index, 1);
        storeCollection(currentMode, list);
        renderCards(container, list, statusNode);
        showStatus(statusNode, `Deleted ${removed?.title ?? "card"}.`);
    }

    function formDataToRecord(formData) {
        const record = {};
        FIELD_CONFIG.forEach((field) => {
            const value = formData.get(field.name);
            if (typeof value === "string") {
                record[field.name] = value.trim();
            }
        });
        return record;
    }

    function hidePopover(popover) {
        if (typeof popover?.hidePopover === "function") {
            popover.hidePopover();
        } else {
            popover.classList.remove("open");
        }
    }

    function updateModeLabel(node) {
        if (!node) {
            return;
        }

        node.textContent = currentMode === "notes" ? "Showing notes" : "Showing projects";
    }

    function showStatus(node, message, isError) {
        if (!node) {
            return;
        }

        node.textContent = message;
        node.dataset.state = isError ? "error" : "ok";
    }
})();
