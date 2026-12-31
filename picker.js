// Keep the original select as the source of options and the target of SillyTavern's handlers.
let picker;

export function closePicker(restoreFocus = false) {
    if (!picker) return;
    const { list, field, events, attributes } = picker;
    picker = null;
    events.abort();
    list.remove();
    for (const [name, value] of attributes) {
        if (value === null) field.removeAttribute(name);
        else field.setAttribute(name, value);
    }
    if (restoreFocus) field.focus({ preventScroll: true });
}

function openPicker(field) {
    const list = document.createElement('div');
    list.id = 'ft-picker';
    list.className = 'ft-picker';
    list.popover = 'manual';
    list.setAttribute('role', 'listbox');
    const labelledBy = field.getAttribute('aria-labelledby');
    if (labelledBy) list.setAttribute('aria-labelledby', labelledBy);
    else {
        const label = field.labels?.[0]?.cloneNode(true);
        label?.querySelectorAll('select').forEach(select => select.remove());
        const name = field.getAttribute('aria-label') || label?.textContent.trim() || field.title
            || field.selectedOptions[0]?.label || 'Options';
        list.setAttribute('aria-label', name);
    }
    let choices = [];
    let current = 0;
    let group;
    const groupedItems = new Map();
    let heading;
    for (const option of field.options) {
        const parent = option.closest('optgroup');
        if (option.hidden || getComputedStyle(option).display === 'none'
            || (parent && (parent.hidden || getComputedStyle(parent).display === 'none'))) continue;
        if (group !== parent && parent?.label) {
            heading = document.createElement('div');
            heading.className = 'ft-picker-group';
            heading.textContent = parent.label;
            list.append(heading);
        }
        group = parent;
        const item = document.createElement('div');
        if (parent?.label) groupedItems.set(item, heading);
        item.setAttribute('role', 'option');
        item.textContent = option.label;
        if (parent?.label) item.setAttribute('aria-label', parent.label + ', ' + option.label);
        if (option.title) item.title = option.title;
        list.append(item);
        if (option.matches(':disabled')) {
            item.setAttribute('aria-disabled', 'true');
            continue;
        }
        item.tabIndex = -1;
        item.setAttribute('aria-selected', String(option.selected));
        if (option.selected) current = choices.length;
        choices.push(item);
        item.onclick = () => {
            closePicker(true);
            if (option.closest('select') !== field || option.matches(':disabled') || field.matches(':disabled') || option.selected) return;
            field.selectedIndex = option.index;
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
        };
    }
    if (!list.childElementCount) return;

    let search;
    let results = list;
    if (choices.length >= 10) {
        results = document.createElement('div');
        results.id = 'ft-picker-results';
        results.setAttribute('role', 'listbox');
        list.removeAttribute('role');
        for (const attr of ['aria-label', 'aria-labelledby']) {
            if (list.hasAttribute(attr)) results.setAttribute(attr, list.getAttribute(attr));
            list.removeAttribute(attr);
        }
        results.append(...list.children);
        search = document.createElement('input');
        search.type = 'search';
        search.placeholder = 'Search...';
        search.setAttribute('aria-label', 'Search options');
        search.setAttribute('role', 'combobox');
        search.setAttribute('aria-controls', results.id);
        search.setAttribute('aria-expanded', 'true');
        const empty = document.createElement('div');
        empty.setAttribute('role', 'status');
        empty.hidden = true;
        empty.textContent = 'No matches';
        list.append(search, results, empty);
        const all = [...results.children];
        const enabled = choices;
        enabled.forEach((item, i) => item.id = 'ft-choice-' + i);
        search.oninput = () => {
            const term = search.value.trim().toLocaleLowerCase();
            for (const item of all) {
                if (item.classList.contains('ft-picker-group')) {
                    item.hidden = true;
                    continue;
                }
                item.hidden = !item.textContent.toLocaleLowerCase().includes(term);
                if (!item.hidden && groupedItems.has(item)) groupedItems.get(item).hidden = false;
            }
            choices = enabled.filter(item => !item.hidden);
            empty.hidden = all.some(item => !item.hidden);
            current = 0;
            results.scrollTop = 0;
            highlight();
        };
    }

    const events = new AbortController();
    const { signal } = events;
    const attributes = ['aria-controls', 'aria-expanded'].map(name => [name, field.getAttribute(name)]);
    picker = { field, list, events, attributes };
    field.setAttribute('aria-controls', list.id);
    field.setAttribute('aria-expanded', 'true');
    // Keep pointer events inside the drawer so SillyTavern doesn't dismiss it.
    const container = field.closest('dialog, [popover], .drawer-content, .popper-modal') ?? document.body;
    container.append(list);
    if (container.matches('dialog')) container.addEventListener('close', () => closePicker(), { signal });
    list.showPopover();
    const rect = field.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    list.style.minWidth = Math.min(Math.max(rect.width, search ? 270 : 0), innerWidth - 16) + 'px';
    list.style.maxHeight = Math.max(above, below) + 'px';
    list.style.left = Math.max(8, Math.min(rect.left, innerWidth - list.offsetWidth - 8)) + 'px';
    list.style.top = (list.offsetHeight > below && above > below
        ? rect.top - list.offsetHeight - 4 : rect.bottom + 4) + 'px';

    function highlight() {
        if (search) {
            search.focus({ preventScroll: true });
            results.querySelector('.ft-active')?.classList.remove('ft-active');
            search.removeAttribute('aria-activedescendant');
            if (!choices.length) return;
            choices[current].classList.add('ft-active');
            search.setAttribute('aria-activedescendant', choices[current].id);
            choices[current].scrollIntoView({ block: 'nearest' });
            return;
        }
        if (!choices.length) {
            list.tabIndex = -1;
            list.focus({ preventScroll: true });
            return;
        }
        const item = choices[current];
        item.focus({ preventScroll: true });
        if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
        if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
        }
    }
    highlight();
    let query = '';
    let lastKey = 0;
    list.onkeydown = event => {
        const { key } = event;
        if (event.ctrlKey || event.metaKey) return;
        event.stopPropagation();
        if (key === 'Tab') return closePicker(true);
        if (event.isComposing || (search && !['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(key))) return;
        event.preventDefault();
        if (key === 'Escape') return closePicker(true);
        if (!choices.length) return;
        if (key === 'Enter' || key === ' ') return choices[current].click();
        if (key === 'Home') current = 0;
        else if (key === 'End') current = choices.length - 1;
        else if (key === 'ArrowUp') current = Math.max(current - 1, 0);
        else if (key === 'ArrowDown') current = Math.min(current + 1, choices.length - 1);
        else if (key.length === 1) {
            query = (event.timeStamp - lastKey < 700 ? query : '') + key.toLowerCase();
            lastKey = event.timeStamp;
            const index = choices.findIndex(item => item.textContent.toLowerCase().startsWith(query));
            if (index !== -1) current = index;
        }
        highlight();
    };
    list.onmousedown = event => { if (event.target !== search) event.preventDefault(); };
    window.addEventListener('resize', () => closePicker(), { signal });
    document.addEventListener('scroll', event => {
        if (event.target === list) return;
        const position = field.getBoundingClientRect();
        if (position.top !== rect.top || position.left !== rect.left) closePicker();
    }, { capture: true, signal });
    document.addEventListener('focusin', event => {
        if (!list.contains(event.target)) closePicker();
    }, { signal });
}

export function handlePicker(event) {
    const field = event.target;
    if (picker && picker.list.contains(field)) return;
    const same = picker?.field === field;
    if (picker && event.type === 'pointerdown') closePicker(same);
    if (!(field instanceof HTMLSelectElement)
        || field.matches(':disabled, .select2-hidden-accessible, #world_editor_select, #world_info')
        || field.multiple || field.size > 1
        || !matchMedia('(min-width: 1001px), (pointer: fine)').matches) return;
    if (event.type === 'keydown') {
        if (event.ctrlKey || event.metaKey || !['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(event.key)) return;
        event.stopPropagation();
    } else if (event.button !== 0) return;
    event.preventDefault();
    if (!same) openPicker(field);
}
