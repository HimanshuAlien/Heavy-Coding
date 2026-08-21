/**
 * ==========================================================================
 * MAIN UI SCRIPT & ROLE-BASED ACCESS / NAVBAR MANAGER
 * ==========================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    buildRoleNavbar();
    checkRoleRouteGuard();
});

/**
 * Dynamically builds navbar items based on user role
 */
function buildRoleNavbar() {
    const user = window.api ? window.api.getUser() : null;
    const navMenus = document.querySelectorAll('.nav-menu');
    if (!navMenus.length) return;

    const currentPath = window.location.pathname;

    navMenus.forEach(menu => {
        let itemsHtml = `<li><a href="/index.html" class="nav-link ${currentPath === '/' || currentPath.endsWith('index.html') ? 'active' : ''}">Home</a></li>`;

        if (user && user.role === 'admin') {
            // Admin Navigation
            itemsHtml += `
                <li><a href="/pages/smart-bin.html" class="nav-link ${currentPath.includes('smart-bin.html') ? 'active' : ''}">Smart Bins Map</a></li>
                <li><a href="/pages/admin-priority.html" class="nav-link ${currentPath.includes('admin-priority.html') ? 'active' : ''}">Priority &amp; Dispatch</a></li>
                <li><button class="btn btn-secondary btn-sm logout-btn">Logout (${user.name})</button></li>
            `;
        } else if (user && user.role === 'cleaner') {
            // Cleaner Navigation
            itemsHtml += `
                <li><a href="/pages/cleaner-tasks.html" class="nav-link ${currentPath.includes('cleaner-tasks.html') ? 'active' : ''}">My Route &amp; Tasks</a></li>
                <li><button class="btn btn-secondary btn-sm logout-btn">Logout (${user.name})</button></li>
            `;
        } else if (user && user.role === 'user') {
            // Citizen User Navigation
            itemsHtml += `
                <li><a href="/pages/user-dashboard.html" class="nav-link ${currentPath.includes('user-dashboard.html') ? 'active' : ''}">Citizen Portal &amp; Locator</a></li>
                <li><button class="btn btn-secondary btn-sm logout-btn">Logout (${user.name})</button></li>
            `;
        } else {
            // Guest Navigation
            itemsHtml += `
                <li><a href="/pages/login.html" class="btn btn-secondary btn-sm">Login</a></li>
                <li><a href="/pages/register.html" class="btn btn-primary btn-sm">Sign Up</a></li>
            `;
        }

        menu.innerHTML = itemsHtml;
    });

    // Attach logout event handlers
    const logoutBtns = document.querySelectorAll('.logout-btn');
    logoutBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (window.api) window.api.clearAuth();
            window.location.href = '/pages/login.html';
        });
    });
}

/**
 * Access Control Guard: Prevents unauthorized roles from viewing pages
 */
function checkRoleRouteGuard() {
    const currentPath = window.location.pathname;
    const user = window.api ? window.api.getUser() : null;

    // Admin-only pages
    if (currentPath.includes('smart-bin.html') || currentPath.includes('admin-priority.html')) {
        if (!user || user.role !== 'admin') {
            if (!user) {
                window.location.href = '/pages/login.html';
            } else if (user.role === 'cleaner') {
                window.location.href = '/pages/cleaner-tasks.html';
            } else {
                window.location.href = '/pages/user-dashboard.html';
            }
        }
    }

    // Cleaner-only pages
    if (currentPath.includes('cleaner-tasks.html')) {
        if (!user || (user.role !== 'cleaner' && user.role !== 'admin')) {
            if (!user) {
                window.location.href = '/pages/login.html';
            } else {
                window.location.href = '/pages/user-dashboard.html';
            }
        }
    }
}
