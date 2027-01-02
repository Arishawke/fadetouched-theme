import { savePreferences } from './preferences.js';
import { add, buttonGroup } from './dom.js';

export function mountSettings() {
    const panel = document.getElementById('user-settings-block');
    const content = panel?.querySelector('#user-settings-block-content');
    const header = panel?.querySelector('.ft-menu-header');
    const search = panel?.querySelector('#settingsSearch');
    const themes = content?.querySelector('#UI-presets-block');
    const power = content?.querySelector('#power-user-option-checkboxes');
    const appearance = content?.querySelector('#UI-Theme-Block > .flexFlowColumn:not(#UI-presets-block)');
    if (!header || !search || !themes || !power || !appearance || !content.querySelector('#UI-Customization')) return;

    const preferences = SillyTavern.getContext().extensionSettings.fadetouched;
    let mode = preferences?.settingsView === 'Shelf' ? 'Shelf' : 'Index';
    const defaults = ['themes', 'chat_width_slider', 'font_scale', 'blur_strength',
        'messageTimestampsEnabled', 'messageTokensEnabled', 'send_on_enter', 'restore_user_input'];
    const favorites = new Set(Array.isArray(preferences?.favorites) ? preferences.favorites : defaults);
    const categories = ['Appearance', 'Message Details', 'Characters', 'Chat & Input', 'Generation', 'Advanced'];
    const expanded = new Set(['Appearance']);
    let active = categories[0];

    function saveView() {
        const context = SillyTavern.getContext();
        savePreferences(context, { settingsView: mode, favorites: [...favorites] });
    }

    function choice(parent, name, pressed, action) {
        const button = add(parent, 'button', 'ft-choice', name);
        button.setAttribute('aria-pressed', String(pressed));
        button.onclick = action;
        return button;
    }

    const bar = buttonGroup('Settings View', 'ft-setting-views');
    header.firstElementChild.after(bar);
    const root = add(content, 'div', 'ft-settings');
    const storage = add(content, 'div', 'ft-setting-storage');
    const items = [];
    // Keep whole rows, including linked number inputs, help, and extension buttons.
    function take(node, group, key) {
        if (!node || node.matches('hr,h4')) return;
        const marker = document.createComment('Fadetouched');
        node.before(marker);
        const id = key || node.querySelector('input[id],select[id],textarea[id]')?.id || node.id;
        const label = node.textContent.trim().replace(/\s+/g, ' ');
        const row = document.createElement('div');
        row.className = 'ft-setting';
        row.append(node);
        items.push({ node, marker, row, id, label, group: categories[group] });
    }

    function collect(parent, group) {
        for (const child of Array.from(parent?.children || [])) {
            const id = child.querySelector('input,select,textarea')?.id;
            if (['avatar_style', 'chat_width_slider', 'reduced_motion', 'chat_truncation'].includes(id)
                && child.querySelectorAll('select,input:not([type=number])').length > 1) {
                collect(child, group);
                continue;
            }
            let target = group;
            if (/^(expandMessageActions|message\w+Enabled|mesIDDisplayEnabled|hideChatAvatarsEnabled|show_swipe_num_all_messages)$/.test(id)) target = 1;
            if (['hotswapEnabled', 'zoomed_avatar_magnification', 'bogus_folders'].includes(id)) target = 2;
            if (['compact_input_area', 'click_to_edit', 'enable_md_hotkeys', 'restore_user_input'].includes(id)) target = 3;
            if (/^(smooth_streaming|stream_fade_in|streaming_fps|chat_truncation|example_messages_behavior|image_overswipe)/.test(id)) target = 4;
            if (['enableZenSliders', 'enableLabMode', 'forbid_external_media'].includes(id)) target = 5;
            take(child, target);
        }
    }

    take(themes, 0, 'themes');
    collect(appearance, 0);
    for (const section of content.querySelectorAll('#UI-Customization > div')) {
        collect(section, section.querySelector('#aux_field') ? 2 : 5);
    }
    for (const section of Array.from(power.children)) {
        if (section.querySelector('#chat_truncation')) collect(section, 3);
        else take(section, 5);
    }

    function render() {
        const shelf = mode === 'Shelf';
        const query = field.value.trim().toLowerCase();
        for (const { row } of items) storage.append(row);
        root.replaceChildren();
        root.dataset.view = query ? 'Search' : mode;
        for (const button of bar.children) button.setAttribute('aria-pressed', String(button.textContent === mode));
        function show(parent, item) {
            const { row, id, label } = item;
            row.querySelector(':scope > .ft-choice')?.remove();
            if (shelf && id) {
                const pinned = favorites.has(id);
                const star = choice(row, '', pinned, () => {
                    if (pinned) favorites.delete(id);
                    else favorites.add(id);
                    saveView();
                    render();
                    row.querySelector('.ft-choice')?.focus({ preventScroll: true });
                });
                star.title = (pinned ? 'Unpin ' : 'Pin ') + (label.split(':')[0].slice(0, 60) || id);
                star.setAttribute('aria-label', star.title);
                star.textContent = pinned ? '\u2605' : '\u2606';
                row.prepend(star);
            }
            parent.append(row);
        }
        if (query) {
            const hits = items.filter(item => [item.label, item.id, item.group].join(' ').toLowerCase().includes(query));
            add(root, 'h4', '', hits.length ? 'Search Results' : 'No matching settings');
            hits.forEach(item => show(root, item));
        } else if (shelf) {
            add(root, 'h4', '', 'Favorites');
            const top = add(root, 'div', 'ft-favorites');
            for (const id of favorites) {
                const item = items.find(entry => entry.id === id);
                if (item) show(top, item);
            }
            if (!top.children.length) add(top, 'span', '', 'Star a setting to move it here.');
            for (const name of categories) {
                const rows = items.filter(item => item.group === name && !favorites.has(item.id));
                if (!rows.length) continue;
                const section = add(root, 'details');
                add(section, 'summary', '', name);
                section.open = expanded.has(name);
                section.ontoggle = () => {
                    if (!section.isConnected) return;
                    if (section.open) expanded.add(name);
                    else expanded.delete(name);
                };
                const grid = add(section, 'div', 'ft-setting-grid');
                rows.forEach(item => show(grid, item));
            }
        } else {
            const nav = add(root, 'nav');
            nav.setAttribute('aria-label', 'Settings Categories');
            for (const name of categories) choice(nav, name, name === active, () => {
                active = name;
                render();
                root.querySelector('nav [aria-pressed=true]').focus();
            });
            const section = add(root, 'section');
            add(section, 'h4', '', active);
            items.filter(item => item.group === active).forEach(item => show(section, item));
        }
    }

    for (const name of ['Index', 'Shelf']) choice(bar, name, mode === name, () => {
        if (mode === name) return;
        mode = name;
        saveView();
        render();
    });
    const field = document.createElement('input');
    field.type = 'search';
    field.placeholder = search.placeholder;
    field.setAttribute('aria-label', search.placeholder);
    field.className = 'flex1 text_pole';
    search.before(field);
    search.hidden = true;
    field.oninput = render;
    render();
    return () => {
        for (const { marker, node } of items) marker.replaceWith(node);
        search.hidden = false;
        field.remove();
        bar.remove();
        storage.remove();
        root.remove();
    };
}
