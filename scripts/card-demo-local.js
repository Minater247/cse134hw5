"use strict";

(function () {
    const STORAGE_KEYS = {
        projects: "carddemo-projects",
        notes: "carddemo-notes"
    };
    const SEED_URL = "/res/cards.json";
    const JSONBIN_URL = "https://api.jsonbin.io/v3/b/6934fa1fd0ea881f4017eb9c";

    // Only because this is a temp demo without any attached billing/rate limit. Otherwise, bad bad bad practice.
    const JSONBIN_API_KEY = "$2a$10$R51zxgY1/xFZy9QXPsgsme.IQoF8K6SAgHXWUonEMTZg7CTTnvzI6";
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
    let storageMode = "local";
    let localStorageAvailable = true;
    let popoverCounter = 0;
    let remoteCache = null;

    document.addEventListener("DOMContentLoaded", () => {
        const container = document.querySelector("[data-card-target]");
        const statusNode = document.querySelector("[data-status]");
        const modeToggle = document.getElementById("mode-notes");
        const storageToggle = document.getElementById("mode-remote");
        const addForm = document.getElementById("card-create-form");
        const reloadButton = document.getElementById("load-storage");
        const resetButton = document.getElementById("reset-storage");

        if (!container || !statusNode || !modeToggle || !storageToggle || !addForm || !reloadButton || !resetButton) {
            console.warn("Card demo bootstrap aborted: missing required elements.");
            return;
        }

        const init = async () => {
            storageMode = storageToggle.checked ? "remote" : "local";
            localStorageAvailable = ensureStorageAvailable(statusNode);
            if (!localStorageAvailable && storageMode === "local") {
                storageMode = "remote";
                storageToggle.checked = true;
                storageToggle.disabled = true;
                showStatus(statusNode, "localStorage unavailable; switched to remote JSONBin.");
            }

            if (localStorageAvailable) {
                try {
                    await seedLocalFromJson(false);
                } catch (error) {
                    console.warn("local seed skipped", error);
                }
            }

            await renderAll({ container, statusNode, forceRemote: storageMode === "remote" });
        };

        init().catch((error) => {
            console.error("Card demo initialization failed", error);
            showStatus(statusNode, "Unable to initialize cards.", true);
        });

        modeToggle.addEventListener("change", async () => {
            currentMode = modeToggle.checked ? "notes" : "projects";
            try {
                await renderAll({ container, statusNode });
                showStatus(statusNode, `Showing ${currentMode}.`);
            } catch (error) {
                console.error("Mode switch failed", error);
                showStatus(statusNode, "Unable to switch mode.", true);
            }
        });

        storageToggle.addEventListener("change", async () => {
            const nextMode = storageToggle.checked ? "remote" : "local";
            if (nextMode === "local" && !localStorageAvailable) {
                storageToggle.checked = true;
                showStatus(statusNode, "localStorage unavailable on this browser.", true);
                return;
            }

            storageMode = nextMode;

            try {
                await renderAll({ container, statusNode, forceRemote: storageMode === "remote" });
                const msg = storageMode === "remote" ? "Using remote JSONBin." : "Using localStorage.";
                showStatus(statusNode, msg);
            } catch (error) {
                console.error("Storage switch failed", error);
                showStatus(statusNode, "Unable to switch storage mode.", true);
            }
        });

        addForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const formData = new FormData(addForm);
            const record = formDataToRecord(formData);

            if (!record.title || !record.href) {
                showStatus(statusNode, "Title and link are required for each card.", true);
                return;
            }

            try {
                const list = await loadCollection(currentMode);
                list.push(record);
                await storeCollection(currentMode, list);
                addForm.reset();
                await renderAll({ container, statusNode });
                showStatus(statusNode, `Added ${record.title}.`);
            } catch (error) {
                console.error("Add failed", error);
                showStatus(statusNode, "Unable to add card.", true);
            }
        });

        addForm.addEventListener("reset", () => {
            showStatus(statusNode, "Add form cleared.");
        });

        reloadButton.addEventListener("click", async () => {
            try {
                await renderAll({ container, statusNode, forceRemote: storageMode === "remote" });
                const source = storageMode === "remote" ? "remote" : "local";
                showStatus(statusNode, `Reloaded ${currentMode} from ${source} storage.`);
            } catch (error) {
                console.error("Reload failed", error);
                showStatus(statusNode, "Unable to reload cards.", true);
            }
        });

        resetButton.addEventListener("click", async () => {
            try {
                if (storageMode === "remote") {
                    await seedRemoteFromJson();
                } else {
                    await seedLocalFromJson(true);
                }
                await renderAll({ container, statusNode, forceRemote: storageMode === "remote" });
                const target = storageMode === "remote" ? "remote JSONBin" : "localStorage";
                showStatus(statusNode, `${target} reset from seed data.`);
            } catch (error) {
                console.error("Reset failed", error);
                showStatus(statusNode, "Unable to reset storage.", true);
            }
        });
    });

    async function renderAll(context = getLiveContext()) {
        const { container, statusNode, forceRemote = false } = context ?? {};
        if (!container) {
            return;
        }

        const list = await loadCollection(currentMode, { forceRemote });
        renderCards(container, list, statusNode);
    }

    async function loadCollection(mode, options = {}) {
        if (storageMode === "remote") {
            const root = await fetchRemoteRoot(options.forceRemote);
            const key = mode === "notes" ? "notes" : "projects";
            const list = root[key];
            return Array.isArray(list) ? list.slice() : [];
        }

        if (!localStorageAvailable) {
            return [];
        }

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

    async function storeCollection(mode, list) {
        if (storageMode === "remote") {
            await saveRemoteCollection(mode, list);
            return;
        }

        if (!localStorageAvailable) {
            throw new Error("localStorage unavailable");
        }

        const key = STORAGE_KEYS[mode] ?? STORAGE_KEYS.projects;
        window.localStorage.setItem(key, JSON.stringify(list));
    }

    async function saveRemoteCollection(mode, list) {
        const root = await fetchRemoteRoot(false);
        const key = mode === "notes" ? "notes" : "projects";
        root[key] = Array.isArray(list) ? list.slice() : [];
        await putRemoteRoot(root);
    }

    async function seedLocalFromJson(force) {
        if (!localStorageAvailable) {
            return;
        }

        const existingProjects = window.localStorage.getItem(STORAGE_KEYS.projects);
        const existingNotes = window.localStorage.getItem(STORAGE_KEYS.notes);

        if (!force && existingProjects && existingNotes) {
            return;
        }

        const { projects, notes } = await fetchSeedPayload();

        if (projects.length > 0 || force || !existingProjects) {
            window.localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
        }

        if (notes.length > 0 || force || !existingNotes) {
            window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
        }
    }

    async function seedRemoteFromJson() {
        const payload = await fetchSeedPayload();
        await putRemoteRoot({
            projects: payload.projects,
            notes: payload.notes
        });
    }

    async function fetchSeedPayload() {
        const response = await fetch(SEED_URL, { cache: "no-store" });
        if (!response.ok) {
            throw new Error(`Seed request failed with status ${response.status}`);
        }

        const payload = await response.json();
        const projects = Array.isArray(payload?.projects) ? payload.projects : [];
        const notes = Array.isArray(payload?.notes) ? payload.notes : [];
        return { projects, notes };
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
            const popoverId = `card-edit-${storageMode}-${currentMode}-${popoverCounter++}`;
            editButton.setAttribute("popovertarget", popoverId);
            editButton.textContent = "Edit";

            const popover = createEditPopover(popoverId, index, cardData, statusNode);
            if (typeof popover.showPopover !== "function") {
                editButton.addEventListener("click", () => {
                    popover.classList.add("open");
                });
            }

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "card-delete-button";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", async () => {
                try {
                    await handleDelete(index, statusNode);
                } catch (error) {
                    console.error("Delete failed", error);
                    showStatus(statusNode, "Unable to delete card.", true);
                }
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

    function createEditPopover(popoverId, index, cardData, statusNode) {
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

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const formData = new FormData(form);
            const record = formDataToRecord(formData);

            if (!record.title || !record.href) {
                showStatus(statusNode, "Title and link are required for each card.", true);
                return;
            }

            try {
                await updateCard(index, record);
                await renderAll(getLiveContext(statusNode));
                showStatus(statusNode, `Updated ${record.title}.`);
                hidePopover(popover);
            } catch (error) {
                console.error("Update failed", error);
                showStatus(statusNode, "Unable to update card.", true);
            }
        });

        form.addEventListener("reset", (event) => {
            event.preventDefault();
            hidePopover(popover);
        });

        popover.append(form);
        return popover;
    }

    async function updateCard(index, record) {
        const list = await loadCollection(currentMode);
        if (!list[index]) {
            throw new Error("Card not found");
        }

        list[index] = record;
        await storeCollection(currentMode, list);
    }

    async function handleDelete(index, statusNode) {
        const list = await loadCollection(currentMode);
        if (!list[index]) {
            showStatus(statusNode, "Card not found.", true);
            return;
        }

        const [removed] = list.splice(index, 1);
        await storeCollection(currentMode, list);
        await renderAll(getLiveContext(statusNode));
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

    function showStatus(node, message, isError) {
        if (!node) {
            return;
        }

        node.textContent = message;
        node.dataset.state = isError ? "error" : "ok";
    }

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

    async function fetchRemoteRoot(forceRefresh) {
        if (!forceRefresh && remoteCache) {
            return remoteCache;
        }

        const response = await fetch(`${JSONBIN_URL}/latest`, {
            method: "GET",
            cache: "no-store",
            headers: JSONBIN_API_KEY ? { "X-Master-Key": JSONBIN_API_KEY } : {}
        });

        if (!response.ok) {
            throw new Error(`Remote request failed with status ${response.status}`);
        }

        const payload = await response.json();
        remoteCache = normalizeRemoteRecord(payload.record ?? payload.data ?? payload);
        return remoteCache;
    }

    async function putRemoteRoot(root) {
        const response = await fetch(JSONBIN_URL, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "X-Master-Key": JSONBIN_API_KEY,
                "X-Bin-Versioning": "false"
            },
            body: JSON.stringify({
                projects: Array.isArray(root?.projects) ? root.projects : [],
                notes: Array.isArray(root?.notes) ? root.notes : []
            })
        });

        if (!response.ok) {
            throw new Error(`Remote update failed with status ${response.status}`);
        }

        const payload = await response.json().catch(() => root);
        remoteCache = normalizeRemoteRecord(payload.record ?? payload);
    }

    function normalizeRemoteRecord(record) {
        const safe = record && typeof record === "object" ? record : {};
        return {
            projects: Array.isArray(safe.projects) ? safe.projects.slice() : [],
            notes: Array.isArray(safe.notes) ? safe.notes.slice() : []
        };
    }

    function getLiveContext(statusNode) {
        return {
            container: document.querySelector("[data-card-target]"),
            statusNode: statusNode ?? document.querySelector("[data-status]")
        };
    }
})();
