import { syncGlass } from './glass.js';
import { mountBackgrounds } from './backgrounds.js';
import { mountPresets } from './presets.js';
import { mountWelcome, mountHints } from './welcome.js';
import { mountHistory } from './history.js';
import { mountEditor } from './editor.js';
import { mountSearch } from './search.js';
import { mountQuill } from './quill.js';
import { mountFormatting } from './formatting.js';
import { mountConnections } from './connections.js';
import { mountCharacterEditor, mountCharacterViews } from './characters.js';
import { mountExtensions } from './extensions.js';
import { mountPersonas } from './personas.js';

const { eventSource, eventTypes } = SillyTavern.getContext();

let releaseExtensions;
let releasePersonas;
let releaseCharacters;
let releaseEditor;
let releaseConnections;
let releaseFormatting;
let releaseBackgrounds;
let releasePresets;
let releaseWelcome;
let releaseHints;
let releaseHistory;
let releaseMessageEditor;
let releaseSearch;
let releaseQuill;

function syncTheme() {
    const marker = getComputedStyle(document.body).getPropertyValue('--ft-standalone-glass');
    const enabled = marker.trim() === '1';
    syncGlass(enabled);
    if (enabled) {
        releaseExtensions ??= mountExtensions();
        releasePersonas ??= mountPersonas();
        releaseCharacters ??= mountCharacterViews();
        releaseEditor ??= mountCharacterEditor();
        releaseConnections ??= mountConnections();
        releaseFormatting ??= mountFormatting();
        releaseBackgrounds ??= mountBackgrounds();
        releasePresets ??= mountPresets();
        releaseWelcome ??= mountWelcome();
        releaseHints ??= mountHints();
        releaseHistory ??= mountHistory();
        releaseMessageEditor ??= mountEditor(document.getElementById('chat'));
        releaseSearch ??= mountSearch();
        releaseQuill ??= mountQuill();
        SillyTavern.getContext().Popup?.util?.popups?.forEach(stylePopup);
    } else {
        document.querySelectorAll('dialog[data-ft-popup]').forEach(dlg => delete dlg.dataset.ftPopup);
        releaseMessageEditor?.();
        releaseMessageEditor = undefined;
        releaseSearch?.();
        releaseSearch = undefined;
        releaseQuill?.();
        releaseQuill = undefined;
        releaseHistory?.();
        releaseHistory = undefined;
        releaseWelcome?.();
        releaseWelcome = undefined;
        releaseHints?.();
        releaseHints = undefined;
        releasePresets?.();
        releasePresets = undefined;
        releaseBackgrounds?.();
        releaseBackgrounds = undefined;
        releaseFormatting?.();
        releaseFormatting = undefined;
        releaseConnections?.();
        releaseConnections = undefined;
        releaseEditor?.();
        releaseEditor = undefined;
        releaseCharacters?.();
        releaseCharacters = undefined;
        releasePersonas?.();
        releasePersonas = undefined;
        releaseExtensions?.();
        releaseExtensions = undefined;
    }
}

syncTheme();
eventSource.on(eventTypes.APP_READY, syncTheme);
eventSource.on(eventTypes.THEME_UPDATED, syncTheme);
if (eventTypes.POPUP_OPENED) eventSource.on(eventTypes.POPUP_OPENED, stylePopup);

function stylePopup(popup) {
    const { POPUP_TYPE } = SillyTavern.getContext();
    const { dlg, content, type } = popup;
    if (!POPUP_TYPE || !dlg || !content || !document.body.classList.contains('ft-glass')) return;
    if (![POPUP_TYPE.TEXT, POPUP_TYPE.INPUT, POPUP_TYPE.CONFIRM].includes(type)) return;
    if (dlg.matches('.transparent_dialogue_popup, .large_dialogue_popup, .swipe_picker_popup')
        || content.querySelector('.img_enlarged_container, #qr--modalEditor')) return;

    const simple = type === POPUP_TYPE.CONFIRM
        && !dlg.matches('.wide_dialogue_popup, .wider_dialogue_popup, .left_aligned_dialogue_popup')
        && !dlg.querySelector('.popup-inputs > *, .popup-button-custom')
        && !content.querySelector('input, textarea, select, button, [contenteditable], table, pre, img, .menu_button')
        && content.textContent.trim().length <= 320;
    dlg.dataset.ftPopup = simple ? 'Letter' : 'Glass';
}
