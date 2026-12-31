import { savePreferences } from './preferences.js';
import { button, buttonGroup } from './dom.js';

export function mountPersonas() {
    const panel = document.getElementById('PersonaManagement');
    const header = panel?.querySelector('.ft-menu-header');
    const list = panel?.querySelector('#user_avatar_block');
    const editor = panel?.querySelector('.persona_management_current_persona');
    if (!header || !list || !editor) return;

    const saved = SillyTavern.getContext().extensionSettings.fadetouched;
    let view = saved?.personaView === 'Gallery' ? 'Gallery' : 'Index';
    let filter = 'All';
    const states = { Default: 'default_persona', Character: 'locked_to_character', Chat: 'locked_to_chat' };
    const portrait = document.createElement('img');
    portrait.className = 'ft-active-persona';
    portrait.alt = '';
    portrait.hidden = true;
    editor.prepend(portrait);

    function choices(label, names, select) {
        const group = buttonGroup(label, 'ft-persona-options');
        for (const name of names) group.append(button(name, () => select(name)));
        return group;
    }

    const bar = choices('Persona view', ['Index', 'Gallery'], name => {
        if (view === name) return;
        view = name;
        const context = SillyTavern.getContext();
        savePreferences(context, { personaView: view });
        render(true);
    });
    header.firstElementChild.after(bar);
    const filters = choices('Filter personas on this page', ['All', ...Object.keys(states)], name => {
        filter = name;
        render(true);
    });
    const empty = document.createElement('small');
    empty.textContent = 'No matching personas on this page.';
    list.before(filters, empty);

    function render(reveal = false) {
        panel.dataset.ftPersonas = view;
        for (const b of bar.children) b.setAttribute('aria-pressed', String(view === b.textContent));
        for (const b of filters.children) b.setAttribute('aria-pressed', String(filter === b.textContent));
        const rows = list.querySelectorAll('.avatar-container');
        let matches = 0;
        for (const row of rows) {
            const visible = filter === 'All' || row.classList.contains(states[filter]);
            row.classList.toggle('ft-persona-filtered', !visible);
            if (visible) matches++;
        }
        empty.hidden = filter === 'All' || matches > 0;
        const current = list.querySelector('.avatar-container.selected');
        const src = current?.querySelector('.avatar img')?.getAttribute('src');
        if (src && portrait.getAttribute('src') !== src) portrait.src = src;
        portrait.hidden = !src;
        if (reveal && current?.getClientRects().length && panel.classList.contains('openDrawer')) {
            // Scroll only the portrait list, never the editor or chat.
            const item = current.getBoundingClientRect();
            const bounds = list.getBoundingClientRect();
            if (view === 'Gallery') list.scrollLeft += item.left - bounds.left + (item.width - list.clientWidth) / 2;
            else if (item.top < bounds.top || item.bottom > bounds.bottom) list.scrollTop += item.top - bounds.top;
        }
    }

    let frame;
    const observer = new MutationObserver(records => {
        const updated = records.some(r => r.type === 'childList' && r.target === list);
        if (updated) filter = 'All';
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => render(updated || records.some(r => r.target === panel)));
    });
    observer.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'src'] });
    observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
    render(true);
    return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        for (const row of list.querySelectorAll('.ft-persona-filtered')) row.classList.remove('ft-persona-filtered');
        delete panel.dataset.ftPersonas;
        for (const node of [bar, filters, empty, portrait]) node.remove();
    };
}
