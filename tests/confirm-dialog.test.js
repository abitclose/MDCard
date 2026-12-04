import { describe, it, expect, afterEach, vi } from 'vitest';
import { confirmDialog, closeActiveConfirmDialog } from '../src/app/ui/confirm-dialog.js';

describe('confirmDialog', () => {
    afterEach(() => {
        closeActiveConfirmDialog();
        document.body.innerHTML = '';
    });

    it('resolves true when clicking confirm button and removes overlay from DOM', async () => {
        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        trigger.focus();

        const promise = confirmDialog({
            title: 'Load Demo',
            message: 'Replace current content?',
            confirmText: 'Confirm',
            cancelText: 'Cancel',
        });

        const overlay = document.querySelector('.mc__confirm-overlay');
        expect(overlay).not.toBeNull();
        expect(overlay.getAttribute('role')).toBe('alertdialog');
        expect(overlay.getAttribute('aria-modal')).toBe('true');
        expect(overlay.querySelector('.mc__confirm-title').textContent).toBe('Load Demo');
        expect(overlay.querySelector('.mc__confirm-message').textContent).toBe('Replace current content?');

        const confirmBtn = overlay.querySelector('.mc__confirm-btn--confirm');
        expect(document.activeElement).toBe(confirmBtn);
        confirmBtn.click();

        const result = await promise;
        expect(result).toBe(true);
        expect(document.querySelector('.mc__confirm-overlay')).toBeNull();
        expect(document.activeElement).toBe(trigger);
    });

    it('resolves false when clicking cancel button', async () => {
        const promise = confirmDialog({
            title: 'Delete Draft',
            message: 'Delete this draft?',
            confirmText: 'Delete',
            cancelText: 'Cancel',
        });

        const cancelBtn = document.querySelector('.mc__confirm-btn--cancel');
        expect(cancelBtn).not.toBeNull();
        cancelBtn.click();

        await expect(promise).resolves.toBe(false);
        expect(document.querySelector('.mc__confirm-overlay')).toBeNull();
    });

    it('resolves false when pressing Escape and removes keydown listener cleanly', async () => {
        const removeSpy = vi.spyOn(document, 'removeEventListener');

        const promise = confirmDialog({
            title: 'Confirm Action',
            message: 'Proceed?',
            confirmText: 'OK',
            cancelText: 'Cancel',
        });

        const escEvent = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.dispatchEvent(escEvent);

        await expect(promise).resolves.toBe(false);
        expect(escEvent.defaultPrevented).toBe(true);
        expect(document.querySelector('.mc__confirm-overlay')).toBeNull();
        expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

        removeSpy.mockRestore();
    });

    it('resolves false when clicking overlay backdrop but stays open when clicking inside dialog', async () => {
        const promise = confirmDialog({
            title: 'Backdrop Test',
            message: 'Click outside to close',
            confirmText: 'OK',
            cancelText: 'Cancel',
        });

        const overlay = document.querySelector('.mc__confirm-overlay');
        const dialog = overlay.querySelector('.mc__confirm-dialog');
        const messageEl = overlay.querySelector('.mc__confirm-message');

        dialog.click();
        messageEl.click();
        expect(document.querySelector('.mc__confirm-overlay')).not.toBeNull();

        overlay.click();
        await expect(promise).resolves.toBe(false);
        expect(document.querySelector('.mc__confirm-overlay')).toBeNull();
    });

    it('applies danger class when danger is true and omits it when danger is false', async () => {
        const pDanger = confirmDialog({
            title: 'Delete Draft',
            message: 'Permanent deletion',
            confirmText: 'Delete',
            cancelText: 'Cancel',
            danger: true,
        });

        const dangerBtn = document.querySelector('.mc__confirm-btn--confirm');
        const cancelBtn = document.querySelector('.mc__confirm-btn--cancel');
        expect(dangerBtn.classList.contains('mc__confirm-btn--danger')).toBe(true);
        expect(document.activeElement).toBe(cancelBtn);
        cancelBtn.click();
        await expect(pDanger).resolves.toBe(false);

        const pNormal = confirmDialog({
            title: 'Load Demo',
            message: 'Continue?',
            confirmText: 'Confirm',
            cancelText: 'Cancel',
            danger: false,
        });

        const normalBtn = document.querySelector('.mc__confirm-btn--confirm');
        expect(normalBtn.classList.contains('mc__confirm-btn--danger')).toBe(false);
        normalBtn.click();
        await expect(pNormal).resolves.toBe(true);
    });

    it('escapes HTML and XSS payloads using textContent without injecting elements', async () => {
        const xssTitle = '<script>window.__xss=1</script><b>Title</b>';
        const xssMessage = 'Delete "<img src=x onerror=alert(1)>"?';

        const promise = confirmDialog({
            title: xssTitle,
            message: xssMessage,
            confirmText: '<i>OK</i>',
            cancelText: '<span>No</span>',
        });

        const overlay = document.querySelector('.mc__confirm-overlay');
        expect(overlay.querySelectorAll('script').length).toBe(0);
        expect(overlay.querySelectorAll('img').length).toBe(0);
        expect(overlay.querySelectorAll('b').length).toBe(0);
        expect(overlay.querySelectorAll('i').length).toBe(0);
        expect(overlay.querySelectorAll('span').length).toBe(0);
        expect(overlay.querySelector('.mc__confirm-title').textContent).toBe(xssTitle);
        expect(overlay.querySelector('.mc__confirm-message').textContent).toBe(xssMessage);

        overlay.querySelector('.mc__confirm-btn--cancel').click();
        await expect(promise).resolves.toBe(false);
    });

    it('enforces singleton re-entrancy guard by resolving first dialog as false and keeping one overlay', async () => {
        const firstPromise = confirmDialog({
            title: 'First Dialog',
            message: 'First message',
            confirmText: 'OK',
            cancelText: 'Cancel',
        });

        const secondPromise = confirmDialog({
            title: 'Second Dialog',
            message: 'Second message',
            confirmText: 'OK',
            cancelText: 'Cancel',
        });

        await expect(firstPromise).resolves.toBe(false);

        const overlays = document.querySelectorAll('.mc__confirm-overlay');
        expect(overlays.length).toBe(1);
        expect(overlays[0].querySelector('.mc__confirm-title').textContent).toBe('Second Dialog');

        overlays[0].querySelector('.mc__confirm-btn--confirm').click();
        await expect(secondPromise).resolves.toBe(true);
        expect(document.querySelectorAll('.mc__confirm-overlay').length).toBe(0);
    });
});
