function init() {
    if (customElements.get("project-card")) {
        console.log("ProjectCard element already defined");
        return;
    }

    const template = document.getElementById("project-card-template");
    if (!template) {
        console.log("Project card template not found");
        return;
    }

    class ProjectCard extends HTMLElement {
        static get observedAttributes() {
            return [
                "title",
                "href",
                "image",
                "alt",
                "tagline",
                "preview",
                "img-class",
                "srcset",
                "date"
            ];
        }

        constructor() {
            super();
            this._rendered = false;
            ProjectCard._nextId = (ProjectCard._nextId ?? 0) + 1;
            this._titleId = `project-card-title-${ProjectCard._nextId}`;
        }

        connectedCallback() {
            if (!template || this._rendered) return;

            // Clone template into the light DOM of this element
            const content = template.content.cloneNode(true);
            this.appendChild(content);
            this._rendered = true;

            this._update();
        }

        attributeChangedCallback() {
            if (this._rendered) {
                this._update();
            }
        }

        _update() {
            const root = this; // light DOM root

            const card = root.querySelector("card-element");
            if (!card) return;

            card.setAttribute("role", "article");

            const img = card.querySelector("img");
            const source = card.querySelector("source");
            const titleHeading = card.querySelector("h2");
            const titleLink = card.querySelector("h2 a");
            const taglineEl = card.querySelector("b");
            const previewSpan = card.querySelector("[data-preview]");
            const readMoreLink = card.querySelector("[data-readmore-link]");
            const dateEl = card.querySelector("[data-date]");

            const title = this.getAttribute("title") ?? "";
            const href = this.getAttribute("href") ?? "#";
            const image = this.getAttribute("image") ?? "";
            const alt = this.getAttribute("alt") ?? "";
            const tagline = this.getAttribute("tagline") ?? "";
            const preview = this.getAttribute("preview") ?? "";
            const imgClass = this.getAttribute("img-class") ?? "";
            const srcset = this.getAttribute("srcset") ?? "";
            const dateAttr = this.getAttribute("date") ?? "";

            if (titleHeading) {
                titleHeading.id = this._titleId;
            }

            titleLink.textContent = title;
            titleLink.href = href;
            readMoreLink.href = href;

            source.media = "(orientation: portrait)";
            source.srcset = srcset;

            img.src = image;
            img.alt = alt;
            img.className = imgClass;

            taglineEl.textContent = tagline;

            previewSpan.textContent = preview;

            if (titleHeading?.id) {
                card.setAttribute("aria-labelledby", titleHeading.id);
                card.removeAttribute("aria-label");
            } else if (title || tagline) {
                card.setAttribute("aria-label", title || tagline);
                card.removeAttribute("aria-labelledby");
            } else {
                card.removeAttribute("aria-labelledby");
                card.removeAttribute("aria-label");
            }

            if (dateAttr) {
                const parsedDate = new Date(dateAttr);
                if (!Number.isNaN(parsedDate.getTime())) {
                    dateEl.dateTime = parsedDate.toISOString();
                    dateEl.textContent = parsedDate.toLocaleDateString(void 0, {
                        year: "numeric",
                        month: "long",
                        day: "numeric"
                    });
                    dateEl.hidden = false;
                } else {
                    console.warn(`project-card: Invalid date attribute "${dateAttr}"`);
                    dateEl.textContent = dateAttr;
                    dateEl.removeAttribute("datetime");
                    dateEl.hidden = false;
                }
            } else {
                dateEl.textContent = "";
                dateEl.removeAttribute("datetime");
                dateEl.hidden = true;
            }
        }
    }

    customElements.define("project-card", ProjectCard);
}

if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", init, { once: true });
} else {
    init();
}
