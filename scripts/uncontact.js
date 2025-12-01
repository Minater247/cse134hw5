let el = {};
const formErrors = [];

const NAME_ALLOWED_CHAR = /^(?:\p{L}|\p{M}|\p{Zs}|\p{Pd}|[.\u{0027}\u{2019}])$/u;
const NAME_PATTERN = new RegExp(
    "^(?!\\s)(?!.*\\s$)(?:\\p{L}|\\p{M}|\\p{Zs}|\\p{Pd}|[.\\u{0027}\\u{2019}])+$",
    "u"
);

let errorTimer = null;
let infoTimer = null;
let currentErrorField = null;

function init() {
    formErrors.length = 0;
    if (errorTimer) {
        clearTimeout(errorTimer);
        errorTimer = null;
    }
    if (infoTimer) {
        clearTimeout(infoTimer);
        infoTimer = null;
    }
    currentErrorField = null;

    el.form = document.getElementById("uncontact_form");
    el.name = document.getElementById("name");
    el.email = document.getElementById("email");
    el.comm = document.getElementById("comments");
    el.commlab = document.querySelector('label[for="comments"]');
    el.errorOut = document.querySelector('output[name="error"]');
    el.infoOut = document.querySelector('output[name="info"]');
    el.errorsField = document.getElementById("form-errors");

    el.form.noValidate = true;
    el.form.addEventListener("submit", handleSubmit);
    el.form.addEventListener("invalid", handleInvalid, true);
    el.form.addEventListener("formdata", syncFormDataErrors);

    el.name.addEventListener("beforeinput", guardIllegalNameChar);
    el.name.addEventListener("input", () => updateNameValidity(false));
    el.name.addEventListener("blur", () => updateNameValidity(true));

    el.email.addEventListener("input", () => updateEmailValidity(false));
    el.email.addEventListener("blur", () => updateEmailValidity(true));

    el.comm.addEventListener("input", handleCommentInput);
    el.comm.addEventListener("blur", () => updateCommentValidity(true));

    updateCommentMetrics();
    updateFormErrorsField();
}

function guardIllegalNameChar(event) {
    if (!event.data || (event.inputType !== "insertText" && event.inputType !== "insertCompositionText")) {
        return;
    }

    for (const char of event.data) {
        if (!NAME_ALLOWED_CHAR.test(char)) {
            event.preventDefault();
            flashField(el.name);
            showErrorMessage("Only letters, spaces, dashes, periods, and apostrophes are allowed in the name.", 4000, el.name);
            return;
        }
    }
}

function handleSubmit(event) {
    updateNameValidity(false);
    updateEmailValidity(false);
    updateCommentValidity(false);

    if (!el.form.checkValidity()) {
        event.preventDefault();
        const invalidFields = Array.from(el.form.querySelectorAll(":invalid"));
        const timestamp = new Date().toISOString();

        invalidFields.forEach((field) => {
            formErrors.push({
                field: field.name || field.id,
                value: field.value,
                issues: summarizeValidity(field.validity),
                message: field.validationMessage,
                timestamp
            });
        });

        updateFormErrorsField();

        if (invalidFields.length > 0) {
            const firstInvalid = invalidFields[0];

            if (currentErrorField !== firstInvalid) {
                flashField(firstInvalid);
                showErrorMessage(firstInvalid.validationMessage, 6000, firstInvalid);
            }

            firstInvalid.focus();
            if (typeof firstInvalid.reportValidity === "function") {
                firstInvalid.reportValidity();
            }
        }

        return;
    }

    updateFormErrorsField();
}

function handleInvalid(event) {
    const { target } = event;
    if (!(target instanceof HTMLElement)) {
        return;
    }

    flashField(target);
    showErrorMessage(target.validationMessage, 6000, target);
}

function updateNameValidity(report) {
    const { value } = el.name;
    let message = "";

    if (el.name.validity.valueMissing || value.trim().length === 0) {
        message = "Please tell me who is asking to be uncontacted.";
    } else if (value.trim().length < 2) {
        message = "Names should be at least two characters long.";
    } else if (!NAME_PATTERN.test(value)) {
        message = "Names may only contain letters, spaces, dashes, periods, and apostrophes.";
    }

    el.name.setCustomValidity(message);

    if (report && message) {
        el.name.reportValidity();
    } else if (!message && currentErrorField === el.name) {
        clearErrorMessage();
    }
}

