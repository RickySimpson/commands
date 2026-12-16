'use strict';

// Back to front, with transparent overlap at the ridgelines.
const alpineScene = (() => {
    const root = document.documentElement;
    const scene = document.querySelector('.alpine');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(pointer: fine) and (hover: hover)');
    const lowPower = navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
    function syncFocus() {
        document.querySelectorAll('[data-focus-mode]').forEach(box => { box.checked = focus; });
    }
    const layer = (name, parent = scene) => {
        const node = document.createElement('div');
        node.className = name;
        parent.append(node);
        return node;
    };
    const world = layer('valley');
    for (const name of ['sky', 'sun', 'summits', 'foothills', 'cloud', 'ridgeline', 'lake', 'haze']) {
        layer(name, world);
    }
    const flock = layer('flock', world);
    for (let i = 0; i < 5; i++) {
        const bird = layer('bird', flock);
        bird.style.setProperty('--beat', (-i * .61) + 's');
    }
    layer('boughs');
    let focus = false;
    let firstVisit = false;
    try {
        focus = localStorage.getItem('toolkit.focusMode') === 'true';
        firstVisit = !localStorage.getItem('toolkit.visited') && !location.hash;
        localStorage.setItem('toolkit.visited', '1');
    } catch {}
    if (firstVisit && !focus && !reduced.matches && !lowPower) {
        root.classList.add('arrival');
        // Remove the entrance state so a restored tab or mode change never replays it.
        window.addEventListener('pageshow', () => {
            setTimeout(() => root.classList.remove('arrival'), 850);
        }, {once:true});
    }
    let frame = 0;
    function rest() {
        cancelAnimationFrame(frame);
        frame = 0;
        scene.style.removeProperty('--pan');
        scene.style.removeProperty('--pitch');
    }
    function update() {
        rest();
        root.classList.toggle('focused', focus);
        root.classList.toggle('quiet', focus || reduced.matches || !!lowPower);
        root.classList.toggle('paused', document.hidden);
        syncFocus();
        window.dispatchEvent(new Event('scenechange'));
    }
    function toggle() {
        focus = !focus;
        try { localStorage.setItem('toolkit.focusMode', focus); } catch {}
        update();
        const status = document.getElementById('sceneStatus');
        status.textContent = focus ? 'Focus Mode on' : 'Focus Mode off';
        clearTimeout(status.timer);
        status.timer = setTimeout(() => { status.textContent = ''; }, 1500);
    }
    const status = layer('scene-status', document.body);
    status.id = 'sceneStatus';
    status.setAttribute('role', 'status');
    document.addEventListener('change', e => {
        if (e.target.matches('[data-focus-mode]')) toggle();
    });
    document.addEventListener('keydown', e => {
        if (e.repeat || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey ||
            e.target.closest('input,textarea,select,[contenteditable]')) return;
        if (e.key.toLowerCase() === 'f') {
            e.preventDefault();
            toggle();
        }
    });
    reduced.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    // Limit inherited motion values to the landscape, away from the command DOM.
    let x, y;
    window.addEventListener('pointermove', event => {
        if (focus || lowPower || reduced.matches || document.hidden || !fine.matches) return;
        x = event.clientX;
        y = event.clientY;
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            scene.style.setProperty('--pan', (x / innerWidth - .5).toFixed(3));
            scene.style.setProperty('--pitch', (y / innerHeight - .5).toFixed(3));
        });
    }, {passive:true});
    document.documentElement.addEventListener('pointerleave', rest);
    update();
    return { get quiet() { return root.classList.contains('quiet'); }, syncFocus };
})();
