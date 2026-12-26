const KYC_ACCOUNT_STORAGE_KEY = 'ngi_active_managed_account';

// ============================================================================
// 1. Account Context
// ============================================================================
function getKycAccountContext() {
  const params = new URLSearchParams(window.location.search);
  let stored = null;

  try {
    stored = JSON.parse(sessionStorage.getItem(KYC_ACCOUNT_STORAGE_KEY) || 'null');
  } catch (_) {
    stored = null;
  }

  const accountNo = (params.get('accountNo') || stored?.number || '').trim();
  const entityId = (params.get('entityId') || stored?.entityId || '').trim();

  const contextEl = document.getElementById('kycAccountContext');
  if (contextEl && (accountNo || entityId)) {
    contextEl.textContent = `Account: ${accountNo || entityId} — Complete Account Verification`;
  }

  return { accountNo, entityId };
}

function setContainerDisabled(container, disabled) {
  if (!container) return;
  container.querySelectorAll('input, select, textarea, button').forEach((el) => {
    if (el.id === 'photosBtn' || el.id === 'fileInput' || el.id === 'kycClearFilesBtn') return;
    el.disabled = disabled;
  });
}

// ============================================================================
// 2. Category & Section Visibility (incl. Banking Details)
// ============================================================================
function initKycVisibility(form, onAfterCategoryChange) {
  const sections = {
    identity: document.getElementById('identitySection'),
    individual: document.getElementById('individualDetlContainer'),
    business: document.getElementById('businessDtlContainer'),
    banking: document.getElementById('bankingSection'),
    declaration: document.getElementById('declarationContainer'),
  };

  const titleContainer = document.getElementById('titleContainer');
  const indIdContainer = document.getElementById('indIdContainer');
  const identityNoInput = document.getElementById('identityNo');
  const compCertContainer = document.getElementById('compCertContainer');

  const otherNationalityInput = document.getElementById('otherNationality');
  const otherOccupationInput = document.getElementById('otherOccupation');

  const orgTypeSelect = document.getElementById('organisationType');
  const specifyTypeLabel = document.getElementById('specifyTypeLabel');
  const specifyTypeInputWrap = document.getElementById('specifyTypeInput');
  const specifyTypeInput = document.getElementById('specifyType');

  const industrySelect = document.getElementById('industry');
  const specifyIndustryLabel = document.getElementById('specifyIndustryLabel');
  const specifyIndustryWrap = document.getElementById('specifyIndustryId');
  const specifyIndustryInput = document.getElementById('specifyIndustry');

  function toggleField(el, wrap, show, clearValue = false) {
    if (wrap) wrap.hidden = !show;
    if (!el) return;
    el.hidden = !show;
    el.disabled = !show;
    if (!show && clearValue) el.value = '';
  }

  function syncOtherInputs() {
    const natVal = (form.querySelector('input[name="nationality"]:checked')?.value || '').toLowerCase();
    toggleField(otherNationalityInput, null, natVal === 'other', true);

    const occVal = (form.querySelector('input[name="occupation"]:checked')?.value || '').toLowerCase();
    toggleField(otherOccupationInput, null, occVal === 'other', true);
  }

  function syncBusinessSpecifyInputs() {
    const showOrgOther = (orgTypeSelect?.value || '').toLowerCase() === 'other';
    if (specifyTypeLabel) specifyTypeLabel.hidden = !showOrgOther;
    toggleField(specifyTypeInput, specifyTypeInputWrap, showOrgOther, true);

    const showIndOther = (industrySelect?.value || '').toLowerCase() === 'other';
    if (specifyIndustryLabel) specifyIndustryLabel.hidden = !showIndOther;
    toggleField(specifyIndustryInput, specifyIndustryWrap, showIndOther, true);
  }

  function applyCategory(category) {
    const normalized = String(category || '').toLowerCase();
    const isIndividual = normalized === 'individual';
    const isBusiness = normalized === 'business';
    const hasCategory = isIndividual || isBusiness;

    const visibilityMap = [
      [sections.identity, hasCategory],
      [sections.individual, isIndividual],
      [sections.business, isBusiness],
      [sections.banking, hasCategory],
      [sections.declaration, hasCategory],
      [titleContainer, isIndividual],
      [indIdContainer, isIndividual],
      [compCertContainer, isBusiness],
    ];

    visibilityMap.forEach(([el, show]) => {
      if (!el) return;
      el.hidden = !show;
      setContainerDisabled(el, !show);
    });

    if (identityNoInput) identityNoInput.disabled = !isIndividual;

    syncOtherInputs();
    syncBusinessSpecifyInputs();
    onAfterCategoryChange?.();
  }

  form.querySelectorAll('input[name="clientCategory"]').forEach((radio) => {
    radio.addEventListener('change', () => applyCategory(radio.value));
  });

  form.querySelectorAll('input[name="nationality"], input[name="occupation"]').forEach((radio) => {
    radio.addEventListener('change', syncOtherInputs);
  });

  orgTypeSelect?.addEventListener('change', syncBusinessSpecifyInputs);
  industrySelect?.addEventListener('change', syncBusinessSpecifyInputs);

  applyCategory('');

  return {
    applyCategory,
    isDeclarationVisible: () => Boolean(sections.declaration && !sections.declaration.hidden),
  };
}

