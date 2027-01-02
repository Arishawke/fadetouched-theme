export function savePreferences(context, changes) {
    const settings = context.extensionSettings.fadetouched ??= {};
    Object.assign(settings, changes);
    if (Object.keys(changes).some(key => key.endsWith('View'))) document.dispatchEvent(new Event('ft-view-change'));
    context.saveSettingsDebounced();
}
