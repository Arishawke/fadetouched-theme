import { savePreferences } from './preferences.js';
import { add, buttonGroup } from './dom.js';

export function mountFormatting() {
    const panel = document.getElementById('AdvancedFormatting');
    const header = panel?.querySelector('.ft-menu-header');
    const original = panel?.querySelector(':scope > .spaceEvenly');
    if (!header || !original) return;
    const context = SillyTavern.getContext();
    let layout = context.extensionSettings.fadetouched?.formattingView === 'Fold' ? 'Fold' : 'Index';
    const api = document.getElementById('main_api');
    let chat, active;
    const expanded = new Set();

    const options = buttonGroup('Advanced Formatting Layout', 'ft-format-options');
    header.insertBefore(options, header.querySelector(':scope > .ft-menu-close'));
    const work = add(panel, 'div', 'ft-format-work');
    const nav = add(work, 'div', 'ft-format-nav');
    const search = add(nav, 'input', 'text_pole');
    search.type = 'search';
    search.placeholder = 'Find a setting';
    search.setAttribute('aria-label', search.placeholder);
    const links = add(nav, 'div', 'ft-format-links');
    const empty = add(nav, 'small', '', 'No matching sections');
    const pages = add(work, 'div', 'ft-format-pages');
    const get = id => document.getElementById(id);
    const selected = id => get(id)?.selectedOptions[0]?.label || '';
    const system = get('SystemPromptColumn');
    const instruct = get('InstructSettingsColumn');
    const formatting = get('trim_spaces')?.closest('label')?.parentElement;
    const block = id => [...system?.children || []].find(node => node.contains(get(id)));
    const sections = [
        ['Context Template', [get('ContextSettings')], () => selected('context_presets')],
        ['Context Formatting', [formatting], () => formatting.querySelectorAll('input:checked').length + ' enabled'],
        ['Instruct Template', [instruct], () => get('instruct_enabled')?.checked ? selected('instruct_presets') : 'Off'],
        ['Instruct Sequences', [get('InstructSequencesColumn')], () => selected('instruct_presets')],
        ['System Prompt', [get('SystemPromptBlock')?.previousElementSibling, get('SystemPromptBlock')], () => get('sysprompt_enabled')?.checked ? selected('sysprompt_select') : 'Off'],
        ['Stopping Strings', [block('custom_stopping_strings')], () => get('custom_stopping_strings').value.trim() ? 'Custom' : 'None'],
        ['Tokenizer', [block('tokenizer')], () => selected('tokenizer')],
        ['Reasoning', [block('reasoning_auto_parse')], () => get('reasoning_auto_parse').checked ? 'Auto-parse' : 'Manual'],
        ['Miscellaneous', [block('start_reply_with')], () => get('start_reply_with').value || 'Reply Options'],
    ];
    const reasoning = get('reasoning_select')?.closest('details');
    const slots = [];
    const parts = [];
    function filter() {
        const term = search.value.trim().toLowerCase();
        for (const part of parts) part.link.hidden = !part.words.includes(term);
        empty.hidden = parts.some(part => !part.link.hidden);
    }
    search.oninput = filter;
    search.onkeydown = event => {
        if (event.key === 'Enter') links.querySelector('button:not([hidden])')?.click();
    };
    function summaries() {
        for (const part of parts) part.summary.textContent = part.read();
    }
    function render() {
        panel.dataset.ftFormatting = layout;
        const index = layout === 'Index';
        nav.hidden = !index;
        for (const choice of options.children) choice.setAttribute('aria-pressed', String(choice.textContent === layout));
        for (const { name, link, box, fold, fields } of parts) {
            link.setAttribute('aria-pressed', String(active === name));
            box.hidden = index && active !== name;
            fold.hidden = index;
            fold.setAttribute('aria-expanded', String(expanded.has(name)));
            fields.hidden = !index && !expanded.has(name);
        }
        summaries();
    }
    for (const name of ['Index', 'Fold']) {
        add(options, 'button', '', name).onclick = () => {
            if (layout === name) return;
            layout = name;
            savePreferences(context, { formattingView: layout });
            if (layout === 'Fold') expanded.add(active);
            render();
            panel.scrollTop = 0;
        };
    }

    function restore() {
        for (const { slot, node } of slots) slot.replaceWith(node);
        slots.length = parts.length = 0;
        original.classList.remove('ft-format-source');
        links.replaceChildren();
        pages.replaceChildren();
        work.hidden = true;
    }
    function update() {
        const isChat = api?.value === 'openai';
        if (!panel.classList.contains('openDrawer')) return restore();
        if (parts.length && isChat === chat) return;
        restore();
        // Leave native formatting available if SillyTavern changes the section structure.
        if (sections.some(([, nodes]) => nodes.some(node => !node || !original.contains(node)))) {
            options.hidden = true;
            return;
        }
        if (chat !== isChat) {
            chat = isChat;
            active = chat ? 'Reasoning' : 'Context Template';
            expanded.clear();
            expanded.add(active);
            if (chat && reasoning) reasoning.open = true;
        }
        const order = chat ? [7, 5, 1, 8, 0, 2, 3, 4, 6] : sections.keys();
        for (const i of order) {
            const [name, nodes, read] = sections[i];
            const link = add(links, 'button', '', name);
            const box = add(pages, 'section', 'ft-format-part');
            const fold = add(box, 'button', 'ft-format-fold', name);
            const summary = add(fold, 'small', '');
            const fields = add(box, 'div', 'ft-format-fields');
            fields.id = 'ft-format-fields-' + i;
            fold.setAttribute('aria-controls', fields.id);
            if (i === 3) fields.setAttribute('data-cc-null', '');
            box.classList.toggle('ft-format-muted', chat && [0, 2, 3, 4, 6].includes(i));
            link.classList.toggle('ft-format-muted', box.classList.contains('ft-format-muted'));
            link.onclick = () => { active = name; render(); };
            fold.onclick = () => {
                if (expanded.has(name)) expanded.delete(name);
                else expanded.add(name);
                render();
            };
            for (const node of nodes) {
                const slot = document.createComment(name);
                node.before(slot);
                slots.push({ node, slot });
                fields.append(node);
            }
            parts.push({ name, read, link, box, fold, summary, fields });
        }
        for (const part of parts) {
            const labels = [...part.fields.querySelectorAll('label, h4, summary, [id]')];
            part.words = [part.name, ...labels.map(el => el.id + ' ' + (el.matches('label,h4,summary') ? el.textContent : ''))]
                .join(' ').toLowerCase().replace(/[_\s]+/g, ' ');
        }
        options.hidden = work.hidden = false;
        original.classList.add('ft-format-source');
        search.value = '';
        filter();
        render();
    }
    const observer = new MutationObserver(update);
    observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
    api?.addEventListener('change', update);
    work.oninput = work.onchange = summaries;
    update();
    return () => {
        observer.disconnect();
        api?.removeEventListener('change', update);
        restore();
        options.remove();
        work.remove();
        delete panel.dataset.ftFormatting;
    };
}