// ============================================================================
// 3. Drag-and-Drop ID Attachments + Reorderable List + Preview Modal
// ============================================================================
function initIdAttachments() {
  const dropZone = document.getElementById('idDropZone');
  const emptyState = document.getElementById('kycDropEmpty');
  const browseBtn = document.getElementById('photosBtn');
  const clearBtn = document.getElementById('kycClearFilesBtn');
  const fileInput = document.getElementById('fileInput');
  const listEl = document.getElementById('fileListCompact') || document.getElementById('fileList');

  const modalEl = document.getElementById('kycDocModal');
  const modalBadge = document.getElementById('kycModalBadge');

  const modalBody = document.getElementById('kycModalBody');
  const modalFooter = document.getElementById('kycModalFooter');
  const zoomLabel = document.getElementById('kycZoomLabel');
  const pageIndicator = document.getElementById('kycPageIndicator');
  const prevPageBtn = document.getElementById('kycPrevPageBtn');
  const nextPageBtn = document.getElementById('kycNextPageBtn');

  if (window.pdfjsLib && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  const items = [];
  let dragIndex = null;
  let activeGhost = null;
  let isBusy = false;
  let modalState = { item: null, zoom: 1, page: 1, totalPages: 1 };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  };

  function renderCanvasThumb(width, height, drawFn) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawFn(ctx, canvas.width, canvas.height);
    return canvas;
  }

  async function buildPdfThumbnail(buffer) {
    try {
      if (!window.pdfjsLib) return { thumbUrl: null, pageCount: 1 };
      const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 140 / base.width });
      const canvas = renderCanvasThumb(viewport.width, viewport.height, () => {});
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      return { thumbUrl: canvas.toDataURL('image/png'), pageCount: doc.numPages };
    } catch (_) {
      return { thumbUrl: null, pageCount: 1 };
    }
  }

  function buildImageThumbnail(buffer, mimeType) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(new Blob([buffer], { type: mimeType }));
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 140 / Math.max(img.width, img.height));
        const canvas = renderCanvasThumb(img.width * scale, img.height * scale, (ctx, w, h) => {
          ctx.drawImage(img, 0, 0, w, h);
        });
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  async function renderModal() {
    if (!modalState.item || !modalBody) return;
    const item = modalState.item;
    modalBody.innerHTML = '';
    if (zoomLabel) zoomLabel.textContent = `${Math.round(modalState.zoom * 100)}%`;

    if (item.type === 'image') {
      if (modalFooter) modalFooter.hidden = true;
      const url = URL.createObjectURL(new Blob([item.buffer], { type: item.mimeType }));
      const img = document.createElement('img');
      img.src = url;
      img.alt = item.name;
      img.style.transform = `scale(${modalState.zoom})`;
      img.onload = () => URL.revokeObjectURL(url);
      modalBody.appendChild(img);
      return;
    }

    if (!window.pdfjsLib) return;
    const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(item.buffer.slice(0)) }).promise;
    modalState.totalPages = doc.numPages;
    modalState.page = Math.min(Math.max(1, modalState.page), doc.numPages);

    const page = await doc.getPage(modalState.page);
    const viewport = page.getViewport({ scale: 1.25 * modalState.zoom });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    modalBody.appendChild(canvas);

    if (modalFooter) modalFooter.hidden = doc.numPages <= 1;
    if (pageIndicator) pageIndicator.textContent = `Page ${modalState.page} of ${doc.numPages}`;
    if (prevPageBtn) prevPageBtn.disabled = modalState.page <= 1;
    if (nextPageBtn) nextPageBtn.disabled = modalState.page >= doc.numPages;
  }

  function openModal(item) {
    if (!modalEl) return;
    modalState = { item, zoom: 1, page: 1, totalPages: item.pageCount || 1 };
    if (modalBadge) modalBadge.textContent = item.type.toUpperCase();
    modalEl.hidden = false;
    renderModal();
  }

  function closeModal() {
    if (modalEl) modalEl.hidden = true;
    modalState.item = null;
  }

  function cleanupDragGhost() {
    activeGhost?.remove();
    activeGhost = null;
    dragIndex = null;
    document
      .querySelectorAll('.is-dragging, .drag-top, .drag-bottom')
      .forEach((n) => n.classList.remove('is-dragging', 'drag-top', 'drag-bottom'));
  }

  function reorder(fromIdx, toIdx) {
    if (fromIdx === null || fromIdx === toIdx) return;
    if (toIdx < 0 || toIdx >= items.length) return;
    const [moved] = items.splice(fromIdx, 1);
    items.splice(toIdx, 0, moved);
    render();
  }

  function bindReorder(el, idx, item) {
    el.draggable = true;
    el.addEventListener('dragstart', (e) => {
      dragIndex = idx;
      el.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(idx));

      if (e.dataTransfer.setDragImage) {
        const ghost = document.createElement('div');
        ghost.className = 'kycDragGhost';
        ghost.innerHTML = item.thumbUrl
          ? `<img src="${item.thumbUrl}" alt="" /><span>${item.name}</span>`
          : `<i class="fa-regular fa-file-pdf"></i><span>${item.name}</span>`;
        document.body.appendChild(ghost);
        activeGhost = ghost;
        e.dataTransfer.setDragImage(ghost, 24, 24);
      }
    });

    el.addEventListener('dragend', cleanupDragGhost);

    el.addEventListener('dragover', (e) => {
      if (dragIndex === null || dragIndex === idx) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      el.classList.toggle('drag-bottom', after);
      el.classList.toggle('drag-top', !after);
    });

    el.addEventListener('drop', (e) => {
      if (dragIndex === null) return;
      e.preventDefault();
      e.stopPropagation();
      const from = dragIndex;
      cleanupDragGhost();
      reorder(from, idx);
    });
  }

  function render() {
    const hasFiles = items.length > 0;
    if (emptyState) emptyState.hidden = hasFiles;
    if (clearBtn) clearBtn.hidden = !hasFiles;
    if (listEl) listEl.hidden = !hasFiles;
    if (!listEl) return;

    listEl.innerHTML = '';
    items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'kycDocRow';
      row.innerHTML = `
        <span class="kycDocOrderBadge">${idx + 1}</span>
        ${
          item.thumbUrl
            ? `<img class="kycDocRowThumb" src="${item.thumbUrl}" alt="${item.name}" />`
            : `<i class="fa-regular fa-file-pdf kycDocRowIcon"></i>`
        }
        <div class="kycDocRowMeta">
          <div class="kycDocName" title="${item.name}">${item.name}</div>
          <div class="kycDocMeta">${formatBytes(item.size)}${item.type === 'pdf' ? ` · ${item.pageCount}p` : ''}</div>
        </div>
        <button type="button" class="kycMiniBtn" data-preview>Preview</button>
        <button type="button" class="kycRemoveFileBtn" style="position:static" aria-label="Remove ${item.name}">
          <i class="fa-solid fa-xmark"></i>
        </button>
      `;

      row.querySelector('[data-preview]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openModal(item);
      });
      row.querySelector('.kycRemoveFileBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        items.splice(idx, 1);
        render();
      });
      bindReorder(row, idx, item);
      listEl.appendChild(row);
    });
  }

  async function addFiles(fileList) {
    const snapshot = Array.from(fileList || []);
    if (!snapshot.length || isBusy) return;
    isBusy = true;

    try {
      for (const file of snapshot) {
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        const isImg = IMAGE_TYPES.includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
        if (!isPdf && !isImg) continue;

        const buffer = await file.arrayBuffer();
        if (isPdf) {
          const { thumbUrl, pageCount } = await buildPdfThumbnail(buffer);
          items.push({ name: file.name, type: 'pdf', mimeType: 'application/pdf', buffer, size: file.size, pageCount, thumbUrl });
        } else {
          const mimeType = file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
          const thumbUrl = await buildImageThumbnail(buffer, mimeType);
          items.push({ name: file.name, type: 'image', mimeType, buffer, size: file.size, pageCount: 1, thumbUrl });
        }
      }
      render();
    } finally {
      isBusy = false;
    }
  }

  function openPicker(e) {
    e?.stopPropagation();
    if (!fileInput) return;
    fileInput.value = '';
    fileInput.click();
  }

  browseBtn?.addEventListener('click', openPicker);

  ['dragenter', 'dragover'].forEach((evt) => {
    dropZone?.addEventListener(evt, (e) => {
      if (dragIndex !== null) return;
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropZone?.addEventListener(evt, (e) => {
      if (evt === 'dragleave' && dropZone.contains(e.relatedTarget)) return;
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
    });
  });

  dropZone?.addEventListener('drop', (e) => {
    if (dragIndex !== null) return;
    addFiles(e.dataTransfer?.files);
  });

  fileInput?.addEventListener('change', (e) => {
    const selected = e.currentTarget.files;
    addFiles(selected);
  });

  clearBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    items.length = 0;
    render();
  });

  function stepZoom(delta) {
    modalState.zoom = Math.min(2.5, Math.max(0.5, Number((modalState.zoom + delta).toFixed(2))));
    renderModal();
  }

  function stepPage(delta) {
    modalState.page = Math.min(modalState.totalPages, Math.max(1, modalState.page + delta));
    renderModal();
  }

  document.getElementById('kycCloseModalBtn')?.addEventListener('click', closeModal);
  modalEl?.addEventListener('click', (e) => {
    if (e.target === modalEl) closeModal();
  });
  document.getElementById('kycZoomInBtn')?.addEventListener('click', () => stepZoom(0.25));
  document.getElementById('kycZoomOutBtn')?.addEventListener('click', () => stepZoom(-0.25));
  prevPageBtn?.addEventListener('click', () => stepPage(-1));
  nextPageBtn?.addEventListener('click', () => stepPage(1));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && !modalEl.hidden) closeModal();
  });

  return {
    getFiles: () => items.map((i) => new File([i.buffer], i.name, { type: i.mimeType })),
    getItems: () => [...items],
    clear: () => {
      items.length = 0;
      render();
    },
  };
}

