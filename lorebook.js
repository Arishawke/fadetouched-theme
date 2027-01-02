import { savePreferences } from './preferences.js';
import { buttonGroup } from './dom.js';

// Keep native entry forms in place. SillyTavern creates their contents on first expansion.
export function mountLorebook() {
    const panel = document.getElementById('WorldInfo');
    const list = panel?.querySelector('#world_popup_entries_list');
    const pin = panel?.querySelector('.ft-menu-header > .ft-menu-pin');
    if (!list || !pin) return;

    let mode = SillyTavern.getContext().extensionSettings.fadetouched?.loreView === 'Ledger' ? 'Ledger' : 'Desk';
    const bar = buttonGroup('Lorebook View', 'ft-lore-views');
    const catalog = document.createElement('nav');
    catalog.className = 'ft-lore-list';
    catalog.setAttribute('aria-label', 'Entries on This Page');
    const filter = document.createElement('select');
    filter.setAttribute('aria-label', 'Filter This Page');
    const strategies = { normal: 'Keyword', constant: 'Constant', vectorized: 'Vectorized' };
    for (const label of ['All on page', 'Enabled', 'Disabled', ...Object.values(strategies)]) {
        filter.add(new Option(label === 'All on page' ? 'All on Page' : label, label));
    }
    const originals = new WeakMap();
    const buttons = new Map();
    const rows = () => Array.from(list.querySelectorAll(':scope > .world_entry[uid]'));
    const toggle = row => row.querySelector('.inline-drawer-header .inline-drawer-toggle');
    let selected;
    let book;
    let page;
    let autoOpened;

    function select(row) {
        if (autoOpened && autoOpened !== row && autoOpened.getClientRects().length && mode === 'Desk') {
            const previous = toggle(autoOpened);
            if (previous?.classList.contains('up')) previous.click();
            autoOpened = undefined;
        }
        selected = row?.getAttribute('uid');
        for (const [entry, button] of buttons) {
            entry.classList.toggle('ft-current-entry', entry === row);
            button.setAttribute('aria-current', String(entry === row));
        }
        if (!row || mode !== 'Desk' || !panel.classList.contains('openDrawer')) return;
        const icon = toggle(row);
        if (icon?.classList.contains('down')) {
            autoOpened = row;
            icon.click();
        }
    }

    function update(row) {
        const button = buttons.get(row);
        const title = row.querySelector('[name="comment"]');
        const state = row.querySelector('[name="entryStateSelector"]');
        const off = row.classList.contains('disabledWIEntry') || Boolean(row.querySelector('.killSwitch.fa-toggle-off'));
        const strategy = strategies[state?.value] || 'Keyword';
        const keys = title?.placeholder || '';
        button.children[0].textContent = title?.value || keys || 'Untitled';
        button.children[1].textContent = off ? 'Disabled' : strategy;
        button.children[2].textContent = title?.value && keys !== 'Entry Title/Memo' ? keys : '';
        button.classList.toggle('ft-off', off);
        button.hidden = filter.selectedIndex > 0 && filter.value !== (off ? 'Disabled' : 'Enabled') && filter.value !== strategy;
        row.classList.toggle('ft-filtered', button.hidden);
    }

    function applyFilter() {
        for (const row of buttons.keys()) update(row);
        const matches = [...buttons.keys()].filter(row => !buttons.get(row).hidden);
        select(matches.find(row => row.getAttribute('uid') === selected) || matches[0]);
        panel.classList.toggle('ft-no-matches', buttons.size > 0 && !matches.length);
    }

    function rebuild() {
        const entries = rows();
        const current = document.getElementById('world_editor_select')?.value;
        if (book !== current || !entries.some(row => row.getAttribute('uid') === selected)) {
            selected = entries.find(row => toggle(row)?.classList.contains('up'))?.getAttribute('uid');
        }
        if (!autoOpened?.isConnected) autoOpened = undefined;
        book = current;
        const scroll = catalog.scrollTop;
        buttons.clear();
        catalog.replaceChildren();
        filter.selectedIndex = 0;
        filter.hidden = !entries.length;
        for (const row of entries) {
            const button = document.createElement('button');
            button.type = 'button';
            button.innerHTML = '<strong></strong><small></small><span></span>';
            button.onclick = () => {
                select(row);
                list.scrollTop = 0;
            };
            catalog.append(button);
            buttons.set(row, button);
            for (const option of row.querySelectorAll('[name="entryStateSelector"] option')) {
                if (!originals.has(option)) originals.set(option, option.text);
                if (Object.hasOwn(strategies, option.value)) option.text = strategies[option.value];
            }
        }
        applyFilter();
        catalog.scrollTop = scroll;
    }

    function display() {
        panel.dataset.ftLore = mode;
        for (const button of bar.querySelectorAll('button')) {
            button.setAttribute('aria-pressed', String(mode === button.textContent));
        }
        if (mode === 'Ledger') autoOpened = undefined;
        applyFilter();
    }

    for (const name of ['Desk', 'Ledger']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = name;
        button.onclick = () => {
            if (mode === name) return;
            mode = name;
            const context = SillyTavern.getContext();
            savePreferences(context, { loreView: mode });
            display();
        };
        bar.append(button);
    }
    filter.onchange = applyFilter;
    bar.append(filter);
    pin.before(bar);
    list.before(catalog);
    rebuild();
    display();

    const refresh = event => {
        const row = event.target.closest('.world_entry');
        if (!buttons.has(row)) return;
        if (event.target.matches('[name="comment"], [name="key"]')) update(row);
        if (event.target.matches('[name="entryStateSelector"], .killSwitch')) {
            if (filter.selectedIndex > 0) applyFilter();
            else update(row);
        }
        if (mode === 'Ledger' && event.target === toggle(row)) selected = row.getAttribute('uid');
    };
    for (const type of ['input', 'change', 'click']) list.addEventListener(type, refresh);
    const observer = new MutationObserver(records => {
        if (records.some(record => record.target === list)) {
            cancelAnimationFrame(page);
            page = requestAnimationFrame(rebuild);
        } else if (records.some(record => record.target === panel) && panel.classList.contains('openDrawer')) {
            applyFilter();
        } else {
            for (const record of records) {
                if (record.type !== 'attributes') continue;
                const row = record.target.closest('.world_entry');
                if (buttons.has(row)) update(row);
            }
        }
    });
    observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
    observer.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder'] });
    return () => {
        observer.disconnect();
        cancelAnimationFrame(page);
        for (const type of ['input', 'change', 'click']) list.removeEventListener(type, refresh);
        for (const row of rows()) {
            row.classList.remove('ft-current-entry', 'ft-filtered');
            for (const option of row.querySelectorAll('[name="entryStateSelector"] option')) {
                if (originals.has(option)) option.text = originals.get(option);
            }
        }
        panel.classList.remove('ft-no-matches');
        delete panel.dataset.ftLore;
        bar.remove();
        catalog.remove();
    };
}
