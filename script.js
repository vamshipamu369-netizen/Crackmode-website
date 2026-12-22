
import { supabase } from './supabase-config.js';

/* =========================================
   CRACKMODE CONFIGURATION
========================================= */

const SITE_URL =
  'https://vamshipamu369-netizen.github.io/Crackmode-website/';

const ADMIN_EMAIL = 'vamshipamu369@gmail.com';
const ADMIN_FUNCTION = 'Admin_students';

/* =========================================
   GENERAL HELPERS
========================================= */

const $ = (selector, parent = document) =>
  parent.querySelector(selector);

const $$ = (selector, parent = document) =>
  [...parent.querySelectorAll(selector)];

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function safeURL(value) {
  try {
    const url = new URL(value, SITE_URL);
    return ['http:', 'https:'].includes(url.protocol)
      ? escapeHTML(url.href)
      : '#';
  } catch {
    return '#';
  }
}

function getValue(object, possibleNames, fallback = '') {
  for (const name of possibleNames) {
    const value = object?.[name];

    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }

  return fallback;
}

function formatDate(value) {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

function showElement(element) {
  if (element) element.style.display = '';
}

function hideElement(element) {
  if (element) element.style.display = 'none';
}

/* =========================================
   MAIN WEBSITE
========================================= */

document.addEventListener('DOMContentLoaded', async () => {
  /* MOBILE MENU */
  const mobileMenuToggle = document.getElementById('menuToggle');
  const mobileMainNav = document.getElementById('mainNav');

  if (mobileMenuToggle && mobileMainNav) {
    mobileMenuToggle.addEventListener('click', () => {
      const isOpen = mobileMainNav.classList.toggle('active');

      mobileMenuToggle.setAttribute('aria-expanded', String(isOpen));
      mobileMenuToggle.setAttribute(
        'aria-label',
        isOpen ? 'Close navigation' : 'Open navigation'
      );
    });
  }

  /* =======================================
     ELEMENT REFERENCES
  ======================================= */

  const loginModal = $('#loginModal');
  const enrollModal = $('#enrollModal');

  const loginForm = $('#loginForm');
  const registerForm = $('#registerForm');
  const resetPasswordForm = $('#resetPasswordForm');

  const loginSubmit = $('#loginSubmit');
  const registerSubmit = $('#registerSubmit');
  const resetPasswordSubmit = $('#resetPasswordSubmit');

  const authMessage = $('#authMessage');
  const authDescription = $('#authDescription');

  const loginTitle = $('#loginTitle');
  const authSwitchText = $('#authSwitchText');

  const showRegisterButton = $('#showRegister');
  const showLoginButton = $('#showLogin');

  const forgotPasswordButton = $('#forgotPassword');
  const resendVerificationButton = $('#resendVerification');

  const toastElement = $('#toast');

  let currentSession = null;
  let pendingVerificationEmail = '';
  let toastTimer = null;
  let adminLoadedUserId = '';

  /* =======================================
     TOAST MESSAGES
  ======================================= */

  function showToast(message) {
    if (!toastElement) {
      alert(message);
      return;
    }

    toastElement.textContent = message;
    toastElement.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toastElement.classList.remove('show');
    }, 3500);
  }

  /* =======================================
     AUTHENTICATION MESSAGES
  ======================================= */

  function showAuthMessage(message, success = false) {
    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.style.display = 'block';
    authMessage.style.color = success ? '#16803c' : '#d32f2f';
  }

  function clearAuthMessage() {
    if (!authMessage) return;

    authMessage.textContent = '';
    authMessage.style.display = 'none';
  }

  /* =======================================
     BUTTON LOADING
  ======================================= */

  function setButtonLoading(button, loading, loadingText = 'Please wait...') {
    if (!button) return;

    if (loading) {
      if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent;
      }

      button.disabled = true;
      button.textContent = loadingText;
    } else {
      button.disabled = false;

      if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
      }
    }
  }

  /* =======================================
     MODAL FUNCTIONS
  ======================================= */

  function openModal(modal) {
    if (!modal) return;

    modal.classList.add('active');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    if (!modal) return;

    modal.classList.remove('active');
    modal.style.display = 'none';
    document.body.style.overflow = '';
  }

  function closeAllModals() {
    closeModal(loginModal);
    closeModal(enrollModal);
  }

  
