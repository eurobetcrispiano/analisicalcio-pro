// assets/nav.js - Mobile navigation menu toggle handler
(function () {
  'use strict';

  function initMobileMenu() {
    var toggleBtn = document.getElementById('mobile-menu-toggle');
    var mobileNav = document.getElementById('mobile-nav');

    if (!toggleBtn || !mobileNav) return;

    var iconOpen = toggleBtn.querySelector('.icon-menu-open');
    var iconClose = toggleBtn.querySelector('.icon-menu-close');

    function toggleMenu() {
      var isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      var newState = !isExpanded;
      toggleBtn.setAttribute('aria-expanded', String(newState));

      if (newState) {
        mobileNav.classList.remove('hidden');
        if (iconOpen) iconOpen.classList.add('hidden');
        if (iconClose) iconClose.classList.remove('hidden');
      } else {
        mobileNav.classList.add('hidden');
        if (iconOpen) iconOpen.classList.remove('hidden');
        if (iconClose) iconClose.classList.add('hidden');
      }
    }

    toggleBtn.addEventListener('click', toggleMenu);

    // Close when clicking any nav link inside mobileNav
    var navLinks = mobileNav.querySelectorAll('a');
    navLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        mobileNav.classList.add('hidden');
        toggleBtn.setAttribute('aria-expanded', 'false');
        if (iconOpen) iconOpen.classList.remove('hidden');
        if (iconClose) iconClose.classList.add('hidden');
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileMenu);
  } else {
    initMobileMenu();
  }
})();
