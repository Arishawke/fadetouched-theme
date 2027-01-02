// Keep SillyTavern's compact token value intact for streaming and extensions.
function updateTokens(tokens) {
    const label = tokens.textContent.replace(/(\d)t$/, '$1 tokens');
    if (tokens.dataset.ftTokens !== label) tokens.dataset.ftTokens = label;
}

// Watch only the counters so streamed message text doesn't trigger this callback.
const tokenObserver = new MutationObserver(records => {
    const changed = new Set();
    for (const { target } of records) {
        const node = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
        const tokens = node?.closest('.tokenCounterDisplay');
        if (tokens) changed.add(tokens);
    }
    changed.forEach(updateTokens);
});

function watchTokens(stats) {
    const tokens = stats?.querySelector('.tokenCounterDisplay');
    if (!tokens) return;
    tokenObserver.observe(tokens, { childList: true, characterData: true, subtree: true });
    updateTokens(tokens);
}

function addMessageDetails(row) {
    if (!row.matches?.('.mes:not([is_system="true"], .smallSysMes)')) return;
    const header = row.querySelector(':scope > .mes_block > .ch_name');
    if (!header) return;
    if (header.querySelector('.ft-fold')) {
        // A cached row can return after the theme was switched off and on.
        watchTokens(header.querySelector('.ft-stats'));
        return;
    }
    const avatar = row.querySelector(':scope > .mesAvatarWrapper');
    const name = header.querySelector('.name_text')?.parentElement;
    if (avatar && name && !header.querySelector('.ft-stats')) {
        const stats = document.createElement('span');
        stats.className = 'ft-stats';
        stats.append(...avatar.querySelectorAll(':scope > :is(.mesIDDisplay, .mes_timer, .tokenCounterDisplay)'));
        name.append(stats);
        watchTokens(stats);
    }
    const left = row.querySelector(':scope > .swipe_left');
    const right = row.querySelector(':scope > .swipeRightBlock');
    if (left && right) {
        const footer = document.createElement('div');
        footer.className = 'ft-swipes';
        footer.append(left, right);
        header.parentElement.append(footer);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ft-fold';
    button.setAttribute('aria-expanded', 'true');
    button.title = 'Collapse Message';
    header.append(button);
}

function restoreMessageDetails(row) {
    const avatar = row.querySelector(':scope > .mesAvatarWrapper');
    const stats = row.querySelector('.ft-stats');
    if (stats && avatar) {
        const tokens = stats.querySelector('.tokenCounterDisplay');
        if (tokens) delete tokens.dataset.ftTokens;
        avatar.append(...stats.children);
        stats.remove();
    }
    const footer = row.querySelector(':scope > .mes_block > .ft-swipes');
    if (footer) {
        const block = footer.parentElement;
        block.before(...footer.querySelectorAll('.swipe_left'));
        block.after(...footer.querySelectorAll('.swipeRightBlock'));
        footer.remove();
    }
}

const newMessages = new MutationObserver(records => {
    for (const record of records) record.addedNodes.forEach(addMessageDetails);
});

function toggleFold(event) {
    const button = event.target.closest('.ft-fold');
    if (!button) return;
    event.stopPropagation();
    const closed = button.closest('.mes').classList.toggle('ft-folded');
    button.setAttribute('aria-expanded', String(!closed));
    button.title = closed ? 'Expand Message' : 'Collapse Message';
}

export function syncMessages(chat) {
    if (!chat) return;
    chat.querySelectorAll(':scope > .mes').forEach(addMessageDetails);
    newMessages.observe(chat, { childList: true });
    chat.addEventListener('click', toggleFold);
}

export function releaseMessages(chat) {
    newMessages.disconnect();
    tokenObserver.disconnect();
    chat?.querySelectorAll(':scope > .mes').forEach(restoreMessageDetails);
    chat?.removeEventListener('click', toggleFold);
    chat?.querySelectorAll('.ft-fold').forEach(button => button.remove());
    chat?.querySelectorAll('.ft-folded').forEach(row => row.classList.remove('ft-folded'));
}
