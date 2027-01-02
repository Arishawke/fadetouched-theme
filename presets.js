import { savePreferences } from './preferences.js';
import { element, buttonGroup } from './dom.js';

const sections = ['Response', 'Sampling', 'Prompts'];

export function mountPresets() {
    const panel = document.getElementById('left-nav-panel');
    const presets = panel?.querySelector('#openai_api-presets');
    const ranges = panel?.querySelector('#range_block_openai');
    const advanced = panel?.querySelector('#openai_settings');
    const manager = advanced?.querySelector('#completion_prompt_manager');
    if (!presets || !ranges || !manager) return;

    const blocks = [...ranges.children];
    const start = blocks.findIndex(node => node.querySelector('#temp_openai'));
    const prompts = blocks.findIndex(node => node.querySelector('#main_prompt_quick_edit_textarea'));
    if (start < 1 || prompts <= start) return;

    const context = SillyTavern.getContext();
    let layout = context.extensionSettings.fadetouched?.presetView === 'Fold' ? 'Fold' : 'Index';
    let page = 'Response';
    const expanded = new Set(['Response', 'Prompts']);
    const groups = {
        Response: blocks.slice(0, start),
        Sampling: blocks.slice(start, prompts),
        Prompts: [...blocks.slice(prompts), advanced],
    };
    // Seed follows the quick editors in the native panel. Keep it beside the samplers in both views.
    const seed = blocks.find(node => node.querySelector('#seed_openai'));
    const afterSeed = seed?.nextSibling;
    if (seed && groups.Prompts.includes(seed)) {
        groups.Prompts.splice(groups.Prompts.indexOf(seed), 1);
        groups.Sampling.push(seed);
        ranges.insertBefore(seed, blocks[prompts]);
    }

    const options = buttonGroup('Preset Layout', 'ft-preset-nav');
    const tabs = buttonGroup('Preset Section', 'ft-preset-nav');
    presets.prepend(options);
    presets.append(tabs);
    for (const name of ['Index', 'Fold']) {
        const button = element('button', '', name);
        button.onclick = () => {
            if (layout === name) return;
            layout = name;
            if (layout === 'Fold') expanded.add(page);
            savePreferences(context, { presetView: layout });
            render();
        };
        options.append(button);
    }

    const headings = {};
    for (const name of sections) {
        const tab = element('button', '', name);
        tab.onclick = () => {
            page = name;
            render();
        };
        tabs.append(tab);
        const header = element('button', 'ft-preset-fold', name);
        header.append(element('small', ''), element('i', 'fa-solid fa-chevron-down'));
        header.onclick = () => {
            if (expanded.has(name)) expanded.delete(name);
            else {
                expanded.add(name);
                page = name;
            }
            render();
        };
        headings[name] = header;
        groups[name][0].before(header);
    }

    const more = element('button', 'ft-preset-fold', 'More Settings');
    more.append(element('i', 'fa-solid fa-chevron-down'));
    const extra = [...advanced.children].filter(node => !node.contains(manager));
    function showExtra(open) {
        more.setAttribute('aria-expanded', open);
        for (const node of extra) node.toggleAttribute('data-ft-preset-hidden', !open);
    }
    if (extra.length) {
        advanced.prepend(more);
        more.onclick = () => showExtra(more.getAttribute('aria-expanded') !== 'true');
        showExtra(false);
    }

    const filter = element('div', 'ft-preset-filter');
    const search = element('input', 'text_pole');
    search.type = 'search';
    search.placeholder = 'Find a prompt';
    search.setAttribute('aria-label', search.placeholder);
    const active = element('button', '', 'Active');
    const empty = element('button', '', 'No matches. Clear filters');
    let onlyActive = false;
    active.onclick = () => {
        onlyActive = !onlyActive;
        filterRows();
    };
    empty.onclick = () => {
        onlyActive = false;
        search.value = '';
        filterRows();
        search.focus();
    };
    search.oninput = filterRows;
    filter.append(search, active, empty);
    manager.before(filter);

    // Some presets draw their own rules inside marker names. Keep the native title and link.
    function formatHeading(name) {
        const label = name?.querySelector(':scope > :is(a, span)[title]:not(.fa-solid)');
        if (!label || label.hasAttribute('data-ft-heading') || label.childElementCount) return;
        const plain = label.textContent.replace(/[\u2500\u2501]{3,}\s*$/u, '');
        if (plain === label.textContent) return;
        const heading = plain.trim().replace(/^\p{Extended_Pictographic}\uFE0F?\s+/u, '');
        if (!heading) return;
        label.dataset.ftHeading = label.textContent;
        label.firstChild.data = heading;
    }

    function filterRows() {
        const query = search.value.trim().toLowerCase();
        active.setAttribute('aria-pressed', onlyActive);
        let count = 0;
        let matches = 0;
        let marker;
        let section = '';
        const rows = manager.querySelectorAll('#completion_prompt_manager_list .completion_prompt_manager_prompt');
        for (const row of rows) {
            const name = row.querySelector('.completion_prompt_manager_prompt_name');
            const label = (name?.dataset.pmName || name?.textContent || '').trim().toLowerCase();
            if (row.classList.contains('completion_prompt_manager_marker')) {
                formatHeading(name);
                marker = row;
                section = label;
                marker.toggleAttribute('data-ft-filtered', !!query || onlyActive);
                continue;
            }
            const enabled = !row.classList.contains('completion_prompt_manager_prompt_disabled');
            if (enabled) count++;
            const show = (!onlyActive || enabled) && (label.includes(query) || section.includes(query));
            row.toggleAttribute('data-ft-filtered', !show);
            if (show) {
                matches++;
                marker?.removeAttribute('data-ft-filtered');
            }
        }
        empty.hidden = !!matches || (!query && !onlyActive);
        headings.Prompts.querySelector('small').textContent = rows.length ? count + ' active' : '';
    }
    function summarize() {
        const value = id => document.getElementById(id)?.value;
        const size = id => Number(value(id)).toLocaleString();
        headings.Response.querySelector('small').textContent = size('openai_max_context') + ' / ' + size('openai_max_tokens');
        headings.Sampling.querySelector('small').textContent = 'Temp ' + value('temp_openai') + ' · Top P ' + value('top_p_openai');
    }
    function render() {
        const index = layout === 'Index';
        tabs.hidden = !index;
        for (const button of options.children) button.setAttribute('aria-pressed', button.textContent === layout);
        for (const button of tabs.children) button.setAttribute('aria-pressed', button.textContent === page);
        for (const name of sections) {
            const show = index ? page === name : expanded.has(name);
            headings[name].hidden = index;
            headings[name].setAttribute('aria-expanded', show);
            for (const node of groups[name]) node.toggleAttribute('data-ft-preset-hidden', !show);
        }
        summarize();
        filterRows();
    }

    // The prompt manager replaces its list after edits and preset changes.
    const observer = new MutationObserver(() => {
        filterRows();
        summarize();
    });
    observer.observe(manager, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    ranges.addEventListener('input', summarize);
    ranges.addEventListener('change', summarize);
    panel.classList.add('ft-preset-panel');
    render();

    return () => {
        observer.disconnect();
        ranges.removeEventListener('input', summarize);
        ranges.removeEventListener('change', summarize);
        panel.classList.remove('ft-preset-panel');
        more.remove();
        showExtra(true);
        for (const node of [...blocks, advanced]) node.removeAttribute('data-ft-preset-hidden');
        manager.querySelectorAll('[data-ft-filtered]').forEach(node => node.removeAttribute('data-ft-filtered'));
        for (const label of manager.querySelectorAll('[data-ft-heading]')) {
            label.textContent = label.dataset.ftHeading;
            delete label.dataset.ftHeading;
        }
        for (const node of [options, tabs, filter, ...Object.values(headings)]) node.remove();
        if (seed?.parentNode === ranges && (!afterSeed || afterSeed.parentNode === ranges)) ranges.insertBefore(seed, afterSeed);
    };
}
