const PREVIEW_GENERATED_QUOTE_KEY = 'ngi_generated_quote';
const SAVED_QUOTE_KEY_PREFIX = 'ngi_saved_motor_quote';

document.addEventListener('DOMContentLoaded', () => {
  const quotation = document.getElementById('quotation');
  const quotePreviewRoot = document.getElementById('quotePreviewRoot');
  const workspaceMain = document.getElementById('workspaceMain');
  const backToQuoteBtn = document.getElementById('backToQuoteBtn');
  const downloadQuoteBtn = document.getElementById('downloadQuoteBtn');
  const viewSavedQuoteBtn = document.getElementById('viewSavedQuoteBtn');
  const mode = typeof currentMode === 'string'
    ? currentMode
    : new URLSearchParams(window.location.search).get('mode') || 'new';

  if (backToQuoteBtn && workspaceMain) {
    backToQuoteBtn.addEventListener('click', showWorkspaceView);
  } else if (backToQuoteBtn instanceof HTMLAnchorElement) {
    backToQuoteBtn.href = `proposal-workspace.html?mode=${encodeURIComponent(mode)}`;
  }
  downloadQuoteBtn?.addEventListener('click', downloadQuotationPdf);
  viewSavedQuoteBtn?.addEventListener('click', openSavedQuote);

  const premiumColumns = [
    { key: '_index', label: '#' },
    { key: 'vehicleModel', label: 'Make & Model' },
    { key: 'regNumber', label: 'Reg. No.' },
    { key: 'usage', label: 'Usage' },
    { key: 'cover', label: 'Cover' },
    { key: 'sumInsured', label: 'Sum Insured', format: 'money' },
    { key: 'rate', label: 'Rate', format: 'percent' },
    { key: 'basicPremium', label: 'Basic Premium', format: 'money' },
    { key: 'trailer', label: 'Trailers', format: 'money' },
    { key: 'excessBuyBack', label: 'Excess BuyBack', format: 'money' },
    { key: 'passengerLiability', label: 'Passenger Liability', format: 'money' },
    { key: 'increasedLimits', label: 'Increased Limits', format: 'money' },
    { key: 'geoExtension', label: 'Geo Extension', format: 'money' },
    { key: 'discount', label: 'Discount', format: 'money', deduction: true },
    { key: 'vat', label: 'VAT', format: 'money' },
    { key: 'levy', label: 'Levy (3%)', format: 'money' },
    { key: 'totalPremium', label: 'Total Premium', format: 'money' },
  ];
  const alwaysVisibleColumns = new Set([
    '_index', 'vehicleModel', 'regNumber', 'cover',
    'basicPremium', 'totalPremium',
  ]);
  const coverLabels = {
    comp: 'Comprehensive',
    tpo: 'Third Party Only',
    yafewa: 'Yafewa Third Party Only',
  };

  function showQuotationView() {
    if (!quotePreviewRoot || !workspaceMain) return;
    workspaceMain.hidden = true;
    quotePreviewRoot.hidden = false;
  }

  function showWorkspaceView() {
    if (!quotePreviewRoot || !workspaceMain) return;
    quotePreviewRoot.hidden = true;
    workspaceMain.hidden = false;
  }

  async function getSavedQuoteKey() {
    if (!window.supabaseClient?.auth) {
      throw new Error('Your account could not be verified to access saved quotations.');
    }

    const { data, error } = await window.supabaseClient.auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error('Sign in to access your saved quotation.');

    return `${SAVED_QUOTE_KEY_PREFIX}:${encodeURIComponent(data.user.id)}:${encodeURIComponent(mode)}`;
  }

  async function getSavedQuote() {
    const key = await getSavedQuoteKey();
    const rawQuote = localStorage.getItem(key);
    if (!rawQuote) return null;

    const quote = JSON.parse(rawQuote);
    if (
      !quote ||
      quote.mode !== mode ||
      !Array.isArray(quote.vehicles) ||
      quote.vehicles.length === 0 ||
      !isValidPremiumResult({
        vehicles: quote.premiumVehicles,
        totals: quote.totals,
      }, quote.vehicles.length)
    ) {
      throw new Error('The saved quotation is incomplete or invalid. Generate a new quote to replace it.');
    }

    return quote;
  }

  async function updateSavedQuoteButton() {
    if (!viewSavedQuoteBtn) return;

    try {
      viewSavedQuoteBtn.disabled = !(await getSavedQuote());
    } catch (error) {
      viewSavedQuoteBtn.disabled = true;
      console.error('Unable to check for a saved quotation:', error);
      showInfo('Unable To Check For A Saved Quotation.', 'error');
    }
  }

  async function openSavedQuote() {
    if (!quotePreviewRoot || !workspaceMain) return false;

    showLoader();
    showQuotationView();
    quotation.hidden = true;
    if (downloadQuoteBtn) downloadQuoteBtn.disabled = true;
    try {
      const quote = await getSavedQuote();
      if (!quote) {
        showInfo('No saved quotation is available. Generate a quote first.');
        return false;
      }

      renderQuotation(quote, {
        vehicles: quote.premiumVehicles,
        totals: quote.totals,
      });
      return true;
    } catch (error) {
      console.error('Unable to load the saved quotation:', error);
      showInfo(`Unable to load the saved quotation: ${error.message}`, 'error');
      return false;
    } finally {
      try {
        if (quotation.hidden) await updateSavedQuoteButton();
      } finally {
        hideLoader();
      }
    }
  }

  async function downloadQuotationPdf() {
    if (typeof window.html2pdf !== 'function') {
      showInfo('PDF download is unavailable. Please reload the page and try again.', 'error');
      return;
    }

    const originalWidth = quotation.style.width;
    downloadQuoteBtn.disabled = true;
    quotation.classList.add('pdfExport');
    showLoader();

    try {
      const tables = [...quotation.querySelectorAll('table')];
      const visibleTables = tables.filter((table) => table.getClientRects().length > 0);
      const largestTableWidth = visibleTables.length
        ? Math.max(...visibleTables.map((table) => table.scrollWidth))
        : 0;
      const contentWidth = Math.ceil(Math.max(quotation.scrollWidth, largestTableWidth));
      quotation.style.width = `${contentWidth}px`;

      const totalRows = tables.length
        ? Math.max(...tables.map((table) => table.querySelectorAll('tr').length))
        : 0;
      const a4WidthPx = (210 * 3.78) - 20;
      const useA3Height = largestTableWidth > a4WidthPx ||
        totalRows > 14 ||
        quotation.scrollHeight > 1200;
      const margins = [5, 10, 5, 10];
      const contentWidthMm = (contentWidth * 25.4) / 96;
      const pageWidthMm = Math.max(
        210,
        Math.ceil((contentWidthMm + margins[1] + margins[3] + 2) * 10) / 10,
      );
      const pageHeightMm = useA3Height ? 420 : 297;
      const orientation = pageWidthMm > pageHeightMm ? 'landscape' : 'portrait';
      const datePart = new Date().toISOString().slice(0, 10);
      const options = {
        margin: margins,
        filename: `NGI-Motor-Vehicle-Quotation-${datePart}.pdf`,
        image: { type: 'jpeg', quality: 1 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          scrollX: 0,
          scrollY: 0,
          windowWidth: Math.max(document.documentElement.scrollWidth, contentWidth),
          ignoreElements: (element) => element.classList.contains('quotePreviewHeader'),
        },
        jsPDF: {
          unit: 'mm',
          format: [pageWidthMm, pageHeightMm],
          orientation,
          compress: true,
        },
        pagebreak: {
          mode: ['css', 'legacy'],
          avoid: [
            '.quotelogoContainer',
            '.quoteOwnerContainer',
            '.mainHeading',
            '.premiumTable tr',
            '.detailTable tr',
            '.detailTable caption',
            '.grandTotal',
            '.quotationNote',
          ],
        },
      };

      await window.html2pdf().set(options).from(quotation).save();
    } catch (error) {
      console.error('Unable to download the quotation PDF:', error);
      const message = error instanceof Error ? error.message : 'An unexpected error occurred.';
      showInfo(`Unable to download the quotation PDF: ${message}`, 'error');
    } finally {
      quotation.classList.remove('pdfExport');
      quotation.style.width = originalWidth;
      downloadQuoteBtn.disabled = false;
      hideLoader();
    }
  }

  function numberValue(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function formatMoney(value) {
    return numberValue(value).toLocaleString('en-MW', { maximumFractionDigits: 2 });
  }

  function formatLimitValue(value) {
    if (value == null || value === '') return '—';
    const number = Number(value);
    return Number.isFinite(number) ? formatMoney(number) : String(value);
  }

  function createQuoteReference() {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = window.crypto?.randomUUID
      ? window.crypto.randomUUID().slice(0, 6).toUpperCase()
      : Math.random().toString(16).slice(2, 8).toUpperCase();
    return `NGI-${datePart}-${randomPart}`;
  }

  function compressVehicleRange(numbers) {
    const sorted = [...numbers].sort((a, b) => a - b);
    if (!sorted.length) return '';

    const ranges = [];
    let start = sorted[0];
    let end = sorted[0];

    for (let index = 1; index < sorted.length; index += 1) {
      if (sorted[index] === end + 1) {
        end = sorted[index];
      } else {
        ranges.push(start === end ? `${start}` : `${start}-${end}`);
        start = end = sorted[index];
      }
    }

    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    return ranges.join(', ');
  }

  function groupVehicles(results, sourceVehicles) {
    const privateVehicles = [];
    const commercialVehicles = [];

    results.forEach((result, index) => {
      const sourceVehicle = sourceVehicles[index] || {};
      const category = String(result.category || sourceVehicle.category || '').toLowerCase();
      const target = category.includes('private') ? privateVehicles : commercialVehicles;
      const premium = {
        ...sourceVehicle,
        ...(result.premium || {}),
      };

      premium.vehicleModel ??= sourceVehicle.vehicleModel;
      premium.regNumber ??= sourceVehicle.regNumber;
      premium.cover ??= sourceVehicle.cover;
      premium.sumInsured ??= sourceVehicle.value;

      // Re-number only for this freshly generated display, never from saved input indexes.
      target.push({
        vehicleNo: target.length + 1,
        premium,
        liability: result.liability || {},
        legal: result.legal || {},
        excess: result.excess || {},
      });
    });

    return [
      { key: 'private', title: 'Motor Private', vehicles: privateVehicles },
      { key: 'commercial', title: 'Motor Commercial', vehicles: commercialVehicles },
    ].filter((group) => group.vehicles.length > 0);
  }

  function getPremiumValue(vehicle, key) {
    return key === '_index' ? vehicle.vehicleNo : vehicle.premium[key];
  }

  function getVisibleColumns(vehicles) {
    return Object.fromEntries(premiumColumns.map((column) => [
      column.key,
      alwaysVisibleColumns.has(column.key) || vehicles.some((vehicle) => {
        const value = getPremiumValue(vehicle, column.key);
        if (value == null || value === '') return false;
        if (column.format === 'money' || column.format === 'percent') {
          return numberValue(value) !== 0;
        }
        return true;
      }),
    ]));
  }

  function formatPremiumValue(vehicle, column) {
    let value = getPremiumValue(vehicle, column.key);
    if (value == null || value === '') return '—';

    if (column.format === 'money') {
      const formatted = formatMoney(value);
      return column.deduction && numberValue(value) !== 0 ? `(${formatted})` : formatted;
    }
    if (column.format === 'percent') {
      return `${(numberValue(value) * 100).toFixed(2)}%`;
    }
    if (column.key === 'cover') return coverLabels[value] || String(value);
    return String(value);
  }

  function fillPremiumTable(vehicles, selector) {
    const table = document.querySelector(selector);
    if (!table) throw new Error(`Quotation table is missing: ${selector}`);

    const tbody = table.querySelector('tbody');
    const visibleColumns = getVisibleColumns(vehicles);
    const visibleCount = premiumColumns.filter((column) => visibleColumns[column.key]).length;

    table.querySelectorAll('thead th[data-key]').forEach((header) => {
      header.hidden = !visibleColumns[header.dataset.key];
    });
    table.querySelectorAll('tfoot .footerLabel').forEach((label) => {
      label.colSpan = Math.max(1, visibleCount - 1);
    });

    tbody.replaceChildren();
    vehicles.forEach((vehicle) => {
      const row = document.createElement('tr');
      premiumColumns.forEach((column) => {
        if (!visibleColumns[column.key]) return;

        const cell = document.createElement('td');
        cell.textContent = formatPremiumValue(vehicle, column);
        if (column.format === 'money' || column.format === 'percent') {
          cell.classList.add('numeric');
        }
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });

    const dmvic = vehicles.reduce((sum, vehicle) => sum + numberValue(vehicle.premium.dmvic), 0);
    const sticker = vehicles.reduce((sum, vehicle) => sum + numberValue(vehicle.premium.sticker), 0);
    const totalPremium = vehicles.reduce(
      (sum, vehicle) => sum + numberValue(vehicle.premium.totalPremium),
      0,
    );
    const stampDuty = numberValue(vehicles[0]?.premium.stampDuty);

    table.querySelector('[id$="TotalDmvic"]').textContent = formatMoney(dmvic);
    table.querySelector('[id$="TotalSticker"]').textContent = formatMoney(sticker);
    table.querySelector('[id$="StampDuty"]').textContent = formatMoney(stampDuty);
    table.querySelector('[id$="TotalPremium"]').textContent =
      `MK ${formatMoney(totalPremium + dmvic + sticker + stampDuty)}`;

    const stickerRow = table.querySelector('[id$="TotalSticker"]').closest('tr');
    stickerRow.hidden = sticker === 0;
  }

  function appendCell(row, value, className = '') {
    const cell = document.createElement('td');
    cell.textContent = value;
    if (className) cell.className = className;
    row.appendChild(cell);
  }

  function fillGroupedDetailTable(vehicles, selector, keys, { omitEmpty = false } = {}) {
    const table = document.querySelector(selector);
    if (!table) throw new Error(`Quotation table is missing: ${selector}`);

    const scrollContainer = table.closest('.quoteTableScroll');
    const tbody = table.querySelector('tbody');
    tbody.replaceChildren();

    const selected = omitEmpty
      ? vehicles.filter((vehicle) =>
        keys.some((key) => vehicle[key] != null && vehicle[key] !== '')
      )
      : vehicles;

    if (!selected.length) {
      scrollContainer.hidden = true;
      return;
    }
    scrollContainer.hidden = false;

    const groups = new Map();
    selected.forEach((vehicle) => {
      const key = JSON.stringify(keys.map((name) => vehicle[name] ?? ''));
      const group = groups.get(key) || { vehicleNumbers: [], values: vehicle };
      group.vehicleNumbers.push(vehicle.vehicleNo);
      groups.set(key, group);
    });

    const showVehicleNumber = groups.size > 1 || selected.length !== vehicles.length;
    table.querySelectorAll('.vehicleCol').forEach((cell) => {
      cell.hidden = !showVehicleNumber;
    });

    groups.forEach((group) => {
      const row = document.createElement('tr');
      if (showVehicleNumber) {
        appendCell(row, compressVehicleRange(group.vehicleNumbers), 'vehicleCol');
      }
      keys.forEach((key) => appendCell(row, formatLimitValue(group.values[key])));
      tbody.appendChild(row);
    });
  }

  function renderGroup(group) {
    const prefix = group.key === 'private' ? 'private' : 'commercial';
    const container = document.getElementById(`${prefix}Container`);
    container.hidden = false;

    fillPremiumTable(group.vehicles, `.${prefix === 'private' ? 'Private' : 'commercial'}PremCompTable`);

    fillGroupedDetailTable(
      group.vehicles.map((vehicle) => ({ ...vehicle.liability, vehicleNo: vehicle.vehicleNo })),
      `.${prefix}LiabilityTable`,
      ['thirdPartyDeath', 'thirdPartyProperty', 'thirdPartyLossOfUse'],
    );
    fillGroupedDetailTable(
      group.vehicles.map((vehicle) => ({ ...vehicle.legal, vehicleNo: vehicle.vehicleNo })),
      `.${prefix}LegalTable`,
      ['defenseCost', 'partyAndPartyCost'],
    );
    fillGroupedDetailTable(
      group.vehicles.map((vehicle) => ({ ...vehicle.excess, vehicleNo: vehicle.vehicleNo })),
      `.${prefix}ExcessTable`,
      ['partialLoss', 'totalLoss', 'glassContribution', 'theftOfVehicle'],
      { omitEmpty: true },
    );
  }

  function renderQuotation(quote, result) {
    document.getElementById('privateContainer').hidden = true;
    document.getElementById('commercialContainer').hidden = true;

    document.getElementById('quoteSubject').textContent = 'Motor Vehicle Quotation for Caleb Makwiti';
    document.getElementById('grandTotal').textContent =
      `Total Premium Payable: MK ${formatMoney(result.totals.premiumPayable)}`;

    groupVehicles(result.vehicles, quote.vehicles).forEach(renderGroup);
    quotation.hidden = false;
    showQuotationView();
    if (downloadQuoteBtn) downloadQuoteBtn.disabled = false;
  }

  async function getFunctionErrorMessage(error) {
    const response = error?.context;
    if (response && typeof response.clone === 'function' && Number.isFinite(response.status)) {
      const body = await response.clone().text();
      if (!body) return `HTTP ${response.status}`;

      try {
        const payload = JSON.parse(body);
        const detail = payload?.message || payload?.error || payload?.details || payload?.hint;
        return `HTTP ${response.status}: ${detail || body}`;
      } catch {
        return `HTTP ${response.status}: ${body}`;
      }
    }

    return error instanceof Error ? error.message : 'An unexpected error occurred.';
  }

  function isValidPremiumResult(result, expectedVehicleCount) {
    return Boolean(
      result &&
      Array.isArray(result.vehicles) &&
      result.vehicles.length === expectedVehicleCount &&
      result.totals &&
      Number.isFinite(Number(result.totals.premiumPayable))
    );
  }

  function waitForAuthenticatedPage() {
    if (!document.body.hidden) return Promise.resolve();
    return new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (!document.body.hidden) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  async function calculateAndRenderQuotation(storedQuote, { saveForReturn = false } = {}) {
    if (
      !storedQuote ||
      storedQuote.mode !== mode ||
      !Array.isArray(storedQuote.vehicles) ||
      storedQuote.vehicles.length === 0
    ) {
      showInfo('No valid quote details are available. Return to quote entry and try again.', 'error');
      return false;
    }

    if (Array.isArray(storedQuote.premiumVehicles)) {
      const savedResult = {
        vehicles: storedQuote.premiumVehicles,
        totals: storedQuote.totals,
      };
      if (isValidPremiumResult(savedResult, storedQuote.vehicles.length)) {
        if (saveForReturn) await saveQuoteForReturn(storedQuote);
        renderQuotation(storedQuote, savedResult);
        return true;
      }
    }

    if (!window.supabaseClient?.functions) {
      showInfo('The quote service is unavailable. Please reload this page or try again later.', 'error');
      return false;
    }

    try {
      const { data, error } = await window.supabaseClient.functions.invoke(
        'motor-vehicle-premium',
        { body: { vehicles: storedQuote.vehicles } },
      );
      if (error) throw error;
      if (!isValidPremiumResult(data, storedQuote.vehicles.length)) {
        throw new Error(data?.error || 'The quote service returned incomplete premium details.');
      }

      const quote = {
        ...storedQuote,
        quoteReference: storedQuote.quoteReference || createQuoteReference(),
        generatedAt: new Date().toISOString(),
        premiumVehicles: data.vehicles,
        totals: data.totals,
      };
      sessionStorage.setItem(PREVIEW_GENERATED_QUOTE_KEY, JSON.stringify(quote));
      if (saveForReturn) await saveQuoteForReturn(quote);
      renderQuotation(quote, data);
      return true;
    } catch (error) {
      console.error('Unable to calculate or render the quotation:', error);
      const message = await getFunctionErrorMessage(error);
      showInfo(`Unable to prepare the quotation: ${message}`, 'error');
      return false;
    }
  }

  async function saveQuoteForReturn(quote) {
    const key = await getSavedQuoteKey();
    localStorage.setItem(key, JSON.stringify(quote));
    await updateSavedQuoteButton();
  }

  async function generateQuote(quote) {
    if (!quotePreviewRoot || !workspaceMain) return false;

    showQuotationView();
    quotation.hidden = true;
    downloadQuoteBtn.disabled = true;
    if (backToQuoteBtn) backToQuoteBtn.disabled = true;
    showLoader();
    try {
      return await calculateAndRenderQuotation(quote, { saveForReturn: true });
    } finally {
      if (backToQuoteBtn) backToQuoteBtn.disabled = false;
      hideLoader();
    }
  }

  async function loadQuotation() {
    await waitForAuthenticatedPage();

    showLoader();
    try {
      const rawQuote = sessionStorage.getItem(PREVIEW_GENERATED_QUOTE_KEY);
      const storedQuote = rawQuote ? JSON.parse(rawQuote) : null;
      await calculateAndRenderQuotation(storedQuote);
    } catch (error) {
      console.error('Unable to load the saved quotation details:', error);
      showInfo('Saved quote details could not be loaded. Return to quote entry and try again.', 'error');
    } finally {
      hideLoader();
    }
  }

  if (quotePreviewRoot) {
    window.quotationPreview = {
      generateQuote,
      openSavedQuote,
      updateSavedQuoteButton,
    };
    waitForAuthenticatedPage().then(updateSavedQuoteButton);
  } else {
    loadQuotation();
  }
});
