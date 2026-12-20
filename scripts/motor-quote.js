// Live referral code should be populated once account lookup resolves.
let referralCode = 'direct';

/**
 * Expands the click target for "Apply Custom Rates & Discounts" to the full
 * `.toggleCustom` bar without double-toggling native checkbox/label clicks.
 */
document.addEventListener('click', function (e) {
  const target = e.target;
  if (!(target instanceof Element)) return;

  // Let native label/input handling run untouched.
  if (target.closest('label, input[type="checkbox"]')) return;

  const bar = target.closest('#toggleCustom, .toggleCustom');
  if (!bar) return;

  const checkbox = bar.querySelector('#customToggle, .toggleSwitch');
  if (!(checkbox instanceof HTMLInputElement)) return;

  checkbox.checked = !checkbox.checked;
  checkbox.dispatchEvent(new Event('change', { bubbles: true }));
});

/**
 * Normalizes UI-facing strings to Proper Case while keeping acronyms/short
 * insurance codes readable when needed.
 */
function toProperCase(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Normalizes values destined for the database or API payloads to lowercase.
 */
function toDbValue(value = '') {
  return String(value).trim().toLowerCase();
}

/**
 * Resolves the active workspace mode from ?mode= (persisted in sessionStorage)
 * so renewals, new business, and other flows behave consistently across views.
 */
function getWorkspaceMode() {
  const params = new URLSearchParams(window.location.search);
  const urlMode = toDbValue(params.get('mode') || '');

  if (urlMode) {
    sessionStorage.setItem('ngi_workspace_mode', urlMode);
    return urlMode;
  }

  return toDbValue(sessionStorage.getItem('ngi_workspace_mode') || 'new');
}

const currentMode = getWorkspaceMode();
const transactionType = currentMode === 'renew' ? 'renew' : 'new';


/**
 * Syncs sidebar active states and the Classes back-link so the user's mode
 * survives multi-page navigation.
 */
function syncModeNavigation(mode) {
  const navMap = {
    new: document.getElementById('newCoverBtn'),
    renew: document.getElementById('renewCoverBtn'),
    keyfacts: document.getElementById('keyFactsBtn'),
  };

  document.querySelectorAll('.mainMenuItems .navItem').forEach((el) => {
    el.classList.remove('active');
  });

  navMap[mode]?.classList.add('active');

  const backBtn = document.getElementById('backToClassesBtn');
  if (backBtn) {
    backBtn.href = `cover-classes.html?mode=${encodeURIComponent(mode)}`;
  }
}

/**
 * Resets dependent quote panels and rebuilds coverType options based on the
 * selected vehicle category, transaction mode, and referral eligibility.
 * Option values use lowercase DB keys; labels use Proper Case.
 */
function setCoverOptions() {
  const categoryEl = document.getElementById('vehicleCategory');
  const coverTypeEl = document.getElementById('coverType');
  if (!categoryEl || !coverTypeEl) return;

  // Reset dependent sections whenever category changes so stale fields don't linger.
  const resetIds = ['quotationForm3', 'toggleCustom', 'quotationForm2'];
  resetIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const customToggleEl = document.getElementById('customToggle');
  if (customToggleEl) customToggleEl.checked = false;

  const seatsEl = document.getElementById('seats');
  if (seatsEl) seatsEl.style.display = '';

  const category = toDbValue(categoryEl.value);
  const isRenew = transactionType === 'renew';
  const allowComprehensive = !isRenew || toDbValue(referralCode) === 'direct';

  coverTypeEl.replaceChildren();

  const placeholder = new Option('Select Cover Type', '');
  placeholder.disabled = true;
  placeholder.selected = true;
  coverTypeEl.add(placeholder);

  const addCoverOption = (label, dbValue) => {
    coverTypeEl.add(new Option(toProperCase(label), toDbValue(dbValue)));
  };

  if (!category) return;

  if (allowComprehensive) {
    addCoverOption('Comprehensive', 'comp');
  }

  addCoverOption('Third Party Only', 'tpo');

  if (category === 'private') {
    addCoverOption('Yafewa Third Party Only', 'yafewa');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  syncModeNavigation(currentMode);
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'vehicleCategory') {
    setCoverOptions();
  }
});

/**
 * Populates available cover periods based on the selected cover type.
 * Uses lowercase DB keys ("12", "9", "6", "3") with Proper Case labels.
 */
function setCoverPeriod() {
  const coverTypeEl = document.getElementById('coverType');
  const coverPeriodEl = document.getElementById('coverPeriod');
  if (!coverTypeEl || !coverPeriodEl) return;

  const selectedCover = toDbValue(coverTypeEl.value);

  coverPeriodEl.replaceChildren();
  coverPeriodEl.add(new Option('1 Year', '12'));

  // Short-term periods apply only to Yafewa Third Party policies.
  if (selectedCover === 'yafewa') {
    coverPeriodEl.add(new Option('9 Months', '9'));
    coverPeriodEl.add(new Option('6 Months', '6'));
    coverPeriodEl.add(new Option('3 Months', '3'));
  }
}

document.addEventListener('change', (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;

  if (target.id === 'coverType') {
    setCoverPeriod();
  }
});


/**
 * Formats currency/limit inputs with thousands commas while preserving a
 * single decimal point for UI display.
 */
function formatNumberWithCommas(value = '') {
  if (!value) return '';

  let cleaned = String(value).replace(/[^\d.]/g, '');
  cleaned = cleaned.replace(/(\..*)\./g, '$1');

  const parts = cleaned.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return parts.join('.');
}

