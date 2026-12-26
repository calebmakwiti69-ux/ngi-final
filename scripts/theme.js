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
    addChannelBtn: 'Add a new distribution channel',
    addAccountBtn: 'Add a new account and complete its KYC',
    updateKycBtn: 'View or update KYC details',
    changeReferralBtn: 'Change the referral code',
    requestKycUpdateBtn: 'Ask the customer to update their KYC',
    manageAccountBtn: 'Manage access, handlers and email list',
    saveReferralBtn: 'Save the referral code',
    saveChannelBtn: 'Save this distribution channel',
    addNewBtn: 'Add a new entry to this list',
    saveMgmtEntryBtn: 'Save this entry',
    photosBtn: 'Attach ID documents',
    kycClearFilesBtn: 'Remove all attached files',
    undoSigBtn: 'Undo the last signature stroke',
    clearSigBtn: 'Clear the signature',
    uploadSigBtn: 'Upload an image of your signature',
    submitBtn: 'Submit your KYC details',
    kycZoomOutBtn: 'Zoom out',
    kycZoomInBtn: 'Zoom in',
    kycPrevPageBtn: 'Previous page',
    kycNextPageBtn: 'Next page',
  };
  const modeButtonTips = {
    'get-quote': 'Open the vehicle quote form',
    'request-quote': 'Request a quotation',
    'register-transaction': 'Register a transaction',
  };
  const managementTabTips = {
    access: 'People who can access this account',
    handlers: 'Staff who look after this account',
    d_list: 'People copied on emails for this account',
  };
  // Buttons, plus links that look and act like buttons
  const tooltipTargets = 'button, a.navItem, a.rowActionBtn, a.primaryCtaBtn, a.accountsLinkBtn';
  function syncButtonTooltip(button) {
    if (button.closest('.workspaceToast, #customAlert, .workspaceConfirmDialog, #confirmEmailContainer')) {
      delete button.dataset.appTooltip;
      button.removeAttribute('title');
      return;
    }

    const text = button.textContent.replace(/\s+/g, ' ').trim();
    const tooltip = buttonTips[button.id]
      || button.getAttribute('data-tooltip')
      || button.getAttribute('aria-label')
      || modeButtonTips[button.dataset.mode]
      || managementTabTips[button.dataset.tab]
      || button.dataset.appTooltip
      || (button.classList.contains('pagination') && text ? `Go to page ${text}` : text);

    if (tooltip) button.dataset.appTooltip = tooltip;
    button.removeAttribute('title');
  }

  function syncButtonTooltips(root) {
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.matches?.(tooltipTargets)) syncButtonTooltip(root);
    root.querySelectorAll?.(tooltipTargets).forEach(syncButtonTooltip);
  }

  // One shared tooltip: shows on hover or keyboard focus, and hides as soon as the
  // button is used. It stays hidden until the pointer leaves that button.
  function initializeTooltip() {
    const tip = document.createElement('div');
    tip.className = 'appTooltip';
    tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);

    let current = null;
    let usedButton = null;

    const findButton = (event) => (
      event.target instanceof Element ? event.target.closest('[data-app-tooltip]') : null
    );

    function hide() {
      current = null;
      tip.classList.remove('visible');
    }

    function show(button) {
      const sidebar = button.closest('.menuBar');
      // An open sidebar already shows each button's name
      if (sidebar && !sidebar.classList.contains('collapsed')) return;

      current = button;
      tip.textContent = button.dataset.appTooltip;

      const gap = 9;
      const edge = 8;
      const box = button.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      let left = box.left + (box.width - width) / 2;
      let top = box.top - height - gap;

      if (sidebar) {
        left = box.right + gap;
        top = box.top + (box.height - height) / 2;
      } else if (
        top < edge || button.closest('.headingContainer, .workspaceTopBar, .quotePreviewHeader')
      ) {
        top = box.bottom + gap;
      }

      left = Math.max(edge, Math.min(left, window.innerWidth - width - edge));
      top = Math.max(edge, Math.min(top, window.innerHeight - height - edge));
      tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      tip.classList.add('visible');
    }

    function markUsed(event) {
      usedButton = findButton(event);
      hide();
    }

    document.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch') return;
      const button = findButton(event);
      if (button !== usedButton) usedButton = null;
      if (button === current) return;
      hide();
      if (button && button !== usedButton) show(button);
    });
    document.documentElement.addEventListener('pointerleave', () => {
      usedButton = null;
      hide();
    });
    document.addEventListener('pointerdown', markUsed, true);
    document.addEventListener('click', markUsed, true);
    document.addEventListener('focusin', (event) => {
      const button = findButton(event);
      if (button && button !== usedButton && button.matches(':focus-visible')) show(button);
    });
    document.addEventListener('focusout', hide);
    document.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hide();
    });
  }

  function initializeControls() {
    applyTheme(document.documentElement.dataset.theme || initialTheme);
    syncButtonTooltips(document);

    initializeTooltip();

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
          if (record.target.matches(tooltipTargets)) syncButtonTooltip(record.target);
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
