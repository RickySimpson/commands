export default function mountLibrary(createRibbon) {
    const alpineRibbon = createRibbon();
    let active = true;

    const $ = id => document.getElementById(id);
    const searchInput = $('searchInput');
    const {icon, categories} = toolbox;
    const categoryControls = [...document.querySelectorAll('[data-category]')];
    const favoritesButton = $('favoritesOnly');
    const copyStatus = $('copyStatus');
    const inlineDetails = matchMedia('(max-width: 899px)');
    const results = $('commandsContainer');
    let selection = null;
    function placePanel(instant, swap = false) {
        if (!selection) return;
        const {card, panel, toggle} = selection;
        const inline = inlineDetails.matches;
        const host = inline ? card : $('detailHost');
        const focused = panel.contains(document.activeElement) ? document.activeElement : null;
        if (panel.parentNode !== host) host.append(panel);
        panel.hidden = false;
        // Keep the selection visible as well when crossing the inline breakpoint.
        if (inline) {
            card.scrollIntoView({block:card.offsetHeight > innerHeight - 80 ? 'start' : 'nearest'});
        } else {
            const row = toggle.getBoundingClientRect();
            const area = results.getBoundingClientRect();
            if (row.top < area.top || row.bottom > area.bottom) {
                results.scrollTop += row.top - area.top - (area.height - row.height)/2;
            }
        }
        focused?.focus({preventScroll:true});
        alpineRibbon.attach(card, panel, inline, instant, swap);
    }
    inlineDetails.addEventListener('change', () => { if (active) placePanel(true); });
    function dismiss(instant = false, restoreFocus = false) {
        if (!selection) return;
        const {card, toggle, panel} = selection;
        selection = null;
        toggle.setAttribute('aria-expanded','false');
        if (restoreFocus) toggle.focus({preventScroll:true});
        panel.inert = true;
        alpineRibbon.close(instant, () => {
            // Keep the blue source and its measured seam until the fold returns.
            card.classList.remove('selected');
            panel.hidden = true;
            panel.inert = false;
            card.append(panel);
        });
    }
    function selectCommand(card, panel, keyboard = false, instant = false) {
        const toggle = card.querySelector('.row-toggle');
        if (selection?.card === card) {
            dismiss(false, true);
            return;
        }
        const swap = !!selection;
        dismiss(true);
        // A second tap can reopen a row while its previous close is reversing.
        alpineRibbon.finish();
        selection = {card, panel, toggle};
        card.classList.add('selected');
        toggle.setAttribute('aria-expanded','true');
        placePanel(instant, swap);
        if (keyboard) panel.focus({preventScroll:true});
    }

    const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const entries = Object.entries(commands).flatMap(([category, items]) => items.map(item => ({
        ...item, category, id: slug(category + '-' + item.name)
    })));
    let activeFilter = 'all';
    let favoritesOnly = false;
    let favorites = new Set();
    try {
        const saved = JSON.parse(localStorage.getItem('commandFavorites') || '[]');
        if (Array.isArray(saved)) favorites = new Set(saved.filter(id => entries.some(item => item.id === id)));
    } catch { /* The reference still works when storage is unavailable. */ }

    function savePreference(key, value) {
        try { localStorage.setItem(key, value); }
        catch { announce('Browser storage is unavailable. This preference will last for this visit.'); }
    }
    let statusTimer;
    function announce(message, duration = 5000, success = false) {
        clearTimeout(statusTimer);
        if (!active) return;
        toolbox.copyFeedback(copyStatus, message, success);
        statusTimer = setTimeout(() => { copyStatus.textContent = ''; }, duration);
    }
    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function button(text, label, action) {
        const node = element('button', '', text);
        node.type = 'button';
        if (label) node.setAttribute('aria-label', label);
        node.addEventListener('click', action);
        return node;
    }
    async function copyText(text, success, control) {
        try {
            if (!navigator.clipboard) throw new Error('Clipboard unavailable');
            await navigator.clipboard.writeText(text);
            announce(success, 2100, true);
            if (control?.closest('.row-details,.selected')) alpineRibbon.flash();
            if (control) {
                const main = control.classList.contains('copy-main');
                control.replaceChildren(icon('check'), main ? 'Copied' : '');
                control.classList.add('copied');
                clearTimeout(control.copyTimer);
                control.copyTimer = setTimeout(() => {
                    control.replaceChildren(icon('copy'), main ? 'Copy command' : '');
                    control.classList.remove('copied');
                }, 1800);
            }
        } catch {
            announce('Could not access the clipboard. Select the command text and copy it manually.');
        }
    }
    function badgesFor(item) {
        const text = item.command;
        const tags = [item.category === 'Command Prompt' ? 'Command Prompt' :
            item.category === 'Windows Repair' ? 'PowerShell / CMD' : 'PowerShell'];
        if (item.category === 'Windows Repair' || /^(Install-PackageProvider|Install-Module|Get-WindowsUpdate|Get-WUHistory)/.test(text) ||
            /^(Restart-Service|Test-ComputerSecureChannel|powercfg \/hibernate|ipconfig \/flushdns)/i.test(text)) tags.push('Run as administrator');
        if (/PSWindowsUpdate|Get-WindowsUpdate|Get-WUHistory/.test(text)) tags.push('PSWindowsUpdate');
        if (/MgGraph|MgUser/.test(text)) tags.push('Microsoft Graph');
        if (/ExchangeOnline|Mailbox|DistributionGroup/.test(text)) tags.push('ExchangeOnlineManagement');
        if (/Get-Team|Add-TeamUser/.test(text)) tags.push('MicrosoftTeams');
        if (/ADSync/.test(text)) tags.push('ADSync server');
        if (/-AutoReboot/.test(text)) tags.push('May restart PC');
        if (/ipconfig \/release/.test(text)) tags.push('Interrupts network');
        if (/Update-MgUser/.test(text)) tags.push('Changes password');
        return tags;
    }
    function docsFor(item) {
        if (item.docs) return item.docs;
        if (/^Add-AppxPackage/.test(item.command)) return 'https://learn.microsoft.com/en-us/powershell/module/appx/add-appxpackage';
        const pages = {
            'Command Prompt':'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/windows-commands',
            'Windows Repair':'https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/repair-a-windows-image',
            'Windows Update':'https://www.powershellgallery.com/packages/PSWindowsUpdate',
            'PowerShell':'https://learn.microsoft.com/en-us/powershell/',
            'Microsoft 365':'https://learn.microsoft.com/en-us/microsoft-365/enterprise/manage-microsoft-365-with-microsoft-365-powershell'
        };
        return pages[item.category];
    }
    function syntax(text) {
        const fragment = document.createDocumentFragment();
        const tokens = /("(?:[^"\n]|"")*"|'[^'\n]*'|#[^\n]*|\$[\w.]+|(?<!\S)(?:-{1,2}|\/)[a-z][\w-]*|^[a-z][\w.-]*|[a-z]+-[a-z][\w-]*|\b\d+\b|[|=])/gim;
        let offset = 0;
        for (const match of text.matchAll(tokens)) {
            const token = match[0];
            fragment.append(text.slice(offset, match.index));
            let type = 'verb';
            if (/^["']/.test(token)) type = 'value';
            else if (/^[-/]/.test(token)) type = 'param';
            else if (token.startsWith('#')) type = 'comment';
            else if (/^[\d$|=]/.test(token)) type = 'variable';
            fragment.append(element('span', 'syntax-' + type, token));
            offset = match.index + token.length;
        }
        fragment.append(text.slice(offset));
        return fragment;
    }

    function renderRow(item) {
        const card = element('article', 'command-row');
        card.id = item.id;
        const header = element('div', 'row-summary');
        const panel = element('div', 'row-details');
        panel.id = item.id + '-details';
        panel.hidden = true;
        const toggle = button('', 'Details: ' + item.name, event => selectCommand(card, panel, event.detail === 0));
        toggle.className = 'row-toggle';
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', panel.id);
        const stepMatch = item.name.match(/^([1-7])/);
        const workflow = ['Windows Repair', 'Windows Update'].includes(item.category);
        const titleText = workflow ? item.name.replace(/^[1-7]\uFE0F?\u20E3?\s*/, '') : item.name;
        if (workflow) toggle.append(element('span', 'step-number', stepMatch ? stepMatch[1] : '•'));
        const preview = element('code', 'code-preview');
        preview.append(syntax(item.command.replace(/\n/g, '  ')));
        toggle.append(element('span', 'row-name', titleText), preview, icon('right'));
        const actions = element('div', 'row-actions');
        const favorite = button('', 'Favorite: ' + item.name, () => {
            if (favorites.has(item.id)) favorites.delete(item.id); else favorites.add(item.id);
            savePreference('commandFavorites', JSON.stringify([...favorites]));
            favorite.classList.add('toggled');
            panelFavorite.setAttribute('aria-pressed', String(favorites.has(item.id)));
            favorite.setAttribute('aria-pressed', String(favorites.has(item.id)));
            if (favoritesOnly) {
                renderCommands();
                const nextFavorite = document.querySelector('.favorite-btn');
                (nextFavorite || (matchMedia('(max-width:1120px)').matches ? searchInput : $('favoritesOnly'))).focus();
            }
        });
        favorite.append(icon('star'));
        favorite.dataset.tip = 'Toggle favorite';
        favorite.className = 'favorite-btn';
        favorite.setAttribute('aria-pressed', String(favorites.has(item.id)));
        const copy = button('', 'Copy ' + item.name, () => copyText(item.command, 'Copied ' + titleText, copy));
        copy.dataset.tip = 'Copy command';
        copy.append(icon('copy'));
        actions.append(copy);
        header.append(favorite, toggle, actions);
        const badges = element('div', 'badges');
        const [shell,...tags] = badgesFor(item);
        tags.forEach(tag => badges.append(element('span', 'badge' + (/restart|Interrupts|Changes/.test(tag) ? ' attention' : ''), tag)));
        const pre = element('pre');
        pre.tabIndex = 0;
        pre.setAttribute('aria-label', 'Command: ' + item.name);
        const code = element('code');
        code.append(syntax(item.command));
        pre.append(code);
        const footer = element('div', 'card-footer');
        const link = element('a', '', 'Direct link');
        link.prepend(icon('link'));
        link.href = '#' + item.id;
        link.setAttribute('aria-label', 'Direct link to ' + item.name);
        const docs = element('a', '', item.docs ? 'Command docs' : 'Reference');
        docs.append(icon('external'));
        docs.href = docsFor(item);
        docs.target = '_blank';
        docs.rel = 'noopener noreferrer';
        docs.setAttribute('aria-label', 'Documentation for ' + item.name + ' (opens in a new tab)');
        const wrap = button('Wrap: on', 'Toggle line wrapping for ' + item.name, () => {
            const unwrapped = pre.classList.toggle('nowrap');
            wrap.textContent = unwrapped ? 'Wrap: off' : 'Wrap: on';
            wrap.setAttribute('aria-pressed', String(!unwrapped));
        });
        wrap.setAttribute('aria-pressed', 'true');
        wrap.className = 'wrap-button';
        const heading = element('div','detail-heading');
        const type = element('span','detail-type',shell);
        type.prepend(icon(shell === 'Command Prompt' ? 'terminal' : 'shell'));
        const controls = element('div','detail-tools');
        const panelFavorite = button('', 'Favorite: ' + item.name, () => favorite.click());
        panelFavorite.className = 'icon-button favorite-btn';
        panelFavorite.dataset.tip = 'Toggle favorite';
        panelFavorite.setAttribute('aria-pressed', String(favorites.has(item.id)));
        panelFavorite.append(icon('star'));
        const close = button('', 'Close command details', () => dismiss(false, true));
        close.className = 'icon-button close-details';
        close.dataset.tip = 'Close details · Esc';
        close.append(icon('close'));
        controls.append(panelFavorite, close);
        heading.append(type, controls);
        const title = element('h2','detail-title',titleText);
        title.id = 'title-' + card.id;
        const text = element('div','detail-text');
        text.append(title,element('p','command-description',item.description));
        const codeSurface = element('div','code-surface');
        codeSurface.append(pre);
        const long = item.command.length > 32 || item.command.includes('\n');
        panel.classList.toggle('long-code',long);
        panel.classList.toggle('long-title', titleText.length > 24 || item.description.length > 63);
        panel.setAttribute('role','region');
        panel.setAttribute('aria-labelledby',title.id);
        panel.tabIndex = -1;
        const mainCopy = button('Copy command','Copy command: ' + item.name,() => copyText(item.command,'Copied ' + titleText, mainCopy));
        mainCopy.className = 'copy-main';
        mainCopy.prepend(icon('copy'));
        footer.append(link, docs, mainCopy);
        panel.append(heading, text, codeSurface);
        if (long) badges.append(wrap);
        else {
            // Short commands can also wrap on a phone or at high zoom.
            const updateWrap = () => {
                wrap.dataset.tip = wrap.textContent;
                wrap.replaceChildren(icon('wrap'));
            };
            updateWrap();
            wrap.addEventListener('click', updateWrap);
            controls.prepend(wrap);
        }
        if (badges.childElementCount) panel.append(badges);
        panel.append(footer);
        card.append(header, panel);
        if (item.reviewed) panel.append(element('p', 'reviewed', 'Docs reviewed ' + item.reviewed));
        return card;
    }
    function searchCommands() {
        renderCommands();
        if (inlineDetails.matches && results.getBoundingClientRect().top < 64) {
            document.querySelector('.index-plane').scrollIntoView({block:'start'});
        }
    }
    function renderCommands() {
        dismiss(true);
        alpineRibbon.finish();
        results.scrollTop = 0;
        const query = searchInput.value.trim().toLowerCase();
        const terms = query.split(/\s+/).filter(Boolean);
        const matches = entries.filter(item => (activeFilter === 'all' || item.category === activeFilter) &&
            (!favoritesOnly || favorites.has(item.id)) && terms.every(term =>
                [item.name, item.command, item.description, item.category].join(' ').toLowerCase().includes(term)));
        const container = $('commandsContainer');
        container.replaceChildren();
        for (const category of Object.keys(commands)) {
            const items = matches.filter(item => item.category === category);
            if (!items.length) continue;
            const section = element('section', 'category-section');
            const header = element('div', 'category-header');
            const heading = element('h2');
            heading.id = 'category-' + slug(category);
            section.setAttribute('aria-labelledby', heading.id);
            const fold = button('', '', () => {
                const open = fold.getAttribute('aria-expanded') === 'true';
                fold.setAttribute('aria-expanded', String(!open));
                if (open && grid.contains(selection?.card || null)) dismiss(true);
                grid.hidden = open;
                alpineRibbon.refresh();
                const note = section.querySelector('.workflow-note');
                if (note) note.hidden = open;
            });
            fold.append(icon(categories[category]), category, element('span','category-count', String(items.length)), icon('down'));
            fold.setAttribute('aria-expanded','true');
            heading.append(fold);
            header.append(heading);
            fold.dataset.tip = 'Collapse or expand ' + category;
            const workflow = ['Windows Repair', 'Windows Update'].includes(category);
            const grid = element(workflow ? 'ol' : 'div', 'command-list' + (workflow ? ' workflow' : ''));
            items.forEach(item => {
                if (workflow) {
                    const li = element('li');
                    li.append(renderRow(item));
                    grid.append(li);
                } else grid.append(renderRow(item));
            });
            grid.id = heading.id + '-list';
            fold.setAttribute('aria-controls',grid.id);
            if (category === 'Windows Update') section.append(element('p', 'workflow-note', 'Complete setup steps 1–3 as needed, check for updates, then choose either installation option 5 or 6.'));
            if (category === 'Windows Repair') section.append(element('p', 'workflow-note', 'Follow the scan and repair sequence. Review the component-store analysis before optional cleanup.'));
            section.prepend(header);
            section.append(grid);
            container.append(section);
        }
        const filtered = query || activeFilter !== 'all' || favoritesOnly;
        // A single category already displays its name and count in the heading.
        $('resultCount').classList.toggle('sr-only', !query && !favoritesOnly && activeFilter !== 'all');
        $('resultCount').textContent = filtered ? `${matches.length} of ${entries.length} commands · ${activeFilter === 'all' ? 'All categories' : activeFilter}${favoritesOnly ? ' · Favorites' : ''}` : '';
        $('catalogSummary').textContent = `${entries.length} commands across ${Object.keys(commands).length} categories`;
        $('filters').closest('aside').classList.toggle('favorites-active', favoritesOnly);
        $('noResults').hidden = matches.length !== 0;
        if (!matches.length) {
            const noFavorites = favoritesOnly && !favorites.size;
            $('emptyTitle').textContent = noFavorites ? 'No favorites yet' : 'No matching commands';
            $('emptyHint').textContent = noFavorites ? 'Select the star beside a command to save it here.' : 'Try a different search or reset your filters.';
        }
        $('clearSearch').hidden = searchInput.value.length === 0;
    }
    function setFilter(category) {
        activeFilter = category;
        $('categorySelect').value = category;
        for (const control of categoryControls) control.setAttribute('aria-pressed', String(control.dataset.category === category));
        renderCommands();
    }
    for (const control of categoryControls) {
        $('categorySelect').add(new Option(control.textContent, control.dataset.category));
    }
    function clearSearch() { searchInput.value = ''; searchCommands(); searchInput.focus(); }
    const toolLinks = new Map();
    for (const link of document.querySelectorAll('.library-tool-link')) {
        const href = link.getAttribute('href');
        toolLinks.set(href, link);
        $('categorySelect').add(new Option(link.textContent, href));
    }
    searchInput.addEventListener('input', searchCommands);
    $('clearSearch').addEventListener('click', clearSearch);
    $('categorySelect').addEventListener('change', event => {
        const destination = toolLinks.get(event.target.value);
        if (destination) {
            event.target.value = activeFilter;
            destination.click();
        } else setFilter(event.target.value);
    });
    function filter(control) {
        if (control === favoritesButton) {
            favoritesOnly = !favoritesOnly;
            favoritesButton.setAttribute('aria-pressed', String(favoritesOnly));
            renderCommands();
        } else {
            if (control.dataset.category === 'all') {
                favoritesOnly = false;
                favoritesButton.setAttribute('aria-pressed', 'false');
            }
            setFilter(control.dataset.category);
        }
        window.scrollTo({top:0});
    }
    $('resetFilters').addEventListener('click', () => {
        searchInput.value = '';
        favoritesOnly = false;
        $('favoritesOnly').setAttribute('aria-pressed', 'false');
        setFilter('all');
        searchInput.focus();
    });
    function revealHash() {
        if (location.hash === '#category-winget' || location.hash.startsWith('#winget-')) {
            location.replace('winget-batch-install.html');
            return;
        }
        if (location.hash === '#favorites' || location.hash.startsWith('#category-')) {
            const category = Object.keys(commands).find(name => '#category-' + slug(name) === location.hash);
            if (!category && location.hash !== '#favorites') return;
            searchInput.value = '';
            favoritesOnly = location.hash === '#favorites';
            $('favoritesOnly').setAttribute('aria-pressed', String(favoritesOnly));
            setFilter(category || 'all');
            return;
        }
        const item = entries.find(entry => '#' + entry.id === location.hash);
        if (!item) return;
        searchInput.value = '';
        favoritesOnly = false;
        $('favoritesOnly').setAttribute('aria-pressed', 'false');
        setFilter(item.category);
        const card = $(item.id);
        selectCommand(card, card.querySelector('.row-details'), false, true);
    }
    document.addEventListener('keydown', event => {
        if (!active || document.querySelector('dialog[open]')) return;
        const editing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
        if ((event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !event.altKey) ||
            ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
            event.preventDefault(); searchInput.focus();
        }
        const onDetails = selection && document.activeElement === selection.panel;
        if (['ArrowUp','ArrowDown'].includes(event.key) && (onDetails || document.activeElement === searchInput || document.activeElement.matches('.row-toggle'))) {
            const rows = [...document.querySelectorAll('.command-list:not([hidden]) .row-toggle')];
            const current = rows.indexOf(onDetails ? selection.toggle : document.activeElement);
            const next = current + (event.key === 'ArrowDown' ? 1 : -1);
            event.preventDefault();
            if (next < 0) searchInput.focus();
            else if (rows[next]) {
                rows[next].focus({preventScroll:true});
                rows[next].scrollIntoView({block:'nearest'});
            }
        }
        if (event.key === 'Escape' && !$('viewOptions').hidden) {
            setOptions(false);
            $('viewSettings').focus();
            return;
        }
        if (event.key === 'Escape') {
            if (document.activeElement === searchInput && searchInput.value) clearSearch();
            else if (selection) dismiss(false, true);
        }
    });
    function setOptions(open) {
        $('viewOptions').hidden = !open;
        $('viewSettings').setAttribute('aria-expanded', String(open));
    }
    $('viewSettings').addEventListener('click', () => setOptions($('viewOptions').hidden));
    function dismissOptions(event) {
        if (active && !event.target.closest('#viewOptions,#viewSettings')) setOptions(false);
    }
    document.addEventListener('click', dismissOptions);
    document.addEventListener('focusin', dismissOptions);
    for (const [id, className, defaultValue] of [['showCode','show-code',false], ['denseRows','compact',false]]) {
        const input = $(id);
        const key = 'toolkit.' + id;
        try { input.checked = (localStorage.getItem(key) ?? String(defaultValue)) === 'true'; }
        catch { input.checked = defaultValue; }
        document.body.classList.toggle(className,input.checked);
        input.addEventListener('change', () => {
            document.body.classList.toggle(className,input.checked);
            savePreference(key, String(input.checked));
            alpineRibbon.refresh();
        });
    }
    $('noResults').prepend(icon('empty'));
    renderCommands();
    revealHash();
    // The desktop starting pose is the real second PowerShell command. Fragment links take precedence.
    if (!location.hash && !inlineDetails.matches && !searchInput.value) {
        const initial = $('powershell-get-installed-printers');
        if (initial) selectCommand(initial, initial.querySelector('.row-details'), false, !document.documentElement.classList.contains('arrival'));
    }
    function syncControls() {
        for (const control of [...categoryControls, favoritesButton]) {
            if (active) {
                control.setAttribute('role','button');
                const pressed = control === favoritesButton ? favoritesOnly : control.dataset.category === activeFilter;
                control.setAttribute('aria-pressed', String(pressed));
            } else {
                control.removeAttribute('role');
                control.removeAttribute('aria-pressed');
            }
        }
        favoritesButton.closest('aside').classList.toggle('favorites-active', active && favoritesOnly);
    }
    syncControls();
    return {
        filter, revealHash,
        leave() {
            active = false;
            syncControls();
            setOptions(false);
            clearTimeout(statusTimer);
            copyStatus.textContent = '';
            alpineRibbon.finish(true);
        },
        enter(followHash) {
            active = true;
            syncControls();
            if (!selection) document.getElementById('ribbon').hidden = true;
            if (followHash) revealHash();
            else if (selection) placePanel(true);
        }
    };
}