/**
 * Converts a formatted UI number/percent string into a raw numeric value
 * (lowercase/numeric-safe) for quote math and database payloads.
 */
function parseQuoteNumber(value = '') {
  const numeric = Number(String(value).replace(/[,%]/g, '').trim());
  return Number.isFinite(numeric) ? numeric : 0;
}

/**
 * Currency & liability limit inputs: live comma formatting + caret restore.
 */
document.addEventListener('input', function (e) {
  const ids = [
    'bodilyInjury',
    'propertyDamage',
    'lossOfUse',
    'legalDefense',
    'partyParty',
    'value',
    'amountPaid',
    'marketValue',
  ];
  if (!ids.includes(e.target.id)) return;

  const input = e.target;
  const cursorPos = input.selectionStart;
  const oldLength = input.value.length;

  input.value = formatNumberWithCommas(input.value);

  const newLength = input.value.length;
  input.selectionEnd = cursorPos + (newLength - oldLength);
});

/**
 * Custom rate & discount inputs: live % / comma formatting with [0, 100] clamp.
 */
document.addEventListener('input', function (e) {
  const id = e.target?.id;
  if (!id) return;

  const dynamicFields = ['customRate', 'basicDiscount', 'totalDiscount'];
  if (!dynamicFields.includes(id)) return;

  const input = e.target;
  let value = input.value || '';
  const cursorPos = input.selectionStart;
  const oldLength = value.length;

  const isCustomRate = id === 'customRate';
  const hasPercent = value.includes('%');

  value = value.replace(/[^\d.%]/g, '');
  value = value.replace(/%+/g, '%');
  value = value.replace(/(\..*)\./g, '$1');

  if (hasPercent) {
    value = value.replace(/%/g, '') + '%';
  }

  // Clamp customRate to 0-100 without commas.
  if (isCustomRate) {
    const num = parseFloat(value);
    if (!Number.isNaN(num)) {
      if (num > 100) value = '100%';
      if (num < 0) value = '0%';
    }
  }

  // Clamp any explicit percentage value to 0-100.
  if (value.endsWith('%')) {
    const num = parseFloat(value);
    if (!Number.isNaN(num)) {
      if (num > 100) value = '100%';
      if (num < 0) value = '0%';
    }
  }

  // Format raw amounts with commas while keeping % values unformatted.
  if (!value.endsWith('%')) {
    const parts = value.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    value = parts.join('.');
  }

  input.value = value;
  input.selectionEnd = cursorPos + (value.length - oldLength);
});

/**
 * Finalizes rate/discount fields on blur (clamps customRate, appends % under 100).
 */
document.addEventListener('blur', function (e) {
  const id = e.target?.id;
  if (!id) return;

  const percentFields = ['customRate', 'basicDiscount', 'totalDiscount'];
  if (!percentFields.includes(id)) return;

  const input = e.target;
  const value = input.value;
  if (!value || value.includes('%')) return;

  const num = parseFloat(value.replace(/,/g, ''));
  if (Number.isNaN(num)) return;

  if (id === 'customRate') {
    const clamped = Math.min(100, Math.max(0, num));
    input.value = `${clamped}%`;
    return;
  }

  // Match original behavior: auto-append % only when below 100.
  if (num < 100) {
    input.value = `${num}%`;
  }
}, true);




//Discounts & Customization//


const LIMIT_FIELD_IDS = [
  'bodilyInjury',
  'legalDefense',
  'partyParty',
  'propertyDamage',
  'lossOfUse',
];

const DEFAULT_LIMITS = {
  bodilyInjury: 5000000,
  legalDefense: 1000000,
  partyParty: 1000000,
  stdPropertyDamage: 3000000,
  yafewaPropertyDamage: 1000000,
  stdLossOfUse: 100000,
  yafewaLossOfUse: 50000,
};

/**
 * Batch-updates element display styles from a { id: displayValue } map so
 * show/hide rules stay readable and easy to extract into a UI helper later.
 */
function setDisplayMap(visibilityMap) {
  Object.entries(visibilityMap).forEach(([id, display]) => {
    const el = document.getElementById(id);
    if (el) el.style.display = display;
  });
}

/**
 * Locks or unlocks third-party and legal liability inputs together, and
 * populates their default values according to the selected cover type.
 * Can be called standalone with `isEditable` or with `coverKey` to fill defaults.
 */
function syncLiabilityLimits({ coverKey, isEditable } = {}) {
  const normalizedCover = toDbValue(coverKey ?? document.getElementById('coverType')?.value ?? '');
  if (!normalizedCover) return;

  const isYafewa = normalizedCover === 'yafewa';
  const editable = typeof isEditable === 'boolean' ? isEditable : !isYafewa;

  const values = {
    bodilyInjury: DEFAULT_LIMITS.bodilyInjury,
    legalDefense: DEFAULT_LIMITS.legalDefense,
    partyParty: DEFAULT_LIMITS.partyParty,
    propertyDamage: isYafewa ? DEFAULT_LIMITS.yafewaPropertyDamage : DEFAULT_LIMITS.stdPropertyDamage,
    lossOfUse: isYafewa ? DEFAULT_LIMITS.yafewaLossOfUse : DEFAULT_LIMITS.stdLossOfUse,
  };

  LIMIT_FIELD_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;

    if (Object.prototype.hasOwnProperty.call(values, id)) {
      el.value = values[id].toLocaleString();
    }
    el.readOnly = !editable;
    el.classList.toggle('lockedField', !editable);
  });
}

/**
 * Shows or hides optional vehicle fields, customisation panels, and notices
 * based on the active lowercase coverType value, then syncs default limits.
 */
