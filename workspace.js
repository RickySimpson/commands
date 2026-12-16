'use strict';

// Keep the same icon paths for navigation, inline actions and keyboard dialogs.
const toolbox = (() => {
    const paths = {
        layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
        all: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
        star: 'm12 2.5 2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.5l-5.88 3.11 1.12-6.55-4.76-4.64 6.58-.96z',
        shell: 'M5 5l8 7-8 7M12.5 19H19',
        terminal: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 9l3 3-3 3m6 0h5',
        wrench: 'M21 6a6 6 0 0 1-7.7 7.5l-7.1 7.1a2 2 0 0 1-2.8-2.8l7.1-7.1A6 6 0 0 1 18 3l-4 4 3 3z',
        update: 'M20.5 10a8.5 8.5 0 0 0-14-4L3 9m0-5v5h5M3.5 14a8.5 8.5 0 0 0 14 4l3.5-3m0 5v-5h-5',
        office: 'M4 6.5 12.5 2 20 5v14l-7.5 3L4 18l8.5 1.5V5.8L7 8v8l-3 2zM12.5 2v3.8',
        mail: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 6l9 7 9-7',
        case: 'M2 18 7.3 5h.5L13 18M4 13h7m4-3.2a5.5 5.5 0 0 1 3-.8c2.2 0 3.5 1.3 3.5 3.5V18m0-5c-3.4-.5-6.5-.3-6.5 2.5 0 3.5 5 3.5 6.5.4',
        package: 'm12 2 9 5v10l-9 5-9-5V7zm0 10 9-5M12 12 3 7m9 5v10M7.5 4.5l9 5',
        privacy: 'M12 2 3.5 5v6c0 5.5 4.3 9 8.5 11 4.2-2 8.5-5.5 8.5-11V5zM8.5 11.8l2.4 2.5 4.9-5.1',
        panel: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm5 0v16',
        keyboard: 'M3 5h18q1.5 0 1.5 1.5v11Q22.5 19 21 19H3q-1.5 0-1.5-1.5v-11Q1.5 5 3 5ZM5.5 9h.1m3.2 0h.1m3.2 0h.1m3.2 0h.1m3.2 0h.1M6 12.1h.1m3.8 0h.1m3.8 0h.1m3.8 0h.1M8 15.4h8',
        menu: 'M3 5h18M3 12h18M3 19h18',
        close: 'm6 6 12 12M18 6 6 18',
        search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5.5 5.5',
        sliders: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.4 2.4 0 1 1-4.8 0A2.4 2.4 0 1 1 11 7Zm7 10a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0Z',
        copy: 'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM5 16a2 2 0 0 1-2-2V5q0-2 2-2h9a2 2 0 0 1 2 2',
        check: 'm4 12 5 5L20 6',
        wrap: 'M3 5h18M3 10h14a4 4 0 0 1 0 8h-5m3-3-3 3 3 3M3 15h4',
        down: 'm6 9 6 6 6-6',
        right: 'm9 6 6 6-6 6',
        link: 'M9 15l6-6m-4-2 2.5-2.5a4.95 4.95 0 1 1 7 7L18 14m-5 3-2.5 2.5a4.95 4.95 0 0 1-7-7L6 10',
        external: 'M14 4h6v6m-9 3 9-9M10 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-5',
        empty: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5.5 5.5M8 10.5h5'
    };
    const categories = {
        all: 'all', PowerShell: 'shell', 'Command Prompt': 'terminal',
        'Windows Update': 'update', 'Windows Repair': 'wrench', 'Microsoft 365': 'office'
    };
    function icon(name) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const path = document.createElementNS(svg.namespaceURI, 'path');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', 'glyph glyph-' + name);
        path.setAttribute('d', paths[name]);
        svg.append(path);
        return svg;
    }

    const byId = id => document.getElementById(id);
    const sidebar = document.querySelector('.sidebar');
    const workspace = document.querySelector('.container');
    const drawer = byId('menuDialog');
    const shortcuts = byId('shortcutDialog');
    const narrow = matchMedia('(max-width: 1120px)');
    const collapse = byId('collapse');

    // One viewport-level hint stays outside scrolling lists and tilted planes.
    // Accessible names belong to the controls, even when hints are dismissed.
    const tip = document.createElement('span');
    tip.className = 'control-tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    document.body.append(tip);
    let tipTimer;
    function hideTip() {
        clearTimeout(tipTimer);
        tip.hidden = true;
    }
    function showTip(event) {
        hideTip();
        if (event.pointerType === 'touch' || drawer.open || shortcuts.open) return;
        const target = event.target.closest('[data-tip],.collapsed .sidebar :is(a,button)');
        const label = target?.dataset.tip || target?.querySelector('.nav-name')?.textContent;
        if (!label || (event.type === 'focusin' && !target.matches(':focus-visible'))) return;
        tipTimer = setTimeout(() => {
            if (!target.isConnected || !target.offsetWidth || target.disabled) return;
            const r = target.getBoundingClientRect();
            if (target.matches('#viewSettings[aria-expanded=true],.copied')) return;
            tip.textContent = label;
            tip.hidden = false;
            const left = r.left + (r.width - tip.offsetWidth) / 2;
            const top = r.top - tip.offsetHeight - 7;
            tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, left)) + 'px';
            tip.style.top = (top < 5 ? r.bottom + 7 : top) + 'px';
        }, event.type === 'focusin' ? 200 : 460);
    }
    document.addEventListener('pointerover', showTip);
    document.addEventListener('focusin', showTip);
    for (const name of ['pointerout','pointerdown','focusout','keydown','scroll']) {
        document.addEventListener(name, hideTip, true);
    }
    window.addEventListener('resize', hideTip);

    function copyFeedback(status, message, success = true) {
        status.classList.toggle('copy-success', success);
        status.classList.toggle('copy-error', !success);
        status.replaceChildren(message);
        if (success) status.prepend(icon('check'));
    }

    function decorate(root) {
        root.querySelectorAll('[data-icon]').forEach(control => {
            control.prepend(icon(control.dataset.icon));
        });
        if (navigator.platform.includes('Mac')) {
            root.querySelectorAll('.key-combo').forEach(key => { key.textContent = '⌘ K'; });
        }
    }

    function setupNavigation() {
        const nav = byId('filters');
        for (const category of ['all', ...Object.keys(commands)]) {
            const link = document.createElement('a');
            const slug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            link.href = 'index.html' + (category === 'all' ? '' : '#category-' + slug);
            link.textContent = category === 'all' ? 'All commands' : category;
            link.dataset.category = category;
            link.dataset.icon = categories[category];
            nav.append(link);
        }
        decorate(document);
        sidebar.querySelector('.sidebar-head').prepend(sidebar.querySelector('.library-label'));
        const favorites = byId('favoritesOnly');
        const all = nav.firstElementChild;
        for (const control of sidebar.querySelectorAll('#filters > *, .library-tool-link, #favoritesOnly, .library-favorites-link, #shortcuts')) {
            const text = [...control.childNodes].find(child => child.nodeType === Node.TEXT_NODE);
            const label = document.createElement('span');
            label.className = 'nav-name';
            label.textContent = text.textContent.trim();
            text.replaceWith(label);
        }
        const section = document.createElement('p');
        section.className = 'nav-label';
        section.textContent = 'Categories';
        nav.before(all, favorites, section);
        all.classList.add('all-link');
        // Keep navigation outside either workspace during a crossfade.
        workspace.insertBefore(sidebar, workspace.querySelector('.workspace'));
        restoreNavigation();
    }

    function restoreNavigation() {
        try {
            workspace.classList.toggle('collapsed', sessionStorage.getItem('toolkit.collapsed') === 'true');
        } catch {}
        updateCollapse();
    }
    window.addEventListener('pageshow', e => {
        if (e.persisted) restoreNavigation();
    });
    function updateCollapse() {
        const compact = workspace.classList.contains('collapsed');
        const action = narrow.matches ? 'Close menu' : (compact ? 'Expand sidebar' : 'Collapse sidebar');
        collapse.removeAttribute('title');
        collapse.dataset.tip = action;
        collapse.setAttribute('aria-label', action);
        collapse.replaceChildren(icon(narrow.matches ? 'close' : 'panel'));
    }
    function closeDrawer() {
        if (!drawer.open) return;
        drawer.close();
        workspace.querySelector('.view').before(sidebar);
        byId('openMenu').focus({preventScroll:true});
    }
    byId('openMenu').addEventListener('click', () => {
        drawer.append(sidebar);
        drawer.showModal();
        collapse.focus();
    });
    drawer.addEventListener('cancel', event => {
        event.preventDefault();
        closeDrawer();
    });
    drawer.addEventListener('click', event => {
        if (event.target === drawer) closeDrawer();
    });
    window.addEventListener('pagehide', closeDrawer);
    narrow.addEventListener('change', () => {
        closeDrawer();
        updateCollapse();
    });
    collapse.addEventListener('click', () => {
        if (drawer.open) return closeDrawer();
        workspace.classList.toggle('collapsed');
        try { sessionStorage.setItem('toolkit.collapsed', String(workspace.classList.contains('collapsed'))); } catch {}
        updateCollapse();
    });
    function openShortcuts() {
        closeDrawer();
        if (!shortcuts.open) shortcuts.showModal();
    }
    byId('shortcuts').addEventListener('click', openShortcuts);
    shortcuts.addEventListener('click', event => {
        if (event.target === shortcuts || event.target.closest('button')) shortcuts.close();
    });
    document.addEventListener('keydown', event => {
        if (event.key === '?' && !event.target.closest('input, textarea, select, [contenteditable]')) {
            event.preventDefault();
            if (shortcuts.open) shortcuts.close();
            else openShortcuts();
        }
    });

    return { icon, categories, copyFeedback, setupNavigation, decorate, closeDrawer, hideTip };
})();
