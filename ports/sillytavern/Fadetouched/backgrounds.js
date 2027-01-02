import { savePreferences } from './preferences.js';
import { add, buttonGroup } from './dom.js';

const views = ['Album', 'Focus', 'Reel'];
const scenes = [
    ['Nature', /forest|landscape|beach|mountain|lake|garden|cherry blossom|woodland|ocean|river|meadow|desert|sunset/i],
    ['Towns', /city|town|street|village|market|university|skyline/i],
    ['Interiors', /room|classroom|royal|tavern|interior|library|hall|kitchen|office|cafe/i],
    ['Plain', /^_*(black|white|transparent|blank|solid)$/i],
    ['Other', /.*/],
];

function title(tile) {
    return tile?.querySelector('.BGSampleTitle')?.textContent.trim() || tile?.title || '';
}

export function mountBackgrounds() {
    const panel = document.getElementById('Backgrounds');
    const tabs = panel?.querySelector('#bg_tabs');
    const tools = panel?.querySelector('.bg-header-row-2');
    const grids = [...(panel?.querySelectorAll('#bg_menu_content, #bg_custom_content') ?? [])];
    const wallpaper = document.getElementById('bg1');
    if (!tabs || !tools || !wallpaper || grids.length !== 2) return;

    const context = SillyTavern.getContext();
    const saved = context.extensionSettings.fadetouched?.backgroundView;
    let view = views.includes(saved) ? saved : 'Album';
    const events = new AbortController();
    const options = buttonGroup('Background Layout', 'ft-bg-options');
    tools.prepend(options);
    for (const name of views) {
        const button = add(options, 'button', '', name);
        button.onclick = () => {
            if (view === name) return;
            view = name;
            savePreferences(context, { backgroundView: view });
            render();
        };
    }
    const stage = add(tabs, 'div', 'ft-bg-stage');
    const image = add(stage, 'div', 'ft-bg-image');
    const meta = add(stage, 'div', 'ft-bg-meta');
    const caption = add(meta, 'div', 'ft-bg-caption');
    caption.setAttribute('aria-live', 'polite');
    const name = add(caption, 'b', '');
    const detail = add(caption, 'small', '');
    function action(label, icon, run) {
        const button = add(meta, 'button', 'fa-solid fa-' + icon);
        button.title = label;
        button.setAttribute('aria-label', label);
        button.onclick = run;
        return button;
    }
    const prev = action('Previous Background', 'chevron-left', () => step(-1));
    const next = action('Next Background', 'chevron-right', () => step(1));
    const lock = action('Lock Background to Chat', 'lock', () => {
        current()?.querySelector(locked() ? '.jg-unlock' : '.jg-lock')?.click();
    });
    const peek = add(meta, 'button', 'ft-bg-peek', 'View Chat');
    peek.onclick = () => panel.querySelector('.ft-menu-close')?.click();

    const locked = () => panel.querySelector('.bg_example.locked-background');
    const current = () => locked() || panel.querySelector('.bg_example.selected-background');
    const visible = grid => [...grid.querySelectorAll(':scope > .bg_example')].filter(tile => tile.getClientRects().length);

    function step(direction) {
        if (panel.classList.contains('bg-selection-mode')) return;
        const tiles = grids.flatMap(visible);
        if (!tiles.length) return;
        const i = tiles.indexOf(current());
        const index = i < 0 ? (direction > 0 ? 0 : tiles.length - 1) : (i + direction + tiles.length) % tiles.length;
        const tile = tiles[index];
        tile.click();
        tile.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    // Keep tiles as direct children so native search, folders, and bulk actions still work.
    function group(grid) {
        const tiles = visible(grid);
        const counts = scenes.map(() => 0);
        for (const tile of tiles) {
            const key = title(tile).replaceAll('_', ' ').trim();
            const index = scenes.findIndex(([, pattern]) => pattern.test(key));
            tile.dataset.ftScene = index;
            counts[index]++;
        }
        counts.forEach((count, i) => {
            if (!count) return;
            const heading = add(grid, 'div', 'ft-bg-category', scenes[i][0]);
            heading.style.order = i * 2;
            add(heading, 'small', '', String(count));
        });
    }

    function clearGroups() {
        panel.querySelectorAll('.ft-bg-category').forEach(node => node.remove());
        panel.querySelectorAll('[data-ft-scene]').forEach(node => delete node.dataset.ftScene);
    }

    let lastReelTile;
    function render() {
        observer.disconnect();
        panel.dataset.ftBackground = view;
        for (const button of options.children) button.setAttribute('aria-pressed', button.textContent === view);
        stage.hidden = view === 'Album';
        clearGroups();
        const open = panel.getClientRects().length > 0;
        if (!open || view !== 'Reel') lastReelTile = undefined;
        if (open) {
            if (stage.hidden) {
                grids.forEach(group);
            } else {
                const tile = current();
                const tiles = grids.flatMap(visible);
                const index = tiles.indexOf(tile);
                if (view === 'Reel') {
                    if (index >= 0 && tile !== lastReelTile) {
                        tile.scrollIntoView({ block: 'nearest', inline: 'center' });
                    }
                    lastReelTile = index >= 0 ? tile : undefined;
                }
                const bulk = panel.classList.contains('bg-selection-mode');
                image.style.backgroundImage = wallpaper.style.backgroundImage;
                const style = getComputedStyle(wallpaper);
                image.style.backgroundSize = style.backgroundSize;
                image.style.backgroundPosition = style.backgroundPosition;
                const label = title(tile) || 'Current Background';
                if (name.textContent !== label) name.textContent = label;
                detail.textContent = index < 0 ? tiles.length + ' in view' : (index + 1) + ' of ' + tiles.length;
                prev.disabled = next.disabled = bulk || !tiles.length || (tiles.length === 1 && index === 0);
                lock.disabled = bulk || !tile;
                lock.setAttribute('aria-pressed', String(!!locked()));
                lock.title = locked() ? 'Unlock Chat Background' : 'Lock Background to Chat';
                lock.setAttribute('aria-label', lock.title);
            }
        }
        observer.observe(panel, { attributes: true, attributeFilter: ['class', 'style'] });
        for (const grid of grids) {
            observer.observe(grid.parentElement, { attributes: true, attributeFilter: ['style', 'aria-hidden', 'hidden'] });
            observer.observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'bgfile'] });
        }
        observer.observe(wallpaper, { attributes: true, attributeFilter: ['class', 'style'] });
    }
    let frame;
    const observer = new MutationObserver(records => {
        if (records.every(({ target, attributeName }) =>
            target.matches?.('.thumbnail-clipper') || (view === 'Album' &&
                (target === wallpaper || (attributeName === 'class' && target.matches?.('.bg_example')))))) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(render);
    });
    for (const grid of grids) {
        grid.addEventListener('wheel', event => {
            if (view !== 'Reel' || event.ctrlKey || event.deltaX || !event.deltaY) return;
            const before = grid.scrollLeft;
            grid.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
            if (grid.scrollLeft !== before) event.preventDefault();
        }, { passive: false, signal: events.signal });
    }
    render();
    return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        events.abort();
        clearGroups();
        delete panel.dataset.ftBackground;
        options.remove();
        stage.remove();
    };
}
