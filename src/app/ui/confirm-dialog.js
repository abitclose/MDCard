let activeCloser = null;
let dialogSeq = 0;

/**
 * Close any currently active confirmation dialog, resolving its promise with false.
 */
export function closeActiveConfirmDialog() {
    if (activeCloser) {
        activeCloser();
    }
}

/**
 * Display a custom, theme-aware confirmation dialog.
 * Only one dialog can be active at a time; opening a new one closes the previous as false.
 *
 * @param {object} [options]
 * @param {string} [options.title='']
 * @param {string} [options.message='']
 * @param {string} [options.confirmText='']
 * @param {string} [options.cancelText='']
 * @param {boolean} [options.danger=false]
 * @returns {Promise<boolean>}
 */
export function confirmDialog({
    title = '',
    message = '',
    confirmText = '',
    cancelText = '',
    danger = false,
} = {}) {
    if (activeCloser) {
        activeCloser();
    }

    return new Promise((resolve) => {
        const previousFocus = document.activeElement;
        const seq = ++dialogSeq;

        const overlay = document.createElement('div');
        overlay.className = 'mc__confirm-overlay';
        overlay.setAttribute('role', 'alertdialog');
        overlay.setAttribute('aria-modal', 'true');

        const dialog = document.createElement('div');
        dialog.className = 'mc__confirm-dialog';

        if (title) {
            const titleEl = document.createElement('h3');
            titleEl.className = 'mc__confirm-title';
            titleEl.id = `mc-confirm-title-${seq}`;
            titleEl.textContent = title;
            overlay.setAttribute('aria-labelledby', titleEl.id);
            dialog.appendChild(titleEl);
        }

        const msgEl = document.createElement('p');
        msgEl.className = 'mc__confirm-message';
        msgEl.id = `mc-confirm-msg-${seq}`;
        msgEl.textContent = message;
        overlay.setAttribute('aria-describedby', msgEl.id);
        dialog.appendChild(msgEl);

        const actions = document.createElement('div');
        actions.className = 'mc__confirm-actions';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'mc__confirm-btn mc__confirm-btn--cancel';
        cancelBtn.textContent = cancelText || 'Cancel';

        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = danger
            ? 'mc__confirm-btn mc__confirm-btn--confirm mc__confirm-btn--danger'
            : 'mc__confirm-btn mc__confirm-btn--confirm';
        confirmBtn.textContent = confirmText || 'Confirm';

        actions.appendChild(cancelBtn);
        actions.appendChild(confirmBtn);
        dialog.appendChild(actions);
        overlay.appendChild(dialog);

        let settled = false;

        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                close(false);
            }
        };

        const close = (result) => {
            if (settled) return;
            settled = true;
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
            if (activeCloser === closeAsCancel) {
                activeCloser = null;
            }
            if (
                previousFocus &&
                previousFocus.isConnected &&
                typeof previousFocus.focus === 'function'
            ) {
                previousFocus.focus();
            }
            resolve(result);
        };

        const closeAsCancel = () => close(false);
        activeCloser = closeAsCancel;

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                close(false);
            }
        });
        cancelBtn.addEventListener('click', () => close(false));
        confirmBtn.addEventListener('click', () => close(true));
        document.addEventListener('keydown', onKeyDown);

        document.body.appendChild(overlay);
        (danger ? cancelBtn : confirmBtn).focus();
    });
}
