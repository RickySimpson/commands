(() => {
    'use strict';

    const appList = document.getElementById('batchApps');
    const preview = document.getElementById('batchCommands');
    const count = document.getElementById('batchCount');
    const clear = document.getElementById('batchClear');
    const copy = document.getElementById('batchCopy');
    const status = document.getElementById('batchStatus');
    const categories = new Map();

    function createCategory(name) {
        const panel = document.createElement('details');
        panel.className = 'batch-category';
        panel.open = categories.size === 0;

        const summary = document.createElement('summary');
        const selectionCount = document.createElement('span');
        selectionCount.className = 'batch-category-count';
        selectionCount.hidden = true;
        summary.append(name, selectionCount);
        panel.append(summary);
        appList.append(panel);
        return { panel, selectionCount };
    }

    const choices = wingetApps.map(entry => {
        if (!categories.has(entry.category)) categories.set(entry.category, createCategory(entry.category));
        const { panel } = categories.get(entry.category);
        const label = document.createElement('label');
        label.className = 'batch-app';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        const info = document.createElement('span');
        const name = document.createElement('strong');
        name.textContent = entry.name.replace(/^Install\s+/i, '');
        info.append(name);

        const packageId = entry.command.match(/\s--id\s+(\S+)/i)?.[1];
        if (packageId) {
            const code = document.createElement('code');
            code.textContent = packageId;
            code.setAttribute('aria-hidden', 'true');
            info.append(code);
        }

        label.append(checkbox, info);
        panel.append(label);
        return { checkbox, command: entry.command };
    });

    function update() {
        const selected = choices.filter(choice => choice.checkbox.checked);
        preview.value = selected.map(choice => choice.command).join('\n');
        count.textContent = `${selected.length} ${selected.length === 1 ? 'app' : 'apps'} selected`;
        for (const { panel, selectionCount } of categories.values()) {
            const selectedCount = panel.querySelectorAll('input:checked').length;
            selectionCount.textContent = selectedCount ? `${selectedCount} selected` : '';
            selectionCount.hidden = selectedCount === 0;
        }
        clear.disabled = copy.disabled = selected.length === 0;
        status.textContent = '';
    }

    appList.addEventListener('change', update);
    clear.addEventListener('click', () => {
        choices.forEach(choice => { choice.checkbox.checked = false; });
        update();
        appList.querySelector('summary')?.focus();
    });
    async function copyCommands(field, feedback, successMessage) {
        const text = field.value;
        feedback.textContent = '';
        try {
            await navigator.clipboard.writeText(text);
            if (field.value === text) feedback.textContent = successMessage;
        } catch {
            if (field.value !== text) return;
            field.focus();
            field.select();
            feedback.textContent = 'Clipboard unavailable. The text is selected for manual copying.';
        }
    }

    copy.addEventListener('click', () => copyCommands(preview, status, 'Commands copied.'));
    const setupStatus = document.getElementById('batchSetupStatus');
    document.querySelectorAll('[data-copy-setup]').forEach(button => {
        const command = document.getElementById(button.dataset.copySetup);
        button.addEventListener('click', () => copyCommands(command, setupStatus, 'Setup command copied.'));
    });

    window.addEventListener('pageshow', update);
    update();
})();