function displaySelectedElements() {
  const coverTypeEl = document.getElementById('coverType');
  if (!coverTypeEl) return;

  const selectedCover = toDbValue(coverTypeEl.value);
  const customToggleEl = document.getElementById('customToggle');
  const noticeTwoEl = document.getElementById('notice2');

  if (customToggleEl) customToggleEl.checked = false;

  if (!selectedCover) {
    setDisplayMap({
      quotationForm3: 'none',
      toggleCustom: 'none',
      quotationForm2: 'none',
      vValue: 'none',
    });
    return;
  }

  const hasReferral = Boolean(String(referralCode || '').trim());
  const isYafewa = selectedCover === 'yafewa';
  const isComp = selectedCover === 'comp';

  // Base layout shared across active cover types; only deltas differ below.
  setDisplayMap({
    quotationForm3: 'flex',
    quotationForm2: 'none',
    notice1: '',
    vValue: isComp ? '' : 'none',
    toggleCustom: !isYafewa && hasReferral ? 'flex' : 'none',
    trailerOption: isYafewa ? 'none' : '',
    passengerOption: isYafewa ? 'none' : '',
    geoExtension: isComp ? '' : 'none',
    customRateDiv: isComp ? '' : 'none',
  });

  if (noticeTwoEl) {
    noticeTwoEl.textContent = isYafewa
      ? 'These Are The Third Party And Legal Liability Limits For This Cover.'
      : 'You May Increase The Pre-Provided Third Party And Legal Liability Limits For Extra Premium.';
  }

  syncLiabilityLimits({ coverKey: selectedCover, isEditable: !isYafewa });
}

document.addEventListener('change', (e) => {
  if (e.target?.id === 'coverType') {
    displaySelectedElements();
  }
});



/**
 * Toggles the custom rates/discounts panel (`#quotationForm2`) and records
 * `customEnabled` on the active vehicle entry.
 */
document.addEventListener('change', function (e) {
  const target = e.target;
  if (!(target instanceof Element) || target.id !== 'customToggle') return;

  const enabled = Boolean(target.checked);
  const vehicle = ensureVehicleState(currentIndex);
  vehicle.customEnabled = enabled;

  const form = document.getElementById('quotationForm2');
  if (!form) return;

  if (enabled) {
    form.style.display = 'flex';
  } else {
    hideCustomFeatures();
  }
});

/**
 * Hides the custom rates/discounts panel without wiping the vehicle's stored
 * custom flag before cleanup runs.
 */
function hideCustomFeatures() {
  const form = document.getElementById('quotationForm2');
  if (form) form.style.display = 'none';

  cleanHiddenFieldsBeforeSave();
}

/**
 * Clears or resets inputs whose wrapper sections are currently hidden so stale
 * optional values are not included in quote math or lowercase DB payloads.
 */
function cleanHiddenFieldsBeforeSave() {
  const isHidden = (id) => {
    const el = document.getElementById(id);
    if (!el) return false;
    return window.getComputedStyle(el).display === 'none';
  };

  // Vehicle value applies only to Comprehensive cover.
  if (isHidden('vValue')) {
    const valueEl = document.getElementById('value');
    if (valueEl) valueEl.value = '';
  }

  // Custom rates & discounts are only valid while `#quotationForm2` is visible.
  if (isHidden('quotationForm2')) {
    ['customRate', 'basicDiscount', 'totalDiscount'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  }

  // Optional add-ons default to lowercase `'no'` (matching your HTML checkbox IDs
  // while keeping legacy select IDs safe if present).
  const addonMap = [
    { wrapperId: 'trailerOption', checkboxId: 'includeTrailer', selectId: 'trailerSelect', stateKey: 'trailer' },
    { wrapperId: 'passengerOption', checkboxId: 'passengerLiability', selectId: 'passengerSelect', stateKey: 'passenger' },
    { wrapperId: 'geoExtension', checkboxId: 'geoExtensionCheck', selectId: 'geoSelect', stateKey: 'geoExtension' },
  ];

  const vehicle = ensureVehicleState(currentIndex);

  addonMap.forEach(({ wrapperId, checkboxId, selectId, stateKey }) => {
    if (!isHidden(wrapperId)) return;

    const checkboxEl = document.getElementById(checkboxId);
    if (checkboxEl instanceof HTMLInputElement) checkboxEl.checked = false;

    const selectEl = document.getElementById(selectId);
    if (selectEl) selectEl.value = toDbValue('no');

    vehicle[stateKey] = toDbValue('no');
  });
}



// ==========================================================================
// Quote Totals & Multi-Vehicle State
// ==========================================================================

/**
 * Aggregated totals across all vehicles in the active quotation.
 * Stored as raw numbers so calculation and payload helpers stay consistent.
 */
const quoteTotals = {
  premium: 0,
  stamp: 0,
  dmvic: 0,
  sticker: 0,
};

const MAX_VEHICLES = 10;
const MOTOR_QUOTE_DRAFT_KEY = 'ngi_motor_quote_draft';
const GENERATED_QUOTE_KEY = 'ngi_generated_quote';
let vehicles = [];
let currentIndex = 0;
let vehicleFormStates = [];
let quoteGenerated = false;

/**
 * Ensures the active vehicle entry exists in `vehicles` before mutating it.
 */
function ensureVehicleState(index = currentIndex) {
  if (!vehicles[index]) {
    vehicles[index] = createVehicleState();
  }
  return vehicles[index];
}

/**
 * Captures the active form values separately from validated quote records so
 * users can move between incomplete vehicle entries without losing their work.
 */
function captureVehicleFormState() {
  const form = document.getElementById('motorQuoteForm');
  if (!form) throw new Error('Vehicle form is unavailable.');

  return Array.from(form.querySelectorAll('input, select, textarea')).reduce((state, control) => {
    if (!control.id) return state;

    state[control.id] =
      control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)
        ? { checked: control.checked }
        : { value: control.value };
    return state;
  }, {});
}

