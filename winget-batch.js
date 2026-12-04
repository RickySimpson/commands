(() => {
    'use strict';

    const appList = document.getElementById('batchApps');
    const preview = document.getElementById('batchCommands');
    const count = document.getElementById('batchCount');
    const clear = document.getElementById('batchClear');
    const copy = document.getElementById('batchCopy');
    const status = document.getElementById('batchStatus');

    const installs = commands.Winget.filter(entry => /^winget\s+install(?:\s|$)/i.test(entry.command));
    const choices = installs.map(entry => {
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
    copy.addEventListener('click', async () => {
        const batch = preview.value;
        status.textContent = '';
        try {
            await navigator.clipboard.writeText(batch);
            if (preview.value === batch) status.textContent = 'Commands copied.';
        } catch {
            if (preview.value !== batch) return;
            preview.focus();
            preview.select();
            status.textContent = 'Clipboard unavailable. The commands are selected for manual copying.';
        }
    });

    window.addEventListener('pageshow', update);
    update();
})();
