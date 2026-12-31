import { savePreferences } from './preferences.js';
import { element, add, buttonGroup } from './dom.js';

export function mountExtensions() {
    const panel = document.getElementById('rm_extensions_block');
    const block = panel?.querySelector('.extensions_block');
    const header = block?.querySelector('.ft-menu-header');
    const columns = block?.querySelectorAll(':scope > :is(#extensions_settings, #extensions_settings2)');
    if (!header || columns.length !== 2) return;

    const saved = SillyTavern.getContext().extensionSettings.fadetouched;
    let view = saved?.extensionView === 'Shelf' ? 'Shelf' : 'Index';
    const defaults = ['Fadetouched', 'Veilscript', 'Guided Generations'];
    const starred = new Set(Array.isArray(saved?.extensionStars) ? saved.extensionStars : defaults);
    const groups = {
        Writing: /veilscript|guided generations|summarize|regex|translation/i,
        Chat: /typing indicator|quick reply|input history|idle|dice/i,
        Characters: /character|pronouns|persona|expressions/i,
        Appearance: /fadetouched|theme|background|top info bar/i,
        Library: /assets|vector storage|web search/i,
    };
    let category = 'All';
    let selected;
    let entries = [];
    const ui = [];

    function save() {
        const context = SillyTavern.getContext();
        savePreferences(context, { extensionView: view, extensionStars: [...starred] });
    }

    function tracked(tag, className, text) {
        const node = element(tag, className, text);
        ui.push(node);
        return node;
    }

    function addButton(parent, text, action) {
        const node = add(parent, 'button', 'ft-ext-button', text);
        node.onclick = action;
        return node;
    }

    const bar = buttonGroup('Extensions view', 'ft-ext-views');
    ui.push(bar);
    header.querySelector('h3').after(bar);
    const tools = tracked('div', 'ft-ext-tools');
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'text_pole';
    search.placeholder = 'Find an extension';
    search.setAttribute('aria-label', search.placeholder);
    tools.append(search);
    const nav = tracked('nav', 'ft-ext-nav');
    nav.setAttribute('aria-label', 'Extensions');
    const favorites = tracked('h4', 'ft-ext-favorites', 'Starred');
    const rest = tracked('h4', 'ft-ext-rest', 'Extensions');
    const empty = tracked('div', 'ft-ext-empty', 'No matching extensions. ');
    header.after(tools, nav, favorites, rest, empty);
    addButton(empty, 'Show all', () => {
        search.value = '';
        category = 'All';
        render(true);
        search.focus();
    });

    const legacy = Array.from(block.children).filter(el =>
        el.querySelector('#extensions_url, #extensions_status') || (el.matches('hr') && el.nextElementSibling?.querySelector('#extensions_status')));
    if (block.querySelector('#extensions_url')) {
        const more = tracked('button', 'ft-ext-button ft-ext-more', 'Extras API (deprecated)');
        more.setAttribute('aria-expanded', 'false');
        more.onclick = () => more.setAttribute('aria-expanded', String(more.getAttribute('aria-expanded') !== 'true'));
        columns[1].after(more);
        for (const el of legacy) el.classList.add('ft-ext-legacy');
    }

    for (const name of ['Index', 'Shelf']) addButton(bar, name, () => {
        if (name === view) return;
        view = name;
        save();
        render(true);
    });
    for (const name of ['All', 'Starred', ...Object.keys(groups), 'Other']) addButton(tools, name, () => {
        category = name;
        render(true);
    });
    search.oninput = () => render(true);

    function star(parent, name) {
        const el = addButton(parent, '', event => {
            event.stopPropagation();
            if (starred.has(name)) starred.delete(name);
            else starred.add(name);
            save();
            render(true);
            if (!el.getClientRects().length) search.focus();
        });
        el.classList.add('ft-ext-star');
        return el;
    }

    function render(open = false) {
        const shelf = view === 'Shelf';
        block.dataset.ftExtensions = view;
        const query = search.value.trim().toLowerCase();
        const matches = entries.filter(e => e.name.toLowerCase().includes(query) &&
            (category === 'All' || category === e.group || (category === 'Starred' && starred.has(e.name))));
        if (!matches.includes(selected)) selected = matches[0];
        for (const b of bar.children) b.setAttribute('aria-pressed', String(view === b.textContent));
        for (const b of tools.querySelectorAll('button')) {
            b.hidden = !['All', 'Starred', category].includes(b.textContent) && !entries.some(e => e.group === b.textContent);
            b.setAttribute('aria-pressed', String(category === b.textContent));
        }
        nav.hidden = shelf || !matches.length;
        favorites.hidden = !shelf || !matches.some(e => starred.has(e.name));
        rest.hidden = !shelf || !matches.some(e => !starred.has(e.name));
        empty.hidden = !!matches.length;
        for (const entry of entries) {
            const { node, name, link, pick, stars } = entry;
            const pinned = starred.has(name);
            node.classList.toggle('ft-ext-hide', shelf ? !matches.includes(entry) : selected !== entry);
            node.classList.toggle('ft-ext-pinned', pinned);
            link.hidden = !matches.includes(entry);
            pick.setAttribute('aria-pressed', String(selected === entry));
            for (const b of stars) {
                b.title = (pinned ? 'Unstar ' : 'Star ') + name;
                b.setAttribute('aria-label', b.title);
                b.setAttribute('aria-pressed', String(pinned));
                b.textContent = pinned ? '\u2605' : '\u2606';
            }
        }
        if (open && !shelf && selected && panel.classList.contains('openDrawer')) {
            const toggle = selected.toggle;
            const body = toggle.closest('.inline-drawer')?.querySelector(':scope > .inline-drawer-content');
            if (body && getComputedStyle(body).display === 'none') toggle.click();
        }
    }

    function clear() {
        for (const { node, stars } of entries) {
            node.classList.remove('ft-ext-item', 'ft-ext-hide', 'ft-ext-pinned');
            stars[1].remove();
        }
        nav.replaceChildren();
        entries = [];
    }

    function scan() {
        const found = [];
        for (const column of columns) {
            for (const node of column.children) {
                const toggle = node.querySelector('.inline-drawer-header.inline-drawer-toggle, .inline-drawer-header .inline-drawer-toggle');
                if (!toggle) continue;
                const title = toggle.closest('.inline-drawer-header');
                const name = (title.querySelector('b, strong, h4') || title).textContent.trim()
                    .replace(/\s+/g, ' ').replace(/\s+v?\d+\.\d+(\.\d+)?$/i, '').replace(/^Guided Generations Settings$/i, 'Guided Generations');
                if (name) found.push({ node, toggle, name });
            }
        }
        if (found.length === entries.length && found.every((e, i) =>
            e.node === entries[i].node && e.toggle === entries[i].toggle && e.name === entries[i].name)) return;
        const previous = selected?.node;
        clear();
        entries = found;
        for (const e of entries) {
            e.node.classList.add('ft-ext-item');
            e.group = Object.keys(groups).find(key => groups[key].test(e.name)) || 'Other';
            e.link = document.createElement('div');
            nav.append(e.link);
            e.pick = addButton(e.link, e.name, () => {
                selected = e;
                render(true);
            });
            e.stars = [star(e.link, e.name), star(e.node, e.name)];
        }
        selected = entries.find(e => e.node === previous) || entries.find(e => e.name === 'Fadetouched');
        render(true);
    }

    // Leave native drawers in their registered columns, including late additions.
    let frame;
    const observer = new MutationObserver(records => {
        if (records.some(r => r.target === panel)) {
            if (panel.classList.contains('openDrawer')) render(true);
        }
        if (records.some(r => r.type === 'childList' && !r.target.closest('.ft-ext-star, .inline-drawer-content'))) {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(scan);
        }
    });
    scan();
    for (const column of columns) observer.observe(column, { childList: true, subtree: true });
    observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
    return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        clear();
        for (const el of ui) el.remove();
        for (const el of legacy) el.classList.remove('ft-ext-legacy');
        delete block.dataset.ftExtensions;
    };
}