function updateEmailValidity(report) {
    const { validity } = el.email;
    let message = "";

    if (validity.valueMissing) {
        message = "Email is required so I can find the original message.";
    } else if (validity.typeMismatch) {
        message = "That does not look like a valid email address.";
    } else if (validity.tooShort) {
        message = "Email looks too short.";
    } else if (validity.tooLong) {
        message = "Email is longer than the allowed length.";
    }

    el.email.setCustomValidity(message);

    if (report && message) {
        el.email.reportValidity();
    } else if (!message && currentErrorField === el.email) {
        clearErrorMessage();
    }
}

function handleCommentInput() {
    updateCommentMetrics();
    updateCommentValidity(false);
}

function updateCommentMetrics() {
    const contentlen = el.comm.value.length;
    const maxlen = Number(el.comm.getAttribute("maxlength"));
    const remaining = Math.max(maxlen - contentlen, 0);

    el.commlab.textContent = "Message [" + contentlen + "/" + maxlen + "]";

    if (remaining <= Math.floor(maxlen * 0.05)) {
        el.commlab.style.color = "crimson";
    } else if (remaining <= Math.floor(maxlen * 0.25)) {
        el.commlab.style.color = "orange";
    } else {
        el.commlab.style.color = "";
    }

    setInfoMessage(remaining + " characters remaining.");
}

function updateCommentValidity(report) {
    const contentlen = el.comm.value.length;
    const maxlen = Number(el.comm.getAttribute("maxlength"));
    let message = "";

    if (contentlen < 10) {
        message = "Please enter at least 10 characters.";
    } else if (contentlen > maxlen) {
        message = "Message cannot exceed " + maxlen + " characters.";
    }

    el.comm.setCustomValidity(message);

    if (report && message) {
        el.comm.reportValidity();
    } else if (!message && currentErrorField === el.comm) {
        clearErrorMessage();
    }
}

function summarizeValidity(validity) {
    const keys = [
        "valueMissing",
        "typeMismatch",
        "patternMismatch",
        "tooLong",
        "tooShort",
        "rangeUnderflow",
        "rangeOverflow",
        "stepMismatch",
        "badInput",
        "customError"
    ];

    return keys.filter((key) => validity[key]);
}

function flashField(field) {
    field.classList.remove("input-flash");
    void field.offsetWidth;
    field.classList.add("input-flash");
}

function showErrorMessage(message, duration = 4000, field = null) {
    if (!el.errorOut) {
        return;
    }

    el.errorOut.textContent = message;
    currentErrorField = field;

    if (errorTimer) {
        clearTimeout(errorTimer);
    }

    errorTimer = window.setTimeout(() => {
        clearErrorMessage();
    }, duration);
}

function clearErrorMessage() {
    if (!el.errorOut) {
        return;
    }

    el.errorOut.textContent = "";
    currentErrorField = null;
    if (errorTimer) {
        clearTimeout(errorTimer);
        errorTimer = null;
    }
}

function setInfoMessage(message, duration = null) {
    if (!el.infoOut) {
        return;
    }

    el.infoOut.textContent = message;

    if (infoTimer) {
        clearTimeout(infoTimer);
        infoTimer = null;
    }

    if (typeof duration === "number") {
        infoTimer = window.setTimeout(() => {
            clearInfoMessage();
        }, duration);
    }
}

function clearInfoMessage() {
    if (!el.infoOut) {
        return;
    }

    el.infoOut.textContent = "";
    if (infoTimer) {
        clearTimeout(infoTimer);
        infoTimer = null;
    }
}

function updateFormErrorsField() {
    if (!el.errorsField) {
        return;
    }

    el.errorsField.value = JSON.stringify(formErrors);
}

function syncFormDataErrors(event) {
    event.formData.set("form-errors", JSON.stringify(formErrors));
}

window.addEventListener("DOMContentLoaded", init);
