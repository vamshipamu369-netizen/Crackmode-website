
import { supabase } from './supabase-config.js';

// =====================================
// CRACKMODE CONFIGURATION
// =====================================

const SITE_URL =
  'https://vamshipamu369-netizen.github.io/Crackmode-website/';

const ADMIN_EMAIL = 'vamshipamu369@gmail.com';
const ADMIN_FUNCTION = 'Admin_students';

// =====================================
// SAFE HTML HELPER
// =====================================

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };

    return entities[character];
  });
}

// =====================================
// SAFE URL HELPER
// =====================================

function safeURL(value) {
  if (!value) return '';

  try {
    const url = new URL(String(value).trim());

    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.href;
    }

    return '';
  } catch {
    return '';
  }
}

// =====================================
// JOB DATA HELPERS
// =====================================

function getJobValue(job, possibleNames) {
  for (const name of possibleNames) {
    if (
      job[name] !== undefined &&
      job[name] !== null &&
      String(job[name]).trim() !== ''
    ) {
      return job[name];
    }
  }

  return '';
}

// =====================================
// LOAD JOBS FROM SUPABASE
// =====================================

async function loadJobs() {
  const jobGrid = document.getElementById('jobGrid');

  if (!jobGrid) {
    console.error('Job grid not found.');
    return;
  }

  jobGrid.innerHTML = '<p>Loading job notifications...</p>';

  try {
    const { data, error } = await supabase
      .from('Jobs')
      .select('*');

    if (error) throw error;

    if (!data || data.length === 0) {
      jobGrid.innerHTML =
        '<p>No job notifications are currently available.</p>';
      return;
    }

    jobGrid.innerHTML = data.map(job => {
      const title = getJobValue(job, [
        'Title', 'title', 'Job Title', 'job_title', 'name'
      ]);

      const department = getJobValue(job, [
        'Department', 'department', 'Organization', 'organization'
      ]);

      const location = getJobValue(job, [
        'Location', 'location'
      ]);

      const qualification = getJobValue(job, [
        'Qualification', 'qualification', 'Eligibility', 'eligibility'
      ]);

      const vacancies = getJobValue(job, [
        'Vacancies', 'vacancies', 'Posts', 'posts'
      ]);

      const lastDate = getJobValue(job, [
        'Application end', 'application_end',
        'Last Date', 'last_date', 'Deadline', 'deadline'
      ]);

      const categoryValue = getJobValue(job, [
        'Category', 'category'
      ]);

      const categoryText = String(categoryValue).toLowerCase();

      const category = categoryText.includes('central')
        ? 'central'
        : 'telangana';

      const notificationURL = safeURL(getJobValue(job, [
        'Notification url', 'notification_url',
        'Notification URL', 'notification_link'
      ]));

      const applyURL = safeURL(getJobValue(job, [
        'Apply url', 'apply_url',
        'Apply URL', 'apply_link'
      ]));

      return `
        <article class="job-card" data-category="${category}">
          <h3>${escapeHTML(title || 'Job Notification')}</h3>

          <p class="job-org">
            ${escapeHTML(department || 'Department not specified')}
          </p>

          <p>Location: ${escapeHTML(location || 'Not specified')}</p>

          <p>
            Qualification:
            ${escapeHTML(qualification || 'Check official notification')}
          </p>

          <p>Vacancies: ${escapeHTML(vacancies || 'Not specified')}</p>

          <p>Last date: ${escapeHTML(lastDate || 'Check notification')}</p>

          ${
            notificationURL
              ? `<a href="${escapeHTML(notificationURL)}"
                   target="_blank"
                   rel="noopener noreferrer">Official Notification</a>`
              : ''
          }

          ${
            applyURL
              ? `<a href="${escapeHTML(applyURL)}"
                   target="_blank"
                   rel="noopener noreferrer">Apply Online</a>`
              : ''
          }
        </article>
      `;
    }).join('');

    const activeFilter = document.querySelector('.filter.active');
    const selectedCategory = activeFilter?.dataset.filter || 'all';

    document.querySelectorAll('.job-card').forEach(card => {
      card.style.display =
        selectedCategory === 'all' ||
        card.dataset.category === selectedCategory
          ? ''
          : 'none';
    });

  } catch (error) {
    console.error('Job loading error:', error);

    jobGrid.innerHTML = `
      <p>Unable to load job notifications.
      Please refresh the page and try again.</p>
    `;
  }
}