// ============================================================================
// 4. Signature Pad (Undo / Clear / Upload)
// ============================================================================
function initSignaturePad(isVisible) {
  const canvas = document.getElementById('signaturePad');
  const ctx = canvas?.getContext('2d');
  const history = [];
  let drawing = false;
  let lastPoint = null;

  function drawSnapshot(dataUrl) {
    if (!canvas || !ctx || !dataUrl) return;
    const rect = canvas.getBoundingClientRect();
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);
      ctx.drawImage(img, 0, 0, rect.width, rect.height);
    };
    img.src = dataUrl;
  }

  function resize() {
    if (!canvas || !ctx || !isVisible?.()) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const snapshot = canvas.width && canvas.height ? canvas.toDataURL() : null;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';

    drawSnapshot(snapshot);
  }

  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function undo() {
    if (!history.length) return;
    drawSnapshot(history.pop());
  }

  function clear() {
    if (!canvas || !ctx) return;
    history.push(canvas.toDataURL());
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
  }

  function triggerUpload() {
    document.getElementById('sigUploadInput')?.click();
  }

  function handleUpload(event) {
    const file = event.target?.files?.[0];
    if (!file || !canvas || !ctx) return;
    history.push(canvas.toDataURL());
    const rect = canvas.getBoundingClientRect();
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);
      const scale = Math.min(rect.width / img.width, rect.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (rect.width - w) / 2, (rect.height - h) / 2, w, h);
      URL.revokeObjectURL(url);
    };
    img.src = url;
    event.target.value = '';
  }

  canvas?.addEventListener('pointerdown', (e) => {
    if (!ctx) return;
    history.push(canvas.toDataURL());
    drawing = true;
    lastPoint = getPoint(e);
    canvas.setPointerCapture(e.pointerId);
  });

  canvas?.addEventListener('pointermove', (e) => {
    if (!drawing || !ctx || !lastPoint) return;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPoint = pt;
  });

  const stopDrawing = () => {
    drawing = false;
    lastPoint = null;
  };

  canvas?.addEventListener('pointerup', stopDrawing);
  canvas?.addEventListener('pointercancel', stopDrawing);
  window.addEventListener('resize', resize);

  window.undoSignature = undo;
  window.clearSignature = clear;
  window.triggerSignatureUpload = triggerUpload;
  window.handleSignatureUpload = handleUpload;

  return {
    resize,
    undo,
    clear,
    toDataUrl: () => (canvas ? canvas.toDataURL('image/png') : ''),
  };
}

// ============================================================================
// 5. Entrypoint
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('kycForm');
  if (!form) return;

  const account = getKycAccountContext();
  const attachments = initIdAttachments();

  let signaturePad = null;
  const visibility = initKycVisibility(form, () => signaturePad?.resize());
  signaturePad = initSignaturePad(visibility.isDeclarationVisible);

  const insuredNameInput = document.getElementById('insuredName');
  const signatoryInput = document.getElementById('authorisedSignatory');
  insuredNameInput?.addEventListener('input', () => {
    if (signatoryInput) signatoryInput.value = insuredNameInput.value;
  });

  const sigDateInput = document.getElementById('signatureDate');
  if (sigDateInput && !sigDateInput.value) {
    sigDateInput.value = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Blantyre',
    });
  }

  document.getElementById('submitBtn')?.addEventListener('click', () => {
    const payload = {
      ...account,
      fields: Object.fromEntries(new FormData(form).entries()),
      attachments: attachments.getFiles(),
      signatureDataUrl: signaturePad.toDataUrl(),
    };
    window.dispatchEvent(new CustomEvent('ngi:kyc-submit', { detail: payload }));
  });

  window.NGIKyc = { account, visibility, attachments, signaturePad };
});