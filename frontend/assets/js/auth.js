/**
 * ==========================================================================
 * CLIENT AUTHENTICATION LOGIC (Login, Register, Logout, Protected Routes)
 * ==========================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    // 1. Handle Login Form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        // Redirect if already logged in
        if (window.api && window.api.isAuthenticated()) {
            const u = window.api.getUser() || {};
            redirectByRole(u.role);
            return;
        }

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const errorAlert = document.getElementById('auth-alert');
            const submitBtn = document.getElementById('submit-btn');

            if (errorAlert) {
                errorAlert.style.display = 'none';
                errorAlert.textContent = '';
            }

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Signing In...';
                }

                const response = await window.api.post('/auth/login', { email, password });
                
                if (response && response.data) {
                    window.api.setToken(response.data.token);
                    window.api.setUser(response.data);
                    redirectByRole(response.data.role);
                }
            } catch (error) {
                if (errorAlert) {
                    errorAlert.style.display = 'block';
                    errorAlert.className = 'alert alert-danger';
                    errorAlert.textContent = error.message || 'Login failed. Please check credentials.';
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Sign In';
                }
            }
        });
    }

    // 2. Handle Register Form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        // Redirect if already logged in
        if (window.api && window.api.isAuthenticated()) {
            window.location.href = '/pages/dashboard.html';
            return;
        }

        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('name').value.trim();
            const email = document.getElementById('email').value.trim();
            const password = document.getElementById('password').value;
            const role = document.getElementById('role') ? document.getElementById('role').value : 'user';
            const errorAlert = document.getElementById('auth-alert');
            const submitBtn = document.getElementById('submit-btn');

            if (errorAlert) {
                errorAlert.style.display = 'none';
                errorAlert.textContent = '';
            }

            try {
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = 'Creating Account...';
                }

                const response = await window.api.post('/auth/register', { name, email, password, role });
                
                if (response && response.data) {
                    window.api.setToken(response.data.token);
                    window.api.setUser(response.data);
                    window.location.href = '/pages/dashboard.html';
                }
            } catch (error) {
                if (errorAlert) {
                    errorAlert.style.display = 'block';
                    errorAlert.className = 'alert alert-danger';
                    errorAlert.textContent = error.message || 'Registration failed.';
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Create Account';
                }
            }
        });
    }

    // 3. Handle Logout Button(s)
    const logoutBtns = document.querySelectorAll('.logout-btn');
    logoutBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (window.api) {
                window.api.clearAuth();
            }
            window.location.href = '/pages/login.html';
        });
    });

    // 4. Handle Dashboard Protected Route Logic
    const dashboardContainer = document.getElementById('dashboard-container');
    if (dashboardContainer) {
        checkDashboardAuth();
    }
});

async function checkDashboardAuth() {
    if (!window.api || !window.api.isAuthenticated()) {
        window.location.href = '/pages/login.html';
        return;
    }

    try {
        const profile = await window.api.get('/auth/me');
        if (profile && profile.data) {
            const userNameEl = document.getElementById('user-name');
            const userEmailEl = document.getElementById('user-email');
            const userRoleEl = document.getElementById('user-role');
            const userIdEl = document.getElementById('user-id');

            if (userNameEl) userNameEl.textContent = profile.data.name;
            if (userEmailEl) userEmailEl.textContent = profile.data.email;
            if (userIdEl) userIdEl.textContent = profile.data._id;
            if (userRoleEl) {
                userRoleEl.textContent = profile.data.role;
                userRoleEl.className = `badge badge-${profile.data.role}`;
            }
        }
    } catch (error) {
        console.error('Failed to load user profile:', error);
    }
}

/**
 * Quick Fill Credentials Helper for Demo Testing
 */
window.quickFill = function(email, password) {
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    if (emailInput && passwordInput) {
        emailInput.value = email;
        passwordInput.value = password;
        
        // Highlight inputs briefly
        emailInput.style.borderColor = 'var(--primary)';
        passwordInput.style.borderColor = 'var(--primary)';
        setTimeout(() => {
            emailInput.style.borderColor = '';
            passwordInput.style.borderColor = '';
        }, 800);
    }
};

/**
 * Role-Based Redirection Helper
 */
function redirectByRole(role) {
    if (role === 'admin') {
        window.location.href = '/pages/smart-bin.html';
    } else if (role === 'cleaner') {
        window.location.href = '/pages/cleaner-tasks.html';
    } else {
        window.location.href = '/pages/user-dashboard.html';
    }
}
window.redirectByRole = redirectByRole;
