import { appearancePanel } from './appearance.js';
import { savePreferences } from './preferences.js';
import { syncMessages, releaseMessages } from './messages.js';
import { addHeaders, releaseHeaders } from './headers.js';
import { closePicker, handlePicker } from './picker.js';
import { mountLorebook } from './lorebook.js';
import { mountSettings } from './settings.js';

const controls = [
    ['chat', 'Chat Message Opacity', 85, 100, '%', 'Raise this to show less wallpaper behind messages.'],
    ['panels', 'Side Panel Opacity', 80, 100, '%', 'Presets and Characters'],
    ['menus', 'Center Menu Opacity', 86, 100, '%', 'Connections, Settings, and other center menus'],
    ['popups', 'Popup Menu Opacity', 88, 100, '%', 'Veilscript popovers and chat tool menus'],
    ['blur', 'Glass Blur', 8, 24, 'px', 'Softens the background behind messages, panels, and menus.'],
    ['wallpaper', 'Wallpaper Blur', 2, 10, 'px', 'Softens the entire background, including the gaps between messages.'],
];

const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
sheet.href = new URL('./glass.css', import.meta.url).href;
const drawer = document.createElement('div');
drawer.className = 'extension_container';
drawer.innerHTML = `
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Fadetouched</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" id="ft-glass-settings">
            <label for="ft-message-layout">Message Layout</label>
            <select id="ft-message-layout" class="text_pole">
                <option>Haze</option>
                <option>Whisper</option>
                <option>Duet</option>
                <option>Nightfall</option>
                <option>Dusk</option>
            </select>
            <label for="ft-composer">Composer</label>
            <select id="ft-composer" class="text_pole">
                <option>Veil</option>
                <option>Echo</option>
                <option>Letter</option>
            </select>
            <button type="button" class="menu_button">Reset to Defaults</button>
        </div>
    </div>`;

const reset = drawer.querySelector('button');
reset.classList.add('ft-look-all');
const layout = drawer.querySelector('#ft-message-layout');
function applyLayout(value) {
    layout.value = value;
    if (layout.selectedIndex < 0) layout.selectedIndex = 0;
    if (document.body.dataset.ftLayout === layout.value) return;
    const chat = document.getElementById('chat');
    const atEnd = chat && chat.scrollHeight - chat.clientHeight - chat.scrollTop < 4;
    document.body.dataset.ftLayout = layout.value;
    if (atEnd) chat.scrollTop = chat.scrollHeight;
}

layout.onchange = () => {
    applyLayout(layout.value);
    save();
};

const composer = drawer.querySelector('#ft-composer');
const portrait = new Image();
portrait.alt = '';
portrait.className = 'ft-persona';
portrait.onerror = () => portrait.remove();
const writing = document.createElement('div');
writing.className = 'ft-writing';
const words = document.createElement('span');
const wordText = words.appendChild(document.createTextNode(''));
const expand = document.createElement('button');
expand.type = 'button';
expand.className = 'fa-solid fa-expand';
expand.title = 'Expand Draft';
expand.setAttribute('aria-label', expand.title);
expand.setAttribute('aria-pressed', 'false');
const draft = () => document.getElementById('send_textarea');

function countWords() {
    const count = draft()?.value.match(/\S+/gu)?.length ?? 0;
    const value = count + (count === 1 ? ' word' : ' words');
    if (wordText.data !== value) wordText.data = value;
}

