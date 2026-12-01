(() => {
    'use strict';

    const input = document.getElementById('caseInput');
    const result = document.getElementById('caseResult');
    const copy = document.getElementById('copyResult');
    const status = document.getElementById('caseStatus');
    const modes = document.querySelectorAll('input[name="textCase"]');

    function sentenceCase(text) {
        let capitalize = true;
        // Scan sentence stops and paragraph breaks without altering their spacing.
        return text.toLowerCase().replace(/[.!?]|\r?\n[^\S\r\n\u2029]*\r?\n|\r[^\S\r\n\u2029]*\r|\u2029|\p{L}/gu, token => {
            if (!/^\p{L}/u.test(token)) {
                capitalize = true;
                return token;
            }
            if (!capitalize) return token;
            capitalize = false;
            return token.toUpperCase();
        });
    }

    function capitalizeWords(text) {
        // Keep apostrophes inside words so contractions retain their spelling.
        return text.toLowerCase().replace(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu,
            word => word.replace(/\p{L}/u, letter => letter.toUpperCase()));
    }

    const conversions = {
        lower: text => text.toLowerCase(),
        upper: text => text.toUpperCase(),
        sentence: sentenceCase,
        words: capitalizeWords
    };

    function update() {
        const mode = Array.from(modes).find(option => option.checked).value;
        result.value = conversions[mode](input.value);
        copy.disabled = result.value.length === 0;
        status.textContent = '';
    }

    input.addEventListener('input', update);
    modes.forEach(option => option.addEventListener('change', update));
    copy.addEventListener('click', async () => {
        const text = result.value;
        status.textContent = '';
        try {
            await navigator.clipboard.writeText(text);
            if (result.value === text) status.textContent = 'Result copied.';
        } catch {
            if (result.value !== text) return;
            result.select();
            status.textContent = 'Copy was blocked. The result is selected so you can copy it manually.';
        }
    });

    window.addEventListener('pageshow', update);
    update();
})();