/**
 * Builds an empty vehicle draft from the form's declared HTML defaults.
 */
function createBlankVehicleFormState() {
  const form = document.getElementById('motorQuoteForm');
  if (!form) throw new Error('Vehicle form is unavailable.');

  return Array.from(form.querySelectorAll('input, select, textarea')).reduce((state, control) => {
    if (!control.id) return state;

    if (control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)) {
      state[control.id] = { checked: control.defaultChecked };
    } else if (control instanceof HTMLSelectElement) {
      const defaultOption = Array.from(control.options).find((option) => option.defaultSelected);
      const value = ['coverType', 'coverPeriod'].includes(control.id)
        ? ''
        : defaultOption?.value ?? control.options[0]?.value ?? '';
      state[control.id] = { value };
    } else {
      state[control.id] = { value: control.defaultValue };
    }

    return state;
  }, {});
}

/**
 * Restores a draft in dependency order so category, cover, and period options
 * exist before their saved selections are applied.
 */
function restoreVehicleFormState(state) {
  const form = document.getElementById('motorQuoteForm');
  if (!form) throw new Error('Vehicle form is unavailable.');

  Array.from(form.querySelectorAll('input, select, textarea')).forEach((control) => {
    if (control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)) {
      control.checked = control.defaultChecked;
    } else if (control instanceof HTMLSelectElement) {
      const defaultOption = Array.from(control.options).find((option) => option.defaultSelected);
      control.value = defaultOption?.value ?? control.options[0]?.value ?? '';
    } else {
      control.value = control.defaultValue;
    }
  });

  const categoryEl = document.getElementById('vehicleCategory');
  if (categoryEl) categoryEl.value = state.vehicleCategory?.value ?? '';
  setCoverOptions();

  const coverTypeEl = document.getElementById('coverType');
  if (coverTypeEl) coverTypeEl.value = state.coverType?.value ?? '';
  setCoverPeriod();
  displaySelectedElements();

  Array.from(form.querySelectorAll('input, select, textarea')).forEach((control) => {
    if (!control.id || !state[control.id]) return;

    const savedValue = state[control.id];
    if (control instanceof HTMLInputElement && ['checkbox', 'radio'].includes(control.type)) {
      control.checked = Boolean(savedValue.checked);
    } else {
      control.value = savedValue.value ?? '';
    }
  });

  const customToggle = document.getElementById('customToggle');
  const customSection = document.getElementById('quotationForm2');
  const customEnabled = customToggle instanceof HTMLInputElement && customToggle.checked;
  if (customSection && customEnabled) customSection.style.display = 'flex';
  ensureVehicleState(currentIndex).customEnabled = customEnabled;
}

/**
 * Creates a fresh vehicle record without carrying over values from another row.
 */
function createVehicleState() {
  return {
    customEnabled: false,
    trailer: 'no',
    passenger: 'no',
    geoExtension: 'no',
  };
}

/**
 * Keeps quote drafts available while moving between the entry and preview pages.
 */
function saveMotorQuoteDraft() {
  try {
    vehicleFormStates[currentIndex] = captureVehicleFormState();
    sessionStorage.setItem(MOTOR_QUOTE_DRAFT_KEY, JSON.stringify({
      vehicles,
      vehicleFormStates,
      currentIndex,
      mode: currentMode,
    }));
    return true;
  } catch (error) {
    console.error('Unable to save the motor quote draft:', error);
    showInfo('Unable To Save Quote Details For Navigation. Please Try Again.', 'error');
    return false;
  }
}

/**
 * Restores a saved quote draft after returning from the standalone preview page.
 */
function restoreMotorQuoteDraft() {
  let rawDraft;
  try {
    rawDraft = sessionStorage.getItem(MOTOR_QUOTE_DRAFT_KEY);
  } catch (error) {
    console.error('Unable to access the saved motor quote draft:', error);
    showInfo('Unable To Load Saved Quote Details.', 'error');
    return false;
  }

  if (!rawDraft) return false;

  try {
    const draft = JSON.parse(rawDraft);
    if (
      !Array.isArray(draft.vehicles) ||
      !Array.isArray(draft.vehicleFormStates) ||
      !Number.isInteger(draft.currentIndex) ||
      draft.currentIndex < 0 ||
      draft.currentIndex >= draft.vehicles.length ||
      draft.currentIndex >= draft.vehicleFormStates.length ||
      draft.vehicleFormStates.length !== draft.vehicles.length ||
      draft.vehicles.length === 0 ||
      draft.vehicles.length > MAX_VEHICLES ||
      draft.mode !== currentMode
    ) {
      throw new Error('Saved quote draft has an invalid structure.');
    }

    vehicles = draft.vehicles;
    vehicleFormStates = draft.vehicleFormStates;
    currentIndex = draft.currentIndex;
    restoreVehicleFormState(vehicleFormStates[currentIndex]);
    return true;
  } catch (error) {
    console.error('Unable to restore the motor quote draft:', error);
    try {
      sessionStorage.removeItem(MOTOR_QUOTE_DRAFT_KEY);
      sessionStorage.removeItem(GENERATED_QUOTE_KEY);
    } catch (storageError) {
      console.error('Unable to clear the invalid motor quote draft:', storageError);
    }
    showInfo('Saved Quote Details Could Not Be Restored. Please Enter Them Again.', 'error');
    return false;
  }
}

