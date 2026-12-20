
document.addEventListener('DOMContentLoaded', () => {
  const menuBar = document.getElementById('menuBar');
  const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const profilePic = document.getElementById('profilePic');
  const userPanel = document.getElementById('userPanel');

  document.getElementById('sidebarLogoutBtn')?.addEventListener('click', () => {
    document.getElementById('logoutBtn')?.click();
  });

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

  function collapseSidebar() {
    if (!menuBar) return;
    if (window.innerWidth <= 900) {
      closeMobileDrawer();
    } else {
      menuBar.classList.add('collapsed');
      sessionStorage.setItem('ngiSidebarCollapsed', '1');
      document.querySelectorAll('.menuDropdown').forEach((el) => el.classList.remove('open'));
      document.querySelectorAll('.menuBtn').forEach((el) => el.setAttribute('aria-expanded', 'false'));
    }
  }

  function expandSidebar() {
    if (!menuBar) return;
    menuBar.classList.remove('collapsed');
    if (window.innerWidth > 900) {
      sessionStorage.setItem('ngiSidebarCollapsed', '0');
    }
  }

  // Manual toggle button at top of sidebar
  sidebarToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.innerWidth <= 900) {
      closeMobileDrawer();
    } else {
      const isCollapsed = menuBar?.classList.toggle('collapsed');
      sessionStorage.setItem('ngiSidebarCollapsed', isCollapsed ? '1' : '0');
    }
  });

  // Mobile drawer open/close — always uncollapsed when opened
  mobileMenuToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!menuBar || !sidebarBackdrop) return;

    const willOpen = !menuBar.classList.contains('mobileOpen');
    if (willOpen) {
      openMobileDrawer();
    } else {
      closeMobileDrawer();
    }
  });

  sidebarBackdrop?.addEventListener('click', () => {
    closeMobileDrawer();
  });

  // Ensure switching between mobile and desktop viewports doesn't leave stale mobileOpen state
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900) {
      menuBar?.classList.remove('mobileOpen');
      sidebarBackdrop?.classList.remove('active');
    }
  });

  // Claims dropdown toggle (opens Register & History options)
  document.querySelectorAll('#menuBar .menuBtn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();

      const targetId = btn.getAttribute('data-menu');
      const dropdown = document.getElementById(targetId);
      if (!dropdown) return;

      const willOpen = !dropdown.classList.contains('open');

      // Ensure labels/dropdowns are visible while choosing Register or History
      expandSidebar();

      document.querySelectorAll('.menuDropdown').forEach((el) => el.classList.remove('open'));
      document.querySelectorAll('#menuBar .menuBtn').forEach((el) => el.setAttribute('aria-expanded', 'false'));

      if (willOpen) {
        dropdown.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // Collapse/close sidebar when clicking any link inside the sidebar
  document.querySelectorAll('#menuBar a.navItem, #menuBar a.subNavItem').forEach((link) => {
    link.addEventListener('click', () => {
      collapseSidebar();
    });
  });

  // Profile popover toggle
  profilePic?.addEventListener('click', (e) => {
    e.stopPropagation();
    userPanel?.classList.toggle('open');
  });

  document.addEventListener('click', (e) => {
    if (userPanel && profilePic && !userPanel.contains(e.target) && !profilePic.contains(e.target)) {
      userPanel.classList.remove('open');
    }
  });
});