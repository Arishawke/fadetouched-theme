import { add, button, element } from './dom.js';
import { savePreferences } from './preferences.js';

const views = [
    ['extensionView', 'Extensions', 'Extensions View', 'Index', 'Shelf'],
    ['settingsView', 'User Settings', 'Settings View', 'Index', 'Shelf'],
    ['presetView', 'Presets', 'Preset Layout', 'Index', 'Fold'],
    ['loreView', 'Lorebooks', 'Lorebook View', 'Desk', 'Ledger'],
    ['historyView', 'Chat History', 'Chat History Layout', 'Desk', 'Timeline'],
    ['welcomeView', 'Welcome Screen', 'Welcome Layout', 'Bookmark', 'Journal'],
];

export function appearancePanel(root, layout, composer, fields, resetLayout, resetGlass) {
    const context = () => SillyTavern.getContext();
    const prefs = () => context().extensionSettings.fadetouched || {};
    const saved = prefs().appearanceStars;
    const stars = new Set(Array.isArray(saved) ? saved : []);
    const controls = [];
    const groups = [];
    const tools = element('div', 'ft-look-tools');
    const search = add(tools, 'input', 'text_pole');
    search.type = 'search';
    search.placeholder = 'Search settings';
    search.setAttribute('aria-label', 'Search Fadetouched Settings');
    const favorites = button('Favorites', () => { only = !only; filter(); });
    favorites.prepend(element('i', 'fa-solid fa-star'));
    tools.append(favorites);
    root.prepend(tools);
    const empty = element('small', '', 'No matching settings.');
    empty.setAttribute('role', 'status');
    let only = false;
    let previous;
    function section(name, icon, reset) {
        const group = add(root, 'details', 'ft-look-section');
        const title = add(group, 'summary', '', name);
        title.prepend(element('i', 'fa-solid fa-' + icon));
        group.open = name === 'Layout';
        const body = add(group, 'div', 'ft-look-body');
        if (reset) {
            const action = button('Reset ' + name, reset);
            action.className = 'ft-look-reset';
            group.append(action);
        }
        groups.push(group);
        return body;
    }
    const layouts = section('Layout', 'table-columns', resetLayout);
    const glass = section('Glass', 'droplet', resetGlass);
    const menus = section('Interface', 'desktop');
    root.append(empty);
    function row(parent, key, title) {
        const wrap = add(parent, 'div', 'ft-look-row');
        const pin = button('Favorite ' + title, () => {
            if (stars.has(key)) stars.delete(key);
            else stars.add(key);
            savePreferences(context(), { appearanceStars: [...stars] });
            filter();
        }, 'star');
        pin.className = 'ft-look-pin';
        wrap.append(pin);
        const content = add(wrap, 'div', 'ft-look-field');
        controls.push({ wrap, key, title, pin });
        return content;
    }
    function filter() {
        const terms = search.value.toLowerCase().trim();
        const filtering = !!terms || only;
        favorites.setAttribute('aria-pressed', String(only));
        if (filtering && !previous) previous = groups.map(group => group.open);
        for (const { wrap, key, title, pin } of controls) {
            const pinned = stars.has(key);
            pin.setAttribute('aria-pressed', String(pinned));
            const heading = wrap.closest('details').querySelector('summary').textContent;
            const text = [heading, title, wrap.textContent].join(' ').toLowerCase();
            wrap.hidden = (only && !pinned) || !terms.split(/\s+/).every(term => text.includes(term));
        }
        for (const [i, group] of groups.entries()) {
            group.hidden = !group.querySelector('.ft-look-row:not([hidden])');
            if (filtering) group.open = !group.hidden;
            else if (previous) group.open = previous[i];
            const reset = group.querySelector('.ft-look-reset');
            if (reset) reset.hidden = filtering;
        }
        if (!filtering) previous = undefined;
        empty.hidden = groups.some(group => !group.hidden);
    }
    search.oninput = filter;
    const preview = add(layouts, 'div', 'ft-look-preview');
    preview.setAttribute('aria-hidden', 'true');
    preview.innerHTML = '<div><i>R</i><span><b>Rowan</b>Did you keep the letter?</span></div><div><i>E</i><span><b>Elari</b>Every word.</span></div><div><i>E</i><b>B &nbsp; I &nbsp; &ldquo;</b>Type a message...</div>';
    for (const [select, name] of [[layout, 'Message Layout'], [composer, 'Composer']]) {
        const target = row(layouts, select.id, name);
        const label = root.querySelector('label[for="' + select.id + '"]');
        target.append(label, select);
        select.hidden = true;
        const tiles = add(target, 'div', 'ft-look-tiles');
        tiles.setAttribute('role', 'group');
        tiles.setAttribute('aria-label', name);
        for (const option of select.options) {
            const tile = button(option.text, () => {
                if (select.value === option.value) return;
                select.value = option.value;
                select.dispatchEvent(new Event('change', { bubbles: true }));
            });
            tile.dataset.look = option.value;
            tile.insertAdjacentHTML('afterbegin', '<span aria-hidden="true"><i></i><em></em><i></i><em></em></span>');
            tiles.append(tile);
        }
    }
    for (const [key, { input, output, unit }] of fields) {
        const name = input.getAttribute('aria-label');
        const target = row(glass, key, name);
        target.append(input.parentElement);
        const number = element('input', 'ft-look-number');
        Object.assign(number, { type: 'number', min: input.min, max: input.max, step: 1 });
        number.setAttribute('aria-label', name + ' Value');
        number.onchange = () => {
            if (number.value !== '') input.value = number.value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
        };
        number.onkeydown = e => { if (e.key === 'Enter') number.blur(); };
        const value = add(target, 'div', 'ft-look-value');
        value.append(number, unit);
        output.hidden = true;
        fields.get(key).number = number;
    }
    const selectors = new Map();
    for (const [key, title, group, first, second] of views) {
        const label = add(row(menus, key, title), 'label', 'ft-look-select', title);
        const select = add(label, 'select', 'text_pole');
        select.add(new Option(first, first));
        select.add(new Option(second, second));
        selectors.set(key, select);
        select.onchange = () => {
            // Mounted views own their selection and redraw logic.
            const bar = document.querySelector('[role="group"][aria-label="' + group + '"]');
            const choice = [...bar?.querySelectorAll('button') || []].find(b => b.textContent.trim() === select.value);
            if (choice) choice.click();
            else savePreferences(context(), { [key]: select.value });
        };
    }
    function sync() {
        for (const tile of layouts.querySelectorAll('[data-look]')) {
            tile.setAttribute('aria-pressed', String([layout.value, composer.value].includes(tile.dataset.look)));
        }
        for (const [key, select] of selectors) select.selectedIndex = prefs()[key] === select.options[1].value ? 1 : 0;
    }
    document.addEventListener('ft-view-change', sync);
    filter();
    return sync;
}