/**
 * Updates the dock according to whether the current quote has been generated.
 */
function setQuoteNavigationState(isGenerated) {
  quoteGenerated = isGenerated;
  const nextButton = document.getElementById('nextStepBtn');
  if (!nextButton) return;

  nextButton.disabled = !quoteGenerated;
}

/**
 * Invalidates a generated quote whenever its source details are edited.
 */
function invalidateGeneratedQuote() {
  if (!quoteGenerated) return;

  try {
    sessionStorage.removeItem(GENERATED_QUOTE_KEY);
  } catch (error) {
    console.error('Unable to invalidate the generated quote:', error);
    showInfo('Unable To Update Quote Status. Generate The Quote Again Before Continuing.', 'error');
  }
  setQuoteNavigationState(false);
}

/**
 * Validates and saves every vehicle entry before enabling quote navigation.
 */
function saveAllVehiclesForQuote() {
  const originalIndex = currentIndex;
  vehicleFormStates[currentIndex] = captureVehicleFormState();

  for (let index = 0; index < vehicles.length; index += 1) {
    currentIndex = index;
    restoreVehicleFormState(vehicleFormStates[index] || createBlankVehicleFormState());
    if (!saveForm()) {
      renderVehiclePagination();
      return false;
    }
  }

  currentIndex = originalIndex;
  restoreVehicleFormState(vehicleFormStates[currentIndex]);
  renderVehiclePagination();
  return true;
}

/**
 * Marks the current validated quote as ready for the standalone preview page.
 */
function saveGeneratedQuote() {
  if (!saveAllVehiclesForQuote()) return;
  if (!saveMotorQuoteDraft()) return;

  try {
    sessionStorage.setItem(GENERATED_QUOTE_KEY, JSON.stringify({
      vehicles,
      mode: currentMode,
      generatedAt: new Date().toISOString(),
    }));
    setQuoteNavigationState(true);
    showInfo('Quote Details Saved. Continue To Preview Your Premium Tables.');
  } catch (error) {
    console.error('Unable to save the generated quote:', error);
    setQuoteNavigationState(false);
    showInfo('Unable To Save Quote Details. Please Try Again.', 'error');
  }
}

/**
 * Loads generated quote state and binds the quote-step dock navigation.
 */
function initializeQuoteNavigation() {
  const previousButton = document.getElementById('prevStepBtn');
  const nextButton = document.getElementById('nextStepBtn');
  if (previousButton) previousButton.disabled = true;

  let generatedQuote = null;
  try {
    const storedQuote = sessionStorage.getItem(GENERATED_QUOTE_KEY);
    generatedQuote = storedQuote ? JSON.parse(storedQuote) : null;
  } catch (error) {
    console.error('Unable to read the generated quote state:', error);
    try {
      sessionStorage.removeItem(GENERATED_QUOTE_KEY);
    } catch (storageError) {
      console.error('Unable to clear the unreadable generated quote:', storageError);
    }
  }

  setQuoteNavigationState(
    Boolean(
      generatedQuote &&
      generatedQuote.mode === currentMode &&
      Array.isArray(generatedQuote.vehicles) &&
      generatedQuote.vehicles.length
    )
  );

  nextButton?.addEventListener('click', () => {
    if (!quoteGenerated || !saveMotorQuoteDraft()) return;
    window.location.assign(`quotation-preview.html?mode=${encodeURIComponent(currentMode)}`);
  });

  document.addEventListener('input', (event) => {
    if (event.target instanceof Element && event.target.closest('#motorQuoteForm')) {
      invalidateGeneratedQuote();
    }
  });
  document.addEventListener('change', (event) => {
    if (event.target instanceof Element && event.target.closest('#motorQuoteForm')) {
      invalidateGeneratedQuote();
    }
  });
}

let workspaceToastTimer = null;
let pendingConfirmationAction = null;

/**
 * Displays an accessible in-page toast instead of a browser alert.
 */
function showInfo(message, type = 'info') {
  const toast = document.getElementById('workspaceToast');
  const icon = document.getElementById('workspaceToastIcon');
  const title = document.getElementById('workspaceToastTitle');
  const messageEl = document.getElementById('workspaceToastMessage');
  if (!toast || !icon || !title || !messageEl) {
    throw new Error('Workspace notification elements are unavailable.');
  }

  const isError = type === 'error';
  title.textContent = isError ? 'Something Went Wrong' : 'Notice';
  messageEl.textContent = String(message);
  const iconElement = document.createElement('i');
  iconElement.className = `fa-solid ${isError ? 'fa-circle-exclamation' : 'fa-circle-info'}`;
  icon.replaceChildren(iconElement);
  toast.classList.toggle('isError', isError);
  toast.hidden = false;

  window.clearTimeout(workspaceToastTimer);
  workspaceToastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, isError ? 6500 : 4500);
}

/**
 * Dismisses the toast and clears its pending automatic-dismiss timer.
 */
function dismissWorkspaceToast() {
  const toast = document.getElementById('workspaceToast');
  if (!toast) return;

  window.clearTimeout(workspaceToastTimer);
  workspaceToastTimer = null;
  toast.hidden = true;
}

/**
 * Opens a custom modal for actions that require explicit user confirmation.
 */
