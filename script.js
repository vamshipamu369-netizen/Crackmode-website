JavaScript

import { supabase } from './supabase-config.js';

// =====================================
// CONFIGURATION
// =====================================

const SITE_URL = 'https://vamshipamu369-netizen.github.io/Crackmode-website/';
const ADMIN_EMAIL = 'vamshipamu369@gmail.com';
const ADMIN_FUNCTION = 'Admin_students';

// =====================================
// HELPERS
// =====================================

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function safeURL(value) {
  if (!value) return '';

  try {
    const url = new URL(String(value).trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function getJobValue(job, names) {
  for (const name of names) {
    if (job[name] !== undefined && job[name] !== null &&
        String(job[name]).trim() !== '') {
      return job[name];
    }
  }
  return '';
}

// =====================================
// LOAD JOBS
// =====================================

async function loadJobs() {
  const jobGrid = document.getElementById('jobGrid');
  if (!jobGrid) return;

  jobGrid.innerHTML = '<p>Loading job notifications...</p>';

  try {
    const { data, error } = await supabase
      .from('Jobs')
      .select('*');

    if (error) throw error;

    if (!data?.length) {
      jobGrid.innerHTML = '<p>No job notifications are currently available.</p>';
      return;
    }

    jobGrid.innerHTML = data.map(job => {
      const title = getJobValue(job, ['Title', 'title', 'Job Title', 'job_title', 'name']);
      const department = getJobValue(job, ['Department', 'department', 'Organization', 'organization']);
      const location = getJobValue(job, ['Location', 'location']);
      const qualification = getJobValue(job, ['Qualification', 'qualification', 'Eligibility', 'eligibility']);
      const vacancies = getJobValue(job, ['Vacancies', 'vacancies', 'Posts', 'posts']);
      const lastDate = getJobValue(job, ['Application end', 'application_end', 'Last Date', 'last_date', 'Deadline', 'deadline']);
      const categoryValue = String(getJobValue(job, ['Category', 'category'])).toLowerCase();
      const category = categoryValue.includes('central') ? 'central' : 'telangana';

      const notificationURL = safeURL(getJobValue(job, [
        'Notification url', 'notification_url', 'Notification URL', 'notification_link'
      ]));

      const applyURL = safeURL(getJobValue(job, [
        'Apply url', 'apply_url', 'Apply URL', 'apply_link'
      ]));

      return `
        <article class="job-card" data-category="${category}">
          <h3>${escapeHTML(title || 'Job Notification')}</h3>
          <p class="job-org">${escapeHTML(department || 'Department not specified')}</p>
          <p>Location: ${escapeHTML(location || 'Not specified')}</p>
          <p>Qualification: ${escapeHTML(qualification || 'Check official notification')}</p>
          <p>Vacancies: ${escapeHTML(vacancies || 'Not specified')}</p>
          <p>Last date: ${escapeHTML(lastDate || 'Check notification')}</p>
          ${notificationURL ? `<a href="${escapeHTML(notificationURL)}" target="_blank" rel="noopener noreferrer">Official Notification</a>` : ''}
          ${applyURL ? `<a href="${escapeHTML(applyURL)}" target="_blank" rel="noopener noreferrer">Apply Online</a>` : ''}
        </article>
      `;
    }).join('');

    applyJobFilter(
      document.querySelector('.filter.active')?.dataset.filter || 'all'
    );

  } catch (error) {
    console.error('Job loading error:', error);
    jobGrid.innerHTML = '<p>Unable to load job notifications. Please refresh the page.</p>';
  }
}

function applyJobFilter(category) {
  document.querySelectorAll('.job-card').forEach(card => {
    card.style.display =
      category === 'all' || card.dataset.category === category ? '' : 'none';
  });
}

// =====================================
// MAIN WEBSITE
// =====================================

document.addEventListener('DOMContentLoaded', async () => {

  const $ = id => document.getElementById(id);

  const loginModal = $('loginModal');
  const enrollModal = $('enrollModal');
  const loginForm = $('loginForm');
  const registerForm = $('registerForm');
  const resetPasswordForm = $('resetPasswordForm');

  const authDescription = $('authDescription');
  const authSwitchText = $('authSwitchText');
  const authMessage = $('authMessage');
  const toast = $('toast');

  let currentSession = null;
  let adminLoadedUserId = '';
  let toastTimer;

  // =====================================
  // TOAST AND MESSAGES
  // =====================================

  function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3500);
  }

  function showAuthMessage(message) {
    if (authMessage) authMessage.textContent = message;
  }

  function setButtonLoading(button, loading, normalText) {
    if (!button) return;
    button.disabled = loading;
    button.textContent = loading ? 'Please wait...' : normalText;
  }

  function openModal(modal) {
    if (!modal) return;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('active', 'open');
    modal.setAttribute('aria-hidden', 'true');
  }

  // =====================================
  // DASHBOARD STYLES
  // =====================================

  const dashboardStyles = document.createElement('style');

  dashboardStyles.textContent = `
    #crackmodeDashboard {
      display: none;
      padding: 45px 20px;
      background: #f5f7fb;
    }

    #crackmodeDashboard .dashboard-inner {
      max-width: 1100px;
      margin: auto;
    }

    #crackmodeDashboard .dashboard-heading {
      margin-bottom: 25px;
    }

    #crackmodeDashboard .dashboard-heading h2 {
      margin: 8px 0;
      color: #17233b;
    }

    #crackmodeDashboard .dashboard-card {
      background: white;
      padding: 25px;
      border-radius: 14px;
      margin-bottom: 22px;
      box-shadow: 0 5px 25px rgba(0,0,0,.05);
    }

    #crackmodeDashboard .dashboard-card h3 {
      margin-top: 0;
      color: #17233b;
    }

    #crackmodeDashboard .dashboard-info {
      margin: 12px 0;
      color: #536078;
      overflow-wrap: anywhere;
    }

    #crackmodeDashboard .dashboard-info strong {
      color: #17233b;
    }

    #crackmodeDashboard .dashboard-action {
      margin-top: 12px;
      padding: 11px 20px;
      border: none;
      border-radius: 7px;
      background: #172d55;
      color: white;
      cursor: pointer;
      font-weight: 700;
    }

    #crackmodeDashboard .dashboard-action:disabled {
      opacity: .6;
      cursor: wait;
    }

    #crackmodeDashboard .dashboard-table-wrap {
      width: 100%;
      overflow-x: auto;
    }

    #crackmodeDashboard table {
      width: 100%;
      border-collapse: collapse;
      min-width: 600px;
      text-align: left;
    }

    #crackmodeDashboard th,
    #crackmodeDashboard td {
      padding: 13px;
      border-bottom: 1px solid #e7eaf0;
      font-size: 14px;
    }

    #crackmodeDashboard th {
      background: #f5f7fb;
      color: #17233b;
    }

    #crackmodeDashboard td {
      color: #536078;
    }

    #crackmodeDashboard .dashboard-status {
      color: #536078;
      margin: 12px 0;
      overflow-wrap: anywhere;
    }

    #crackmodeDashboard .dashboard-error {
      color: #b42318;
    }

    #navLogout {
      display: none;
    }

    @media(max-width:600px) {
      #crackmodeDashboard {
        padding: 30px 14px;
      }

      #crackmodeDashboard .dashboard-card {
        padding: 18px;
      }
    }
  `;

  document.head.appendChild(dashboardStyles);

  // =====================================
  // DASHBOARD HTML
  // =====================================

  const dashboard = document.createElement('section');
  dashboard.id = 'crackmodeDashboard';

  dashboard.innerHTML = `
    <div class="dashboard-inner">

      <div class="dashboard-heading">
        <div class="eyebrow">CRACKMODE STUDENT AREA</div>
        <h2 id="dashboardWelcome">Welcome!</h2>
        <p>Your CrackMode account dashboard.</p>
      </div>

      <div class="dashboard-card">
        <h3>My account</h3>

        <p class="dashboard-info">
          <strong>Name:</strong>
          <span id="dashboardName"></span>
        </p>

        <p class="dashboard-info">
          <strong>Email:</strong>
          <span id="dashboardEmail"></span>
        </p>

        <button type="button" class="dashboard-action" id="dashboardLogout">
          Logout
        </button>
      </div>

      <div class="dashboard-card" id="adminDashboard" style="display:none;">
        <h3>Admin dashboard</h3>
        <p>Registered student accounts</p>

        <p class="dashboard-status" id="adminStudentStatus">
          Loading student accounts...
        </p>

        <div class="dashboard-table-wrap">
          <table>
            <thead>
              <tr>
                <th>S.No.</th>
                <th>Student name</th>
                <th>Email</th>
                <th>Registration date</th>
              </tr>
            </thead>
            <tbody id="adminStudentsBody"></tbody>
          </table>
        </div>

        <button type="button" class="dashboard-action" id="refreshStudents">
          Refresh student list
        </button>
      </div>

    </div>
  `;

  const siteHeader = document.querySelector('.site-header');
  const mainElement = document.querySelector('main');

  if (siteHeader && mainElement) {
    siteHeader.insertAdjacentElement('afterend', dashboard);
  }

  const adminDashboard = $('adminDashboard');
  const adminStudentStatus = $('adminStudentStatus');
  const adminStudentsBody = $('adminStudentsBody');
  const refreshStudents = $('refreshStudents');

  // =====================================
  // NAVIGATION
  // =====================================

  const menuToggle = $('menuToggle');
  const mainNav = $('mainNav');
  const navLogin = document.querySelector('.nav-login');

  let navLogout = document.createElement('button');
  navLogout.type = 'button';
  navLogout.id = 'navLogout';
  navLogout.className = 'btn btn-outline nav-login';
  navLogout.textContent = 'Logout';

  if (mainNav && navLogin) {
    navLogin.insertAdjacentElement('afterend', navLogout);
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.toggle('active');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mainNav.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // =====================================
  // ADMIN STUDENT LIST
  // =====================================

  async function loadAdminStudents(forceRefresh = false) {
    if (!currentSession?.user) return;

    const user = currentSession.user;

    if (user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      adminDashboard.style.display = 'none';
      return;
    }

    if (adminLoadedUserId === user.id && !forceRefresh) return;

    adminLoadedUserId = user.id;

    adminStudentStatus.classList.remove('dashboard-error');
    adminStudentStatus.textContent = 'Loading student accounts...';
    adminStudentsBody.innerHTML = '';

    if (refreshStudents) {
      refreshStudents.disabled = true;
      refreshStudents.textContent = 'Loading...';
    }

    try {
      const { data, error } = await supabase.functions.invoke(
        ADMIN_FUNCTION,
        { body: {} }
      );

      if (error) throw error;

      if (!data?.success) {
        throw new Error(data?.error || 'Could not load student accounts.');
      }

      if (!Array.isArray(data.students)) {
        throw new Error('Unexpected student-list response.');
      }

      if (currentSession?.user?.id !== user.id) return;

      if (data.students.length === 0) {
        adminStudentStatus.textContent = 'No student accounts found.';
        return;
      }

      adminStudentStatus.textContent =
        `Total registered students: ${data.total ?? data.students.length}`;

      adminStudentsBody.innerHTML = data.students.map((student, index) => {
        const date = student.registeredAt
          ? new Date(student.registeredAt).toLocaleDateString('en-IN')
          : 'Not available';

        return `
          <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(student.name || 'Not provided')}</td>
            <td>${escapeHTML(student.email || '')}</td>
            <td>${escapeHTML(date)}</td>
          </tr>
        `;
      }).join('');

    } catch (error) {
      console.error('Admin student loading error:', error);
      adminLoadedUserId = '';

      adminStudentStatus.textContent =
        error.message || 'Unable to load student accounts.';

      adminStudentStatus.classList.add('dashboard-error');

    } finally {
      if (refreshStudents) {
        refreshStudents.disabled = false;
        refreshStudents.textContent = 'Refresh student list';
      }
    }
  }

  // =====================================
  // SHOW AND HIDE DASHBOARD
  // =====================================

  function hideDashboard() {
    currentSession = null;
    adminLoadedUserId = '';

    dashboard.style.display = 'none';

    if (navLogin) navLogin.textContent = 'Student Login';
    if (navLogout) navLogout.style.display = 'none';
  }

  function showDashboard(session) {
    if (!session?.user) {
      hideDashboard();
      return;
    }

    currentSession = session;

    const user = session.user;

    const name =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      'Student';

    const email = user.email || '';

    const isAdmin =
      email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    dashboard.style.display = 'block';

    $('dashboardWelcome').textContent = `Welcome, ${name}!`;
    $('dashboardName').textContent = name;
    $('dashboardEmail').textContent = email;

    if (navLogin) navLogin.textContent = 'My Dashboard';
    if (navLogout) navLogout.style.display = 'inline-block';

    if (isAdmin) {
      adminDashboard.style.display = 'block';
      loadAdminStudents();
    } else {
      adminDashboard.style.display = 'none';
      adminStudentsBody.innerHTML = '';
      adminStudentStatus.textContent = '';
      adminLoadedUserId = '';
    }
  }

  // =====================================
  // LOGOUT
  // =====================================

  async function logoutUser() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      hideDashboard();
      closeModal(loginModal);
      showToast('You have logged out successfully.');

    } catch (error) {
      console.error('Logout error:', error);
      showToast(error.message || 'Logout failed.');
    }
  }

  $('dashboardLogout').addEventListener('click', logoutUser);
  navLogout.addEventListener('click', logoutUser);

  if (refreshStudents) {
    refreshStudents.addEventListener('click', () => {
      loadAdminStudents(true);
    });
  }

  // =====================================
  // MODAL OPEN AND CLOSE
  // =====================================

  document.querySelectorAll('[data-open-modal]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();

      const modalId = button.dataset.openModal;

      if (modalId === 'loginModal' && currentSession) {
        dashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        mainNav?.classList.remove('active');
        return;
      }

      openModal($(modalId));

      if (modalId === 'enrollModal') {
        const course = button.dataset.course || '';
        const courseInput = document.querySelector('#enrollForm input[name="course"]');

        if (courseInput) courseInput.value = course;

        if ($('courseName')) {
          $('courseName').textContent = course
            ? `Tell us how to contact you about ${course}.`
            : 'Tell us how to contact you about this course.';
        }
      }
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach(button => {
    button.addEventListener('click', () => {
      closeModal(button.closest('.modal-backdrop'));
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach(modal => {
    modal.addEventListener('click', event => {
      if (event.target === modal) closeModal(modal);
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach(closeModal);
      mainNav?.classList.remove('active');
      menuToggle?.setAttribute('aria-expanded', 'false');
    }
  });

  // =====================================
  // LOGIN / REGISTER FORM SWITCHING
  // =====================================

  function showLoginMode() {
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
    resetPasswordForm.style.display = 'none';

    $('forgotPassword').style.display = 'inline-block';
    $('showRegister').style.display = 'inline-block';
    $('showLogin').style.display = 'none';

    authDescription.textContent = 'Login to your CrackMode student account.';
    authSwitchText.textContent = 'New to CrackMode?';
    $('loginTitle').textContent = 'Student login';

    showAuthMessage('');
  }

  function showRegisterMode() {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
    resetPasswordForm.style.display = 'none';

    $('forgotPassword').style.display = 'none';
    $('showRegister').style.display = 'none';
    $('showLogin').style.display = 'inline-block';

    authDescription.textContent = 'Create your CrackMode student account.';
    authSwitchText.textContent = 'Already registered?';
    $('loginTitle').textContent = 'Create account';

    showAuthMessage('');
  }

  function showResetMode() {
    loginForm.style.display = 'none';
    registerForm.style.display = 'none';
    resetPasswordForm.style.display = 'block';

    $('forgotPassword').style.display = 'none';
    $('showRegister').style.display = 'none';
    $('showLogin').style.display = 'inline-block';

    authDescription.textContent = 'Enter and confirm your new password.';
    authSwitchText.textContent = '';
    $('loginTitle').textContent = 'Reset password';

    showAuthMessage('');
  }

  $('showRegister').addEventListener('click', showRegisterMode);
  $('showLogin').addEventListener('click', showLoginMode);

  
      
  // =====================================
  // STUDENT LOGIN
  // =====================================

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();

    const button = $('loginSubmit');
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;

    setButtonLoading(button, true, 'Login');
    showAuthMessage('');

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      if (!data.session) {
        throw new Error('Login session was not created. Please try again.');
      }

      showDashboard(data.session);
      closeModal(loginModal);
      loginForm.reset();

      dashboard.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });

      showToast('Login successful.');

    } catch (error) {
      console.error('Login error:', error);
      showAuthMessage(error.message || 'Login failed. Please try again.');

    } finally {
      setButtonLoading(button, false, 'Login');
    }
  });

  // =====================================
  // STUDENT REGISTRATION
  // =====================================

  registerForm.addEventListener('submit', async event => {
    event.preventDefault();

    const button = $('registerSubmit');

    const name = registerForm.elements.name.value.trim();
    const email = registerForm.elements.email.value.trim();
    const password = registerForm.elements.password.value;
    const confirmPassword = registerForm.elements.confirmPassword.value;

    if (password !== confirmPassword) {
      showAuthMessage('Passwords do not match.');
      return;
    }

    setButtonLoading(button, true, 'Create account');
    showAuthMessage('');

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: SITE_URL
        }
      });

      if (error) throw error;

      if (data.session) {
        showDashboard(data.session);
        closeModal(loginModal);
        registerForm.reset();

        dashboard.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });

        showToast('Account created successfully.');
      } else {
        showAuthMessage(
          'Registration successful. Please check your email and verify your account before logging in.'
        );

        registerForm.reset();

        $('resendVerification').style.display = 'inline-block';
        $('resendVerification').dataset.email = email;
      }

    } catch (error) {
      console.error('Registration error:', error);
      showAuthMessage(error.message || 'Registration failed.');

    } finally {
      setButtonLoading(button, false, 'Create account');
    }
  });

  // =====================================
  // RESEND VERIFICATION EMAIL
  // =====================================

  $('resendVerification').addEventListener('click', async () => {
    const email =
      $('resendVerification').dataset.email ||
      loginForm.elements.email.value.trim();

    if (!email) {
      showAuthMessage('Enter your registered email address first.');
      return;
    }

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email
      });

      if (error) throw error;

      showAuthMessage(
        'Verification email sent. Please check your inbox.'
      );

    } catch (error) {
      console.error('Resend verification error:', error);
      showAuthMessage(
        error.message || 'Could not resend verification email.'
      );
    }
  });

  // =====================================
  // FORGOT PASSWORD
  // =====================================

  $('forgotPassword').addEventListener('click', async () => {
    const email = loginForm.elements.email.value.trim();

    if (!email) {
      showAuthMessage(
        'Enter your email address in the login form first.'
      );
      return;
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email,
        {
          redirectTo: SITE_URL
        }
      );

      if (error) throw error;

      showAuthMessage(
        'Password reset email sent. Please check your inbox.'
      );

    } catch (error) {
      console.error('Password reset request error:', error);
      showAuthMessage(
        error.message || 'Could not send password reset email.'
      );
    }
  });

  // =====================================
  // SAVE NEW PASSWORD
  // =====================================

  resetPasswordForm.addEventListener('submit', async event => {
    event.preventDefault();

    const button = $('resetPasswordSubmit');

    const password = resetPasswordForm.elements.password.value;
    const confirmPassword =
      resetPasswordForm.elements.confirmPassword.value;

    if (password !== confirmPassword) {
      showAuthMessage('Passwords do not match.');
      return;
    }

    setButtonLoading(button, true, 'Save new password');

    try {
      const { error } = await supabase.auth.updateUser({
        password
      });

      if (error) throw error;

      resetPasswordForm.reset();
      showLoginMode();

      showAuthMessage(
        'Password updated successfully. Please log in.'
      );

    } catch (error) {
      console.error('Update password error:', error);
      showAuthMessage(
        error.message || 'Could not update password.'
      );

    } finally {
      setButtonLoading(button, false, 'Save new password');
    }
  });

  // =====================================
  // AUTHENTICATION STATE
  // =====================================

  supabase.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (session) {
        showDashboard(session);
      } else {
        hideDashboard();
      }

      if (event === 'PASSWORD_RECOVERY') {
        openModal(loginModal);
        showResetMode();

        showAuthMessage('Enter your new password.');
      }
    }, 0);
  });

  // =====================================
  // RESTORE EXISTING LOGIN SESSION
  // =====================================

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

  // =====================================
  // JOB FILTERS
  // =====================================

  document.querySelectorAll('.filter').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.filter').forEach(filter => {
        filter.classList.remove('active');
      });

      button.classList.add('active');

      applyJobFilter(button.dataset.filter || 'all');
    });
  });

  // =====================================
  // COURSE ENQUIRY FORM
  // =====================================

  const enrollForm = $('enrollForm');

  if (enrollForm) {
    enrollForm.addEventListener('submit', event => {
      event.preventDefault();

      showToast(
        'Enquiry form is a demo. Connect a backend to receive enquiries.'
      );

      enrollForm.reset();
      closeModal(enrollModal);
    });
  }

  // =====================================
  // CONTACT FORM
  // =====================================

  const contactForm = $('contactForm');

  if (contactForm) {
    contactForm.addEventListener('submit', event => {
      event.preventDefault();

      showToast(
        'Contact form is a demo. Connect an email or form service to receive messages.'
      );

      contactForm.reset();
    });
  }

  // =====================================
  // FOOTER YEAR
  // =====================================

  if ($('year')) {
    $('year').textContent = new Date().getFullYear();
  }

  // =====================================
  // INITIAL LOAD
  // =====================================

  await loadJobs();

});
  
