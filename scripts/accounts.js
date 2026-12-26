// ============================================================================
// Shared Helpers
// ============================================================================
function setElementVisible(el, visible, displayValue = '') {
  if (!el) return;
  el.hidden = !visible;
  el.style.display = visible ? displayValue : 'none';
}

const ACTIVE_ACCOUNT_STORAGE_KEY = 'ngi_active_managed_account';

// ============================================================================
// 1. Session & Permissions Module
// ============================================================================
function createSessionContext() {
  const MOCK_USER = {
    referralCode: 'DC100001', // try 'DC100001' or 'BR-100'
    userRole: 'direct_admin',
    fullName: 'Caleb Makwiti',
    email: 'caleb@example.com',
    phoneNo: '+265999000000',
    initials: 'CM',
    userId: 'usr-001',
    directAdmin: 'true',      // 'true' | 'false'
    keyStatus: 'complete',    // 'complete' | 'pending'
  };

  // Swap to sessionStorage when wiring live auth:
  // const raw = sessionStorage.getItem('user');
  // const user = raw ? JSON.parse(raw) : MOCK_USER;
  const user = MOCK_USER;

  return {
    raw: user,
    referralCode: String(user?.referralCode || '').trim(),
    userRole: String(user?.userRole || '').trim(),
    userName: String(user?.fullName || '').trim(),
    userEmail: String(user?.email || '').trim(),
    userPhone: String(user?.phoneNo || '').trim(),
    initials: String(user?.initials || '').trim(),
    userId: String(user?.userId || '').trim(),
    isDirectAdmin: String(user?.directAdmin || '').trim().toLowerCase() === 'true',
    isKycComplete: String(user?.keyStatus || '').trim().toLowerCase() === 'complete',
  };
}

function initHeaderPermissions(session) {
  const addChannelBtn = document.getElementById('addChannelBtn');
  const addAccountBtn = document.getElementById('addAccountBtn');

  function apply() {
    if (!session.isKycComplete) {
      setElementVisible(addChannelBtn, false);
      setElementVisible(addAccountBtn, false);
      return;
    }

    setElementVisible(addAccountBtn, true);
    setElementVisible(addChannelBtn, session.isDirectAdmin);
  }

  apply();
  return { apply };
}

// ============================================================================
// 2. Search & List Filtering Module
// ============================================================================
function initAccountSearch() {
  const criteriaSelect = document.getElementById('searchCriteriaSelect');
  const searchInput = document.getElementById('accountSearchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const searchBtn = document.getElementById('searchAccountBtn');
  const cards = Array.from(document.querySelectorAll('#accountsList .accountCard'));
  const emptyState = document.getElementById('accountsEmptyState');

  const PLACEHOLDERS = {
    account_name: 'Search by account name',
    account_number: 'Search by account number',
  };

  function updatePlaceholder() {
    if (!criteriaSelect || !searchInput) return;
    searchInput.placeholder = PLACEHOLDERS[criteriaSelect.value] || PLACEHOLDERS.account_name;
    searchInput.focus();
  }

  function syncClearBtn() {
    if (!clearSearchBtn || !searchInput) return;
    clearSearchBtn.hidden = searchInput.value.trim().length === 0;
  }

  function filterCards() {
    if (!criteriaSelect || !searchInput) return;
    const mode = criteriaSelect.value;
    const query = searchInput.value.trim().toLowerCase();

    syncClearBtn();

    let visibleCount = 0;
    cards.forEach((card) => {
      const target =
        mode === 'account_number'
          ? (card.dataset.number || '').toLowerCase()
          : (card.dataset.name || '').toLowerCase();

      const match = !query || target.includes(query);
      card.hidden = !match;
      if (match) visibleCount += 1;
    });

    if (emptyState) emptyState.hidden = visibleCount > 0;
  }

  criteriaSelect?.addEventListener('change', () => {
    updatePlaceholder();
    filterCards();
  });

  searchInput?.addEventListener('input', syncClearBtn);

  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') filterCards();
  });

  clearSearchBtn?.addEventListener('click', () => {
    if (!searchInput) return;
    searchInput.value = '';
    filterCards();
    searchInput.focus();
  });

  searchBtn?.addEventListener('click', filterCards);

  return { filterCards, updatePlaceholder };
}

