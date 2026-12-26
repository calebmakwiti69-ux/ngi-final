// ============================================================================
// Shared Constants & Helpers
// ============================================================================
const ACTIVE_ACCOUNT_STORAGE_KEY = 'ngi_active_managed_account';
const DIRECT_CHANNEL_CODE = 'DC100001';

function setElementVisible(el, visible, displayValue = '') {
  if (!el) return;
  el.hidden = !visible;
  el.style.display = visible ? displayValue : 'none';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================================================
// 1. Session & Account Context
// ============================================================================
function createSessionContext() {
  const MOCK_USER = {
    referralCode: 'DC100001',
    userRole: 'direct_admin',
    directAdmin: 'true',
  };

  // Swap to live sessionStorage user when ready:
  // const raw = sessionStorage.getItem('user');
  // const user = raw ? JSON.parse(raw) : MOCK_USER;
  const user = MOCK_USER;

  return {
    referralCode: String(user?.referralCode || '').trim().toUpperCase(),
    userRole: String(user?.userRole || '').trim(),
    isDirectAdmin: String(user?.directAdmin || '').trim().toLowerCase() === 'true',
  };
}

const TAB_CONFIG = {
  access: {
    label: 'Account Access',
    subtitle: 'People who can access this account',
    drawerTitle: 'Add Account Access',
    iconClass: 'personalIcon',
    iconFa: 'fa-solid fa-user',
    samples: [
      { id: 'acc-1', name: 'Chisomo Mwale', detail: 'chisomo.mwale@example.com' },
      { id: 'acc-2', name: 'Thoko Phiri', detail: 'thoko.phiri@example.com' },
    ],
  },
  handlers: {
    label: 'Account Handlers',
    subtitle: 'Handlers assigned to this account',
    drawerTitle: 'Add Handler',
    iconClass: 'personalIcon',
    iconFa: 'fa-solid fa-user',
    samples: [
      { id: 'hnd-1', name: 'Blessings Banda', detail: 'blessings.banda@nicogeneral.co.mw' },
      { id: 'hnd-2', name: 'Mphatso Chirwa', detail: 'mphatso.chirwa@nicogeneral.co.mw' },
    ],
  },
  d_list: {
    label: 'Distribution List',
    subtitle: 'Copy email recipients for this account',
    drawerTitle: 'Add Email to Distribution List',
    iconClass: 'distributionIcon',
    iconFa: 'fa-solid fa-envelope',
    samples: [
      { id: 'dl-1', name: 'claims@limbelogistics.mw', detail: 'Distribution Email' },
      { id: 'dl-2', name: 'finance@limbelogistics.mw', detail: 'Distribution Email' },
    ],
  },
};

function readStoredAccount() {
  try {
    const raw = sessionStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function getPageContext(session) {
  const stored = readStoredAccount() || {};
  const params = new URLSearchParams(window.location.search);

  const entityId = (params.get('entityId') || stored.entityId || '').trim();
  const accountNo = (params.get('accountNo') || stored.number || '—').trim();
  const accountName = (params.get('accountName') || stored.name || 'Account Management').trim();
  const accountType = (params.get('accountType') || stored.type || '').trim().toLowerCase();
  const referralCode = (params.get('referralCode') || stored.referralCode || '').trim();

  const isChannel = accountType === 'channel';
  const canManageHandlers = Boolean(session.isDirectAdmin);

  let tab = (params.get('tab') || 'access').toLowerCase();
  if (!TAB_CONFIG[tab]) tab = 'access';
  if (tab === 'handlers' && !canManageHandlers) tab = 'access';

  const account = {
    entityId,
    number: accountNo,
    name: accountName,
    type: accountType,
    referralCode,
  };

  try {
    sessionStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, JSON.stringify(account));
  } catch (_) {
    // Ignore storage errors
  }

  return {
    tab,
    config: TAB_CONFIG[tab],
    account,
    isChannel,
    canManageHandlers,
  };
}

// ============================================================================
// 2. Header Sync & Tab Permissions
// ============================================================================
function applyTabPermissions(ctx, session) {
  const switchEl = document.getElementById('mgmtTabSwitch');
  const handlersBtn = switchEl?.querySelector('[data-tab="handlers"]');
  const dListBtn = switchEl?.querySelector('[data-tab="d_list"]');
  const addNewBtn = document.getElementById('addNewBtn');

  // Handlers allowed on any account type for direct admins
  setElementVisible(handlersBtn, ctx.canManageHandlers);

  // D-List gated to DC100001 / direct admin
  const canUseDirectTools = session.referralCode === DIRECT_CHANNEL_CODE || session.isDirectAdmin;
  setElementVisible(dListBtn, canUseDirectTools);
  setElementVisible(addNewBtn, true);
}

function syncHeader(ctx) {
  const titleEl = document.getElementById('mgmtPageTitle');
  const subtitleEl = document.getElementById('mgmtPageSubtitle');

  if (titleEl) {
    titleEl.textContent = ctx.account.name || 'Account Management';
  }

  if (subtitleEl) {
    const typeLabel = ctx.account.type
      ? ctx.account.type.charAt(0).toUpperCase() + ctx.account.type.slice(1)
      : 'Account';
    subtitleEl.textContent = `${ctx.config.label} · ${ctx.account.number} (${typeLabel})`;
  }
}

function initTabSwitcher(ctx, session, onTabChange) {
  const switchEl = document.getElementById('mgmtTabSwitch');
  const buttons = Array.from(switchEl?.querySelectorAll('.mgmtTabBtn') || []);

  function setActiveButton(tab) {
    buttons.forEach((btn) => {
      const isMatch = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
  }

  applyTabPermissions(ctx, session);
  setActiveButton(ctx.tab);

  switchEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('.mgmtTabBtn');
    if (!btn || btn.hidden) return;

    const nextTab = btn.dataset.tab;
    if (!TAB_CONFIG[nextTab] || nextTab === ctx.tab) return;
    if (nextTab === 'handlers' && !ctx.canManageHandlers) return;

    ctx.tab = nextTab;
    ctx.config = TAB_CONFIG[nextTab];
    setActiveButton(nextTab);

    const url = new URL(window.location.href);
    url.searchParams.set('tab', nextTab);
    window.history.replaceState({}, '', url);

    onTabChange(ctx);
  });

  return { setActiveButton };
}

// ============================================================================
// 3. Render & Filter List
// ============================================================================
function renderList(ctx) {
  const listEl = document.getElementById('accountsList');
  const emptyState = document.getElementById('accountsEmptyState');
  if (!listEl) return;

  const items = ctx.config.samples || [];
  listEl.innerHTML = items
    .map(
      (item) => `
      <article
        class="accountCard"
        data-item-id="${escapeHtml(item.id)}"
        data-name="${escapeHtml(item.name)}"
        data-detail="${escapeHtml(item.detail)}"
      >
        <div class="accountCardMain">
          <div class="accountAvatarWrap">
            <div class="accountIcon ${ctx.config.iconClass}" aria-hidden="true">
              <i class="${ctx.config.iconFa}"></i>
            </div>
          </div>
          <div class="accountMeta">
            <h2 class="accountName">${escapeHtml(item.name)}</h2>
            <div class="accountSub">
              <span class="accountNumber">${escapeHtml(item.detail)}</span>
            </div>
          </div>
        </div>
        <div class="accountCardRight">
          <button type="button" class="removeItemBtn" data-remove-id="${escapeHtml(item.id)}">
            <i class="fa-solid fa-trash-can"></i> Remove
          </button>
        </div>
      </article>
    `
    )
    .join('');

  if (emptyState) emptyState.hidden = items.length > 0;
}

function initFilter() {
  const searchInput = document.getElementById('SearchInput');
  const emptyState = document.getElementById('accountsEmptyState');

  searchInput?.addEventListener('input', () => {
    const query = searchInput.value.trim().toLowerCase();
    const cards = Array.from(document.querySelectorAll('#accountsList .accountCard'));
    let visibleCount = 0;

    cards.forEach((card) => {
      const text = `${card.dataset.name || ''} ${card.dataset.detail || ''}`.toLowerCase();
      const match = !query || text.includes(query);
      card.hidden = !match;
      if (match) visibleCount += 1;
    });

    if (emptyState) emptyState.hidden = visibleCount > 0;
  });
}

// ============================================================================
// 4. Drawer Field Visibility Rules
// ============================================================================
const DRAWER_FIELD_RULES = {
  d_list: {
    dist: true,
    email: true,
    role: true,
    department: true,
    branch: true,
  },
  access: {
    dist: false,
    email: true,
    role: true,
    department: true,
    branch: true,
  },
  handlers: {
    dist: false,
    email: true,
    role: false,
    department: true,
    branch: true,
  },
};

function setFieldRowVisibility(rowEl, inputEl, visible) {
  if (!rowEl) return;

  setElementVisible(rowEl, visible, 'flex');

  if (inputEl) {
    if (inputEl.dataset.wasRequired === undefined) {
      inputEl.dataset.wasRequired = String(Boolean(inputEl.required));
    }

    if (visible) {
      inputEl.disabled = false;
      inputEl.required = inputEl.dataset.wasRequired === 'true';
    } else {
      inputEl.required = false;
      inputEl.disabled = true;
      if (inputEl.type === 'checkbox') {
        inputEl.checked = false;
      } else {
        inputEl.value = '';
      }
    }
  }
}

function setDepartmentGroupVisibility(fieldsetEl, visible) {
  if (!fieldsetEl) return;

  setElementVisible(fieldsetEl, visible, 'flex');

  const checkboxes = Array.from(fieldsetEl.querySelectorAll('input[type="checkbox"]'));
  checkboxes.forEach((box) => {
    box.disabled = !visible;
    if (!visible) box.checked = false;
  });
}

function syncDrawerFields(tab) {
  const normalizedTab = DRAWER_FIELD_RULES[tab] ? tab : 'access';
  const rules = DRAWER_FIELD_RULES[normalizedTab];

  setFieldRowVisibility(
    document.getElementById('distRow'),
    document.getElementById('NewDistributionName'),
    rules.dist
  );
  setFieldRowVisibility(
    document.getElementById('emailRow'),
    document.getElementById('newEmail'),
    rules.email
  );
  setFieldRowVisibility(
    document.getElementById('roleRow'),
    document.getElementById('newOfficerRole'),
    rules.role
  );
  setDepartmentGroupVisibility(document.getElementById('departmentRow'), rules.department);
  setFieldRowVisibility(
    document.getElementById('branchRow'),
    document.getElementById('officerBranch'),
    rules.branch
  );
}

// ============================================================================
// 5. DB-Backed Role Lookup (Plain Input + Suggestions)
// ============================================================================
async function fetchMatchingRolesFromDb(query) {
  // Replace with your live Supabase / Edge Function lookup:
  const fallbackRoles = [
    { code: 'account_representative', label: 'Account Representative' },
    { code: 'direct_staff', label: 'Direct Staff' },
    { code: 'channel_admin', label: 'Channel Admin' },
    { code: 'viewer', label: 'Read-Only Viewer' },
  ];

  const q = String(query || '').trim().toLowerCase();
  if (!q) return fallbackRoles;
  return fallbackRoles.filter(
    (r) => r.code.toLowerCase().includes(q) || r.label.toLowerCase().includes(q)
  );
}

function createRoleLookup(fetchMatchingRoles) {
  const input = document.getElementById('newOfficerRole');
  const menu = document.getElementById('roleOptionsMenu');
  if (!input || !menu) return { reset: () => {} };

  let debounceTimer = null;
  let requestSeq = 0;
  let matches = [];
  let activeIndex = -1;

  function closeMenu() {
    menu.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    activeIndex = -1;
  }

  function renderMatches(rows) {
    matches = Array.isArray(rows) ? rows : [];
    activeIndex = -1;

    if (!matches.length) {
      closeMenu();
      return;
    }

    menu.innerHTML = matches
      .map((row, idx) => {
        const code = typeof row === 'string' ? row : row.code || row.value || row.role_name || '';
        const label = typeof row === 'string' ? '' : row.label || row.description || '';
        return `
          <button type="button" class="roleOptionBtn" role="option" data-index="${idx}">
            <span class="roleOptionCode">${escapeHtml(code)}</span>
            ${label ? `<span class="roleOptionLabel">${escapeHtml(label)}</span>` : ''}
          </button>
        `;
      })
      .join('');

    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function selectMatch(idx) {
    const row = matches[idx];
    if (!row) return;
    input.value = typeof row === 'string' ? row : row.code || row.value || row.role_name || '';
    closeMenu();
  }

  async function runLookup(query) {
    const seq = ++requestSeq;
    try {
      const rows = await fetchMatchingRoles(query);
      if (seq !== requestSeq) return;
      renderMatches(rows);
    } catch (_) {
      if (seq === requestSeq) closeMenu();
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = input.value.trim();
    debounceTimer = setTimeout(() => runLookup(q), 180);
  });

  input.addEventListener('focus', () => {
    runLookup(input.value.trim());
  });

  input.addEventListener('keydown', (e) => {
    if (menu.hidden || !matches.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % matches.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + matches.length) % matches.length;
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      selectMatch(activeIndex);
      return;
    } else if (e.key === 'Escape') {
      closeMenu();
      return;
    } else {
      return;
    }

    menu.querySelectorAll('.roleOptionBtn').forEach((btn, i) => {
      btn.classList.toggle('is-highlighted', i === activeIndex);
    });
  });

  menu.addEventListener('mousedown', (e) => {
    const btn = e.target.closest('.roleOptionBtn');
    if (!btn) return;
    e.preventDefault();
    selectMatch(Number(btn.dataset.index));
  });

  input.addEventListener('blur', () => {
    setTimeout(closeMenu, 120);
  });

  return {
    reset: () => {
      clearTimeout(debounceTimer);
      requestSeq += 1;
      matches = [];
      closeMenu();
    },
  };
}

// ============================================================================
// 6. Drawer Controller & Form Submit
// ============================================================================
function buildEntryPayload(ctx) {
  const departments = Array.from(
    document.querySelectorAll('#departmentRow input[type="checkbox"]:checked')
  ).map((cb) => cb.value);

  const payload = {
    tab: ctx.tab,
    entityId: ctx.account.entityId,
    accountNo: ctx.account.number,
    email: (document.getElementById('newEmail')?.value || '').trim().toLowerCase(),
    departments,
    branch: (document.getElementById('officerBranch')?.value || '').trim(),
  };

  if (ctx.tab === 'd_list') {
    payload.distributionName = (document.getElementById('NewDistributionName')?.value || '').trim();
    payload.role = (document.getElementById('newOfficerRole')?.value || '').trim();
  } else if (ctx.tab === 'access') {
    payload.role = (document.getElementById('newOfficerRole')?.value || '').trim();
  }

  return payload;
}

async function saveManagementEntry(payload) {
  // Replace with your Edge Function / Supabase insert
  return { ok: true, id: `local-${Date.now()}`, payload };
}

function initAddDrawer(ctx, roleLookup) {
  const addNewBtn = document.getElementById('addNewBtn');
  const backdrop = document.getElementById('accountDrawerBackdrop');
  const closeBtn = document.getElementById('closeDrawerBtn');
  const form = document.getElementById('addMgmtEntryForm');
  const drawerIcon = document.getElementById('drawerIcon');
  const drawerTitle = document.getElementById('drawerTitle');
  const drawerAccountNumber = document.getElementById('drawerAccountNumber');

  function resetForm() {
    form?.reset();
    roleLookup?.reset();
  }

  function open() {
    if (!backdrop) return;
    resetForm();
    syncDrawerFields(ctx.tab);

    if (drawerTitle) drawerTitle.textContent = ctx.config.drawerTitle;
    if (drawerAccountNumber) drawerAccountNumber.textContent = ctx.account.number || '—';
    if (drawerIcon) {
      drawerIcon.className = `accountIcon ${ctx.config.iconClass}`;
      drawerIcon.innerHTML = `<i class="${ctx.config.iconFa}"></i>`;
    }

    backdrop.hidden = false;
  }

  function close() {
    if (!backdrop) return;
    roleLookup?.reset();
    backdrop.hidden = true;
  }

  addNewBtn?.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);

  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop && !backdrop.hidden) close();
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;

    const payload = buildEntryPayload(ctx);
    if (!payload.email) return;

    const result = await saveManagementEntry(payload);
    if (!result?.ok) return;

    // Optimistic preview in the current list
    const nextItem = {
      id: result.id,
      name: ctx.tab === 'd_list' ? payload.distributionName || payload.email : payload.email,
      detail:
        ctx.tab === 'd_list'
          ? payload.email
          : payload.role || payload.departments.join(', ') || payload.branch || 'Assigned',
    };
    ctx.config.samples.unshift(nextItem);
    renderList(ctx);
    close();
  });

  return { open, close, resetForm };
}

// ============================================================================
// 7. Entrypoint
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  const session = createSessionContext();
  const ctx = getPageContext(session);
  const searchInput = document.getElementById('SearchInput');

  syncHeader(ctx);
  syncDrawerFields(ctx.tab);
  renderList(ctx);
  initFilter();

  const roleLookup = createRoleLookup(fetchMatchingRolesFromDb);
  const drawer = initAddDrawer(ctx, roleLookup);

  const switcher = initTabSwitcher(ctx, session, (nextCtx) => {
    drawer.close();
    if (searchInput) searchInput.value = '';
    syncHeader(nextCtx);
    syncDrawerFields(nextCtx.tab);
    renderList(nextCtx);
  });

  // Temporary local remove handler (swap with Edge Function later)
  document.getElementById('accountsList')?.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('.removeItemBtn');
    if (!removeBtn) return;
    removeBtn.closest('.accountCard')?.remove();
  });

  window.NGIAccountMgmt = { session, ctx, drawer, switcher, roleLookup };
});