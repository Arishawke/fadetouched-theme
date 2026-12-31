// Follow SillyTavern's generation lifecycle without changing the reply or its controls.
export function mountQuill() {
    const chat = document.getElementById('chat');
    if (!chat) return () => {};
    const { eventSource, eventTypes } = SillyTavern.getContext();
    const line = document.createElement('div');
    line.className = 'ft-quill';
    const label = document.createElement('span');
    label.setAttribute('role', 'status');
    const clock = document.createElement('small');
    const elapsed = clock.appendChild(document.createTextNode(''));
    const feather = document.createElement('i');
    feather.className = 'fa-solid fa-feather-pointed';
    feather.setAttribute('aria-hidden', 'true');
    line.append(feather, label, clock);

    let timer, started, target;
    let skip = false;
    function clearRow() {
        if (target) delete target.dataset.ftQuill;
        target = null;
    }
    function finish() {
        clearInterval(timer);
        timer = undefined;
        clearRow();
        line.remove();
        document.body.classList.remove('ft-quill-active');
    }
    function update() {
        const stream = SillyTavern.getContext().streamingProcessor;
        if (stream?.type === 'impersonate' || stream?.isStopped) return finish();
        // A previous reply may still be the last message while the request is pending.
        const row = stream?.messageDom;
        const header = row && row.parentElement === chat && !row.matches('.displayNone, .ft-folded, [hidden]')
            ? row.querySelector(':scope > .mes_block > .ch_name') : null;
        if (target && (!header || target !== row)) clearRow();
        if (header) {
            target = row;
            if (line.previousElementSibling !== header) header.after(line);
        } else if (line.previousElementSibling !== chat) {
            chat.after(line);
        }

        const thinking = target?.querySelector('.mes_reasoning_details[data-state="thinking"]');
        const threadVisible = thinking && thinking.getClientRects().length > 0;
        if (line.hidden !== Boolean(threadVisible)) line.hidden = Boolean(threadVisible);
        const writing = target && stream.result && !thinking;
        const state = writing ? 'Writing' : 'Waiting';
        if (target) {
            const placeholder = !writing && stream.type !== 'continue' && target.querySelector('.mes_text')?.textContent.trim() === '...';
            const mode = placeholder ? 'placeholder' : writing ? 'writing' : 'waiting';
            if (target.dataset.ftQuill !== mode) target.dataset.ftQuill = mode;
        }
        if (label.textContent !== state) label.textContent = state;
        const time = Math.floor((performance.now() - started) / 1000) + 's';
        if (elapsed.data !== time) elapsed.data = time;
    }
    function sync() {
        if (document.body.dataset.generating !== 'true' || skip) return finish();
        if (timer !== undefined) return;
        started = performance.now();
        document.body.classList.add('ft-quill-active');
        timer = setInterval(update, 250);
        update();
    }
    function prepare(type, options, dryRun) {
        if (!dryRun) skip = type === 'quiet' || type === 'impersonate';
    }
    const events = [
        [eventTypes.GENERATION_AFTER_COMMANDS, prepare],
        [eventTypes.GENERATION_STOPPED, finish],
        [eventTypes.GENERATION_ENDED, finish],
        [eventTypes.CHAT_CHANGED, finish],
    ].filter(([type]) => type);
    for (const [type, handler] of events) eventSource.on(type, handler);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-generating'] });
    sync();
    return () => {
        observer.disconnect();
        for (const [type, handler] of events) eventSource.removeListener(type, handler);
        finish();
    };
}