// OPEN MODALS EXCEPT THE NAVIGATION LOGIN BUTTON
$$('[data-open-modal]:not(.nav-login)').forEach(button => {
  button.addEventListener('click', () => {
    const modalId = button.dataset.openModal;
    if (!modalId) return;

    const modal = document.getElementById(modalId);

    if (modalId === 'loginModal') {
      showLoginMode();
    }

    openModal(modal);
  });
});



/* =======================================
   NAVIGATION LOGIN / MY DASHBOARD BUTTON
======================================= */

const navLoginButton = document.querySelector(
  '#mainNav button.nav-login'
);

if (navLoginButton) {
  navLoginButton.addEventListener('click', async event => {
    event.preventDefault();
    event.stopPropagation();

    try {
      let session = currentSession;

      // Use the session already restored by Supabase before requesting it again.
      if (!session || !session.user) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        session = data.session;
      }

      if (session && session.user) {
        currentSession = session;
        openStudentDashboard(session);
        navLoginButton.textContent = 'My Dashboard';
        navLoginButton.removeAttribute('data-open-modal');

        const mobileNav = document.getElementById('mainNav');
        const menuToggle = document.getElementById('menuToggle');
        mobileNav?.classList.remove('active');
        menuToggle?.setAttribute('aria-expanded', 'false');
        menuToggle?.setAttribute('aria-label', 'Open navigation');
      } else {
        currentSession = null;
        showLoginMode();
        openModal(loginModal);
      }
    } catch (error) {
      console.error('Dashboard navigation error:', error);
      showToast(error?.message || 'Unable to open dashboard. Please try again.');
    }
  });
}

   
  /* =======================================
     AUTHENTICATION MODES
  ======================================= */

  function hideAllAuthForms() {
    hideElement(loginForm);
    hideElement(registerForm);
    hideElement(resetPasswordForm);

    hideElement(showRegisterButton);
    hideElement(showLoginButton);
    hideElement(forgotPasswordButton);
    hideElement(resendVerificationButton);
  }

  function showLoginMode() {
    clearAuthMessage();
    hideAllAuthForms();

    showElement(loginForm);
    showElement(showRegisterButton);
    showElement(forgotPasswordButton);

    if (loginTitle) {
      loginTitle.textContent = 'Student Login';
    }

    if (authDescription) {
      authDescription.textContent =
        'Login to access your student dashboard.';
    }

    if (authSwitchText) {
      authSwitchText.textContent = "Don't have an account?";
    }
  }

  function showRegisterMode() {
    clearAuthMessage();
    hideAllAuthForms();

    showElement(registerForm);
    showElement(showLoginButton);

    if (loginTitle) {
      loginTitle.textContent = 'Create Student Account';
    }

    if (authDescription) {
      authDescription.textContent =
        'Register to access CrackMode student services.';
    }

    if (authSwitchText) {
      authSwitchText.textContent = 'Already have an account?';
    }
  }

  function showResetMode() {
    clearAuthMessage();
    hideAllAuthForms();

    showElement(resetPasswordForm);

    if (loginTitle) {
      loginTitle.textContent = 'Reset Password';
    }

    if (authDescription) {
      authDescription.textContent =
        'Enter and confirm your new password.';
    }
  }

  if (showRegisterButton) {
    showRegisterButton.addEventListener('click', showRegisterMode);
  }

  if (showLoginButton) {
    showLoginButton.addEventListener('click', showLoginMode);
  }

  /* =======================================
     FRIENDLY AUTH ERROR MESSAGES
  ======================================= */

  function friendlyAuthError(error) {
    const message = String(error?.message || '').toLowerCase();

    if (message.includes('invalid login credentials')) {
      return 'Incorrect email or password.';
    }

    if (message.includes('email not confirmed')) {
      return 'Please verify your email before logging in.';
    }

    if (message.includes('user already registered')) {
      return 'This email is already registered. Please log in.';
    }

    if (message.includes('password should be at least')) {
      return 'Your password must meet the minimum length requirement.';
    }

    if (message.includes('rate limit')) {
      return 'Too many attempts. Please wait and try again.';
    }

    if (message.includes('expired') || message.includes('invalid')) {
      return 'This link may have expired or is invalid. Request a new link.';
    }

    return error?.message || 'Something went wrong. Please try again.';
  }

  /* =======================================
     STUDENT REGISTRATION
  ======================================= */

  if (registerForm) {
    registerForm.addEventListener('submit', async event => {
      event.preventDefault();

      clearAuthMessage();

      const name = $('#registerForm [name="name"]')?.value.trim();
      const email = $('#registerForm [name="email"]')?.value.trim();
      const password = $('#registerForm [name="password"]')?.value;
      const confirmPassword =
        $('#registerForm [name="confirmPassword"]')?.value;

      if (!name || !email || !password || !confirmPassword) {
        showAuthMessage('Please fill in all fields.');
        return;
      }

      if (password !== confirmPassword) {
        showAuthMessage('Passwords do not match.');
        return;
      }

      if (password.length < 6) {
        showAuthMessage('Password must contain at least 6 characters.');
        return;
      }

      setButtonLoading(registerSubmit, true, 'Creating account...');

      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name
            },
            emailRedirectTo: SITE_URL
          }
        });

        if (error) throw error;

        pendingVerificationEmail = email;

        if (data.session) {
          showDashboard(data.session);
          closeModal(loginModal);

          registerForm.reset();

          showToast('Account created successfully.');
        } else {
          showAuthMessage(
            'Registration successful! Please check your email and click the verification link before logging in.',
            true
          );

          hideAllAuthForms();
          showElement(resendVerificationButton);

          if (loginTitle) {
            loginTitle.textContent = 'Verify Your Email';
          }

          if (authDescription) {
            authDescription.textContent =
              'Check your inbox for the verification email.';
          }

          registerForm.reset();
        }

      } catch (error) {
        console.error('Registration error:', error);
        showAuthMessage(friendlyAuthError(error));
      } finally {
        setButtonLoading(registerSubmit, false);
      }
    });
  }

