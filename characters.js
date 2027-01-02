import { savePreferences } from './preferences.js';
import { add, buttonGroup } from './dom.js';

export function mountCharacterEditor() {
    const form = document.querySelector('#rm_ch_create_block #form_create');
    const first = form?.querySelector('#firstMessageWrapper');
    if (!first || !form.querySelector('#descriptionWrapper')) return;

    const popup = document.getElementById('character_popup');
    const headings = new Map();
    const titles = new Map([['First message', 'First Message'], ['Personality summary', 'Personality Summary'], ['Examples of dialogue', 'Examples of Dialogue']]);
    for (const root of [form, popup]) {
        for (const label of root?.querySelectorAll('span[data-i18n]') ?? []) {
            const title = titles.get(label.dataset.i18n);
            if (!title || label.childElementCount || label.textContent.trim() !== label.dataset.i18n) continue;
            headings.set(label, label.textContent);
            label.textContent = title;
        }
    }
    const sections = [];
    const advanced = [];
    const list = document.getElementById('rm_button_characters');
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ft-character-back';
    back.textContent = 'Back to Characters';
    back.onclick = () => list.click();
    if (list) form.prepend(back);

    const panel = form.closest('#right-nav-panel');
    const controls = form.querySelector('#avatar_controls');
    const title = panel?.querySelector('#rm_button_selected_ch');
    const titleSlot = document.createComment('character title');
    const world = form.querySelector('#character_world');
    const lore = document.createElement('button');
    lore.type = 'button';
    lore.className = 'ft-character-lore';
    lore.onclick = () => form.querySelector('#world_button')?.click();
    function updateHeader() {
        const editing = panel.dataset.menuType === 'character_edit';
        if (editing && title.parentNode !== controls) controls.prepend(title);
        if (!editing && title.parentNode === controls) titleSlot.after(title);
        lore.textContent = world?.value || '';
        lore.hidden = !editing || !lore.textContent;
    }
    const headerObserver = new MutationObserver(updateHeader);
    if (title && controls) {
        title.before(titleSlot);
        controls.prepend(lore);
        headerObserver.observe(panel, { attributes: true, attributeFilter: ['data-menu-type'] });
        if (world) headerObserver.observe(world, { attributes: true, attributeFilter: ['value'] });
        updateHeader();
    }

    function fold(section, expanded) {
        const field = section?.querySelector('textarea');
        const label = section?.querySelector('.mdhotkey_location, h4 > span');
        if (!field || !label) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ft-fold-toggle';
        button.textContent = label.textContent.trim();
        button.setAttribute('aria-controls', field.id);
        button.setAttribute('aria-expanded', String(expanded));
        button.onclick = () => {
            const open = button.getAttribute('aria-expanded') !== 'true';
            button.setAttribute('aria-expanded', String(open));
        };
        section.prepend(button);
        section.classList.add('ft-character-field');
        sections.push({ section, button });
    }

    fold(form.querySelector('#descriptionWrapper'), true);
    fold(first, false);
    // Keep one native form control per field, even while Advanced Definitions is open.
    for (const id of ['personality_div', 'scenario_div']) {
        const section = popup?.querySelector('#' + id);
        if (section?.querySelector('textarea')?.form !== form) continue;
        const origin = document.createComment(id);
        section.before(origin);
        advanced.push({ section, origin });
        fold(section, false);
    }
    let releaseDefinitions;
    function placeFields() {
        const inPopup = getComputedStyle(popup).display !== 'none';
        if (inPopup && releaseDefinitions) return;
        releaseDefinitions?.();
        releaseDefinitions = undefined;
        let anchor = first;
        for (const { section, origin } of advanced) {
            const target = inPopup ? origin : anchor;
            if (target.nextSibling !== section) target.after(section);
            anchor = section;
        }
        if (inPopup) releaseDefinitions = mountAdvancedDefinitions(popup);
    }
    const observer = new MutationObserver(placeFields);
    if (popup) {
        placeFields();
        observer.observe(popup, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    form.classList.add('ft-fold-editor');
    return () => {
        headerObserver.disconnect();
        for (const [label, original] of headings) {
            if (label.textContent === titles.get(label.dataset.i18n)) label.textContent = original;
        }
        lore.remove();
        if (titleSlot.parentNode) titleSlot.replaceWith(title);
        observer.disconnect();
        releaseDefinitions?.();
        form.classList.remove('ft-fold-editor');
        back.remove();
        for (const { section, button } of sections) {
            button.remove();
            section.classList.remove('ft-character-field');
        }
        for (const { section, origin } of advanced) origin.replaceWith(section);
    };
}

function mountAdvancedDefinitions(popup) {
    const title = popup.querySelector('#character_popup_text');
    if (!title) return;
    const layouts = ['Classic', 'Index', 'Spread', 'Fold'];
    const context = SillyTavern.getContext();
    const saved = context.extensionSettings.fadetouched?.advancedView;
    let layout = layouts.includes(saved) ? saved : 'Index';
    let selected = 0;

    const avatar = document.getElementById('avatar_load_preview');
    const portrait = new Image();
    if (avatar?.src) {
        portrait.src = avatar.src;
        portrait.alt = '';
        portrait.className = 'ft-advanced-portrait';
        title.prepend(portrait);
    }

    const choices = buttonGroup('Advanced Definitions Layout', 'ft-advanced-options');
    title.after(choices);
    const work = add(popup, 'div', 'ft-advanced');
    popup.querySelector('#character_popup_ok')?.before(work);
    const nav = add(work, 'div', 'ft-advanced-nav');
    const content = add(work, 'div', 'ft-advanced-content');
    const groups = [];
    const slots = [];

    function group(label, ...nodes) {
        const fields = nodes.filter(node => node?.parentNode === popup);
        if (!fields.length) return;
        const index = groups.length;
        const link = add(nav, 'button', 'ft-advanced-link', label);
        const section = add(content, 'section', 'ft-advanced-section');
        add(section, 'h4', 'ft-advanced-heading', label);
        const toggle = add(section, 'button', 'ft-advanced-toggle', label);
        const body = add(section, 'div', 'ft-advanced-fields');
        body.id = 'ft-advanced-fields-' + index;
        toggle.setAttribute('aria-controls', body.id);
        toggle.setAttribute('aria-expanded', String(index === 0));
        toggle.onclick = () => toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
        link.onclick = () => {
            selected = index;
            render();
        };
        const counts = [link, toggle].map(button => add(button, 'small', 'ft-advanced-count'));
        const inputs = fields.flatMap(field => [...field.querySelectorAll('textarea')]);
        function count() {
            const filled = inputs.filter(input => input.value.trim()).length;
            for (const badge of counts) badge.textContent = filled + ' / ' + inputs.length;
        }
        body.addEventListener('input', count);
        groups.push({ section, link, count });
        for (const node of fields) {
            const origin = document.createComment(label);
            node.before(origin);
            slots.push({ node, origin, body });
        }
    }
    const find = id => popup.querySelector('#' + id);
    group('Character', find('personality_div'), find('scenario_div'));
    group('Dialogue', find('mes_example_div'), find('talkativeness_div'));
    group("Character's note", find('depth_prompt_div'));
    group('Prompt Overrides', find('system_prompt_textarea')?.closest('.inline-drawer'));
    group('Metadata', find('creator_textarea')?.closest('.inline-drawer'));

    const buttons = layouts.map(name => {
        const button = add(choices, 'button', 'ft-advanced-choice', name);
        button.onclick = () => {
            if (layout === name) return;
            layout = name;
            savePreferences(context, { advancedView: layout });
            render();
        };
        return button;
    });

    function render() {
        popup.dataset.ftAdvanced = layout;
        buttons.forEach(button => button.setAttribute('aria-pressed', String(button.textContent === layout)));
        for (const { node, origin, body } of slots) {
            if (layout === 'Classic') origin.after(node);
            else if (node.parentNode !== body) body.append(node);
        }
        groups.forEach(({ section, link, count }, i) => {
            section.hidden = layout === 'Index' && i !== selected;
            link.setAttribute('aria-pressed', String(i === selected));
            count();
        });
        content.scrollTop = 0;
    }
    render();
    return () => {
        for (const { node, origin } of slots) origin.replaceWith(node);
        portrait.remove();
        choices.remove();
        work.remove();
        delete popup.dataset.ftAdvanced;
    };
}

export function mountCharacterViews() {
    const toggle = document.getElementById('charListGridToggle');
    const list = document.getElementById('rm_print_characters_block');
    if (!toggle || !list) return;

    const views = ['Album', 'Roster', 'List'];
    const icons = ['fa-table-cells-large', 'fa-table-columns', 'fa-list-ul'];
    const saved = SillyTavern.getContext().extensionSettings.fadetouched?.characterView;
    let index = Math.max(0, views.indexOf(saved));
    const nativeGrid = document.body.classList.contains('charListGrid');
    const original = ['title', 'aria-label', 'role', 'tabindex', 'data-i18n'].map(key => [key, toggle.getAttribute(key)]);
    toggle.removeAttribute('data-i18n');
    toggle.setAttribute('role', 'button');
    toggle.tabIndex = 0;

    function render() {
        list.dataset.ftCharacters = views[index];
        document.body.classList.toggle('charListGrid', views[index] === 'Album');
        icons.forEach((icon, i) => toggle.classList.toggle(icon, i === index));
        toggle.title = views[index] + ' view. Switch to ' + views[(index + 1) % views.length];
        toggle.setAttribute('aria-label', toggle.title);
    }

    function cycle(event) {
        if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        index = (index + 1) % views.length;
        render();
        const context = SillyTavern.getContext();
        savePreferences(context, { characterView: views[index] });
    }

    // intercept the native two-state toggle without changing its saved preference
    toggle.addEventListener('click', cycle, true);
    toggle.addEventListener('keydown', cycle, true);
    render();
    return () => {
        toggle.removeEventListener('click', cycle, true);
        toggle.removeEventListener('keydown', cycle, true);
        document.body.classList.toggle('charListGrid', nativeGrid);
        delete list.dataset.ftCharacters;
        toggle.classList.remove(...icons);
        toggle.classList.add('fa-table-cells-large');
        for (const [key, value] of original) {
            if (value === null) toggle.removeAttribute(key);
            else toggle.setAttribute(key, value);
        }
    };
}
