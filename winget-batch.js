export default function mountWinget() {
    'use strict';

    const appList = document.getElementById('batchApps');
    const search = document.getElementById('appSearch');
    const clearSearch = document.getElementById('clearAppSearch');
    const preview = document.getElementById('batchCommands');
    const count = document.getElementById('batchCount');
    const empty = document.getElementById('batchEmpty');
    const searchStatus = document.getElementById('appSearchStatus');
    const clear = document.getElementById('batchClear');
    const copy = document.getElementById('batchCopy');
    const status = document.getElementById('batchStatus');
    const categories = new Map();
    const categoryOrder = ['Everyday apps', 'Editors & runtimes', 'IT & networking', 'Meetings & chat', 'VPN clients'];
    const svgNamespace = 'http://www.w3.org/2000/svg';

    function createCategory(name) {
        const panel = document.createElement('div');
        panel.className = 'batch-category';
        panel.setAttribute('role', 'group');

        const heading = document.createElement('h3');
        heading.id = `batchCategory-${categories.size + 1}`;
        heading.textContent = name;
        panel.setAttribute('aria-labelledby', heading.id);
        const selectionCount = document.createElement('span');
        selectionCount.className = 'batch-category-count';
        selectionCount.hidden = true;
        const header = document.createElement('div');
        header.className = 'batch-category-heading';
        header.append(heading, selectionCount);
        panel.append(header);
        return { panel, selectionCount };
    }

    const choices = wingetApps.map(entry => {
        if (!categories.has(entry.category)) categories.set(entry.category, createCategory(entry.category));
        const { panel } = categories.get(entry.category);
        const label = document.createElement('label');
        label.className = 'batch-app';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        const icon = document.createElementNS(svgNamespace, 'svg');
        icon.setAttribute('class', 'batch-app-icon');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        icon.setAttribute('focusable', 'false');
        const artwork = document.createElementNS(svgNamespace, 'use');
        artwork.setAttribute('href', `#${entry.icon || 'package'}`);
        icon.append(artwork);

        const name = document.createElement('span');
        name.textContent = entry.name.replace(/^Install\s+/i, '');
        label.append(checkbox, icon, name);
        panel.append(label);
        const packageId = entry.command.match(/--id\s+(\S+)/)?.[1] || '';
        return { label, checkbox, command: entry.command, searchText: (name.textContent + ' ' + packageId).toLowerCase() };
    });

    for (const name of new Set([...categoryOrder, ...categories.keys()])) {
        const category = categories.get(name);
        if (category) appList.append(category.panel);
    }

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
    function filterApps() {
        const query = search.value.trim().toLowerCase();
        let matches = 0;
        for (const choice of choices) {
            choice.label.hidden = !choice.searchText.includes(query);
            if (!choice.label.hidden) matches++;
        }
        for (const { panel } of categories.values()) {
            panel.hidden = !panel.querySelector('.batch-app:not([hidden])');
        }
        clearSearch.hidden = !search.value;
        empty.hidden = matches !== 0;
        searchStatus.textContent = query ? `${matches} matching ${matches === 1 ? 'app' : 'apps'}` : '';
    }
    search.addEventListener('input', filterApps);
    clearSearch.addEventListener('click', () => {
        search.value = '';
        filterApps();
        search.focus();
    });
    clear.addEventListener('click', () => {
        choices.forEach(choice => { choice.checkbox.checked = false; });
        update();
        (appList.querySelector('.batch-app:not([hidden]) input') || search).focus();
    });
    async function copyCommands(field, feedback, successMessage) {
        const text = field.value;
        feedback.textContent = '';
        try {
            await navigator.clipboard.writeText(text);
            if (field.value === text) toolbox.copyFeedback(feedback, successMessage);
        } catch {
            if (field.value !== text) return;
            field.focus();
            field.select();
            toolbox.copyFeedback(feedback, 'Clipboard unavailable. The text is selected for manual copying.', false);
        }
    }

    copy.addEventListener('click', () => copyCommands(preview, status, 'Commands copied.'));
    const setupStatus = document.getElementById('batchSetupStatus');
    document.querySelectorAll('[data-copy-setup]').forEach(button => {
        const command = document.getElementById(button.dataset.copySetup);
        button.addEventListener('click', () => copyCommands(command, setupStatus, 'Setup command copied.'));
    });

    window.addEventListener('pageshow', update);
    window.addEventListener('pageshow', filterApps);
    update();
}
