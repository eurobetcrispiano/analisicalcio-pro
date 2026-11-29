// assets/nav.js - Mobile navigation menu toggle handler
(function () {
  'use strict';

  function initMobileMenu() {
    var toggleBtn = document.getElementById('mobile-menu-toggle');
    var mobileNav = document.getElementById('mobile-nav');

    if (!toggleBtn || !mobileNav) return;

    // Ensure tricolor 3-bar hamburger icon and MENU label if missing
    if (!toggleBtn.querySelector('.icon-menu-open path[stroke="#2563EB"]')) {
      toggleBtn.innerHTML =
        '<span class="menu-label text-[11px] font-black tracking-wider text-[#0f172a] uppercase select-none">MENU</span>' +
        '<svg class="icon-menu-open w-5 h-5" fill="none" viewBox="0 0 24 24">' +
        '<path stroke="#2563EB" stroke-width="2.8" stroke-linecap="round" d="M4 6h16"/>' +
        '<path stroke="#DC2626" stroke-width="2.8" stroke-linecap="round" d="M4 12h16"/>' +
        '<path stroke="#EAB308" stroke-width="2.8" stroke-linecap="round" d="M4 18h16"/>' +
        '</svg>' +
        '<svg class="icon-menu-close hidden w-5 h-5" fill="none" stroke="#0F172A" viewBox="0 0 24 24">' +
        '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8" d="M6 18L18 6M6 6l12 12"/>' +
        '</svg>';
    }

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

