(() => {
    'use strict';

    const nav = document.getElementById('filters');
    const select = document.getElementById('toolCategory');
    const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    for (const category of ['all', ...Object.keys(commands)]) {
        const label = category === 'all' ? 'All commands' : category;
        const href = 'index.html' + (category === 'all' ? '' : '#category-' + slug(category));
        const link = document.createElement('a');
        link.textContent = label;
        link.href = href;
        nav.append(link);
        select.add(new Option(label, href));
    }

    for (const link of document.querySelectorAll('.library-tool-link')) {
        const current = link.getAttribute('aria-current') === 'page';
        select.add(new Option(link.textContent, link.getAttribute('href'), current, current));
    }

    select.addEventListener('change', () => {
        const destination = select.value;
        select.selectedIndex = Array.from(select.options).findIndex(option => option.defaultSelected);
        location.href = destination;
    });

    document.getElementById('catalogSummary').textContent =
        `${Object.values(commands).flat().length} commands · ${Object.keys(commands).length} categories`;
})();
