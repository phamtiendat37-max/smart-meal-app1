(() => {
  'use strict';
  const menu = document.querySelector('#home-nav');
  const toggle = document.querySelector('#home-menu-toggle');

  function setMenuOpen(open) {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => setMenuOpen(!menu.classList.contains('is-open')));
  menu.addEventListener('click', event => {
    if (event.target.closest('a') && toggle.getClientRects().length) {
      setMenuOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('is-open') && toggle.getClientRects().length) {
      setMenuOpen(false);
      toggle.focus();
    }
  });
})();