// ============================================================================
// 3. Account Drawer Module (Summary + Permissions + Inline Actions)
// ============================================================================
function initAccountDrawer(session) {
  const DIRECT_CHANNEL_CODE = 'DC100001';

  const TYPE_LABELS = {
    personal: 'Personal',
    business: 'Business',
    channel: 'Distribution Channel',
  };

  const ICON_CONFIG = {
    personal: { cls: 'personalIcon', icon: 'fa-solid fa-user' },
    business: { cls: 'businessIcon', icon: 'fa-solid fa-building' },
    channel: { cls: 'channelIcon', icon: 'fa-solid fa-diagram-project' },
  };

  const dom = {
    backdrop: document.getElementById('accountDrawerBackdrop'),
    closeBtn: document.getElementById('closeDrawerBtn'),
    icon: document.getElementById('drawerIcon'),
    name: document.getElementById('drawerAccountName'),
    number: document.getElementById('drawerAccountNumber'),
    type: document.getElementById('drawerAccountType'),
    referral: document.getElementById('drawerReferralCode'),
    cards: Array.from(document.querySelectorAll('#accountsList .accountCard')),
    addChannelBtn: document.getElementById('addChannelBtn'),
    summaryView: document.getElementById('accountSummaryView'),
    channelView: document.getElementById('addChannelView'),
    channelForm: document.getElementById('addChannelForm'),
    channelNameInput: document.getElementById('newChannelName'),
    channelReferralInput: document.getElementById('newChannelReferralCode'),
    referralPanel: document.getElementById('referralCodePanel'),
    newReferralInput: document.getElementById('newReferralCode'),
    saveReferralBtn: document.getElementById('saveReferralBtn'),
    actions: {
      kyc: document.getElementById('updateKycBtn'),
      code: document.getElementById('changeReferralBtn'),
      requestUpdate: document.getElementById('requestKycUpdateBtn'),
      manage: document.getElementById('manageAccountBtn'),
    },
  };

  const numberRow = dom.number?.closest('.accountSub') || null;
  const allActions = Object.values(dom.actions);

  let activeAccount = null;

  function persistAccount(account) {
    if (!account) return;
    try {
      sessionStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, JSON.stringify(account));
    } catch (_) {
      // Ignore storage quota or privacy-mode errors
    }
  }

  function setHeader(title, numberText, typeKey, showNumberRow) {
    const meta = ICON_CONFIG[typeKey] || ICON_CONFIG.personal;
    if (dom.name) dom.name.textContent = title;
    if (dom.number) dom.number.textContent = numberText;
    if (numberRow) numberRow.hidden = !showNumberRow;
    if (dom.icon) {
      dom.icon.className = `accountIcon ${meta.cls}`;
      dom.icon.innerHTML = `<i class="${meta.icon}"></i>`;
    }
  }

  function setMode(mode) {
    const isChannel = mode === 'channel';
    setElementVisible(dom.summaryView, !isChannel, 'flex');
    setElementVisible(dom.channelView, isChannel, 'flex');
  }

  function toggleReferralPanel(show) {
    setElementVisible(dom.referralPanel, show, 'flex');
    if (show && dom.newReferralInput) {
      dom.newReferralInput.value = activeAccount?.referralCode || '';
      dom.newReferralInput.focus();
      dom.newReferralInput.select();
    }
  }

  function syncActionLinks(account) {
    const baseQuery = new URLSearchParams({
      entityId: account?.entityId || '',
      accountNo: account?.number || '',
    }).toString();

    if (dom.actions.kyc) {
      dom.actions.kyc.href = `kyc.html?${baseQuery}`;
    }

    if (dom.actions.manage) {
      const manageQuery = new URLSearchParams({
        tab: 'access',
        entityId: account?.entityId || '',
        accountNo: account?.number || '',
        accountName: account?.name || '',
        accountType: account?.type || '',
        referralCode: account?.referralCode || '',
      }).toString();
      dom.actions.manage.href = `account-management.html?${manageQuery}`;
    }
  }

  function applyPermissions(account) {
    const accountType = String(account?.type || '').trim().toLowerCase();
    const userCode = String(session?.referralCode || '').trim().toUpperCase();
    const isChannelAccount = accountType === 'channel';
    const hasDirectCode = userCode === DIRECT_CHANNEL_CODE;

    if (!session.isDirectAdmin && isChannelAccount) {
      allActions.forEach((btn) => setElementVisible(btn, false));
      return;
    }

    if (!hasDirectCode) {
      allActions.forEach((btn) => setElementVisible(btn, false));
      setElementVisible(dom.actions.kyc, true);
      return;
    }

    allActions.forEach((btn) => setElementVisible(btn, true));
  }

  function submitReferralCode() {
    const nextCode = (dom.newReferralInput?.value || '').trim();
    if (!nextCode || !activeAccount) return;

    activeAccount.referralCode = nextCode;
    if (dom.referral) dom.referral.textContent = nextCode;

    const matchingCard = dom.cards.find((c) => c.dataset.entityId === activeAccount.entityId);
    if (matchingCard) matchingCard.dataset.referralCode = nextCode;

    persistAccount(activeAccount);
    syncActionLinks(activeAccount);
    toggleReferralPanel(false);
  }

  function submitNewChannel(e) {
    e.preventDefault();
    if (!dom.channelForm?.reportValidity()) return;

    const payload = {
      name: (dom.channelNameInput?.value || '').trim(),
      referralCode: (dom.channelReferralInput?.value || '').trim(),
    };

    window.dispatchEvent(new CustomEvent('ngi:channel-created', { detail: payload }));
    close();
  }

  function openAccount(card) {
    if (!dom.backdrop || !card) return;

    activeAccount = {
      entityId: card.dataset.entityId || '',
      type: (card.dataset.type || 'personal').toLowerCase(),
      kyc: card.dataset.kyc || '',
      name: card.dataset.name || '',
      number: card.dataset.number || '',
      referralCode: card.dataset.referralCode || '',
    };

    persistAccount(activeAccount);
    setMode('account');
    toggleReferralPanel(false);
    setHeader(activeAccount.name, activeAccount.number, activeAccount.type, true);

    if (dom.type) dom.type.textContent = TYPE_LABELS[activeAccount.type] || activeAccount.type;
    if (dom.referral) dom.referral.textContent = activeAccount.referralCode || '—';

    syncActionLinks(activeAccount);
    applyPermissions(activeAccount);
    dom.backdrop.hidden = false;
  }

  function openChannelDrawer() {
    if (!dom.backdrop) return;

    activeAccount = null;
    dom.channelForm?.reset();
    toggleReferralPanel(false);
    setMode('channel');
    setHeader('Add New Distribution Channel', '', 'channel', false);

    dom.backdrop.hidden = false;
    dom.channelNameInput?.focus();
  }

  function close() {
    if (!dom.backdrop) return;
    toggleReferralPanel(false);
    dom.backdrop.hidden = true;
    activeAccount = null;
  }

  // Bind events
  dom.actions.manage?.addEventListener('click', () => {
    if (activeAccount) persistAccount(activeAccount);
  });

  dom.actions.code?.addEventListener('click', () => {
    toggleReferralPanel(Boolean(dom.referralPanel?.hidden));
  });

  dom.saveReferralBtn?.addEventListener('click', submitReferralCode);
  dom.newReferralInput?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    submitReferralCode();
  });

  dom.addChannelBtn?.addEventListener('click', openChannelDrawer);
  dom.channelForm?.addEventListener('submit', submitNewChannel);

  dom.cards.forEach((card) => {
    card.addEventListener('click', () => openAccount(card));
    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      openAccount(card);
    });
  });

  dom.closeBtn?.addEventListener('click', close);
  dom.backdrop?.addEventListener('click', (e) => {
    if (e.target === dom.backdrop) close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dom.backdrop && !dom.backdrop.hidden) {
      close();
    }
  });

  return {
    open: openAccount,
    openChannelDrawer,
    close,
    getActiveAccount: () => activeAccount,
    applyDrawerPermissions: applyPermissions,
    toggleReferralPanel,
  };
}

// ============================================================================
// 4. Page Entrypoint
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  const session = createSessionContext();
  const headerPermissions = initHeaderPermissions(session);
  const search = initAccountSearch();
  const drawer = initAccountDrawer(session);

  window.NGIAccounts = { session, headerPermissions, search, drawer };
});