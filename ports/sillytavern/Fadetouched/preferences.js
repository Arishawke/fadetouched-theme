export function savePreferences(context, changes) {
    const settings = context.extensionSettings.fadetouched ??= {};
    Object.assign(settings, changes);
    context.saveSettingsDebounced();
}
