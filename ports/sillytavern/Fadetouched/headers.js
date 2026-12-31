// Reuse title rows so native tools and translated headings stay in place.
const menuRows = {
    'left-nav-panel': { title: 'Presets' },
    'right-nav-panel': { title: 'Characters' },
    rm_api_block: { title: 'Connections' },
    WorldInfo: { selector: ':scope > div:has(> #WI_panel_pin_div)' },
    AdvancedFormatting: { selector: ':scope > div:has(> h3)' },
    'user-settings-block': { selector: '[name="userSettingsRowOne"]' },
    Backgrounds: { selector: '.bg-header-row-1' },
    rm_extensions_block: { selector: '.extensions_block > div:has(> h3)' },
    PersonaManagement: { selector: ':scope > div > div:has(> div > h3)' },
};
const restoreHeaders = [];

function moveControl(control, header) {
    const marker = document.createComment('Fadetouched');
    control.before(marker);
    header.append(control);
    restoreHeaders.push(() => marker.replaceWith(control));
}

function keepOpenOnUnpin(pin, panel, toggle) {
    const holder = pin.parentElement;
    let wasOpen = false;
    function beforeClick(event) {
        wasOpen = event.target === pin && !pin.checked && panel.classList.contains('openDrawer');
    }
    function afterClick() {
        // Native click saves the pin, then closes the drawer if another is open.
        if (wasOpen && !pin.checked && panel.classList.replace('closedDrawer', 'openDrawer')) {
            toggle.querySelector('.drawer-icon')?.classList.replace('closedIcon', 'openIcon');
        }
    }
    holder.addEventListener('click', beforeClick, true);
    holder.addEventListener('click', afterClick);
    restoreHeaders.push(() => {
        holder.removeEventListener('click', beforeClick, true);
        holder.removeEventListener('click', afterClick);
    });
}

export function addHeaders() {
    for (const [id, { title, selector }] of Object.entries(menuRows)) {
        const panel = document.getElementById(id);
        const toggle = panel?.closest('.drawer')?.querySelector(':scope > .drawer-toggle');
        if (!toggle || panel.querySelector('.ft-menu-header')) continue;
        const header = title ? document.createElement('div') : panel.querySelector(selector);
        if (!header) continue;
        if (title) {
            const heading = document.createElement('h3');
            heading.textContent = title;
            header.append(heading);
            panel.prepend(header);
        }
        header.classList.add('ft-menu-header');
        const help = panel.querySelector(':scope > a.topRightInset');
        if (help) moveControl(help, header);

        const pin = panel.querySelector('input[id$="_panel_pin"]');
        if (pin) {
            const holder = pin.parentElement;
            moveControl(holder, header);
            holder.classList.add('ft-menu-pin');
            const label = pin.getAttribute('aria-label');
            if (!label) pin.setAttribute('aria-label', 'Pin panel');
            keepOpenOnUnpin(pin, panel, toggle);
            holder.insertAdjacentHTML('beforeend', '<svg aria-hidden="true" viewBox="0 0 24 24"><path transform="rotate(36 12 12)" d="M7 3h10l-1.5 1.5v6Q19 12 19 15H5q0-3 3.5-4.5v-6ZM12 15v7"/></svg>');
            const glyph = holder.lastElementChild;
            restoreHeaders.push(() => {
                glyph.remove();
                holder.classList.remove('ft-menu-pin');
                if (!label) pin.removeAttribute('aria-label');
            });
        }

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'ft-menu-close';
        close.title = 'Close panel';
        close.setAttribute('aria-label', 'Close panel');
        close.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M5 19 19 5"/></svg>';
        close.onclick = () => {
            toggle.click();
            (toggle.querySelector('.drawer-icon') ?? toggle).focus({ preventScroll: true });
        };
        header.append(close);
        restoreHeaders.push(() => {
            close.remove();
            header.classList.remove('ft-menu-header');
            if (title) header.remove();
        });
    }
}

export function releaseHeaders() {
    for (const restore of restoreHeaders.splice(0)) restore();
}
