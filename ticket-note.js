(() => {
    'use strict';

    const fields = document.getElementById('ticketFields');
    const preview = document.getElementById('ticketPreview');
    const copy = document.getElementById('ticketCopy');
    const status = document.getElementById('ticketStatus');

    function update() {
        const sections = [];
        for (const field of fields.querySelectorAll('textarea')) {
            const text = field.value.trim();
            if (text) sections.push(`${field.labels[0].textContent}\n${text}`);
        }
        preview.value = sections.join('\n\n');
        copy.disabled = sections.length === 0;
        status.textContent = '';
    }

    fields.addEventListener('input', update);
    copy.addEventListener('click', async () => {
        const note = preview.value;
        status.textContent = '';
        try {
            await navigator.clipboard.writeText(note);
            if (preview.value === note) status.textContent = 'Note copied.';
        } catch {
            if (preview.value !== note) return;
            preview.focus();
            preview.select();
            status.textContent = 'Clipboard unavailable. The note is selected for manual copying.';
        }
    });

    window.addEventListener('pageshow', update);
    update();
})();