function showWorkspaceConfirmation({ title, message, confirmLabel, onConfirm }) {
  const dialog = document.getElementById('workspaceConfirmDialog');
  const titleEl = document.getElementById('workspaceConfirmTitle');
  const messageEl = document.getElementById('workspaceConfirmMessage');
  const confirmButton = document.getElementById('workspaceConfirmAccept');
  const cancelButton = document.getElementById('workspaceConfirmCancel');
  if (
    !(dialog instanceof HTMLDialogElement) ||
    !titleEl ||
    !messageEl ||
    !confirmButton ||
    !cancelButton ||
    typeof dialog.showModal !== 'function'
  ) {
    throw new Error('Workspace confirmation dialog is unavailable.');
  }

  titleEl.textContent = title;
  messageEl.textContent = message;
  confirmButton.textContent = confirmLabel;
  pendingConfirmationAction = onConfirm;
  dialog.showModal();
  cancelButton.focus();
}

/**
 * Closes the confirmation dialog and runs its action only after acceptance.
 */
function resolveWorkspaceConfirmation(confirmed) {
  const dialog = document.getElementById('workspaceConfirmDialog');
  if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return;

  const action = pendingConfirmationAction;
  pendingConfirmationAction = null;
  dialog.close();
  if (confirmed && typeof action === 'function') action();
}

/**
 * Binds notification dismissal and confirmation controls once the page is ready.
 */
function initializeWorkspaceNotifications() {
  document.getElementById('workspaceToastDismiss')?.addEventListener('click', dismissWorkspaceToast);

  const dialog = document.getElementById('workspaceConfirmDialog');
  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error('Workspace confirmation dialog is unavailable.');
  }

  document.getElementById('workspaceConfirmAccept')?.addEventListener('click', () => {
    resolveWorkspaceConfirmation(true);
  });
  document.getElementById('workspaceConfirmCancel')?.addEventListener('click', () => {
    resolveWorkspaceConfirmation(false);
  });
  document.getElementById('workspaceConfirmClose')?.addEventListener('click', () => {
    resolveWorkspaceConfirmation(false);
  });
  dialog.addEventListener('close', () => {
    pendingConfirmationAction = null;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) resolveWorkspaceConfirmation(false);
  });
}

document.addEventListener('DOMContentLoaded', initializeWorkspaceNotifications);

/**
 * Shows the shared Proper Case notice when the quote reaches its vehicle limit.
 */
function showVehicleLimitNotice() {
  showInfo('A Quote Can Include Up To 10 Vehicles.');
}

/**
 * Switches the active vehicle while saving its current draft first.
 */
function switchVehicle(index) {
  if (!Number.isInteger(index) || index < 0 || index >= vehicles.length) return;

  vehicleFormStates[currentIndex] = captureVehicleFormState();
  currentIndex = index;
  ensureVehicleState(currentIndex);
  restoreVehicleFormState(vehicleFormStates[currentIndex] || createBlankVehicleFormState());
  renderVehiclePagination();
}

/**
 * Adds a blank vehicle after the active one, unless the quote is at its limit.
 */
function addVehicle() {
  if (vehicles.length >= MAX_VEHICLES) {
    showVehicleLimitNotice();
    return;
  }

  invalidateGeneratedQuote();
  vehicleFormStates[currentIndex] = captureVehicleFormState();
  currentIndex += 1;
  vehicles.splice(currentIndex, 0, createVehicleState());
  vehicleFormStates.splice(currentIndex, 0, createBlankVehicleFormState());
  restoreVehicleFormState(vehicleFormStates[currentIndex]);
  renderVehiclePagination();
}

/**
 * Duplicates the active vehicle draft immediately after it and activates the copy.
 */
function duplicateVehicle() {
  if (vehicles.length >= MAX_VEHICLES) {
    showVehicleLimitNotice();
    return;
  }

  invalidateGeneratedQuote();
  const activeFormState = captureVehicleFormState();
  vehicleFormStates[currentIndex] = activeFormState;
  const duplicateFormState = Object.fromEntries(
    Object.entries(activeFormState).map(([id, value]) => [id, { ...value }])
  );
  const duplicateVehicleState = { ...ensureVehicleState(currentIndex) };

  currentIndex += 1;
  vehicles.splice(currentIndex, 0, duplicateVehicleState);
  vehicleFormStates.splice(currentIndex, 0, duplicateFormState);
  restoreVehicleFormState(duplicateFormState);
  renderVehiclePagination();
}

/**
 * Deletes the active vehicle; deleting the final entry resets it to a blank draft.
 */
function deleteVehicle() {
  const isOnlyVehicle = vehicles.length === 1;
  const message = isOnlyVehicle
    ? 'This Is The Only Vehicle. Remove Its Details And Start Over?'
    : 'Delete This Vehicle?';
  showWorkspaceConfirmation({
    title: 'Delete Vehicle',
    message,
    confirmLabel: 'Delete',
    onConfirm: () => {
      invalidateGeneratedQuote();
      if (isOnlyVehicle) {
        vehicles[0] = createVehicleState();
        vehicleFormStates[0] = createBlankVehicleFormState();
        currentIndex = 0;
      } else {
        vehicles.splice(currentIndex, 1);
        vehicleFormStates.splice(currentIndex, 1);
        currentIndex = Math.max(0, currentIndex - 1);
      }

      restoreVehicleFormState(vehicleFormStates[currentIndex]);
      renderVehiclePagination();
    },
  });
}




/**
 * Returns a boolean/lowercase checkbox state for payloads and rules.
 * Kept as a single helper so checkbox reads stay consistent across validation
 * and saving.
 */
function getCheckboxState(id) {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement && el.checked ? 'yes' : 'no';
}

/**
 * Clears previous validation highlights and inline messages before a new pass.
 */
