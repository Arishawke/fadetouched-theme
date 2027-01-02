import { savePreferences } from './preferences.js';
import { button, buttonGroup } from './dom.js';

export function mountConnections() {
    const panel = document.getElementById('rm_api_block');
    const header = panel?.querySelector('.ft-menu-header');
    const byId = id => panel.querySelector('#' + id);
    const main = header && byId('main_api');
    const source = header && byId('chat_completion_source');
    const column = main?.closest('#main-API-selector-block')?.parentElement;
    if (!column || !source) return;

    const context = SillyTavern.getContext();
    let layout = context.extensionSettings.fadetouched?.connectionView === 'Index' ? 'Index' : 'Fold';
    let active = 'Model';
    const expanded = new Set(['Model']);
    const groups = new Map();
    const choices = buttonGroup('Connections Layout', 'ft-api-options');
    header.querySelector('.ft-menu-close')?.before(choices);
    if (!choices.isConnected) header.append(choices);
    const rail = document.createElement('div');
    rail.className = 'ft-api-nav';
    column.prepend(rail);
    const browser = document.createElement('div');
    browser.className = 'ft-api-models';
    browser.innerHTML = '<input type="search" class="text_pole" aria-label="Filter Models" placeholder="Filter models by name or provider"><div></div>';
    const [search, results] = browser.children;
    let model;
    for (const name of ['Fold', 'Index']) {
        choices.append(button(name, () => {
            if (name === layout) return;
            layout = name;
            savePreferences(context, { connectionView: layout });
            render();
        }));
    }

    function listModels() {
        results.replaceChildren();
        if (!model || layout !== 'Index' || active !== 'Model') return;
        const query = search.value.trim().toLowerCase();
        for (const option of model.options) {
            if (!option.value || option.hidden || option.matches(':disabled') || !option.label.toLowerCase().includes(query)) continue;
            const item = button(option.label, () => {
                if (model.disabled || option.matches(':disabled') || !model.contains(option)) return;
                model.selectedIndex = option.index;
                model.dispatchEvent(new Event('change', { bubbles: true }));
                search.focus();
            });
            item.disabled = model.disabled;
            item.setAttribute('aria-pressed', String(option.selected));
            results.append(item);
        }
        if (!results.childElementCount) results.textContent = query ? 'No matching models.' : 'Connect to load models.';
    }
    search.oninput = listModels;

    function group(name, nodes, summary) {
        const fields = nodes.filter(Boolean);
        if (!fields.length) return;
        const tab = button(name, () => {
            active = name;
            render();
        });
        rail.append(tab);
        const fold = button(name, () => {
            if (expanded.has(name)) expanded.delete(name);
            else expanded.add(name);
            render();
        });
        fold.className = 'ft-api-fold';
        fields[0].before(fold);
        for (const control of [tab, fold]) control.append(document.createElement('small'));
        groups.set(name, { fields, tab, fold, summary });
    }
    function render() {
        panel.dataset.ftConnections = layout;
        for (const choice of choices.children) choice.setAttribute('aria-pressed', String(choice.textContent === layout));
        for (const [name, { fields, tab, fold, summary }] of groups) {
            const show = layout === 'Index' ? active === name : expanded.has(name);
            tab.setAttribute('aria-pressed', String(active === name));
            fold.setAttribute('aria-expanded', String(show));
            fold.lastElementChild.textContent = tab.lastElementChild.textContent = summary();
            for (const field of fields) field.classList.toggle('ft-api-concealed', !show);
        }
        listModels();
    }

    const observer = new MutationObserver(render);
    function clear() {
        observer.disconnect();
        browser.remove();
        for (const { fields, tab, fold } of groups.values()) {
            tab.remove();
            fold.remove();
            for (const field of fields) field.classList.remove('ft-api-concealed');
        }
        groups.clear();
    }
    const selected = field => field?.selectedOptions[0]?.label || '';
    function rebuild() {
        clear();
        if (!panel.classList.contains('openDrawer')) return;
        const chat = main.value === 'openai';
        const type = chat ? source : main.value === 'textgenerationwebui' ? byId('textgen_type') : null;
        const router = type?.value === 'openrouter';
        const form = chat ? byId('openai_api') : type?.closest('form');
        const provider = form && [...form.children].find(node =>
            (chat ? node.dataset.source : node.dataset.tgType) === type.value);
        // Keep native form boundaries, Select2 widgets, and provider-specific controls intact.
        const connection = [byId('title_api'), main.closest('#main-API-selector-block')];
        const routing = [];
        model = provider?.querySelector('select[id^="model_"][id$="_select"], #openrouter_model');
        const modelBlock = model && [...provider.children].find(node => node.contains(model));
        const modelFields = [];
        if (type && form) {
            if (chat) {
                connection.push(source.previousElementSibling, source);
                for (const node of form.children) {
                    if (node === provider) break;
                    if (node.dataset.source?.includes(',') || node.id === 'ReverseProxyWarningMessage') connection.push(node);
                }
            } else connection.push(type.parentElement);
            if (provider && modelBlock) {
                const children = [...provider.children];
                let start = children.indexOf(modelBlock);
                if (modelBlock === model && children[start - 1]?.matches('h4')) start--;
                connection.push(...children.slice(0, start));
                const split = router ? children.findIndex(node => node.querySelector('.openrouter_providers')) : -1;
                modelFields.push(...children.slice(start, split < 0 ? undefined : split));
                if (split >= 0) routing.push(...children.slice(split));
                search.value = '';
                const widget = modelBlock.nextElementSibling;
                if (modelBlock === model && widget?.matches('.select2-container')) widget.after(browser);
                else modelBlock.after(browser);
                observer.observe(model, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
            } else if (provider) connection.push(provider);
        }
        const sorting = byId('model_sorting_form');
        if (chat && sorting?.dataset.source?.split(',').includes(type.value)) routing.push(sorting);
        const processing = byId('prompt_post_processing_form');
        group('Connection', connection, () => selected(type) || selected(main));
        group('Model', modelFields, () => selected(model));
        group('Routing', routing, () => {
            const providers = byId(chat ? 'openrouter_providers_chat' : 'openrouter_providers_text');
            return router ? [...providers?.selectedOptions || []].map(o => o.label).join(', ') || 'All Providers' : 'Model Sorting';
        });
        if (chat && processing) group('Processing', [processing], () => selected(byId('custom_prompt_post_processing')));
        if (!groups.has(active)) active = model ? 'Model' : 'Connection';
        if (!model) expanded.add('Connection');
        render();
    }

    function change(event) {
        if (!panel.classList.contains('openDrawer')) return;
        if (event.target.matches('#main_api, #chat_completion_source, #textgen_type')) rebuild();
        else if (event.target.matches('select')) render();
    }
    // Profile changes can trigger jQuery events without dispatching a DOM change.
    const jq = window.jQuery?.(panel);
    if (jq) jq.on('change.ftConnections', change);
    else panel.addEventListener('change', change);
    const opening = new MutationObserver(rebuild);
    opening.observe(panel, { attributes: true, attributeFilter: ['class'] });
    rebuild();
    return () => {
        opening.disconnect();
        jq?.off('change.ftConnections', change);
        panel.removeEventListener('change', change);
        clear();
        choices.remove();
        rail.remove();
        delete panel.dataset.ftConnections;
    };
}
