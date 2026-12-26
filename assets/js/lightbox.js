/* Enlarged images: wraps each content image in a button and shows it in one shared <dialog>. */
(function () {
    'use strict';
    const images = document.querySelectorAll('.gallery-figure img, .reference-image img, .project-image');
    if (!images.length || !window.HTMLDialogElement) return;

    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox dark';
    dialog.setAttribute('aria-label', 'Enlarged image');
    dialog.innerHTML = '<button type="button" class="lightbox-close" aria-label="Close enlarged image">&times;</button>' +
        '<figure><img alt=""><figcaption></figcaption></figure>';
    document.body.append(dialog);
    const big = dialog.querySelector('img');
    const caption = dialog.querySelector('figcaption');
    let opener = null;

    function fit() {
        if (!big.naturalWidth) return;
        const maxWidth = dialog.clientWidth - 32;
        const maxHeight = dialog.clientHeight - caption.offsetHeight - 92;
        // Small screenshots may grow to twice their size; beyond that they only get blurrier.
        const scale = Math.min(maxWidth / big.naturalWidth, maxHeight / big.naturalHeight, 2);
        big.style.width = Math.max(1, Math.floor(big.naturalWidth * scale)) + 'px';
    }

    function open(button, image) {
        const own = image.closest('figure')?.querySelector('figcaption');
        const card = image.closest('.project-card')?.querySelector('h3');
        opener = button;
        caption.textContent = (own || card)?.textContent.trim() || image.alt;
        big.alt = image.alt;
        big.src = image.currentSrc || image.src;
        const bar = window.innerWidth - document.documentElement.clientWidth;
        document.documentElement.style.overflow = 'hidden';
        document.documentElement.style.paddingRight = bar + 'px';
        dialog.showModal();
        fit();
    }

    images.forEach(image => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'zoom';
        button.setAttribute('aria-label', 'Enlarge image: ' + image.alt);
        image.replaceWith(button);
        button.append(image);
        button.addEventListener('click', event => {
            event.stopPropagation();
            open(button, image);
        });
    });

    big.addEventListener('load', fit);
    window.addEventListener('resize', () => dialog.open && fit());
    dialog.addEventListener('click', event => {
        if (event.target !== big && !caption.contains(event.target)) dialog.close();
    });
    // Escape closes only the image, not a pop-up underneath it.
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
        document.documentElement.style.overflow = '';
        document.documentElement.style.paddingRight = '';
        opener?.focus({ preventScroll: true });
    });
})();
