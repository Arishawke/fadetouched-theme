import { savePreferences } from './preferences.js';
import { button } from './dom.js';

function prose(message) {
    // Match Veilscript's dialogue search, excluding its appended notebook and thought blocks.
    return (message.mes || '').split(/(?:<|&(?:lt|#60|#x3c);)(?:nb|thought|bonds)\b/i, 1)[0].replace(/<\/?q>/gi, '"');
}

// Highlight rendered text without rewriting message HTML or disturbing editors.
function buildHighlights(chat, hits, term) {
    const matches = new Map(hits.map(hit => [hit.id, []]));
    const normal = new Highlight();
    const active = new Highlight();
    for (const row of chat.querySelectorAll(':scope > .mes[mesid]')) {
        const id = Number(row.getAttribute('mesid'));
        const ranges = matches.get(id);
        if (!ranges) continue;
        const text = row.querySelector('.mes_text');
        if (!text) continue;
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.parentElement.closest('textarea,button,script,style,[hidden],.avn-hide-header')) continue;
            const value = node.data.toLowerCase();
            for (let at = value.indexOf(term); at >= 0; at = value.indexOf(term, at + term.length)) {
                if (at + term.length > node.length) break;
                const range = new Range();
                range.setStart(node, at);
                range.setEnd(node, at + term.length);
                ranges.push(range);
                normal.add(range);
            }
        }
    }
    CSS.highlights.set('ft-match', normal);
    CSS.highlights.set('ft-current', active);
    return id => {
        for (const range of active) normal.add(range);
        active.clear();
        const current = matches.get(id) || [];
        for (const range of current) {
            normal.delete(range);
            active.add(range);
        }
        return current[0];
    };
}

export function mountSearch() {
    const chat = document.getElementById('chat');
    if (!chat) return () => {};
    const shell = chat.parentElement;
    const context = () => SillyTavern.getContext();
    const { eventSource, eventTypes } = context();
    let view = context().extensionSettings.fadetouched?.searchView === 'Index' ? 'Index' : 'Find';
    let hits = [];
    let selected;
    let timer;
    let revision = 0;
    let highlight;
    function clearHighlights() {
        observer.disconnect();
        highlight = undefined;
        CSS.highlights?.delete('ft-match');
        CSS.highlights?.delete('ft-current');
    }
    function invalidate(records) {
        for (const record of records) {
            if (record.attributeName === 'class') {
                // Moving the current-row outline doesn't change searchable text.
                const before = (record.oldValue || '').split(/\s+/);
                const changed = ['mes', 'mes_text', 'avn-hide-header'].some(name =>
                    before.includes(name) !== record.target.classList.contains(name));
                if (!changed) continue;
            }
            observer.disconnect();
            highlight = undefined;
            break;
        }
    }
    const observer = new MutationObserver(invalidate);
    function highlightMatch(id, term) {
        if (!term || !CSS.highlights) return;
        invalidate(observer.takeRecords());
        if (!highlight) {
            highlight = buildHighlights(chat, hits, term);
            observer.observe(chat, {
                childList: true, characterData: true, subtree: true,
                attributeFilter: ['mesid', 'hidden', 'class'], attributeOldValue: true,
            });
        }
        return highlight(id);
    }
    const panel = document.createElement('section');
    panel.className = 'ft-search';
    panel.setAttribute('aria-label', 'Search chat');
    panel.innerHTML = `
        <div class="ft-search-tools">
            <div role="group" aria-label="Search layout"></div>
            <input type="search" placeholder="Search this chat" aria-label="Search this chat" autocomplete="off">
            <select aria-label="Speaker"><option>Both</option><option>Character</option><option>Player</option></select>
            <small role="status"></small>
        </div>
        <div class="ft-search-list"></div>`;
    const tools = panel.firstElementChild;
    const list = panel.lastElementChild;
    const input = tools.querySelector('input');
    const filter = tools.querySelector('select');
    const counter = tools.querySelector('small').appendChild(document.createTextNode(''));
    function setCounter(value) {
        if (counter.data !== value) counter.data = value;
    }
    const load = button('Load match', () => select(selected, true));
    load.className = 'ft-search-load';
    const previous = button('Previous match', () => step(-1), 'chevron-up');
    const next = button('Next match', () => step(1), 'chevron-down');
    tools.append(load, previous, next, button('Close search', () => close(true), 'xmark'));
    for (const name of ['Find', 'Index']) {
        tools.firstElementChild.append(button(name, () => {
            if (view === name) return;
            view = name;
            const ctx = context();
            savePreferences(ctx, { searchView: name });
            layout();
            search();
        }));
    }

    function layout() {
        panel.dataset.view = view;
        for (const item of tools.firstElementChild.children) item.setAttribute('aria-pressed', item.textContent === view);
        const width = shell.clientWidth;
        const side = view === 'Index' && width >= 940;
        shell.classList.toggle('ft-search-side', side);
        if (side) shell.style.setProperty('--ft-search-width', Math.round(width * .28) + 'px');
        else shell.style.removeProperty('--ft-search-width');
    }
    const resize = new ResizeObserver(layout);
    function close(focus = false) {
        if (!panel.isConnected) return;
        revision++;
        clearTimeout(timer);
        resize.disconnect();
        panel.remove();
        shell.classList.remove('ft-search-side');
        shell.style.removeProperty('--ft-search-width');
        chat.querySelector('.ft-search-current')?.classList.remove('ft-search-current');
        clearHighlights();
        hits = [];
        selected = undefined;
        list.replaceChildren();
        input.value = '';
        filter.selectedIndex = 0;
        if (focus) document.querySelector('.avn-bar [data-action="search"]')?.focus({ preventScroll: true });
    }

    function open(event) {
        const field = event.target;
        if (!field.matches?.('dialog.avn-dialog[open] .avn-scroll > input[type="search"]') ||
            !field.parentElement.querySelector('.avn-results') || !Array.isArray(context().chat)) return;
        // Let Veilscript check for unsaved notebook edits before taking over its search.
        field.closest('dialog').close();
        if (!panel.isConnected) {
            const bar = shell.querySelector(':scope > .avn-bar');
            (bar || chat).before(panel);
            resize.observe(shell);
            layout();
            search();
        }
        input.focus({ preventScroll: true });
        input.select();
    }

    function step(by) {
        if (!hits.length) return;
        select(hits[(hits.indexOf(selected) + by + hits.length) % hits.length], true);
    }

    function search() {
        if (!panel.isConnected) return;
        clearHighlights();
        clearTimeout(timer);
        timer = undefined;
        const term = input.value.trim().toLowerCase();
        const { chat: messages, timestampToMoment } = context();
        const id = selected?.id;
        hits = [];
        const fragment = document.createDocumentFragment();
        for (let i = messages.length - 1; term && i >= 0; i--) {
            const msg = messages[i];
            if (!msg || (filter.selectedIndex && !!msg.is_user !== (filter.selectedIndex === 2))) continue;
            const text = prose(msg);
            const at = text.toLowerCase().indexOf(term);
            if (at < 0) continue;
            const hit = { id: i, msg };
            hits.push(hit);
            if (view !== 'Index') continue;
            const item = button('', () => select(hit, true));
            const label = document.createElement('strong');
            const date = msg.send_date && timestampToMoment?.(msg.send_date);
            label.textContent = [msg.name, '#' + i, msg.send_date && date?.isValid() ? date.format('LT') : ''].filter(Boolean).join(' · ');
            const mark = document.createElement('mark');
            mark.textContent = text.slice(at, at + term.length);
            const left = Math.max(0, at - 44);
            const right = at + term.length + 79;
            item.append(label, (left ? '…' : '') + text.slice(left, at), mark, text.slice(at + term.length, right) + (right < text.length ? '…' : ''));
            hit.item = item;
            fragment.append(item);
        }
        list.replaceChildren(fragment);
        select(hits.find(hit => hit.id === id) || hits[0], false);
    }

    async function select(hit, loadOlder) {
        const request = ++revision;
        const term = input.value.trim().toLowerCase();
        selected?.item?.setAttribute('aria-pressed', 'false');
        selected = hit;
        previous.disabled = next.disabled = !hits.length;
        load.hidden = true;
        const position = hit ? (hits.indexOf(hit) + 1) + ' / ' + hits.length : term ? 'No matches' : '';
        setCounter(position);
        chat.querySelector('.ft-search-current')?.classList.remove('ft-search-current');
        if (!hit) return;
        if (hit.item) {
            hit.item.setAttribute('aria-pressed', 'true');
            hit.item.scrollIntoView({ block: 'nearest' });
        }
        const locate = () => chat.querySelector('.mes[mesid="' + hit.id + '"]');
        const first = () => chat.querySelector(':scope > .mes[mesid]');
        const valid = () => request === revision && context().chat[hit.id] === hit.msg;
        while (loadOlder && valid() && !locate()) {
            const more = chat.querySelector('#show_more_messages');
            const before = first();
            if (!more || !before || Number(before.getAttribute('mesid')) <= hit.id) break;
            setCounter('Loading…');
            more.click();
            await new Promise(requestAnimationFrame);
            if (first() === before) break;
        }
        if (!valid()) return;
        const row = locate();
        if (!row) {
            load.hidden = false;
            if (loadOlder) setCounter('Not loaded');
        } else {
            setCounter(position);
            if (row.classList.contains('ft-folded')) row.querySelector('.ft-fold')?.click();
            row.classList.add('ft-search-current');
        }
        const match = highlightMatch(hit.id, term);
        if (!row) return;
        const viewport = chat.getBoundingClientRect();
        let bounds = row.getBoundingClientRect();
        if (bounds.height > viewport.height && match?.getClientRects().length) bounds = match.getBoundingClientRect();
        chat.scrollTop += bounds.top - viewport.top - Math.max(0, (viewport.height - bounds.height) / 2);
    }

    function refresh() {
        if (!panel.isConnected) return;
        clearTimeout(timer);
        timer = setTimeout(search, 100);
    }
    input.oninput = () => {
        revision++;
        clearHighlights();
        selected = undefined;
        refresh();
    };
    filter.onchange = search;
    panel.onkeydown = event => {
        if (event.key === 'Escape') close(true);
        else if (event.key === 'Enter' && event.target === input && !event.isComposing) {
            const pending = timer !== undefined;
            if (pending) search();
            if (!load.hidden) select(selected, true);
            else if (!pending) step(event.shiftKey ? -1 : 1);
        } else return;
        event.preventDefault();
        event.stopPropagation();
    };
    const changes = ['MESSAGE_UPDATED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED', 'MESSAGE_SENT', 'GENERATION_ENDED'].map(key => eventTypes[key]).filter(Boolean);
    const reset = () => close();
    if (eventTypes.CHAT_CHANGED) eventSource.on(eventTypes.CHAT_CHANGED, reset);
    for (const type of changes) eventSource.on(type, refresh);
    document.addEventListener('focusin', open);
    return () => {
        document.removeEventListener('focusin', open);
        if (eventTypes.CHAT_CHANGED) eventSource.removeListener(eventTypes.CHAT_CHANGED, reset);
        for (const type of changes) eventSource.removeListener(type, refresh);
        close();
    };
}
