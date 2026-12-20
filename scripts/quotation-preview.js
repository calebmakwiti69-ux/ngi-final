document.addEventListener('DOMContentLoaded', () => {
  const statusMessage = document.getElementById('quotationStatusMessage');
  const backToQuoteBtn = document.getElementById('backToQuoteBtn');
  const previousButton = document.getElementById('prevStepBtn');
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') || 'new';
  const quoteUrl = `proposal-workspace.html?mode=${encodeURIComponent(mode)}`;

  if (backToQuoteBtn) backToQuoteBtn.href = quoteUrl;
  document.querySelectorAll('#menuBar .navItem').forEach((item) => item.classList.remove('active'));
  const activeNavItem = {
    new: document.getElementById('newCoverBtn'),
    renew: document.getElementById('renewCoverBtn'),
    keyfacts: document.getElementById('keyFactsBtn'),
  }[mode];
  activeNavItem?.classList.add('active');

  previousButton?.addEventListener('click', () => {
    window.location.assign(quoteUrl);
  });

  if (!statusMessage) return;

  let storedQuote;
  try {
    const rawQuote = sessionStorage.getItem('ngi_generated_quote');
    storedQuote = rawQuote ? JSON.parse(rawQuote) : null;
  } catch (error) {
    console.error('Unable to load the saved quotation preview:', error);
    statusMessage.textContent = 'Saved quote details could not be loaded. Return to quote entry and try again.';
    return;
  }

  if (
    !storedQuote ||
    storedQuote.mode !== mode ||
    !Array.isArray(storedQuote.vehicles) ||
    storedQuote.vehicles.length === 0
  ) {
    statusMessage.textContent = 'No saved quote is available. Return to quote entry and generate a quote first.';
    return;
  }

  const vehicleCount = storedQuote.vehicles.length;
  const vehicleLabel = vehicleCount === 1 ? 'vehicle' : 'vehicles';
  statusMessage.textContent =
    `Quote details for ${vehicleCount} ${vehicleLabel} are saved. PDF generation is not connected yet.`;
});