/**
 * Clears previous validation highlights, ARIA flags, and inline error labels
 * across both native controls and custom-select wrappers.
 */
function clearFieldErrors() {
  document.querySelectorAll('.fieldError').forEach((el) => {
    el.classList.remove('fieldError');
  });

  document.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
  });

  document.querySelectorAll('.fieldErrorText').forEach((el) => el.remove());

  if (typeof clearError === 'function' && clearError !== clearFieldErrors) {
    clearError();
  }
}

/**
 * Marks a single control as invalid and attaches a concise Proper Case helper
 * message inside its `.quotationDiv` wrapper (or custom-select wrapper).
 */
function markFieldError(el, message) {
  if (!(el instanceof Element)) return;

  const wrapper = el.closest('.customSelect') || el;
  wrapper.classList.add('fieldError');
  el.setAttribute('aria-invalid', 'true');

  const container = el.closest('.quotationDiv') || el.parentElement;
  if (!container) return;

  const existing = container.querySelector('.fieldErrorText');
  if (existing) {
    existing.textContent = message;
    return;
  }

  const msg = document.createElement('small');
  msg.className = 'fieldErrorText';
  msg.textContent = message;
  container.appendChild(msg);
}

/**
 * Validates all required vehicle fields in one pass, highlighting every
 * offending control at once instead of returning on the first error.
 * Returns normalized lowercase/numeric fields on success, or null on failure.
 */
function validateForm(currentYear = new Date().getFullYear()) {
  clearFieldErrors();

  const normalizeDb = (val) =>
    typeof toDbValue === 'function'
      ? toDbValue(val)
      : String(val || '').trim().toLowerCase();

  const parseAmount = (val) => {
    if (typeof parseQuoteNumber === 'function') return parseQuoteNumber(val);
    const num = Number(String(val || '').replace(/[,%]/g, '').trim());
    return Number.isFinite(num) ? num : 0;
  };

  const elBrand = document.getElementById('vehicleBrand');
  const elCategory = document.getElementById('vehicleCategory');
  const elCover = document.getElementById('coverType');
  const elPeriod = document.getElementById('coverPeriod');
  const elYear = document.getElementById('makeYear');
  const elSeats = document.getElementById('noSeats');
  const elValue = document.getElementById('value');
  const elRegNo = document.getElementById('regNumber');

  const brand = normalizeDb(elBrand?.value || '');
  const category = normalizeDb(elCategory?.value || '');
  const cover = normalizeDb(elCover?.value || '');
  const period = normalizeDb(elPeriod?.value || '');
  const yearRaw = elYear?.value?.trim() || '';
  const year = yearRaw ? Number(yearRaw) : null;
  const seats = elSeats?.value?.trim() || '';
  const passengers = getCheckboxState('passengerLiability');
  const regNumber = elRegNo?.value?.trim() || '';
  const valueNumeric = parseAmount(elValue?.value || '');

  const errors = [];
  const addError = (el, message) => {
    markFieldError(el, message);
    errors.push(message);
  };

  if (!regNumber) addError(elRegNo, 'Provide Registration Number');
  if (!brand && cover !== 'yafewa') addError(elBrand, 'Select Vehicle Brand');
  if (!category) addError(elCategory, 'Select Category');
  if (!cover) addError(elCover, 'Select Cover Type');
  if (!period) addError(elPeriod, 'Select Cover Period');

  if (cover === 'comp' && !year) {
    addError(elYear, 'Provide Year Of Make');
  } else if (year !== null && (!Number.isFinite(year) || year > currentYear)) {
    addError(elYear, 'Year Of Make Cannot Be In Future');
  }

  if (passengers === 'yes' && !seats) {
    addError(elSeats, 'Provide Number Of Seats');
  }

  if (cover === 'comp' && valueNumeric <= 0) {
    addError(elValue, 'Provide Vehicle Value');
  }

  if (errors.length > 0) {
    const firstInvalid = document.querySelector('.fieldError');
    if (firstInvalid instanceof HTMLElement) {
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    showInfo(
      `Please Fix ${errors.length} Highlighted Field${errors.length > 1 ? 's' : ''}: ${errors.join(' • ')}`,
      'error'
    );
    return null;
  }

  return {
    brand,
    category,
    cover,
    period,
    year,
    seats,
    value: valueNumeric,
  };
}

/**
 * Renders a compact, interactive numbered window for all vehicles in the quote.
 */
function renderVehiclePagination() {
  const paginationEl = document.getElementById('quotePagination');
  if (!paginationEl) return;

  paginationEl.replaceChildren();

  const maxVisibleButtons = window.matchMedia('(max-width: 680px)').matches ? 5 : 7;
  const visibleCount = Math.min(maxVisibleButtons, vehicles.length);
  const currentPosition = Math.max(0, currentIndex);
  const startPosition = Math.max(
    0,
    Math.min(currentPosition - 1, vehicles.length - visibleCount)
  );
  const endPosition = startPosition + visibleCount;

  const appendEllipsis = () => {
    const ellipsis = document.createElement('span');
    ellipsis.className = 'pageEllipsis';
    ellipsis.setAttribute('aria-hidden', 'true');
    ellipsis.textContent = '...';
    paginationEl.appendChild(ellipsis);
  };

  if (startPosition > 0) appendEllipsis();

  vehicles.slice(startPosition, endPosition).forEach((_, offset) => {
    const index = startPosition + offset;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(index + 1);
    button.dataset.vehicleIndex = String(index);
    button.setAttribute('aria-label', `Vehicle ${index + 1}`);

    if (index === currentIndex) {
      button.classList.add('active');
      button.setAttribute('aria-current', 'page');
    }

    paginationEl.appendChild(button);
  });

  if (endPosition < vehicles.length) appendEllipsis();

  const countsEl = document.getElementById('counts');
  if (countsEl) countsEl.textContent = `${currentIndex + 1} of ${vehicles.length}`;

  const addButton = document.getElementById('addBtn');
  const duplicateButton = document.getElementById('duplicateBtn');
  if (addButton) addButton.disabled = vehicles.length >= MAX_VEHICLES;
  if (duplicateButton) duplicateButton.disabled = vehicles.length >= MAX_VEHICLES;
}

window.addEventListener('resize', renderVehiclePagination);

/**
 * Connects vehicle actions and initializes the first editable vehicle draft.
 */
function initializeVehicleActions() {
  displaySelectedElements();
  const restoredDraft = restoreMotorQuoteDraft();
  if (!restoredDraft && vehicles.length === 0) vehicles.push(createVehicleState());
  if (!restoredDraft && vehicleFormStates.length === 0) {
    vehicleFormStates.push(captureVehicleFormState());
  }
  ensureVehicleState(currentIndex);

  document.getElementById('addBtn')?.addEventListener('click', addVehicle);
  document.getElementById('deleteBtn')?.addEventListener('click', deleteVehicle);
  document.getElementById('duplicateBtn')?.addEventListener('click', duplicateVehicle);
  document.getElementById('quotePagination')?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const button = target.closest('button[data-vehicle-index]');
    if (!button) return;

    switchVehicle(Number(button.dataset.vehicleIndex));
  });

  renderVehiclePagination();
}

