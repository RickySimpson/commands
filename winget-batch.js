(() => {
    'use strict';

    const appList = document.getElementById('batchApps');
    const preview = document.getElementById('batchCommands');
    const count = document.getElementById('batchCount');
    const clear = document.getElementById('batchClear');
    const copy = document.getElementById('batchCopy');
    const status = document.getElementById('batchStatus');

    const choices = wingetApps.map(entry => {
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
        appList.append(label);
        return { checkbox, command: entry.command };
    });

    function update() {
        const selected = choices.filter(choice => choice.checkbox.checked);
        preview.value = selected.map(choice => choice.command).join('\n');
        count.textContent = `${selected.length} ${selected.length === 1 ? 'app' : 'apps'} selected`;
        clear.disabled = copy.disabled = selected.length === 0;
        status.textContent = '';
    }

    appList.addEventListener('change', update);
    clear.addEventListener('click', () => {
        choices.forEach(choice => { choice.checkbox.checked = false; });
        update();
        choices[0]?.checkbox.focus();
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