for (const [title, icon, mark] of [['Bold', 'bold', '**'], ['Italic', 'italic', '*'], ['Quote', 'quote-right', '"']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.className = 'fa-solid fa-' + icon;
    button.onclick = () => {
        const field = draft();
        if (!field || field.disabled || field.readOnly) return;
        const { selectionStart: start, selectionEnd: end } = field;
        field.focus();
        field.setRangeText(mark + field.value.slice(start, end) + mark, start, end);
        field.setSelectionRange(start + mark.length, end + mark.length);
        field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    writing.append(button);
}
writing.append(words, expand);
expand.onclick = () => {
    const active = writing.classList.toggle('ft-expanded');
    expand.setAttribute('aria-pressed', String(active));
    draft()?.focus();
};

async function refreshPortrait() {
    if (document.body.dataset.ftComposer !== 'Echo') return;
    const { getThumbnailUrl } = SillyTavern.getContext();
    let src;
    if (getThumbnailUrl) {
        // Read the active persona even before the first user message.
        try {
            const { user_avatar } = await import('/script.js');
            if (user_avatar) src = getThumbnailUrl('persona', user_avatar);
        } catch (error) {
            console.warn('Fadetouched could not load the active persona', error);
        }
    }
    if (document.body.dataset.ftComposer !== 'Echo') return;
    src ||= document.querySelector('#chat .mes[is_user="true"]:not(:has(~ .mes[is_user="true"])) .avatar img')?.src;
    if (!src) return portrait.remove();
    portrait.src = src;
    document.getElementById('send_form')?.append(portrait);
}

let letterField;
function applyComposer(value) {
    const field = draft();
    const keepLetter = value === 'Letter' && document.body.dataset.ftComposer === 'Letter';
    if (keepLetter && field && field === letterField && writing.parentElement === field.parentElement) {
        countWords();
        return;
    }
    const chat = document.getElementById('chat');
    const atEnd = chat && chat.scrollHeight - chat.clientHeight - chat.scrollTop < 4;
    letterField?.removeEventListener('input', countWords);
    letterField = undefined;
    writing.remove();
    portrait.remove();
    if (!keepLetter) {
        writing.classList.remove('ft-expanded');
        expand.setAttribute('aria-pressed', 'false');
    }
    if (!value) {
        delete document.body.dataset.ftComposer;
        return;
    }
    composer.value = value;
    if (composer.selectedIndex < 0) composer.selectedIndex = 0;
    document.body.dataset.ftComposer = composer.value;
    if (composer.value === 'Letter' && field) {
        letterField = field;
        field.before(writing);
        field.addEventListener('input', countWords);
        countWords();
    }
    if (composer.value === 'Echo') refreshPortrait();
    if (atEnd) chat.scrollTop = chat.scrollHeight;
}

composer.onchange = () => {
    applyComposer(composer.value);
    save();
};
const { eventSource, eventTypes } = SillyTavern.getContext();
for (const type of [eventTypes.PERSONA_CHANGED, eventTypes.CHAT_CHANGED, eventTypes.APP_READY]) {
    if (type) eventSource.on(type, refreshPortrait);
}

const fields = new Map();
function apply(key, value) {
    const { input, output, unit, number } = fields.get(key);
    if (number) number.value = value;
    input.value = value;
    output.value = value + unit;
    input.setAttribute('aria-valuetext', value + unit);
    document.body.style.setProperty('--ft-' + key, key === 'wallpaper' ? String(value) : value + unit);
}

function save() {
    const context = SillyTavern.getContext();
    const glass = Object.fromEntries(
        Array.from(fields, ([key, { input }]) => [key, input.valueAsNumber]),
    );
    glass.layout = layout.value;
    glass.composer = composer.value;
    savePreferences(context, { glass: { ...context.extensionSettings.fadetouched?.glass, ...glass } });
    refreshPanel();
}

for (const [key, title, , max, unit, hint] of controls) {
    const label = document.createElement('label');
    label.htmlFor = 'ft-glass-' + key;
    label.innerHTML = `${title}<output for="${label.htmlFor}"></output>
        <input id="${label.htmlFor}" aria-label="${title}" aria-describedby="${label.htmlFor}-hint" type="range" min="0" max="${max}" step="1">
        <small id="${label.htmlFor}-hint">${hint}</small>`;
    const input = label.querySelector('input');
    fields.set(key, { input, output: label.querySelector('output'), unit });
    input.addEventListener('input', () => {
        apply(key, input.valueAsNumber);
        save();
    });
    reset.before(label);
}

reset.onclick = () => {
    applyLayout('Haze');
    applyComposer('Veil');
    for (const [key, , initial] of controls) apply(key, initial);
    save();
};

const root = drawer.querySelector('#ft-glass-settings');
const refreshPanel = appearancePanel(root, layout, composer, fields, () => {
    applyLayout('Haze');
    applyComposer('Veil');
    save();
}, () => {
    for (const [key, , initial] of controls) apply(key, initial);
    save();
});
root.append(reset);
reset.textContent = 'Reset Layout and Glass';

let releaseSettings;
let releaseLorebook;
export function syncGlass(enabled) {
    const body = document.body;
    const chat = document.getElementById('chat');
    body.classList.toggle('ft-glass', enabled);
    if (HTMLElement.prototype.showPopover) {
        for (const type of ['pointerdown', 'keydown']) {
            if (enabled) document.addEventListener(type, handlePicker, true);
            else document.removeEventListener(type, handlePicker, true);
        }
    }
    if (!enabled) {
        releaseSettings?.();
        releaseSettings = undefined;
        releaseLorebook?.();
        releaseLorebook = undefined;
        applyComposer(null);
        delete body.dataset.ftLayout;
        releaseMessages(chat);
        closePicker();
        releaseHeaders();
        sheet.remove();
        drawer.remove();
        for (const [key] of controls) body.style.removeProperty('--ft-' + key);
        return;
    }

    if (!sheet.isConnected) document.head.append(sheet);
    addHeaders();
    releaseLorebook ??= mountLorebook();
    releaseSettings ??= mountSettings();
    if (!drawer.isConnected) document.getElementById('extensions_settings')?.append(drawer);
    const saved = SillyTavern.getContext().extensionSettings.fadetouched?.glass;
    applyLayout(typeof saved?.layout === 'string' ? saved.layout : 'Haze');
    applyComposer(saved?.composer || 'Veil');
    syncMessages(chat);
    for (const [key, , initial, max] of controls) {
        const value = saved?.[key];
        apply(key, Number.isInteger(value) && value >= 0 && value <= max ? value : initial);
    }
    refreshPanel();
}
