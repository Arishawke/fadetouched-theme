import { savePreferences } from './preferences.js';
import { element, buttonGroup } from './dom.js';

function describe(wrapper) {
    const read = selector => wrapper.querySelector(selector)?.textContent.trim() || '';
    const date = read('.chat_messages_date');
    const stamp = window.moment?.(date, 'lll', true);
    const count = parseInt(read('.chat_messages_num'), 10);
    return {
        wrapper, date, count,
        title: read('.select_chat_block_filename'),
        current: !!wrapper.querySelector('.select_chat_block[highlight]'),
        day: stamp?.isValid() ? stamp.format('LL') : date.replace(/\s+\d{1,2}:\d\d(?:\s*[ap]m)?$/i, ''),
    };
}

export function mountHistory() {
    const popup = document.querySelector('#select_chat_popup');
    const list = popup?.querySelector('#select_chat_div');
    if (!list) return () => {};

    const context = SillyTavern.getContext();
    let view = context.extensionSettings.fadetouched?.historyView === 'Timeline' ? 'Timeline' : 'Desk';
    const toolbar = element('div', 'ft-history-tools');
    const nav = buttonGroup('Chat History Layout');
    const sort = element('select');
    sort.setAttribute('aria-label', 'Sort Chats');
    for (const label of ['Recent', 'Oldest', 'A to Z', 'Most messages']) sort.add(new Option(label === 'Most messages' ? 'Most Messages' : label, label));
    const total = element('small');
    total.setAttribute('aria-live', 'polite');
    const index = element('div', 'ft-history-index');
    const empty = element('p', 'ft-history-empty', 'No chats found');
    toolbar.append(nav, total, sort);
    list.before(toolbar, index, empty);

    for (const name of ['Desk', 'Timeline']) {
        const button = element('button', '', name);
        button.onclick = () => {
            if (name === view) return;
            view = name;
            savePreferences(context, { historyView: view });
            render();
        };
        nav.append(button);
    }

    let selected;
    function select(row) {
        selected?.wrapper.classList.remove('ft-history-selected');
        selected?.button.setAttribute('aria-pressed', 'false');
        selected = row;
        if (!row) return;
        row.wrapper.classList.add('ft-history-selected');
        row.button.setAttribute('aria-pressed', 'true');
        list.scrollTop = 0;
    }

    function render() {
        const rows = Array.from(list.querySelectorAll(':scope > .select_chat_block_wrapper'), describe);
        if (sort.value === 'Oldest') rows.reverse();
        if (sort.value === 'A to Z') rows.sort((a, b) => a.title.localeCompare(b.title));
        if (sort.value === 'Most messages') rows.sort((a, b) => b.count - a.count);
        popup.dataset.ftHistory = view;
        for (const button of nav.children) button.setAttribute('aria-pressed', button.textContent === view);
        total.textContent = rows.length + (rows.length === 1 ? ' chat' : ' chats');
        empty.hidden = rows.length !== 0;
        index.replaceChildren();
        rows.forEach((row, i) => {
            const { wrapper, title, date, count, current, day } = row;
            wrapper.style.setProperty('--ft-history-order', i);
            delete wrapper.dataset.ftDay;
            if (sort.selectedIndex < 2 && day && day !== rows[i - 1]?.day) wrapper.dataset.ftDay = day;
            const button = element('button');
            row.button = button;
            button.setAttribute('aria-pressed', 'false');
            button.title = title;
            button.append(element('strong', '', title), element('small', '', [date, Number.isFinite(count) ? count + (count === 1 ? ' message' : ' messages') : '', current ? 'Current' : ''].filter(Boolean).join(' · ')));
            button.onclick = () => select(row);
            index.append(button);
            const block = wrapper.querySelector('.select_chat_block');
            if (block && !block.querySelector('.ft-history-open')) {
                const open = element('button', 'ft-history-open', current ? 'Return to Chat' : 'Open Chat');
                open.onclick = event => {
                    event.stopPropagation();
                    block.click();
                };
                block.append(open);
            }
        });
        select(rows.find(row => row.wrapper === selected?.wrapper) || rows.find(row => row.current) || rows[0]);
        if (view === 'Desk' && selected) index.scrollTop = selected.button.offsetTop;
    }

    sort.onchange = render;
    const observer = new MutationObserver(render);
    observer.observe(list, { childList: true });
    render();
    return () => {
        observer.disconnect();
        delete popup.dataset.ftHistory;
        toolbar.remove();
        index.remove();
        empty.remove();
        for (const wrapper of list.querySelectorAll('.select_chat_block_wrapper')) {
            wrapper.style.removeProperty('--ft-history-order');
            wrapper.classList.remove('ft-history-selected');
            delete wrapper.dataset.ftDay;
            wrapper.querySelector('.ft-history-open')?.remove();
        }
    };
}