document.addEventListener('DOMContentLoaded', initializeVehicleActions);
document.addEventListener('DOMContentLoaded', initializeQuoteNavigation);

/**
 * Clears hidden optional sections, runs batch validation across all required
 * vehicle fields, and persists the normalized vehicle record into
 * `vehicles[currentIndex]`.
 */
function saveForm(callback) {
  try {
    if (typeof cleanHiddenFieldsBeforeSave === 'function') {
      cleanHiddenFieldsBeforeSave();
    }

    const currentYear = new Date().getFullYear();
    const validated = validateForm(currentYear);
    if (!validated) return null;

    const vehicle = ensureVehicleState(currentIndex);
    const customToggle = document.getElementById('customToggle');
    const customEnabled =
      customToggle instanceof HTMLInputElement && customToggle.checked;

    const getTrimmedValue = (id) => {
      const el = document.getElementById(id);
      return el && 'value' in el ? String(el.value || '').trim() : '';
    };

    const parseAmount = (id) => {
      const raw = getTrimmedValue(id);
      if (typeof parseQuoteNumber === 'function') {
        return parseQuoteNumber(raw);
      }
      const numeric = Number(raw.replace(/[,%]/g, ''));
      return Number.isFinite(numeric) ? numeric : 0;
    };

    const normalizedCover =
      typeof toDbValue === 'function'
        ? toDbValue(validated.cover)
        : String(validated.cover || '').trim().toLowerCase();

    const normalizedBrand =
      typeof toDbValue === 'function'
        ? toDbValue(validated.brand)
        : String(validated.brand || '').trim().toLowerCase();

    const normalizedCategory =
      typeof toDbValue === 'function'
        ? toDbValue(validated.category)
        : String(validated.category || '').trim().toLowerCase();

    const normalizedPeriod =
      typeof toDbValue === 'function'
        ? toDbValue(validated.period)
        : String(validated.period || '').trim().toLowerCase();

    const isComprehensive = normalizedCover === 'comp';

    const savedVehicle = {
      ...vehicle,
      quoteOwner: validated.quoteOwner ?? vehicle.quoteOwner ?? '',
      brand: normalizedBrand,
      category: normalizedCategory,
      cover: normalizedCover,
      period: normalizedPeriod,
      year: validated.year,
      seats: validated.seats,
      value: isComprehensive ? validated.value : 0,
      vehicleModel: getTrimmedValue('vModel'),
      regNumber: getTrimmedValue('regNumber'),
      bodilyInjury: parseAmount('bodilyInjury'),
      propertyDamage: parseAmount('propertyDamage'),
      lossOfUse: parseAmount('lossOfUse'),
      legalDefense: parseAmount('legalDefense'),
      partyParty: parseAmount('partyParty'),
      geoExtension: getCheckboxState('geoExtensionCheck'),
      trailer: getCheckboxState('includeTrailer'),
      passenger: getCheckboxState('passengerLiability'),
      stickers: getCheckboxState('includeStickers'),
      customEnabled,
      customRate: customEnabled ? getTrimmedValue('customRate') : '',
      basicDiscount: customEnabled ? getTrimmedValue('basicDiscount') : '',
      totalDiscount: customEnabled ? getTrimmedValue('totalDiscount') : '',
    };

    vehicles[currentIndex] = savedVehicle;
    vehicleFormStates[currentIndex] = captureVehicleFormState();
    renderVehiclePagination();

    if (typeof callback === 'function') {
      callback(savedVehicle);
    }

    return savedVehicle;
  } catch (error) {
    console.error('[saveForm] Failed to save vehicle quote:', error);
    showInfo('Unable To Save Vehicle Details. Please Check Console.', 'error');
    return null;
  }
}

document.addEventListener('click', function (e) {
  const target = e.target;
  if (!(target instanceof Element)) return;

  const btn = target.closest('#genQuoteBtn');
  if (!btn) return;

  if (btn.closest('form')) e.preventDefault();
  saveGeneratedQuote();
});