/* =======================================
   STUDENT LOGIN
======================================= */

if (loginForm) {
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();

    clearAuthMessage();

    const email = $('#loginForm [name="email"]')?.value.trim();
    const password = $('#loginForm [name="password"]')?.value;

    if (!email || !password) {
      showAuthMessage('Enter your email and password.');
      return;
    }

    setButtonLoading(loginSubmit, true, 'Logging in...');

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) {
        if (
          String(error.message).toLowerCase().includes('email not confirmed')
        ) {
          pendingVerificationEmail = email;

          showAuthMessage(
            'Your email is not verified. Please verify it before logging in.'
          );

          showElement(resendVerificationButton);
          return;
        }

        throw error;
      }

      if (!data.session || !data.session.user) {
        throw new Error('Login session could not be created.');
      }

      // Save the active session
      currentSession = data.session;

      // Keep homepage visible after login. Details open only on My Dashboard.
      showDashboard(data.session);

      // Update navigation button
      const navLoginButton = document.querySelector(
        '#mainNav button.nav-login'
      );

      if (navLoginButton) {
        navLoginButton.textContent = 'My Dashboard';
        navLoginButton.removeAttribute('data-open-modal');
      }

      closeModal(loginModal);
      loginForm.reset();

      showToast('Login successful. Tap My Dashboard to view your details.');

        } catch (error) {
      console.error('Login error details:', error);
      showAuthMessage(
        error?.message || 'Login failed. Please try again.'
      );
    } finally {
      setButtonLoading(loginSubmit, false);
    }
  });
}
  
    
   

  /* =======================================
     RESEND VERIFICATION EMAIL
  ======================================= */

  if (resendVerificationButton) {
    resendVerificationButton.addEventListener('click', async () => {
      clearAuthMessage();

      if (!pendingVerificationEmail) {
        showAuthMessage('Please register again or enter your email address.');
        return;
      }

      setButtonLoading(
        resendVerificationButton,
        true,
        'Sending email...'
      );

      try {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: pendingVerificationEmail,
          options: {
            emailRedirectTo: SITE_URL
          }
        });

        if (error) throw error;

        showAuthMessage(
          'Verification email sent. Please check your inbox and spam folder.',
          true
        );

      } catch (error) {
        console.error('Resend verification error:', error);
        showAuthMessage(friendlyAuthError(error));
      } finally {
        setButtonLoading(resendVerificationButton, false);
      }
    });
  }

  /* =======================================
     FORGOT PASSWORD
  ======================================= */

  if (forgotPasswordButton) {
    forgotPasswordButton.addEventListener('click', async () => {
      clearAuthMessage();

      const email = $('#loginForm [name="email"]')?.value.trim();

      if (!email) {
        showAuthMessage('Enter your registered email address first.');
        $('#loginForm [name="email"]')?.focus();
        return;
      }

      setButtonLoading(
        forgotPasswordButton,
        true,
        'Sending reset link...'
      );

      try {
        const { error } =
          await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: SITE_URL
          });

        if (error) throw error;

        showAuthMessage(
          'If an account exists for this email, a password reset link will be sent. Please check your inbox and spam folder.',
          true
        );

      } catch (error) {
        console.error('Password reset request error:', error);
        showAuthMessage(friendlyAuthError(error));
      } finally {
        setButtonLoading(forgotPasswordButton, false);
      }
    });
  }

  /* =======================================
     RESET PASSWORD
  ======================================= */

  if (resetPasswordForm) {
    resetPasswordForm.addEventListener('submit', async event => {
      event.preventDefault();

      clearAuthMessage();

      const password =
        $('#resetPasswordForm [name="password"]')?.value;

      const confirmPassword =
        $('#resetPasswordForm [name="confirmPassword"]')?.value;

      if (!password || !confirmPassword) {
        showAuthMessage('Enter and confirm your new password.');
        return;
      }

      if (password !== confirmPassword) {
        showAuthMessage('Passwords do not match.');
        return;
      }

      if (password.length < 6) {
        showAuthMessage('Password must contain at least 6 characters.');
        return;
      }

      setButtonLoading(
        resetPasswordSubmit,
        true,
        'Updating password...'
      );

      try {
        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session) {
          throw new Error(
            'Your reset link is invalid or expired. Request a new reset link.'
          );
        }

        const { error } = await supabase.auth.updateUser({
          password
        });

        if (error) throw error;

        resetPasswordForm.reset();

        await supabase.auth.signOut();

        currentSession = null;
        hideDashboard();

        showLoginMode();

        showAuthMessage(
          'Password updated successfully. You can now log in with your new password.',
          true
        );

      } catch (error) {
        console.error('Password update error:', error);
        showAuthMessage(friendlyAuthError(error));
      } finally {
        setButtonLoading(resetPasswordSubmit, false);
      }
    });
  }

  /* =======================================
     DASHBOARD STYLES
  ======================================= */

  const dashboardStyles = document.createElement('style');

  dashboardStyles.textContent = `
    #crackmodeDashboard {
      display: none;
      padding: 35px 0;
      background: #f5f7fb;
    }

    #crackmodeDashboard .dashboard-card {
      background: #fff;
      padding: 25px;
      margin-bottom: 20px;
      border-radius: 12px;
      box-shadow: 0 5px 20px rgba(0,0,0,.06);
    }

    #crackmodeDashboard h2,
    #crackmodeDashboard h3 {
      margin-top: 0;
    }

    #crackmodeDashboard .dashboard-account {
      overflow-wrap: anywhere;
    }

    #crackmodeDashboard .dashboard-button {
      padding: 10px 18px;
      border: 0;
      border-radius: 7px;
      cursor: pointer;
      margin: 5px 5px 5px 0;
      font-weight: 600;
    }

    #dashboardLogout {
      background: #dc3545;
      color: white;
    }

    #refreshAdminStudents {
      background: #172b4d;
      color: white;
    }

    #crackmodeDashboard .table-scroll {
      overflow-x: auto;
    }

    #crackmodeDashboard table {
      width: 100%;
      border-collapse: collapse;
      min-width: 550px;
    }

    #crackmodeDashboard th,
    #crackmodeDashboard td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #e7eaf0;
    }

    #crackmodeDashboard th {
      background: #f1f4f9;
    }

    #crackmodeDashboard .admin-status {
      margin: 12px 0;
    }

    #navLogout {
      cursor: pointer;
    }
  `;

  document.head.appendChild(dashboardStyles);

  /* =======================================
     CREATE DASHBOARD
  ======================================= */

  const dashboard = document.createElement('section');

  dashboard.id = 'crackmodeDashboard';

  dashboard.innerHTML = `
    <div class="container">

      <div class="dashboard-card dashboard-account">
        <h2>Student Dashboard</h2>

        <p>
          Welcome, <strong id="dashboardStudentName">Student</strong>
        </p>

        <p>
          Email:
          <strong id="dashboardStudentEmail"></strong>
        </p>

        <p>
          Registered:
          <strong id="dashboardStudentRegistered"></strong>
        </p>

        <p>
          Email verification:
          <strong id="dashboardStudentVerification"></strong>
        </p>

        <button
          type="button"
          class="dashboard-button"
          id="dashboardLogout">
          Logout
        </button>
      </div>

      <div
        class="dashboard-card"
        id="adminDashboard"
        style="display:none">

        <h2>Admin Dashboard</h2>

        <p>Registered student accounts</p>

        <p id="adminStudentStatus" class="admin-status">
          Loading student accounts...
        </p>

        <button
          type="button"
          class="dashboard-button"
          id="refreshAdminStudents">
          Refresh Students
        </button>

        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>S.No.</th>
                <th>Student Name</th>
                <th>Email</th>
                <th>Registration Date</th>
              </tr>
            </thead>

            <tbody id="adminStudentsBody">
              <tr>
                <td colspan="4">Loading...</td>
              </tr>
            </tbody>
                      </table>
        </div>

      </div>
    </div>
  `;

  const siteHeader = document.querySelector('.site-header');
  const mainElement = document.querySelector('main');

  if (siteHeader && mainElement) {
    siteHeader.insertAdjacentElement('afterend', dashboard);
  } else {
    document.body.prepend(dashboard);
  }

  
  /* =======================================
     ADMIN STUDENT LIST
  ======================================= */

  async function loadAdminStudents(forceRefresh = false) {
    const adminDashboard = $('#adminDashboard');
    const status = $('#adminStudentStatus');
    const body = $('#adminStudentsBody');

    if (!currentSession || !adminDashboard || !status || !body) {
      return;
    }

    const user = currentSession.user;

    if (user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      hideElement(adminDashboard);
      return;
    }

    showElement(adminDashboard);

    if (!forceRefresh && adminLoadedUserId === user.id) {
      return;
    }

    status.textContent = 'Loading student accounts...';
    body.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';

    try {
      const { data, error } = await supabase.functions.invoke(
        ADMIN_FUNCTION,
        { body: {} }
      );

      if (error) throw error;

      if (!data || data.success !== true) {
        throw new Error(data?.error || 'Could not load students.');
      }

      if (!currentSession || currentSession.user.id !== user.id) {
        return;
      }

      const students = Array.isArray(data.students) ? data.students : [];

      if (students.length === 0) {
        body.innerHTML =
          '<tr><td colspan="4">No student accounts found.</td></tr>';
      } else {
        body.innerHTML = students.map((student, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(student.name || 'Not provided')}</td>
            <td>${escapeHTML(student.email || '')}</td>
            <td>${escapeHTML(formatDate(student.registeredAt))}</td>
          </tr>
        `).join('');
      }

      status.textContent = `Total registered students: ${students.length}`;
      adminLoadedUserId = user.id;

    } catch (error) {
      console.error('Admin student loading error:', error);

      status.textContent = error.message || 'Could not load students.';

      body.innerHTML =
        '<tr><td colspan="4">Unable to load student accounts. Please refresh.</td></tr>';
    }
  }


     
  
/* =======================================
   SHOW STUDENT DASHBOARD
======================================= */

function showDashboard(session) {
  if (!session || !session.user) return;

  currentSession = session;

  const user = session.user;
  const name =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    'Student';

  const email = user.email || '';

  // Keep account details hidden until the student opens My Dashboard.
  dashboard.style.display = 'none';

  $('#dashboardStudentName').textContent = name;
  $('#dashboardStudentEmail').textContent = email;
  $('#dashboardStudentRegistered').textContent = formatDate(user.created_at);
  $('#dashboardStudentVerification').textContent = user.email_confirmed_at
    ? 'Verified'
    : 'Pending verification';

  const isAdmin =
    email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const adminDashboard = $('#adminDashboard');

  if (isAdmin) {
    showElement(adminDashboard);
    loadAdminStudents();
  } else {
    hideElement(adminDashboard);
  }

  const loginButton = $('#mainNav button.nav-login');

  if (loginButton) {
    loginButton.textContent = 'My Dashboard';
  }

  showElement($('#navLogout'));
}
   
   


/* Open the private student dashboard only after the student clicks My Dashboard. */
function openStudentDashboard(session) {
  if (!session || !session.user || !dashboard) {
    showToast('Student session is not available. Please log in again.');
    return;
  }

  showDashboard(session);
  dashboard.hidden = false;
  dashboard.style.display = 'block';
  dashboard.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

/* =======================================
   HIDE DASHBOARD
======================================= */

function hideDashboard() {
  currentSession = null;
  adminLoadedUserId = '';

  dashboard.style.display = 'none';
  mainElement.style.display = '';

  // Show homepage header and footer again
  const footer = document.querySelector('.footer');
  const topbar = document.querySelector('.topbar');

  if (footer) footer.style.display = '';
  if (topbar) topbar.style.display = '';

  const loginButton = $('#mainNav button.nav-login');

  if (loginButton) {
    loginButton.textContent = 'Student Login';
    loginButton.setAttribute('data-open-modal', 'loginModal');
    loginButton.onclick = null;
  }

  hideElement($('#navLogout'));
}
   
   
   



  
  /* =======================================
     LOGOUT
  ======================================= */

 async function logoutUser() {
  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    hideDashboard();
    closeAllModals();

    showToast('You have logged out successfully.');

  } catch (error) {
    console.error('Logout error:', error);
  }
}

$('#dashboardLogout')?.addEventListener('click', logoutUser);
  /* =======================================
     NAVIGATION LOGOUT
  ======================================= */

  const navLogout = document.createElement('button');

  navLogout.type = 'button';
  navLogout.id = 'navLogout';
  navLogout.className = 'btn btn-outline nav-login';
  navLogout.textContent = 'Logout';

  hideElement(navLogout);

  $('#mainNav')?.appendChild(navLogout);

  navLogout.addEventListener('click', logoutUser);

  $('#refreshAdminStudents')?.addEventListener('click', () => {
    adminLoadedUserId = '';
    loadAdminStudents(true);
  });


  /* =======================================
     AUTH STATE LISTENER
  ======================================= */

  supabase.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') {
        openModal(loginModal);
        showResetMode();
        showAuthMessage('Enter your new password.');
        return;
      }

      if (session) {
        showDashboard(session);
      } else {
        hideDashboard();
      }
    }, 0);
  });

  /* =======================================
     RESTORE EXISTING LOGIN SESSION
  ======================================= */

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (data.session) {
      showDashboard(data.session);
    } else {
      hideDashboard();
    }

  } catch (error) {
    console.error('Session restoration error:', error);
    hideDashboard();
  }

  /* =======================================
     JOB FILTERS
  ======================================= */

  const filterButtons = $$('.filter');

  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      filterButtons.forEach(item => item.classList.remove('active'));

      button.classList.add('active');

      const filter = button.dataset.filter || 'all';

      $$('#jobGrid .job-card').forEach(card => {
        const category = (card.dataset.category || '').toLowerCase();

        const matches =
          filter === 'all' ||
          category.includes(filter.toLowerCase());

        card.style.display = matches ? '' : 'none';
      });
    });
  });

  /* =======================================
     LOAD JOBS FROM SUPABASE
  ======================================= */

  async function loadJobs() {
    const jobGrid = $('#jobGrid');

    if (!jobGrid) return;

    jobGrid.innerHTML = '<p>Loading government jobs...</p>';

    try {
      const { data, error } = await supabase
        .from('Jobs')
        .select('*');

      if (error) throw error;

      if (!data || data.length === 0) {
        jobGrid.innerHTML =
          '<p>No published jobs are available right now.</p>';
        return;
      }

      jobGrid.innerHTML = data.map(job => {
        const title = getValue(job, [
          'title', 'Title', 'job_title', 'JobTitle', 'name'
        ], 'Government Job');

        const organization = getValue(job, [
          'organization', 'Organization', 'department',
          'Department', 'company', 'Company'
        ], '');

        const location = getValue(job, [
          'location', 'Location', 'state', 'State'
        ], '');

        const qualification = getValue(job, [
          'qualification', 'Qualification', 'education',
          'Education'
        ], '');

        const lastDate = getValue(job, [
          'last_date', 'LastDate', 'lastDate',
          'application_deadline', 'deadline'
        ], '');

        const description = getValue(job, [
          'description', 'Description', 'details', 'Details'
        ], '');

        const link = getValue(job, [
          'application_url', 'ApplicationURL',
          'apply_link', 'ApplyLink', 'url', 'URL'
        ], '');

        const category = getValue(job, [
          'category', 'Category', 'job_type', 'JobType',
          'state', 'State'
        ], '');

        return `
          <article class="job-card"
            data-category="${escapeHTML(category)}">

            <div class="job-card-content">
              <h3>${escapeHTML(title)}</h3>

              ${organization ? `<p><strong>Organization:</strong> ${escapeHTML(organization)}</p>` : ''}

              ${location ? `<p><strong>Location:</strong> ${escapeHTML(location)}</p>` : ''}

              ${qualification ? `<p><strong>Qualification:</strong> ${escapeHTML(qualification)}</p>` : ''}

              ${lastDate ? `<p><strong>Last Date:</strong> ${escapeHTML(lastDate)}</p>` : ''}

              ${description ? `<p>${escapeHTML(description)}</p>` : ''}

              ${link ? `
                <a class="btn btn-primary"
                  href="${safeURL(link)}"
                  target="_blank"
                  rel="noopener noreferrer">
                  Apply Now
                </a>
              ` : ''}
            </div>
          </article>
        `;
      }).join('');

    } catch (error) {
      console.error('Job loading error:', error);

      jobGrid.innerHTML =
        '<p>Unable to load jobs right now. Please try again later.</p>';
    }
  }

  /* =======================================
     COURSE ENQUIRY FORM
  ======================================= */

  const enrollForm = $('#enrollForm');

  if (enrollForm) {
    enrollForm.addEventListener('submit', event => {
      event.preventDefault();

      const name = $('#enrollForm [name="name"]')?.value.trim();
      const contact = $('#enrollForm [name="contact"]')?.value.trim();

      if (!name || !contact) {
        showToast('Please fill in all enquiry fields.');
        return;
      }

      showToast(
        'Enquiry form is currently a demo. Online submission is not connected yet.'
      );

      enrollForm.reset();
      closeModal(enrollModal);
    });
  }

  /* =======================================
     COURSE BUTTONS
  ======================================= */

  $$('[data-course]').forEach(button => {
    button.addEventListener('click', () => {
      const course = button.dataset.course || '';

      const courseName = $('#courseName');
      const courseInput = $('#enrollForm [name="course"]');

      if (courseName) courseName.textContent = course;
      if (courseInput) courseInput.value = course;

      openModal(enrollModal);
    });
  });

  /* =======================================
     CONTACT FORM
  ======================================= */

  const contactForm = $('#contactForm');

  if (contactForm) {
    contactForm.addEventListener('submit', event => {
      event.preventDefault();

      showToast(
        'Contact form is currently a demo. Online submission is not connected yet.'
      );

      contactForm.reset();
    });
  }

  /* =======================================
     FOOTER YEAR
  ======================================= */

  const yearElement = $('#year');

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }

  /* =======================================
     INITIALIZE JOBS
  ======================================= */

  await loadJobs();

});
