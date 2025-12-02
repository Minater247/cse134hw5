(() => {
    const konamiSequence = [
        "arrowup",
        "arrowup",
        "arrowdown",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "arrowleft",
        "arrowright",
        "b",
        "a",
        "enter"
    ];

    let position = 0;

    window.addEventListener("keydown", (event) => {
        const key = event.key.toLowerCase();

        if (key === konamiSequence[position]) {
            position += 1;

            if (position === konamiSequence.length) {
                position = 0;
                window.location.href = "/carddemo.html";
            }

            return;
        }

        position = key === konamiSequence[0] ? 1 : 0;
    });
})();
