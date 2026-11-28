// assets/subscribe.js - Gestione iscrizione ai report statistici
(function () {
  'use strict';

  function initSubscribeForms() {
    var forms = document.querySelectorAll('[data-report-subscribe-form]');
    if (!forms.length) return;

    forms.forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();

        var emailInput = form.querySelector('input[type="email"], input[name="email"]');
        var privacyCheckbox = form.querySelector('input[type="checkbox"][name="privacy"], input[type="checkbox"]');
        var submitBtn = form.querySelector('button[type="submit"]');
        var statusBox = form.querySelector('[data-subscribe-status]');

        if (!statusBox) {
          statusBox = document.createElement('div');
          statusBox.setAttribute('data-subscribe-status', '');
          statusBox.className = 'mt-3 text-xs font-medium rounded-xl p-3 hidden';
          form.appendChild(statusBox);
        }

        function setStatus(type, message) {
          statusBox.classList.remove('hidden', 'bg-red-50', 'text-red-700', 'border-red-200', 'bg-emerald-50', 'text-emerald-800', 'border-emerald-200');
          statusBox.classList.add('border');
          if (type === 'error') {
            statusBox.classList.add('bg-red-50', 'text-red-700', 'border-red-200');
          } else if (type === 'success') {
            statusBox.classList.add('bg-emerald-50', 'text-emerald-800', 'border-emerald-200');
          }
          statusBox.textContent = message;
        }

        var email = emailInput ? emailInput.value.trim() : '';
        var privacyAccepted = privacyCheckbox ? privacyCheckbox.checked : false;

        var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
        if (!email || !emailRegex.test(email)) {
          setStatus('error', 'Inserisci un indirizzo email valido.');
          if (emailInput) emailInput.focus();
          return;
        }

        if (!privacyAccepted) {
          setStatus('error', 'Accetta l\'informativa sulla privacy per ricevere i report.');
          if (privacyCheckbox) privacyCheckbox.focus();
          return;
        }

        var originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.classList.add('opacity-75', 'cursor-not-allowed');
          submitBtn.innerHTML = '<span class="inline-flex items-center gap-2"><svg class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>Invio in corso...</span>';
        }

        fetch('/api/subscribe', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            email: email,
            privacyAccepted: true
          })
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok, status: res.status, data: data };
            });
          })
          .then(function (result) {
            if (result.ok && result.data && result.data.ok) {
              if (typeof window.gtag === 'function') {
                window.gtag('event', 'generate_lead');
              }
              setStatus('success', 'Richiesta completata! Controlla la tua email, anche in Promozioni/Spam: ti abbiamo inviato il collegamento d\'accesso.');
              form.reset();
            } else {
              var errMsg = (result.data && result.data.error) || 'Si è verificato un errore durante l\'iscrizione. Riprova più tardi.';
              setStatus('error', errMsg);
            }
          })
          .catch(function () {
            setStatus('error', 'Connessione non riuscita. Verifica la connessione e riprova.');
          })
          .finally(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.classList.remove('opacity-75', 'cursor-not-allowed');
              submitBtn.innerHTML = originalBtnHtml;
            }
          });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSubscribeForms);
  } else {
    initSubscribeForms();
  }
})();
