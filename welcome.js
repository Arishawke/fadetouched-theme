import { savePreferences } from './preferences.js';
import { element, button, buttonGroup } from './dom.js';

function messageText(text) {
    // The server can clip a message partway through a Notebook entry.
    const tag = /(?:<|&(?:lt|#60|#x3c);)(\/?)(?:nb|thought|bonds)(?=\s|>|&(?:gt|#62|#x3e);|$)/i.exec(text);
    if (!tag) return text.trim();
    return (!tag[1] && text.slice(0, tag.index).trim()) || 'Scene Notes';
}

function placeTooltip(tip, x, y) {
    document.body.append(tip);
    if (tip.popover) tip.showPopover();
    tip.scrollTop = 0;
    const top = y + 14 + tip.offsetHeight <= innerHeight - 12 ? y + 14 : y - tip.offsetHeight - 14;
    tip.style.top = Math.max(12, top) + 'px';
    tip.style.left = Math.max(12, Math.min(x, innerWidth - tip.offsetWidth - 12)) + 'px';
}

export function mountHints() {
    const tip = element('div', 'ft-hint');
    tip.setAttribute('role', 'tooltip');
    tip.setAttribute('popover', 'manual');
    const events = new AbortController();
    const options = { signal: events.signal, capture: true };
    let owner, title, timer;
    function hide() {
        clearTimeout(timer);
        tip.remove();
        // A toggle can acquire a new title while the pointer is still over it.
        if (title && owner?.getAttribute('title') === '') owner.title = title;
        owner = null;
    }
    function leave() {
        clearTimeout(timer);
        timer = setTimeout(hide, 160);
    }
    document.addEventListener('pointerover', event => {
        if (event.pointerType === 'touch') return;
        if (tip.contains(event.target)) return clearTimeout(timer);
        const target = event.target.closest('[title], [data-tooltip]');
        if (owner && target === owner) {
            if (tip.isConnected) clearTimeout(timer);
            return;
        }
        if (!(target instanceof HTMLElement) || !document.body.contains(target)) return;
        // These extensions render their own panels. Keep their event handlers and placement.
        if (target.closest('.ps-modern-tag[data-hint], #ps_live_token_count[data-breakdown], [data-tippy-content], [data-bs-toggle="tooltip"], [role="tooltip"]')) return;
        const label = target.title || target.dataset.tooltip;
        if (!label?.trim()) return;
        hide();
        owner = target;
        title = owner.title;
        if (title) owner.title = '';
        timer = setTimeout(() => {
            if (!target.isConnected || target.title || !target.matches(':hover')) return hide();
            tip.textContent = messageText(label);
            placeTooltip(tip, event.clientX, event.clientY);
        }, 400);
    }, options);
    document.addEventListener('pointerout', event => {
        if (owner?.contains(event.target) && !owner.contains(event.relatedTarget)) {
            if (tip.isConnected) leave();
            else hide();
        }
    }, options);
    tip.addEventListener('pointerleave', leave, options);
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (tip.isConnected) {
            event.preventDefault();
            event.stopPropagation();
        }
        hide();
    }, options);
    document.addEventListener('scroll', event => {
        if (event.target !== tip) hide();
    }, options);
    document.addEventListener('pointerdown', event => {
        if (!tip.contains(event.target)) hide();
    }, options);
    for (const name of ['resize', 'blur']) window.addEventListener(name, hide, { signal: events.signal });
    return () => {
        hide();
        events.abort();
    };
}

