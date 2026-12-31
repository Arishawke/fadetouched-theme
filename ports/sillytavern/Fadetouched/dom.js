export function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className !== undefined) node.className = className;
    node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
}

export function add(parent, tag, className, text) {
    const node = element(tag, className, text);
    parent.append(node);
    return node;
}

export function button(label, run, icon) {
    const node = element('button');
    if (icon) {
        node.append(element('i', 'fa-solid fa-' + icon));
        node.title = label;
        node.setAttribute('aria-label', label);
    } else node.textContent = label;
    node.onclick = run;
    return node;
}

export function buttonGroup(label, className) {
    const group = element('div', className);
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    return group;
}
