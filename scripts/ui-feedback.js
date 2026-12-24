let workspaceToastTimer = null;

function showLoader() {
  const loader = document.getElementById('loadingAnimation');
  if (!loader) throw new Error('Loading overlay is unavailable.');
  loader.classList.add('active');
}

function hideLoader() {
  const loader = document.getElementById('loadingAnimation');
  if (!loader) throw new Error('Loading overlay is unavailable.');
  loader.classList.remove('active');
}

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

function dismissWorkspaceToast() {
  const toast = document.getElementById('workspaceToast');
  if (!toast) return;

  window.clearTimeout(workspaceToastTimer);
  workspaceToastTimer = null;
  toast.hidden = true;
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('workspaceToastDismiss')
    ?.addEventListener('click', dismissWorkspaceToast);
});