function mountPreviews(list) {
    const tip = element('div', 'ft-message-preview');
    tip.setAttribute('role', 'tooltip');
    const originals = new Map();
    const events = new AbortController();
    const options = { signal: events.signal };
    let timer, active;
    function hide() {
        clearTimeout(timer);
        tip.remove();
        active = null;
    }
    function leave() {
        clearTimeout(timer);
        timer = setTimeout(hide, 180);
    }
    function show(message, x, y) {
        hide();
        active = message;
        tip.textContent = message.textContent;
        placeTooltip(tip, x, y);
    }
    for (const message of list.querySelectorAll('.chatMessage[title]')) {
        const title = message.title;
        if (!title.trim()) continue;
        originals.set(message, { title, text: message.textContent, tab: message.getAttribute('tabindex') });
        message.removeAttribute('title');
        message.textContent = messageText(title);
        message.tabIndex = 0;
        function hover(event) {
            if (event.pointerType === 'touch' || active === message) return;
            hide();
            timer = setTimeout(() => show(message, event.clientX, event.clientY), 400);
        }
        message.addEventListener('pointerenter', hover, options);
        message.addEventListener('pointermove', hover, options);
        message.addEventListener('pointerleave', leave, options);
        message.addEventListener('focus', () => {
            if (!message.matches(':focus-visible')) return;
            const rect = message.getBoundingClientRect();
            show(message, rect.left, rect.bottom);
        }, options);
        message.addEventListener('blur', hide, options);
        message.addEventListener('keydown', event => {
            if (active !== message || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            event.stopPropagation();
            tip.scrollTop += event.key === 'ArrowDown' ? 48 : -48;
        }, options);
    }
    tip.addEventListener('pointerenter', () => clearTimeout(timer), options);
    tip.addEventListener('pointerleave', leave, options);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') hide();
    }, options);
    document.addEventListener('scroll', event => {
        if (event.target.contains(list)) hide();
    }, { ...options, capture: true });
    window.addEventListener('resize', hide, options);
    return { hide, release() {
        hide();
        events.abort();
        for (const [message, { title, text, tab }] of originals) {
            message.title = title;
            message.textContent = text;
            if (tab === null) message.removeAttribute('tabindex');
            else message.setAttribute('tabindex', tab);
        }
    } };
}

function describe(row) {
    const date = row.querySelector('.chatDate');
    const day = date?.textContent.trim() || 'Recent Chats';
    // SillyTavern renders the localized timestamp as LL LT in the tooltip.
    const time = date?.title ? window.moment?.(date.title, 'LL LT', true) : null;
    return {
        row, day,
        stamp: time?.isValid() ? time.valueOf() : null,
        pinned: !!row.querySelector('.recentChatPinned, .pinChat.active'),
        text: [...row.querySelectorAll('.chatName, .chatMessage')].map(node => node.textContent.trim()).join(' ').toLowerCase(),
    };
}

