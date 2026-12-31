const symbols = {
    mes_edit_done: 'M4 12l5 5L20 6',
    mes_edit_copy: 'M9 8h11v13H9zM5 16H4V3h11v2',
    mes_edit_add_reasoning: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4',
    mes_edit_delete: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    mes_edit_up: 'M5 15l7-7 7 7',
    mes_edit_down: 'M5 9l7 7 7-7',
    mes_edit_cancel: 'M5 5l14 14M5 19 19 5',
};

function decorate(row) {
    for (const button of row.querySelectorAll('.ch_name .mes_edit_buttons > .menu_button')) {
        const key = Object.keys(symbols).find(name => button.classList.contains(name));
        if (!key || button.querySelector('.ft-edit-icon')) continue;
        button.insertAdjacentHTML('beforeend', `<svg class="ft-edit-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[key]}"/></svg>`);
    }
}

function enhance(field) {
    const row = field?.closest('#chat > .mes');
    if (!row) return;
    decorate(row);
    const nav = document.createElement('div');
    nav.className = 'ft-edit-nav';
    const preview = document.createElement('div');
    preview.className = 'ft-edit-preview';
    preview.hidden = true;
    const write = document.createElement('button');
    const read = document.createElement('button');
    write.type = read.type = 'button';
    write.textContent = 'Write';
    read.textContent = 'Preview';
    const count = document.createElement('small');
    function updateCount() {
        const words = field.value.match(/\S+/g)?.length ?? 0;
        count.textContent = words + (words === 1 ? ' word' : ' words');
    }
    function toggle(show) {
        if (show) {
            const context = SillyTavern.getContext();
            const id = Number(row.getAttribute('mesid'));
            const message = context.chat?.[id];
            // The greeting formatter can write back to chat[0]. Preview it without a message ID.
            if (context.messageFormatting) {
                preview.innerHTML = context.messageFormatting(field.value, message?.name ?? row.querySelector('.name_text')?.textContent,
                    !!message?.is_system, message?.is_user ?? row.getAttribute('is_user') === 'true', id > 0 ? id : -1);
            } else {
                preview.textContent = field.value;
            }
        } else {
            preview.replaceChildren();
        }
        field.classList.toggle('ft-edit-concealed', show);
        preview.hidden = !show;
        write.setAttribute('aria-pressed', String(!show));
        read.setAttribute('aria-pressed', String(show));
    }
    write.onclick = () => {
        toggle(false);
        field.focus({ preventScroll: true });
    };
    read.onclick = () => toggle(true);
    nav.append(write, read, count);
    field.before(nav);
    field.after(preview);
    toggle(false);
    updateCount();
    field.addEventListener('input', updateCount);
    const observer = new MutationObserver(() => {
        if (!field.isConnected) restore();
    });
    observer.observe(field.parentElement, { childList: true });
    function restore() {
        observer.disconnect();
        field.removeEventListener('input', updateCount);
        field.classList.remove('ft-edit-concealed');
        nav.remove();
        preview.remove();
    }
    return restore;
}

export function mountEditor(chat) {
    if (!chat) return () => {};
    let release;
    function activate(field) {
        if (!field?.matches('.mes_text > textarea.edit_textarea') || field.parentElement.querySelector('.ft-edit-nav')) return;
        release?.();
        release = enhance(field);
    }
    const focus = event => activate(event.target);
    chat.addEventListener('focusin', focus);
    activate(chat.querySelector('.mes_text > textarea.edit_textarea'));
    return () => {
        chat.removeEventListener('focusin', focus);
        release?.();
        chat.querySelectorAll('.ft-edit-icon').forEach(icon => icon.remove());
    };
}
