export default function mountCase() {
    'use strict';

    const input = document.getElementById('caseInput');
    const result = document.getElementById('caseResult');
    const copy = document.getElementById('copyResult');
    const status = document.getElementById('caseStatus');
    const phoneError = document.getElementById('phoneError');
    const includeCountryCode = document.getElementById('includeCountryCode');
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

    const phoneFormats = {
        'phone-periods': parts => parts.join('.'),
        'phone-dashes': parts => parts.join('-'),
        'phone-parentheses': ([areaCode, prefix, lineNumber]) => `(${areaCode}) ${prefix}-${lineNumber}`,
        'phone-digits': parts => parts.join('')
    };

    function formatPhone(text, format, withCountryCode) {
        const parts = /^(?:\+1[. -]?)?(?:(\d{3})|\((\d{3})\))[. -]?(\d{3})[. -]?(\d{4})$/.exec(text);
        if (!parts) return '';

        const [, plainAreaCode, parenthesizedAreaCode, prefix, lineNumber] = parts;
        const number = format([plainAreaCode ?? parenthesizedAreaCode, prefix, lineNumber]);
        return withCountryCode ? `+1 ${number}` : number;
    }

    function update() {
        const mode = Array.from(modes).find(option => option.checked).value;
        const phoneFormat = phoneFormats[mode];
        const text = input.value;
        const trimmed = phoneFormat ? text.trim() : '';
        includeCountryCode.disabled = !phoneFormat;
        result.value = phoneFormat ? formatPhone(trimmed, phoneFormat, includeCountryCode.checked) : conversions[mode](text);
        const invalid = trimmed.length > 0 && !result.value;
        input.setAttribute('aria-invalid', String(invalid));
        const message = invalid ? 'Enter one 10-digit number, with or without +1.' : '';
        if (phoneError.textContent !== message) phoneError.textContent = message;
        copy.disabled = result.value.length === 0;
        status.textContent = '';
    }

    input.addEventListener('input', update);
    modes.forEach(option => option.addEventListener('change', update));
    includeCountryCode.addEventListener('change', update);
    copy.addEventListener('click', async () => {
        const text = result.value;
        status.textContent = '';
        try {
            await navigator.clipboard.writeText(text);
            if (result.value === text) toolbox.copyFeedback(status, 'Result copied.');
        } catch {
            if (result.value !== text) return;
            result.select();
            toolbox.copyFeedback(status, 'Copy was blocked. The result is selected so you can copy it manually.', false);
        }
    });

    window.addEventListener('pageshow', update);
    update();
}
