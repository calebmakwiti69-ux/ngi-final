(function () {
  const storageKey = 'ngi_theme';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
  let savedTheme = null;

  try {
    savedTheme = localStorage.getItem(storageKey);
  } catch (error) {
    console.error('Unable to read the saved theme preference:', error);
  }

  const initialTheme = savedTheme === 'dark' || savedTheme === 'light'
    ? savedTheme
    : systemTheme;

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach((toggle) => {
      const isDark = theme === 'dark';
      toggle.setAttribute('aria-pressed', String(isDark));
      toggle.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} theme`);
      toggle.dataset.appTooltip = `Switch to ${isDark ? 'light' : 'dark'} theme`;
      const icon = toggle.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-moon', !isDark);
        icon.classList.toggle('fa-sun', isDark);
      }
    });
  }

  const buttonTips = {
    mobileMenuToggle: 'Open the navigation menu',
    profilePic: 'Open your account menu',
    sidebarToggleBtn: 'Expand or collapse the navigation',
    claimsBtn: 'Show claims navigation',
    guideToggleBtn: 'Show or hide the quotation guide',
    sidebarLogoutBtn: 'Sign out',
    logoutBtn: 'Sign out',
    deleteBtn: 'Delete this vehicle',
    duplicateBtn: 'Duplicate this vehicle',
    addBtn: 'Add another vehicle',
    viewSavedQuoteBtn: 'View the saved quotation',
    genQuoteBtn: 'Generate the quotation',
    backToQuoteBtn: 'Return to quote details',
    downloadQuoteBtn: 'Download the quotation as a PDF',
    buyCoverBtn: 'Continue to purchase this cover',
    googleSignInBtn: 'Continue with your Google account',
    googleSignUpBtn: 'Create an account with Google',
  };
  const modeButtonTips = {
    'get-quote': 'Open the vehicle quote form',
    'request-quote': 'Request a quotation',
    'register-transaction': 'Register a transaction',
  };
  const tooltipDismissalBound = new WeakSet();

  function bindTooltipDismissal(button) {
    if (tooltipDismissalBound.has(button)) return;
    tooltipDismissalBound.add(button);

    button.addEventListener('pointerleave', () => {
      delete button.dataset.tooltipDismissed;
    });
    button.addEventListener('blur', () => {
      if (!button.matches(':hover')) {
        delete button.dataset.tooltipDismissed;
      }
    });
  }

  function syncButtonTooltip(button) {
    if (button.closest('.workspaceToast, #customAlert, .workspaceConfirmDialog')) {
      delete button.dataset.appTooltip;
      delete button.dataset.tooltipPlacement;
      button.removeAttribute('title');
      return;
    }

    const text = button.textContent.replace(/\s+/g, ' ').trim();
    const tooltip = buttonTips[button.id]
      || button.getAttribute('data-tooltip')
      || button.getAttribute('aria-label')
      || modeButtonTips[button.dataset.mode]
      || button.dataset.appTooltip
      || (button.classList.contains('pagination') && text ? `Go to page ${text}` : text);

    if (tooltip) {
      button.dataset.appTooltip = tooltip;
      bindTooltipDismissal(button);
    }
    if (
      button.classList.contains('themeToggleFloating') ||
      button.closest('.headingContainer, .workspaceTopBar, .quotePreviewHeader')
    ) {
      button.dataset.tooltipPlacement = 'bottom';
    } else {
      delete button.dataset.tooltipPlacement;
    }
    button.removeAttribute('title');
  }

  function syncButtonTooltips(root) {
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.matches?.('button')) syncButtonTooltip(root);
    root.querySelectorAll?.('button').forEach(syncButtonTooltip);
  }

  function initializeControls() {
    applyTheme(document.documentElement.dataset.theme || initialTheme);
    syncButtonTooltips(document);

    const dismissTooltip = (event) => {
      if (event.type === 'pointerdown' && event.button !== 0) return;

      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest('button[data-app-tooltip]');
      if (button) button.dataset.tooltipDismissed = 'true';
    };
    document.addEventListener('pointerdown', dismissTooltip, true);
    document.addEventListener('click', dismissTooltip, true);

    document.querySelectorAll('[data-theme-toggle]').forEach((toggle) => {
      toggle.addEventListener('click', () => {
        const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme);
        try {
          localStorage.setItem(storageKey, nextTheme);
        } catch (error) {
          console.error('Unable to save the theme preference:', error);
        }
      });
    });

    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        if (record.type === 'attributes') {
          syncButtonTooltip(record.target);
          return;
        }

        record.addedNodes.forEach((node) => {
          syncButtonTooltips(node);
          const parentButton = (node.parentElement || node.parentNode)?.closest?.('button');
          if (parentButton) {
            syncButtonTooltip(parentButton);
          }
        });
      });
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['aria-label'],
      childList: true,
      subtree: true,
    });
  }

  applyTheme(initialTheme);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeControls, { once: true });
  } else {
    initializeControls();
  }
})();
