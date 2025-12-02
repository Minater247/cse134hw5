"use strict";

(function () {
	const LOCAL_STORAGE_KEY = "carddemo-projects";
	const LOCAL_STORAGE_NOTES_KEY = "carddemo-notes";
	const CARDS_JSON_URL = "/res/cards.json";
	const JSONBIN_URL = "https://api.jsonbin.io/v3/b/6934fa1fd0ea881f4017eb9c";
	const ATTRIBUTE_MAP = {
		title: "title",
		href: "href",
		image: "image",
		alt: "alt",
		tagline: "tagline",
		preview: "preview",
		imgClass: "img-class",
		srcset: "srcset",
		date: "date"
	};

	document.addEventListener("DOMContentLoaded", () => {
		const localButton = document.getElementById("load-local");
		const remoteButton = document.getElementById("load-remote");
		const cardsContainer = document.querySelector("[data-card-target]");
		const statusNode = document.querySelector("[data-status]");
		const loadNotesToggle = document.getElementById("load-notes");

		if (!cardsContainer) {
			console.warn("Card container vanished again");
			return;
		}

		seedLocalStorage(statusNode).catch((error) => {
			console.warn("localStorage seed failed", error);
		});

		localButton?.addEventListener("click", () => {
			if (!ensureStorageAvailable(statusNode)) {
				return;
			}

			try {
				const loadNotes = Boolean(loadNotesToggle?.checked);
				const localData = loadLocalData(loadNotes);
				renderCards(cardsContainer, localData);
				showStatus(statusNode, `Loaded ${localData.length} ${loadNotes ? "notes" : "projects"} from localStorage.`);
			} catch (error) {
				console.error("Local data missing or broken", error);
				showStatus(statusNode, "Failed to load from localStorage", true);
			}
		});

		remoteButton?.addEventListener("click", async () => {
			if (!remoteButton) {
				return;
			}

			remoteButton.disabled = true;
			showStatus(statusNode, "Loading remote data...");

			try {
				const loadNotes = Boolean(loadNotesToggle?.checked);
				const remoteData = await fetchRemoteData(loadNotes);
				renderCards(cardsContainer, remoteData);
				showStatus(statusNode, `Loaded ${remoteData.length} ${loadNotes ? "notes" : "projects"} from remote.`);
			} catch (error) {
				console.error("Failed to access remote", error);
				showStatus(statusNode, "Failed to load remote data", true);
			} finally {
				remoteButton.disabled = false;
			}
		});
	});

	async function seedLocalStorage(statusNode) {
		if (!ensureStorageAvailable(statusNode)) {
			return;
		}

		if (window.localStorage.getItem(LOCAL_STORAGE_KEY) && window.localStorage.getItem(LOCAL_STORAGE_NOTES_KEY)) {
			return;
		}

		try {
			const response = await fetch(CARDS_JSON_URL, { cache: "no-store" });
			if (!response.ok) {
				throw new Error(`Seed request failed with status ${response.status}`);
			}

			const payload = await response.json();
			const { projects, notes } = readSeedLists(payload);

			if (Array.isArray(projects)) {
				window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(projects));
			}

			if (Array.isArray(notes)) {
				window.localStorage.setItem(LOCAL_STORAGE_NOTES_KEY, JSON.stringify(notes));
			}
		} catch (error) {
			console.warn("seed failed:", error);
			showStatus(statusNode, "Local seed data unavailable.", true);
		}
	}

	function ensureStorageAvailable(statusNode) {
		try {
			const testKey = "carddemo-test";
			window.localStorage.setItem(testKey, "1");
			window.localStorage.removeItem(testKey);
			return true;
		} catch (error) {
			console.warn("localStorage unavailable!", error);
			showStatus(statusNode, "localStorage disabled or not available!", true);
			return false;
		}
	}

	function loadLocalData(loadNotes) {
		const key = loadNotes ? LOCAL_STORAGE_NOTES_KEY : LOCAL_STORAGE_KEY;
		const raw = window.localStorage.getItem(key);
		if (!raw) {
			throw new Error("Local data missing");
		}

		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) {
			throw new Error("Local data is the wrong format");
		}

		return parsed;
	}

	async function fetchRemoteData(loadNotes) {
		const response = await fetch(JSONBIN_URL, { cache: "no-store" });
		if (!response.ok) {
			throw new Error(`Remote request failed with status ${response.status}`);
		}

		const payload = await response.json();
		const records = normalizePayload(payload, loadNotes);
		if (!Array.isArray(records)) {
			throw new Error("Remote data is the wrong format");
		}

		return records;
	}

	function normalizePayload(payload, loadNotes) {
		if (Array.isArray(payload)) {
			return payload;
		}

		if (payload && typeof payload === "object") {
			const resolved = findCollection(payload, loadNotes);
			if (Array.isArray(resolved)) {
				return resolved;
			}
		}

		return null;
	}

	function readSeedLists(payload) {
		if (Array.isArray(payload)) {
			return { projects: payload, notes: null };
		}

		if (payload && typeof payload === "object") {
			const projects = Array.isArray(payload.projects) ? payload.projects : null;
			const notes = Array.isArray(payload.notes) ? payload.notes : null;
			return { projects, notes };
		}

		return { projects: null, notes: null };
	}

	function findCollection(root, loadNotes) {
		const key = loadNotes ? "notes" : "projects";
		const seen = new Set();
		const stack = [root];

		while (stack.length > 0) {
			const current = stack.pop();
			if (!current || typeof current !== "object") {
				continue;
			}

			if (seen.has(current)) {
				continue;
			}

			seen.add(current);

			if (Array.isArray(current)) {
				return current;
			}

			const direct = current[key];
			if (Array.isArray(direct)) {
				return direct;
			}

			const record = current.record;
			if (Array.isArray(record)) {
				return record;
			}
			if (record && typeof record === "object") {
				stack.push(record);
			}

			const data = current.data;
			if (Array.isArray(data)) {
				return data;
			}
			if (data && typeof data === "object") {
				stack.push(data);
			}

			const items = current.items;
			if (Array.isArray(items)) {
				return items;
			}
		}

		return null;
	}

	function renderCards(container, cards) {
		const fragment = document.createDocumentFragment();

		cards.forEach((cardData, index) => {
			if (!cardData || typeof cardData !== "object") {
				console.warn(`Card ${index} is not an object, skipping (value:`, cardData, `), type:`, typeof cardData);
				return;
			}

			const cardElement = document.createElement("project-card");

			Object.entries(ATTRIBUTE_MAP).forEach(([key, attributeName]) => {
				const rawValue = cardData[key] ?? cardData[attributeName];
				if (rawValue !== undefined && rawValue !== null && String(rawValue).trim() !== "") {
					const value = String(rawValue);
					cardElement.setAttribute(attributeName, value);
				}
			});

			fragment.appendChild(cardElement);
		});

		container.replaceChildren(fragment);
	}

	function showStatus(node, message, isError) {
		if (!node) {
			return;
		}

		node.textContent = message;
		node.dataset.state = isError ? "error" : "ok";
	}
})();
