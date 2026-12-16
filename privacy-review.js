export default function mountPrivacy(redactPrivateText) {
    'use strict';
    const byId = id => document.getElementById(id);
    const original = byId('original');
    const output = byId('output');
    const editor = byId('editor');
    const review = byId('review');
    const title = byId('reviewTitle');
    const note = byId('resultNote');
    const scan = byId('scan');
    const clear = byId('clearInput');
    const copy = byId('copy');
    const feedback = byId('feedback');

    function updateInput() {
        scan.disabled = !original.value.trim();
        clear.disabled = !original.value;
        feedback.textContent = '';
    }

    function reset() {
        original.value = output.textContent = '';
        title.textContent = note.textContent = '';
        output.hidden = copy.hidden = review.hidden = true;
        editor.hidden = false;
        updateInput();
    }

    function startOver() {
        reset();
        original.focus();
    }

    function renderPreview(result) {
        output.replaceChildren();
        if (!result.text) return;

        const fragment = document.createDocumentFragment();
        let offset = 0;
        for (const { start, end } of result.replacements) {
            fragment.append(result.text.slice(offset, start));
            const mark = document.createElement('mark');
            mark.textContent = result.text.slice(start, end);
            fragment.append(mark);
            offset = end;
        }
        fragment.append(result.text.slice(offset));
        output.append(fragment);
    }

    function redact() {
        if (!original.value.trim()) return;
        const result = redactPrivateText(original.value);
        original.value = '';
        renderPreview(result);
        output.hidden = copy.hidden = !result.text;
        const count = result.count;
        title.textContent = result.title || (count === 1 ? '1 detail redacted' : count + ' details redacted');
        note.textContent = result.message || 'Red highlights mark replacements. Automatic redaction can miss private details. Use your approved AI tool.';
        editor.hidden = true;
        review.hidden = false;
        feedback.textContent = '';
        title.focus();
    }

    original.addEventListener('input', updateInput);
    scan.addEventListener('click', redact);
    clear.addEventListener('click', startOver);
    byId('startOver').addEventListener('click', startOver);
    copy.addEventListener('click', async () => {
        const text = output.textContent;
        if (!text || copy.hidden) return;
        try {
            await navigator.clipboard.writeText(text);
            if (text === output.textContent) toolbox.copyFeedback(feedback, 'Redacted text copied.');
        } catch {
            if (text !== output.textContent) return;
            output.focus();
            const range = document.createRange();
            range.selectNodeContents(output);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            toolbox.copyFeedback(feedback, 'Clipboard unavailable. The redacted text is selected for manual copying.', false);
        }
    });
    window.addEventListener('pagehide', reset);
    reset();
    return { leave: reset };
}
