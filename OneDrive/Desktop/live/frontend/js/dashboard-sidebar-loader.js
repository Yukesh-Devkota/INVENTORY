document.addEventListener('DOMContentLoaded', () => {
  const sidebarPlaceholder = document.getElementById('sidebar-placeholder');
  if (!sidebarPlaceholder) {
    console.error('Sidebar placeholder element not found. Ensure <div id="sidebar-placeholder"> exists in the DOM.');
    return;
  }

  // Configuration
  const FETCH_TIMEOUT = 5000; // 5 seconds timeout for fetch
  const MAX_RETRIES = 3; // Maximum retry attempts for fetching sidebar
  const RETRY_DELAY = 1000; // Delay between retries in milliseconds

  // Fallback content if sidebar fails to load after retries
  const FALLBACK_SIDEBAR = `
    <nav class="sidebar">
      <div class="sidebar-header">
        <h2 style="font-size: 25px; font-weight: 700;">
          <span style="color: #1e3a8a;">𝓘𝓐</span>
        </h2>
        <button id="sidebarToggle" class="sidebar-toggle">☰</button>
      </div>
      <ul class="sidebar-nav">
        <li class="nav-item active" data-href="./dashboard.html"><i class="material-icons">dashboard</i> Dashboard</li>
        <li class="nav-item" data-href="./live-interview.html"><i class="material-icons">video_call</i> Live Interview</li>
        <li class="nav-item" data-href="./userhistory.html"><i class="material-icons">history</i> Answer History</li>
        <li class="nav-item" data-href="./progress.html"><i class="material-icons">trending_up</i> Progress</li>
      </ul>
      <div class="sidebar-footer">
        <div class="user-info" id="sidebarUserInfo">
          <span class="material-icons profile-icon" id="profileIcon" data-href="./profile-settings.html">person</span>
          <span id="sidebarUserName" class="user-name">User</span>
        </div>
      </div>
    </nav>
    <div class="sidebar-icon" id="sidebarIcon">
      <span>☰</span>
    </div>
  `;

  // Utility to dispatch custom events
  function dispatchCustomEvent(eventName, detail = {}) {
    const event = new CustomEvent(eventName, { detail });
    document.dispatchEvent(event);
  }

  // Utility to fetch with timeout
  async function fetchWithTimeout(url, timeout) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  // Validate cached sidebar content
  function isValidSidebarContent(html) {
    if (typeof html !== 'string' || html.trim() === '') {
      return false;
    }
    // Basic validation: check if it contains essential sidebar elements
    return html.includes('sidebar-header') && html.includes('sidebar-nav') && html.includes('sidebar-footer');
  }

  // Fetch sidebar with retry mechanism
  async function fetchSidebarWithRetry(attempt = 1) {
    try {
      const response = await fetchWithTimeout('sidebar.html', FETCH_TIMEOUT);
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const html = await response.text();
      if (!isValidSidebarContent(html)) {
        throw new Error('Invalid sidebar content received');
      }
      return html;
    } catch (error) {
      if (attempt < MAX_RETRIES) {
        console.warn(`Attempt ${attempt} failed to fetch sidebar: ${error.message}. Retrying in ${RETRY_DELAY}ms...`);
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        return fetchSidebarWithRetry(attempt + 1);
      }
      throw error; // Exhausted retries
    }
  }

  // Load sidebar (cached or fresh)
  async function loadSidebar() {
    try {
      const cachedSidebar = sessionStorage.getItem('cachedSidebar');

      // Use cached sidebar if available and valid
      if (cachedSidebar && isValidSidebarContent(cachedSidebar)) {
        sidebarPlaceholder.innerHTML = cachedSidebar;
        attachSidebarEventListeners();
        dispatchCustomEvent('sidebarLoaded', { source: 'cache' });

        // Fetch fresh sidebar in the background to update cache
        try {
          const freshHtml = await fetchSidebarWithRetry();
          if (freshHtml !== cachedSidebar) {
            sidebarPlaceholder.innerHTML = freshHtml;
            sessionStorage.setItem('cachedSidebar', freshHtml);
            attachSidebarEventListeners();
            dispatchCustomEvent('sidebarLoaded', { source: 'fresh' });
          }
        } catch (err) {
          console.warn('Failed to fetch fresh sidebar in background:', err.message);
          // Continue using cached version; no need to dispatch failure event
        }
      } else {
        // Fetch fresh sidebar if no valid cache
        const html = await fetchSidebarWithRetry();
        sidebarPlaceholder.innerHTML = html;
        sessionStorage.setItem('cachedSidebar', html);
        attachSidebarEventListeners();
        dispatchCustomEvent('sidebarLoaded', { source: 'fresh' });
      }
    } catch (err) {
      console.error('Failed to load sidebar after retries:', err.message);
      // Use fallback content
      sidebarPlaceholder.innerHTML = FALLBACK_SIDEBAR;
      attachSidebarEventListeners();
      dispatchCustomEvent('sidebarFailed', { error: err.message });
    }
  }

  function attachSidebarEventListeners() {
    try {
      const sidebarToggle = document.getElementById('sidebarToggle');
      const sidebarIcon = document.getElementById('sidebarIcon');
      const sidebar = document.querySelector('.sidebar');

      if (!sidebarToggle || !sidebarIcon || !sidebar) {
        throw new Error('Sidebar elements not found: sidebarToggle, sidebarIcon, or sidebar missing');
      }

      // Toggle sidebar visibility
      sidebarToggle.addEventListener('click', () => {
        try {
          sidebar.classList.toggle('collapsed');
          sidebarIcon.classList.toggle('visible');
          const mainContent = document.querySelector('.main-content');
          if (mainContent) {
            mainContent.classList.toggle('full');
          }
        } catch (err) {
          console.error('Error in sidebar toggle click handler:', err.message);
        }
      });

      sidebarIcon.addEventListener('click', () => {
        try {
          sidebar.classList.toggle('collapsed');
          sidebarIcon.classList.toggle('visible');
          const mainContent = document.querySelector('.main-content');
          if (mainContent) {
            mainContent.classList.toggle('full');
          }
        } catch (err) {
          console.error('Error in sidebar icon click handler:', err.message);
        }
      });

      // Navigation (including profile icon)
      const navItems = document.querySelectorAll('.nav-item, .profile-icon');
      if (navItems.length === 0) {
        console.warn('No navigation items found in sidebar');
      }
      navItems.forEach(item => {
        const href = item.getAttribute('data-href');
        if (href) {
          item.addEventListener('click', () => {
            try {
              window.location.href = href;
            } catch (err) {
              console.error(`Failed to navigate to ${href}:`, err.message);
            }
          });
        }
      });

      // Update sidebar user name if element exists
      const sidebarUserName = document.getElementById('sidebarUserName');
      if (sidebarUserName) {
        sidebarUserName.textContent = 'Loading...';
      } else {
        console.warn('sidebarUserName element not found in sidebar');
      }
    } catch (err) {
      console.error('Error attaching sidebar event listeners:', err.message);
    }
  }

  // Start loading the sidebar
  loadSidebar();
});