function mountPanel(root) {
    const list = root.querySelector('.recentChatList');
    const header = root.querySelector('.welcomeHeaderTitle');
    const shortcuts = root.querySelector('.welcomeShortcuts');
    if (!list || !header || !shortcuts) return;

    const context = SillyTavern.getContext();
    const previews = mountPreviews(list);
    let layout = context.extensionSettings.fadetouched?.welcomeView === 'Journal' ? 'Journal' : 'Bookmark';
    const chats = [...list.querySelectorAll(':scope > .recentChat')].map(describe);
    const more = list.querySelector('.showMoreChats');
    const nav = buttonGroup('Welcome Layout', 'ft-welcome-nav');
    for (const name of ['Bookmark', 'Journal']) {
        nav.append(button(name, () => {
            if (layout === name) return;
            layout = name;
            savePreferences(context, { welcomeView: name });
            render();
        }));
    }
    header.prepend(nav);
    const characters = button('Characters', () => {
        const drawer = document.getElementById('right-nav-panel');
        if (!drawer?.classList.contains('openDrawer')) drawer?.previousElementSibling?.click();
        else drawer.querySelector('#character_search_bar')?.focus();
    });
    characters.className = 'ft-welcome-characters';
    shortcuts.insertBefore(characters, shortcuts.querySelector('.openTemporaryChat'));

    const assistant = button('Assistant', () => {
        const open = root.classList.toggle('ft-show-assistant');
        assistant.setAttribute('aria-expanded', open);
        if (open) root.parentElement?.querySelector('.mes[type="assistant_message"]')?.scrollIntoView({ block: 'nearest' });
    }, 'comment');
    assistant.className = 'ft-welcome-assistant';
    assistant.setAttribute('aria-expanded', 'false');
    shortcuts.append(assistant);

    let pinned = false;
    let reverse = false;
    let featured;
    const filters = element('div', 'ft-welcome-filters');
    const search = element('input', 'text_pole');
    search.type = 'search';
    search.placeholder = 'Search recent chats';
    search.setAttribute('aria-label', search.placeholder);
    search.oninput = render;
    const pins = button('Pinned', () => {
        pinned = !pinned;
        render();
    });
    pins.prepend(element('i', 'fa-solid fa-thumbtack'));
    const sort = button('Oldest First', () => {
        reverse = !reverse;
        featured = null;
        render();
    }, 'arrow-down-wide-short');
    filters.append(search, pins, sort);
    list.before(filters);
    const empty = button('No matches. Clear filters', () => {
        pinned = false;
        search.value = '';
        render();
        search.focus();
    });
    empty.className = 'ft-welcome-empty';
    filters.after(empty);

    const caption = element('small', 'ft-welcome-caption', 'Continue Reading');
    const actions = element('div', 'ft-welcome-actions');
    const resume = button('Resume Chat', () => featured?.row.click());
    const previous = button('Previous Chat', () => step(-1), 'chevron-left');
    const next = button('Next Chat', () => step(1), 'chevron-right');
    actions.append(resume, previous, next);
    for (const control of [actions, caption]) control.onclick = event => event.stopPropagation();

    const ordered = [...chats];
    if (chats.every(chat => chat.stamp !== null)) ordered.sort((a, b) => b.stamp - a.stamp);


    function step(delta) {
        const visible = ordered.filter(chat => !chat.row.classList.contains('hidden'));
        if (reverse) visible.reverse();
        if (!visible.length) return;
        featured = visible[(visible.indexOf(featured) + delta + visible.length) % visible.length];
        render();
        (delta > 0 ? next : previous).focus({ preventScroll: true });
    }

    function clear() {
        caption.remove();
        actions.remove();
        list.querySelectorAll('.ft-welcome-section').forEach(node => node.remove());
        for (const { row } of chats) {
            row.classList.remove('ft-featured', 'ft-match', 'ft-excluded');
        }
    }
    function render() {
        previews.hide();
        clear();
        root.dataset.ftWelcome = layout;
        for (const tab of nav.children) tab.setAttribute('aria-pressed', tab.textContent === layout);
        pins.setAttribute('aria-pressed', pinned);
        sort.title = reverse ? 'Newest First' : 'Oldest First';
        sort.setAttribute('aria-label', sort.title);
        sort.firstChild.className = 'fa-solid fa-arrow-' + (reverse ? 'up' : 'down') + '-wide-short';
        const query = search.value.trim().toLowerCase();
        const filtering = pinned || !!query;
        if (more) more.classList.toggle('ft-excluded', filtering);
        filters.hidden = !chats.length;
        const shown = [];
        for (const chat of ordered) {
            if (filtering) {
                const match = (!pinned || chat.pinned) && chat.text.includes(query);
                chat.row.classList.add(match ? 'ft-match' : 'ft-excluded');
                if (!match) continue;
            } else if (chat.row.classList.contains('hidden')) continue;
            shown.push(chat);
        }
        empty.hidden = !filtering || !!shown.length;
        if (reverse) shown.reverse();
        const content = document.createDocumentFragment();
        if (layout === 'Bookmark' && !filtering && shown.length) {
            if (!shown.includes(featured)) featured = shown[0];
            const row = featured.row;
            row.classList.add('ft-featured');
            previous.hidden = next.hidden = shown.length < 2;
            row.append(caption, actions);
            content.append(row);
            shown.splice(shown.indexOf(featured), 1);
        }
        const groups = new Map();
        for (const chat of shown) {
            const key = layout === 'Journal' ? chat.day : chat.pinned ? 'Pinned' : 'Recent Chats';
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(chat.row);
        }
        for (const key of layout === 'Journal' ? groups.keys() : ['Pinned', 'Recent Chats']) {
            if (groups.has(key)) content.append(element('h3', 'ft-welcome-section', key), ...groups.get(key));
        }
        list.insertBefore(content, more);
    }
    more?.addEventListener('click', render);
    render();
    return () => {
        previews.release();
        more?.removeEventListener('click', render);
        more?.classList.remove('ft-excluded');
        clear();
        for (const { row } of chats) list.insertBefore(row, more);
        root.classList.remove('ft-show-assistant');
        for (const node of [characters, assistant, nav, filters, empty]) node.remove();
        delete root.dataset.ftWelcome;
    };
}

export function mountWelcome() {
    const chat = document.getElementById('chat');
    if (!chat) return;
    let current, release;
    function refresh() {
        const panel = chat.querySelector(':scope > .welcomePanel');
        if (panel === current) return;
        release?.();
        current = panel;
        release = panel && mountPanel(panel);
    }
    // Pinning, renaming, and deleting replace the whole welcome panel.
    const observer = new MutationObserver(records => {
        if (current && current.parentElement !== chat) return refresh();
        if (!current && records.some(record => [...record.addedNodes].some(node => node.classList?.contains('welcomePanel')))) refresh();
    });
    observer.observe(chat, { childList: true });
    refresh();
    return () => {
        observer.disconnect();
        release?.();
    };
}
