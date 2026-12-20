
 
document.addEventListener('DOMContentLoaded', () => {
    const quotationBackBtn = document.getElementById('quotationBackBtn');
    const workspaceTopBar = document.getElementById('workspaceTopBar');
    const quotationTopBar = document.getElementById('quotationTopBar');
    const motorQuoteForm = document.getElementById('motorQuoteForm');
    const quotationPreview = document.getElementById('quotationPreview');

    quotationBackBtn?.addEventListener('click', () => {
      if (!workspaceTopBar || !quotationTopBar || !motorQuoteForm || !quotationPreview) return;

      workspaceTopBar.hidden = false;
      quotationTopBar.hidden = true;
      motorQuoteForm.hidden = false;
      quotationPreview.hidden = true;
      document.getElementById('vModel')?.focus();
    });

    // Sidebar & mobile drawer controls
    const menuBar = document.getElementById('menuBar');
    const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    const profilePic = document.getElementById('profilePic');
    const userPanel = document.getElementById('userPanel');

    function openMobileDrawer() {
    if (!menuBar) return;
    menuBar.classList.remove('collapsed');
    menuBar.classList.add('mobileOpen');
    sidebarBackdrop?.classList.add('active');
    }

    function closeMobileDrawer() {
    if (!menuBar) return;
    menuBar.classList.remove('mobileOpen');
    sidebarBackdrop?.classList.remove('active');
    }

    sidebarToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.innerWidth <= 900) closeMobileDrawer();
    else menuBar?.classList.toggle('collapsed');
    });

    mobileMenuToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!menuBar || !sidebarBackdrop) return;
    menuBar.classList.contains('mobileOpen') ? closeMobileDrawer() : openMobileDrawer();
    });

    sidebarBackdrop?.addEventListener('click', closeMobileDrawer);

    window.addEventListener('resize', () => {
    if (window.innerWidth > 900) {
        menuBar?.classList.remove('mobileOpen');
        sidebarBackdrop?.classList.remove('active');
    }
    });

    document.querySelectorAll('#menuBar .menuBtn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const dropdown = document.getElementById(btn.getAttribute('data-menu'));
        if (!dropdown) return;
        const isOpen = dropdown.classList.contains('open');
        menuBar?.classList.remove('collapsed');
        document.querySelectorAll('#menuBar .menuDropdown').forEach((el) => el.classList.remove('open'));
        document.querySelectorAll('#menuBar .menuBtn').forEach((el) => el.setAttribute('aria-expanded', 'false'));
        if (!isOpen) {
        dropdown.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        }
    });
    });

    document.getElementById('sidebarLogoutBtn')?.addEventListener('click', () => {
    document.getElementById('logoutBtn')?.click();
    });

    profilePic?.addEventListener('click', (e) => {
    e.stopPropagation();
    userPanel?.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
    if (userPanel && profilePic && !userPanel.contains(e.target) && !profilePic.contains(e.target)) {
        userPanel.classList.remove('open');
    }
    });

    // Workspace mode switcher
    const modeButtons = document.querySelectorAll('.modeBtn');
    modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        modeButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
        });
    });
    });
});



document.addEventListener('DOMContentLoaded', () => {
  const guideToggleBtn = document.getElementById('guideToggleBtn');
  const motorGuidePanel = document.getElementById('motorGuidePanel');

  function setGuideOpen(isOpen) {
    if (!guideToggleBtn || !motorGuidePanel) return;
    motorGuidePanel.classList.toggle('open', isOpen);
    motorGuidePanel.setAttribute('aria-hidden', String(!isOpen));
    guideToggleBtn.setAttribute('aria-expanded', String(isOpen));
  }

  guideToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextState = !motorGuidePanel?.classList.contains('open');
    setGuideOpen(nextState);
  });

  document.addEventListener('click', (e) => {
    if (
      motorGuidePanel?.classList.contains('open') &&
      !motorGuidePanel.contains(e.target) &&
      !guideToggleBtn?.contains(e.target)
    ) {
      setGuideOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setGuideOpen(false);
  });
});