// =====================================
// MAIN WEBSITE
// =====================================

document.addEventListener('DOMContentLoaded', () => {
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');

  const loginModal = document.getElementById('loginModal');
  const enrollModal = document.getElementById('enrollModal');

  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const resetPasswordForm =
    document.getElementById('resetPasswordForm');

  const forgotPassword = document.getElementById('forgotPassword');
  const showRegister = document.getElementById('showRegister');
  const showLogin = document.getElementById('showLogin');

  const authDescription = document.getElementById('authDescription');
  const authSwitchText = document.getElementById('authSwitchText');
  const authMessage = document.getElementById('authMessage');

  const resendVerification =
    document.getElementById('resendVerification');

  const toast = document.getElementById('toast');

  let toastTimer;
  let pendingVerificationEmail = '';
  let currentSession = null;
  let adminLoadedUserId = '';

  // =====================================
  // TOAST AND AUTH MESSAGES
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
    if (authMessage) {
      authMessage.textContent = message;
    }
  }

  function hideResendButton() {
    if (resendVerification) {
      resendVerification.style.display = 'none';
    }
  }

  function showResendButton() {
    if (resendVerification) {
      resendVerification.style.display = 'inline-block';
    }
  }

  // =====================================
  // CREATE DASHBOARD STYLES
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

    #crackmodeDashboard .dashboard-action:hover {
      opacity: .9;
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
    }

    #crackmodeDashboard .dashboard-error {
      color: #b42318;
    }

    #navLogout {
      display: none;
    }

    @media (max-width: 600px) {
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
  // CREATE DASHBOARD HTML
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

        <button
          type="button"
          class="dashboard-action"
          id="dashboardLogout">
          Logout
        </button>
      </div>

      <div class="dashboard-card" id="adminDashboard"
           style="display:none;">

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

        <button
          type="button"
          class="dashboard-action"
          id="refreshStudents">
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

  const dashboardLogout =
    document.getElementById('dashboardLogout');

  const adminDashboard =
    document.getElementById('adminDashboard');

  const adminStudentStatus =
    document.getElementById('adminStudentStatus');

  const adminStudentsBody =
    document.getElementById('adminStudentsBody');

  const refreshStudents =
    document.getElementById('refreshStudents');

  // =====================================
  // NAVIGATION LOGOUT BUTTON
  // =====================================

  const navLogin = document.querySelector('.nav-login');

  let navLogout = document.getElementById('navLogout');

  if (mainNav && navLogin && !navLogout) {
    navLogout = document.createElement('button');

    navLogout.type = 'button';
    navLogout.id = 'navLogout';
    navLogout.className = 'btn btn-outline nav-login';
    navLogout.textContent = 'Logout';

    navLogin.insertAdjacentElement('afterend', navLogout);
  }

  // =====================================
  // DASHBOARD VISIBILITY
  // =====================================

  function hideDashboard() {
    currentSession = null;
    adminLoadedUserId = '';

    dashboard.style.display = 'none';

    if (navLogin) {
      navLogin.textContent = 'Student Login';
    }

    if (navLogout) {
      navLogout.style.display = 'none';
    }
  }

  function showDashboard(session) {
    if (!session?.user) return;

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

    document.getElementById('dashboardWelcome').textContent =
      `Welcome, ${name}!`;

    document.getElementById('dashboardName').textContent = name;
    document.getElementById('dashboardEmail').textContent = email;

    if (navLogin) {
      navLogin.textContent = 'My Dashboard';
    }

    if (navLogout) {
      navLogout.style.display = 'inline-block';
    }

    if (isAdmin) {
      adminDashboard.style.display = 'block';

      if (adminLoadedUserId !== user.id) {
        loadAdminStudents();
      }
    } else {
      adminDashboard.style.display = 'none';
      adminStudentsBody.innerHTML = '';
      adminStudentStatus.textContent = '';
      adminLoadedUserId = '';
    }
  }

  // =====================================
  // LOAD STUDENTS THROUGH EDGE FUNCTION
  // =====================================

  async function loadAdminStudents(forceRefresh = false) {
    if (!currentSession?.user) return;

    const user = currentSession.user;

    if (
      user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
    ) {
      adminDashboard.style.display = 'none';
      return;
    }

    if (
      adminLoadedUserId === user.id &&
      !forceRefresh
    ) {
      return;
    }

    adminLoadedUserId = user.id;

    adminStudentStatus.classList.remove('dashboard-error');

    adminStudentStatus.textContent =
      'Loading student accounts...';

    adminStudentsBody.innerHTML = '';

    if (refreshStudents) {
      refreshStudents.disabled = true;
      refreshStudents.textContent = 'Loading...';
    }

    try {
      const { data, error } =
        await supabase.functions.invoke(ADMIN_FUNCTION, {
          body: {}
        });

      if (error) {
        throw error;
      }

      if (!data || data.success !== true) {
        throw new Error(
          data?.error || 'Could not load student accounts.'
        );
      }

      if (!Array.isArray(data.students)) {
        throw new Error('Unexpected student-list response.');
      }

      // Check that the same admin is still logged in.
      if (currentSession?.user?.id !== user.id) {
        return;
      }

      if (data.students.length === 0) {
        adminStudentStatus.textContent =
          'No student accounts found.';

        return;
      }

      adminStudentStatus.textContent =
        `Total registered students: ${data.total ?? data.students.length}`;

      adminStudentsBody.innerHTML = data.students.map(
        (student, index) => {
          const registrationDate = student.registeredAt
            ? new Date(student.registeredAt).toLocaleDateString()
            : 'Not available';

          return `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHTML(student.name || 'Not provided')}</td>
              <td>${escapeHTML(student.email || '')}</td>
              <td>${escapeHTML(registrationDate)}</td>
            </tr>
          `;
        }
      ).join('');

    } catch (error) {
      console.error('Admin student loading error:', error);

      adminLoadedUserId = '';

      adminStudentStatus.textContent =
        error.message ||
        'Unable to load student accounts. Please try again.';

      adminStudentStatus.classList.add('dashboard-error');

    } finally {
      if (refreshStudents) {
        refreshStudents.disabled = false;
        refreshStudents.textContent = 'Refresh student list';
      }
    }
  }

  if (refreshStudents) {
    refreshStudents.addEventListener('click', () => {
      loadAdminStudents(true);
    });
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

      showToast(
        error.message || 'Logout failed. Please try again.'
      );
    }
  }

  if (dashboardLogout) {
    dashboardLogout.addEventListener('click', logoutUser);
  }

  if (navLogout) {
    navLogout.addEventListener('click', logoutUser);
  }

  // =====================================
  // MOBILE NAVIGATION
  // =====================================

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
  // MODAL OPEN AND CLOSE
  // =====================================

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

  document.querySelectorAll('[data-open-modal]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();

      const modalId = button.dataset.openModal;

      if (modalId === 'loginModal' && currentSession) {
        dashboard.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });

        return;
      }

      const modal = document.getElementById(modalId);

      openModal(modal);

      if (modalId === 'enrollModal') {
        const course = button.dataset.course || '';

        const courseInput = document.querySelector(
          '#enrollForm input[name="course"]'
        );

        const courseName = document.getElementById('courseName');

        if (courseInput) {
          courseInput.value = course;
        }

        if (courseName) {
          courseName.textContent = course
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
      if (event.target === modal) {
        closeModal(modal);
      }
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach(closeModal);

      if (mainNav) {
        mainNav.classList.remove('active');
      }

      if (menuToggle) {
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    }
  });

  // =====================================
  // DISPLAY LOGIN FORM
  // ===================================
