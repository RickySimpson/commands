'use strict';

// Each URL is also a complete static entry point. On internal navigation take
// only its workspace, metadata and explicitly marked, same-origin view assets.
(() => {
    const home = 'index.html';
    const base = new URL('.', location.href);
    const shell = document.querySelector('.container');
    const skip = document.querySelector('.skip-link');
    const tools = [...document.querySelectorAll('.library-tool-link')];
    const files = [home, ...tools.map(link => link.getAttribute('href'))];
    const routes = new Map();
    for (const file of files) {
        routes.set(new URL(file, base).pathname, file);
        routes.set(new URL(file.replace(/\.html$/, ''), base).pathname, file);
    }
    routes.set(base.pathname, home);
    const pages = new Map();
    const pending = new Map();
    const sharedStyles = document.querySelector('link[href^="workspace.css"]');
    const catalog = document.querySelector('link[data-catalog]');
    let active, outgoing, retry, request = 0;

    function asset(link) {
        const url = new URL(link.getAttribute('href'), base);
        if (url.origin !== location.origin) throw new Error('Unexpected view asset');
        return url.href;
    }

    async function loadStyle(link) {
        if (!link || link.ownerDocument === document) return;
        const href = asset(link);
        if ([...document.styleSheets].some(sheet => sheet.href === href)) return;
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = href;
        await new Promise((resolve, reject) => {
            style.onload = resolve;
            style.onerror = () => { style.remove(); reject(new Error('Stylesheet unavailable')); };
            sharedStyles.before(style);
        });
        style.onload = style.onerror = null;
    }

    async function prepare(file, doc, url) {
        const commandsPage = file === home;
        const library = doc.querySelector('.workspace > .library');
        if (!library || library.classList.contains('reference-library') !== commandsPage) {
            throw new Error('Unexpected workspace');
        }
        const support = doc.querySelector('link[data-support]');
        const [module, helper] = await Promise.all([
            import(asset(doc.querySelector('link[rel="modulepreload"][data-view]'))),
            support && import(asset(support)),
            loadStyle(doc.querySelector('link[rel="stylesheet"][data-view]'))
        ]);
        const view = document.createElement('div');
        view.className = 'view ' + (commandsPage ? 'reference-page' : 'tool-page');
        const workspace = library.parentElement;
        const shortcuts = doc.querySelector(doc === document ? '#shortcutDialog dl' : 'body > dl');
        const link = doc.querySelector('.skip-link');
        if (doc === document) {
            workspace.before(view);
            document.body.classList.remove('reference-page', 'tool-page');
        } else {
            toolbox.decorate(workspace);
            toolbox.decorate(shortcuts);
        }
        view.append(workspace);
        const extra = doc.querySelector('#copyStatus,.batch-icon-definitions');
        if (extra) view.append(extra);
        const selector = library.querySelector('.mobile-category select');
        if (!commandsPage) {
            for (const item of document.querySelectorAll('[data-category],.library-tool-link')) {
                const current = item.getAttribute('href') === file;
                selector.add(new Option(item.textContent, item.getAttribute('href'), current, current));
            }
            selector.addEventListener('change', () => {
                const destination = new URL(selector.value, base);
                selector.value = file;
                navigate(destination);
            });
        }
        const page = {
            file, view, url, shortcuts, title:doc.title,
            description:doc.querySelector('meta[name="description"]').content,
            skipText:link.textContent, skipHref:link.getAttribute('href'),
            mount:module.default, helper:helper?.default, scroll:0
        };
        pages.set(file, page);
        return page;
    }

    // Use a static module rather than fetching documents. Privacy Review's
    // connect-src 'none' stays in force regardless of the initial URL.
    function load(file) {
        if (pages.has(file)) return Promise.resolve(pages.get(file));
        if (!pending.has(file)) {
            const task = import(asset(catalog))
                .then(({default: templates}) => {
                    const doc = new DOMParser().parseFromString(templates[file], 'text/html');
                    return prepare(file, doc, new URL(file, base));
                }).finally(() => pending.delete(file));
            pending.set(file, task);
        }
        return pending.get(file);
    }

    function highlight(file) {
        for (const link of tools) {
            if (link.getAttribute('href') === file) link.setAttribute('aria-current','page');
            else link.removeAttribute('aria-current');
        }
    }

    // Animate just the workspaces. Retarget from the current pose on a quick
    // return, and release an interrupted exit before starting a third view.
    function pose(page) {
        if (!page.motion) return null;
        const style = getComputedStyle(page.view);
        const frame = {opacity:style.opacity, translate:style.translate};
        page.motion.onfinish = null;
        page.motion.cancel();
        page.motion = null;
        return frame;
    }
    function detach(page) {
        if (page.motion) {
            page.motion.onfinish = null;
            page.motion.cancel();
        }
        page.motion = null;
        page.view.remove();
        page.view.inert = false;
        page.view.removeAttribute('style');
        outgoing = null;
    }
    function switchView(page, followHash) {
        const previous = active;
        const from = pose(page);
        const current = pose(previous);
        if (outgoing) detach(outgoing);
        const animate = !alpineScene.quiet && !!page.view.animate;
        const direction = Math.sign(files.indexOf(page.file) - files.indexOf(previous.file));
        previous.scroll = scrollY;
        previous.controller.leave?.();
        if (animate) {
            const box = previous.view.getBoundingClientRect();
            previous.view.inert = true;
            Object.assign(previous.view.style, {top:box.top+'px', left:box.left+'px', width:box.width+'px'});
            outgoing = previous;
        } else detach(previous);

        active = page;
        if (outgoing) outgoing.view.before(page.view);
        else shell.append(page.view);
        document.title = page.title;
        document.querySelector('meta[name="description"]').content = page.description;
        skip.textContent = page.skipText;
        skip.setAttribute('href', page.skipHref);
        document.querySelector('#shortcutDialog dl').replaceWith(page.shortcuts);
        alpineScene.syncFocus();
        if (!page.controller) page.controller = page.mount(page.helper) || {};
        else page.controller.enter?.(followHash);
        if (!followHash) scrollTo(0, page.scroll);
        else if (page.file !== home) document.getElementById(location.hash.slice(1))?.scrollIntoView();
        if (!animate) return;
        // Reattaching a cached node can restart CSS animations for an already
        // open disclosure, a favorite or a checked app. Keep their final pose.
        for (const effect of page.view.getAnimations({subtree:true})) {
            if (effect.animationName) effect.finish();
        }

        const still = {opacity:1, translate:'none'};
        const shift = x => ({opacity:0, translate:(x*direction)+'px 0'});
        previous.motion = previous.view.animate([current || still, shift(-10)],
            {duration:135, easing:'ease-out', fill:'forwards'});
        previous.motion.onfinish = () => { if (outgoing === previous) detach(previous); };
        page.motion = page.view.animate([from || shift(13), still],
            {duration:170, easing:'cubic-bezier(.2,.74,.24,1)'});
        page.motion.onfinish = () => { page.motion = null; };
    }

    function pushRoute(url) {
        if (url.href === location.href) return true;
        try {
            history.pushState(null, '', url);
        } catch (error) {
            if (error.name !== 'SecurityError') throw error;
        }
        // At extreme input rates browsers can silently drop a history write.
        return location.href === url.href;
    }

    async function navigate(url, historyVisit = false, delay = 400) {
        const file = routes.get(url.pathname);
        const id = ++request;
        clearTimeout(retry);
        toolbox.hideTip();
        toolbox.closeDrawer();
        highlight(file);
        try {
            const page = pages.get(file) || await load(file);
            if (request !== id) return;
            if (!historyVisit) {
                url.pathname = page.url.pathname;
                if (!pushRoute(url)) {
                    // Keep the current view and URL paired. Only the last
                    // intent can resume once the browser accepts writes again.
                    if (delay > 6400) return highlight(active.file);
                    retry = setTimeout(() => {
                        if (id === request) navigate(url, false, delay * 2);
                    }, delay);
                    return;
                }
            }
            document.documentElement.classList.remove('arrival');
            if (page !== active) switchView(page, !!url.hash && (!historyVisit || url.hash !== page.urlHash));
            else if (file === home && url.hash !== page.urlHash) page.controller.revealHash();
            page.urlHash = url.hash;
        } catch (error) {
            if (request !== id) return;
            console.warn('Could not switch views in place', error);
            // Preserve ordinary static navigation if the network or a new
            // deployment makes a prefetched route unavailable.
            if (historyVisit || url.href === location.href) location.reload();
            else location.assign(url);
        }
    }

    function routeLink(event) {
        const link = event.target.closest('.sidebar a, a.brand');
        if (!link || link.target || link.hasAttribute('download')) return;
        const url = new URL(link.href);
        if (url.origin === location.origin && routes.has(url.pathname)) return link;
    }
    function warm(event) {
        const link = routeLink(event);
        if (link) load(routes.get(link.pathname)).catch(() => {});
    }
    function onClick(event) {
        if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const link = routeLink(event);
        if (!link) return;
        event.preventDefault();
        if (active.file === home && link.matches('[data-category],#favoritesOnly')) {
            request++;
            highlight(home);
            toolbox.closeDrawer();
            active.controller.filter(link);
        } else navigate(new URL(link.href));
    }

    async function start() {
        toolbox.setupNavigation();
        const url = new URL(location.href);
        const file = routes.get(url.pathname);
        active = await prepare(file, document, url);
        active.urlHash = url.hash;
        active.controller = active.mount(active.helper) || {};
        document.body.classList.add('ready');
        history.scrollRestoration = 'manual';
        document.addEventListener('click', onClick);
        document.addEventListener('keydown', event => {
            if (event.key === ' ' && event.target.matches('.sidebar a[role="button"]')) {
                event.preventDefault();
                event.target.click();
            }
        });
        window.addEventListener('popstate', () => navigate(new URL(location.href), true));
        window.addEventListener('scenechange', () => {
            if (alpineScene.quiet) {
                if (outgoing) detach(outgoing);
                pose(active);
            }
        });
        document.addEventListener('pointerover', warm);
        document.addEventListener('focusin', warm);
        if (navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType)) return;
        const idle = window.requestIdleCallback || (work => setTimeout(work, 100));
        const remaining = files.filter(name => name !== file);
        function preload() {
            const next = remaining.shift();
            if (next) load(next).catch(() => {}).finally(() => idle(preload));
        }
        idle(preload);
    }
    start();
})();
