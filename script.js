
import { supabase } from './supabase-config.js';

/* =========================================
   CRACKMODE CONFIGURATION
========================================= */

const SITE_URL = 'https://crackmode-website-ucyb.vercel.app/';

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

function calculateStudentAge(dateOfBirth) {
  if (!dateOfBirth) return 'Not provided';
  const birthDate = new Date(dateOfBirth + 'T00:00:00');
  if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return 'Not available';
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();
  if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) age--;
  return age >= 0 ? String(age) : 'Not available';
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
  /* =======================================
     ELEMENT REFERENCES
  ======================================= */

  const loginModal = $('#loginModal');
  const menuToggle = $('#menuToggle');
  const mainNav = $('#mainNav');

  // index.html has a standalone fallback for its public homepage menu.
  // The student learning pages do not, so provide their mobile navigation here.
  const isStudentLearningPage = document.body.classList.contains('dashboard-page') ||
    document.body.classList.contains('beginner-page') ||
    document.body.classList.contains('beginner-test-page') ||
    document.body.classList.contains('beginner-syllabus-page');

  if (isStudentLearningPage && menuToggle && mainNav) {
    const closeStudentMenu = () => {
      mainNav.classList.remove('active', 'open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'Open navigation');
      menuToggle.textContent = '☰';
    };

    menuToggle.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const open = !mainNav.classList.contains('active');
      mainNav.classList.toggle('active', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      menuToggle.textContent = open ? '✕' : '☰';
    });

    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeStudentMenu);
    });

    document.addEventListener('click', event => {
      if (!mainNav.contains(event.target) && !menuToggle.contains(event.target)) closeStudentMenu();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeStudentMenu();
    });
  }

  const authWelcomeScreen = $('#authWelcomeScreen');
  const welcomeCreateAccount = $('#welcomeCreateAccount');
  const welcomeLogin = $('#welcomeLogin');

  const welcomeQuote = $('#authWelcomeTitle');
  const welcomeActions = $('#authWelcomeActions');

  function playWelcomeSequence() {
    if (!authWelcomeScreen || !welcomeQuote || !welcomeActions) return;
    const words = (welcomeQuote.dataset.originalQuote || welcomeQuote.textContent).trim().split(/\s+/);
    welcomeQuote.dataset.originalQuote = words.join(' ');
    welcomeQuote.innerHTML = words.map((word, index) =>
      `<span class="welcome-word" style="--word-index:${index}">${word}</span>`
    ).join(' ');
    authWelcomeScreen.classList.remove('is-sequencing', 'is-ready');
    welcomeActions.setAttribute('aria-hidden', 'true');
    welcomeActions.querySelectorAll('button').forEach(button => { button.tabIndex = -1; });
    void authWelcomeScreen.offsetWidth;
    authWelcomeScreen.classList.add('is-sequencing');
    const revealDelay = 1700 + words.length * 430 + 450;
    window.setTimeout(() => {
      if (!authWelcomeScreen.hidden && authWelcomeScreen.classList.contains('is-sequencing')) {
        authWelcomeScreen.classList.add('is-ready');
        welcomeActions.setAttribute('aria-hidden', 'false');
        welcomeActions.querySelectorAll('button').forEach(button => { button.tabIndex = 0; });
      }
    }, revealDelay);
  }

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

  document.addEventListener('crackmode:request-login', event => {
    showLoginMode();
    openModal(loginModal);
    showAuthMessage(event.detail?.message || 'Please sign in to continue.');
  });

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

const homeNavToggle = document.getElementById('menuToggle');
homeNavToggle?.addEventListener('click', event => {
  if (!document.body.classList.contains('dashboard-page') &&
      !document.body.classList.contains('beginner-page') &&
      !document.body.classList.contains('beginner-test-page') &&
      !document.body.classList.contains('beginner-syllabus-page') &&
      currentSession?.user) {
    event.preventDefault();
    event.stopImmediatePropagation();
    openStudentDashboard(currentSession, 'account');
  }
});

const homeProfileOpen = document.getElementById('homeProfileOpenDashboard');
const homeProfileDashboardBtn = document.getElementById('homeProfileDashboardBtn');
[homeProfileOpen, homeProfileDashboardBtn].forEach(button => {
  button?.addEventListener('click', () => {
    if (currentSession?.user) openStudentDashboard(currentSession, 'account');
    else document.querySelector('#mainNav button.nav-login')?.click();
  });
});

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
        openStudentDashboard(session, 'account');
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

  // First-visit welcome screen: open the selected authentication form.
  welcomeCreateAccount?.addEventListener('click', () => {
    if (authWelcomeScreen) authWelcomeScreen.hidden = true;
    showRegisterMode();
    openModal(loginModal);
  });
  welcomeLogin?.addEventListener('click', () => {
    if (authWelcomeScreen) authWelcomeScreen.hidden = true;
    showLoginMode();
    openModal(loginModal);
  });
  loginModal?.querySelector('.modal-close')?.addEventListener('click', () => {
    if (!currentSession?.user && authWelcomeScreen) authWelcomeScreen.hidden = false;
  });

  /* =======================================
     FRIENDLY AUTH ERROR MESSAGES
  ======================================= */

  /* Email OTP and Google OAuth. Email delivery uses Supabase's configured email provider. */
  let emailOtpPending = false;
  let pendingOtpEmail = '';
  const emailOtpForm = $('#emailOtpForm');
  const emailOtpInput = emailOtpForm?.elements.email;
  const emailOtpCodeInput = emailOtpForm?.elements.otp;
  const emailOtpCodeLabel = $('#emailOtpCodeLabel');
  const emailOtpSubmit = $('#emailOtpSubmit');
  const changeEmailButton = $('#changeEmailButton');
  const googleSignInButton = $('#googleSignIn');

  googleSignInButton?.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    clearAuthMessage();
    setButtonLoading(googleSignInButton, true, 'Connecting to Google...');
    try {
      sessionStorage.setItem('crackmode_open_dashboard_after_oauth', '1');
      const redirectTo = new URL('./index.html', window.location.href).href;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: false }
      });
      if (error) throw error;
      if (!data?.url) throw new Error('Google sign-in did not return a redirect URL. Check Google provider settings in Supabase.');
      window.location.assign(data.url);
    } catch (error) {
      sessionStorage.removeItem('crackmode_open_dashboard_after_oauth');
      console.error('Google sign-in start failed:', error);
      showAuthMessage(error?.message || 'Google sign-in could not start. Check your connection and Supabase Google provider settings.');
      setButtonLoading(googleSignInButton, false);
    }
  });

  changeEmailButton?.addEventListener('click', () => {
    emailOtpPending = false;
    pendingOtpEmail = '';
    if (emailOtpInput) { emailOtpInput.disabled = false; emailOtpInput.value = ''; }
    if (emailOtpCodeInput) { emailOtpCodeInput.value = ''; emailOtpCodeInput.required = false; }
    if (emailOtpCodeLabel) emailOtpCodeLabel.hidden = true;
    if (emailOtpSubmit) emailOtpSubmit.textContent = 'Send email code';
    if (changeEmailButton) changeEmailButton.hidden = true;
    clearAuthMessage();
    emailOtpInput?.focus();
  });

  emailOtpForm?.addEventListener('submit', async event => {
    event.preventDefault();
    clearAuthMessage();
    const email = (emailOtpPending ? pendingOtpEmail : emailOtpInput?.value || '').trim().toLowerCase();
    const token = emailOtpCodeInput?.value.trim() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAuthMessage('Enter a valid email address.');
      return;
    }
    setButtonLoading(emailOtpSubmit, true, emailOtpPending ? 'Verifying code...' : 'Sending email...');
    try {
      if (!emailOtpPending) {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
        if (error) throw error;
        pendingOtpEmail = email;
        emailOtpPending = true;
        if (emailOtpInput) { emailOtpInput.value = email; emailOtpInput.disabled = true; }
        if (emailOtpCodeLabel) emailOtpCodeLabel.hidden = false;
        if (emailOtpCodeInput) { emailOtpCodeInput.required = true; emailOtpCodeInput.focus(); }
        if (emailOtpSubmit) emailOtpSubmit.textContent = 'Verify code and continue';
        if (changeEmailButton) changeEmailButton.hidden = false;
        showAuthMessage('A sign-in code has been sent to your email. Check your inbox and spam folder.', true);
        return;
      }
      if (!/^\d{6}$/.test(token)) throw new Error('Enter the 6-digit code from your email.');
      const { data, error } = await supabase.auth.verifyOtp({ email: pendingOtpEmail, token, type: 'email' });
      if (error) throw error;
      let session = data?.session;
      if (!session?.access_token || !session?.refresh_token) {
        const { data: restored, error: restoreError } = await supabase.auth.getSession();
        if (restoreError) throw restoreError;
        session = restored?.session;
      }
      if (!session?.access_token || !session?.refresh_token) throw new Error('The code was accepted, but no login session was created. Please request a new code.');
      const { data: saved, error: saveError } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
      if (saveError) throw saveError;
      if (!saved?.session) throw new Error('Your login session could not be saved. Please try again.');
      currentSession = saved.session;
      document.body.classList.remove('crackmode-auth-required', 'crackmode-auth-checking');
      if (authWelcomeScreen) authWelcomeScreen.hidden = true;
      openStudentDashboard(saved.session);
      closeModal(loginModal);
      loginForm?.reset();
      showAuthMessage('Email verified. Your dashboard is ready.', true);
    } catch (error) {
      console.error('Email OTP authentication error:', error);
      showAuthMessage(error?.message || 'Email verification failed. Please try again.');
    } finally {
      setButtonLoading(emailOtpSubmit, false);
      if (emailOtpPending && emailOtpSubmit) emailOtpSubmit.textContent = 'Verify code and continue';
    }
  });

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
      const dateOfBirth = $('#registerForm [name="date_of_birth"]')?.value;
      const password = $('#registerForm [name="password"]')?.value;
      const confirmPassword =
        $('#registerForm [name="confirmPassword"]')?.value;

      if (!name || !email || !dateOfBirth || !password || !confirmPassword) {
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
              full_name: name,
              date_of_birth: dateOfBirth
            },
            emailRedirectTo: SITE_URL
          }
        });

        if (error) throw error;

        pendingVerificationEmail = email;

        if (data.session) {
          openStudentDashboard(data.session);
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

      // Keep the student on the full homepage after login instead of sending
      // them to the currently empty dashboard.html placeholder.
      document.body.classList.remove('crackmode-auth-required', 'crackmode-auth-checking');
      if (authWelcomeScreen) authWelcomeScreen.hidden = true;
      openStudentDashboard(data.session);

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
        refreshJobAdmin(null);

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


    #crackmodeDashboard .dashboard-heading {
      margin-bottom: 22px;
    }
    #crackmodeDashboard .dashboard-eyebrow {
      color: #6254d9;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 1.5px;
    }
    #crackmodeDashboard .dashboard-heading h1 {
      margin: 4px 0;
      font-family: 'Manrope', sans-serif;
      font-size: clamp(27px, 4vw, 38px);
    }
    #crackmodeDashboard .dashboard-heading > p:last-child,
    #crackmodeDashboard .dashboard-empty {
      color: #68758a;
    }
    #crackmodeDashboard .dashboard-profile-grid,
    #crackmodeDashboard .dashboard-section-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    #crackmodeDashboard .dashboard-profile-grid {
      margin: 18px 0;
    }
    #crackmodeDashboard .dashboard-profile-grid p {
      padding: 12px 14px;
      border: 1px solid #e7eaf0;
      border-radius: 9px;
      min-width: 0;
    }
    #crackmodeDashboard .dashboard-profile-grid span,
    #crackmodeDashboard .dashboard-profile-grid strong {
      display: block;
      overflow-wrap: anywhere;
    }
    #crackmodeDashboard .dashboard-profile-grid span {
      color: #68758a;
      font-size: 12px;
      margin-bottom: 3px;
    }
    #crackmodeDashboard .dashboard-profile-form {
      padding: 15px;
      background: #f5f7fb;
      border-radius: 9px;
      margin-bottom: 14px;
    }
    #crackmodeDashboard .dashboard-profile-form label {
      display: block;
      font-weight: 700;
      margin-bottom: 8px;
    }
    #crackmodeDashboard .dashboard-profile-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    #crackmodeDashboard .dashboard-profile-actions input {
      min-height: 42px;
      padding: 8px 10px;
      border: 1px solid #d9dfeb;
      border-radius: 7px;
      background: #fff;
    }
    #crackmodeDashboard #dashboardProfileStatus {
      color: #68758a;
      font-size: 12px;
      margin-top: 8px;
    }
    #crackmodeDashboard .dashboard-section-grid .dashboard-card {
      margin: 0;
    }
    #crackmodeDashboard .dashboard-level-list {
      display: grid;
      gap: 10px;
      margin-top: 14px;
    }
    #crackmodeDashboard .dashboard-level-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 13px 14px;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      background: #fff;
    }
    #crackmodeDashboard .dashboard-level-item h3 {
      margin: 0 0 4px;
      font-size: 15px;
    }
    #crackmodeDashboard .dashboard-level-item p {
      margin: 0;
      color: #667085;
      font-size: 13px;
    }
    #crackmodeDashboard .dashboard-level-score {
      font-weight: 700;
      text-align: right;
      white-space: nowrap;
    }
    #crackmodeDashboard .dashboard-level-item.is-locked {
      opacity: .65;
      background: #f8fafc;
    }
    #crackmodeDashboard .dashboard-level-main { min-width: 0; flex: 1; }
    #crackmodeDashboard .dashboard-level-actions { margin-top: 8px; }
    #crackmodeDashboard .dashboard-assessment { margin-top: 18px; padding: 18px; border: 1px solid #dbe3ef; border-radius: 12px; background: #f8fafc; }
    #crackmodeDashboard .dashboard-assessment-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    #crackmodeDashboard .dashboard-assessment-heading p, #crackmodeDashboard .dashboard-assessment-status { color: #667085; }
    #crackmodeDashboard .dashboard-question { border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px; margin: 14px 0; min-width: 0; }
    #crackmodeDashboard .dashboard-question legend { font-weight: 700; padding: 0 5px; }
    #crackmodeDashboard .dashboard-answer { display: flex; align-items: flex-start; gap: 9px; padding: 8px 2px; cursor: pointer; }
    #crackmodeDashboard .dashboard-answer input { margin-top: 4px; }
    #crackmodeDashboard .dashboard-result-score { font-size: 20px; font-weight: 700; }
    @media (max-width: 560px) { #crackmodeDashboard .dashboard-level-item { align-items: flex-start; } #crackmodeDashboard .dashboard-level-score { font-size: 12px; } }
    #crackmodeDashboard .dashboard-section-grid h2 {
      font-size: 18px;
      margin-bottom: 8px;
    }
    #crackmodeDashboard .dashboard-resource-link {
      display: inline-block;
      margin-top: 10px;
      color: #5143cf;
      font-weight: 700;
    }
    @media (max-width: 650px) {
      #crackmodeDashboard .dashboard-profile-grid,
      #crackmodeDashboard .dashboard-section-grid {
        grid-template-columns: 1fr;
      }
      #crackmodeDashboard .dashboard-card {
        padding: 18px;
      }
    }

    #crackmodeDashboard{min-height:calc(100vh - 76px);background:radial-gradient(circle at 10% 0%,#e5e9ff 0,transparent 34%),linear-gradient(135deg,#f3f6ff,#fff7f1);color:#182544}
    #crackmodeDashboard .dashboard-heading{padding:26px 28px;color:#fff;border-radius:22px;background:linear-gradient(115deg,#172b59,#5141c8 62%,#ed6b93);box-shadow:0 16px 35px rgba(55,57,140,.2)}
    #crackmodeDashboard .dashboard-heading .dashboard-eyebrow{color:#d8d5ff}#crackmodeDashboard .dashboard-heading>p:last-child{color:#ecebff}
    #crackmodeDashboard .dashboard-card{border:1px solid rgba(106,113,195,.12);border-radius:20px;box-shadow:0 12px 30px rgba(40,54,110,.09)}
    #crackmodeDashboard .dashboard-button{color:#fff;background:linear-gradient(120deg,#5141c8,#7859e8)}
    #crackmodeDashboard .dashboard-profile-hero{display:flex;align-items:center;gap:18px;margin-bottom:20px}#crackmodeDashboard .dashboard-profile-hero h2{margin:3px 0 4px}
    #crackmodeDashboard .dashboard-avatar{width:88px;height:88px;flex:0 0 88px;display:grid;place-items:center;overflow:hidden;border-radius:50%;color:#fff;font-size:34px;font-weight:800;background:linear-gradient(135deg,#f59e0b,#ed6292 55%,#6555df);border:4px solid #fff;box-shadow:0 5px 18px rgba(70,65,160,.22)}#crackmodeDashboard .dashboard-avatar img{width:100%;height:100%;object-fit:cover}#crackmodeDashboard .dashboard-avatar img[hidden]{display:none}
    #crackmodeDashboard .dashboard-avatar-form{padding:14px;margin:12px 0 16px;border-radius:14px;background:#f3f2ff}#crackmodeDashboard #dashboardAvatarStatus{margin:8px 0 0;color:#65708a;font-size:12px}
    #crackmodeDashboard .dashboard-level-list{display:grid;gap:18px;padding:14px 8px 14px 0}
    #crackmodeDashboard .dashboard-level-item{position:relative;display:grid;grid-template-columns:76px minmax(0,1fr) auto;align-items:center;gap:15px;min-height:112px;padding:16px;border:2px solid transparent;border-radius:20px;box-shadow:0 8px 18px rgba(35,48,100,.07)}
    #crackmodeDashboard .dashboard-level-item:after{content:"";position:absolute;left:45px;bottom:-23px;height:22px;border-left:4px dotted #b9b9df}#crackmodeDashboard .dashboard-level-item:nth-child(odd){margin-right:54px}
    #crackmodeDashboard .dashboard-level-item:nth-child(even){margin-left:54px}
    #crackmodeDashboard .dashboard-level-item:nth-child(even):after{left:auto;right:45px}
    #crackmodeDashboard .dashboard-level-item:last-child:after{display:none}
    #crackmodeDashboard .level-node{position:relative;z-index:1;width:68px;height:68px;display:grid;place-items:center;border-radius:50%;border:4px solid #fff;font-size:31px;box-shadow:0 6px 0 rgba(0,0,0,.12),0 10px 18px rgba(25,35,80,.15)}
    #crackmodeDashboard .level-beginner{background:linear-gradient(120deg,#efffe8,#d9f8c9);border-color:#a8df88}#crackmodeDashboard .level-beginner .level-node{background:linear-gradient(145deg,#8ce36a,#3cbf75)}
    #crackmodeDashboard .level-intermediate{background:linear-gradient(120deg,#e8f3ff,#d6e8ff);border-color:#83b7fa}#crackmodeDashboard .level-intermediate .level-node{background:linear-gradient(145deg,#5ab4ff,#4268df)}
    #crackmodeDashboard .level-advanced{background:linear-gradient(120deg,#fff0e4,#ffe0ca);border-color:#ffad70}#crackmodeDashboard .level-advanced .level-node{background:linear-gradient(145deg,#ffb04b,#f15d42)}
    #crackmodeDashboard .level-expert{background:linear-gradient(120deg,#f5eaff,#e7d5ff);border-color:#bd91ef}#crackmodeDashboard .level-expert .level-node{background:linear-gradient(145deg,#bd76ef,#7144ce)}
    #crackmodeDashboard .dashboard-level-item.is-locked{opacity:.78;filter:saturate(.45)}#crackmodeDashboard .level-kicker{color:#68738c;font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase}#crackmodeDashboard .dashboard-level-main h3{margin:3px 0 5px;font-size:18px}#crackmodeDashboard .dashboard-level-score{font-size:12px;color:#3c4770}
    @media(max-width:560px){#crackmodeDashboard .dashboard-level-item:nth-child(odd){margin-right:18px}#crackmodeDashboard .dashboard-level-item:nth-child(even){margin-left:18px}#crackmodeDashboard .dashboard-level-item{grid-template-columns:58px minmax(0,1fr);gap:12px}#crackmodeDashboard .level-node{width:54px;height:54px;font-size:25px}#crackmodeDashboard .dashboard-level-item:after{left:42px}#crackmodeDashboard .dashboard-level-score{grid-column:2;text-align:left}#crackmodeDashboard .dashboard-profile-hero{align-items:flex-start}#crackmodeDashboard .dashboard-avatar{width:68px;height:68px;flex-basis:68px}}
    #navLogout{cursor:pointer}
    /* Dashboard shares the home page's dark plum, violet and neon-lime palette. */
    #crackmodeDashboard{background:radial-gradient(ellipse at 8% 0%,rgba(139,92,246,.18),transparent 34%),#100d20;color:#f8f7ff}
    #crackmodeDashboard .dashboard-heading{background:radial-gradient(circle at 90% 10%,rgba(192,132,252,.28),transparent 34%),linear-gradient(120deg,#29184b,#17132b);border:1px solid rgba(211,197,255,.16);box-shadow:0 18px 45px rgba(0,0,0,.28)}
    #crackmodeDashboard .dashboard-heading .dashboard-eyebrow{color:#d6ff57}
    #crackmodeDashboard .dashboard-heading>p:last-child{color:#d2cbe7}
    #crackmodeDashboard .dashboard-card{background:linear-gradient(145deg,#211a38,#181329);color:#f8f7ff;border:1px solid rgba(211,197,255,.16);box-shadow:0 16px 38px rgba(0,0,0,.22)}
    #crackmodeDashboard .dashboard-card h2,#crackmodeDashboard .dashboard-card h3{color:#fff}
    #crackmodeDashboard .dashboard-empty,#crackmodeDashboard .dashboard-card p{color:#c4bddb}
    #crackmodeDashboard .dashboard-eyebrow{color:#d6ff57}
    #crackmodeDashboard .dashboard-profile-grid p{background:#29213f;border:1px solid rgba(211,197,255,.12);border-radius:12px}
    #crackmodeDashboard .dashboard-profile-grid span,#crackmodeDashboard .dashboard-profile-grid strong{color:#eee8ff}
    #crackmodeDashboard .dashboard-avatar-form{background:#29213f;border:1px solid rgba(211,197,255,.14)}
    #crackmodeDashboard .dashboard-avatar-form label,#crackmodeDashboard .dashboard-profile-form label{color:#fff}
    #crackmodeDashboard .dashboard-profile-form{background:#211a38;border:1px solid rgba(211,197,255,.14);border-radius:14px;padding:14px}
    #crackmodeDashboard input[type="date"],#crackmodeDashboard input[type="file"]{color-scheme:light;background:#fff;color:#201936;border:1px solid #ded7ed;border-radius:10px;padding:10px;max-width:100%}
    #crackmodeDashboard .dashboard-button{background:#d6ff57;color:#17132b;border:0;border-radius:12px;font-weight:800}
    #crackmodeDashboard .dashboard-button:hover{background:#c3f23f}
    #crackmodeDashboard .dashboard-list-item,#crackmodeDashboard .dashboard-mini-card{background:#29213f;border:1px solid rgba(211,197,255,.13);border-radius:14px;padding:13px;margin:9px 0}
    #crackmodeDashboard .dashboard-list-item{display:flex;align-items:center;justify-content:space-between;gap:14px}
    #crackmodeDashboard .dashboard-list-item strong,#crackmodeDashboard .dashboard-mini-card h3{color:#fff}
    #crackmodeDashboard .dashboard-list-item small,#crackmodeDashboard .dashboard-meta{display:block;color:#b9b3d2;font-size:12px;margin-top:4px}
    #crackmodeDashboard .dashboard-content-link{color:#d6ff57;font-weight:800;text-decoration:none;white-space:nowrap}
    #crackmodeDashboard .dashboard-progress-summary{display:flex;align-items:baseline;gap:10px;padding:14px;background:#29213f;border-radius:14px}
    #crackmodeDashboard .dashboard-progress-summary strong{font-size:32px;color:#d6ff57}
    #crackmodeDashboard .dashboard-progress-summary span{color:#eee8ff}
    #crackmodeDashboard .dashboard-assessment{background:#211a38;color:#fff;border:1px solid rgba(211,197,255,.16);border-radius:16px;padding:16px}
    #crackmodeDashboard .dashboard-question{border-color:rgba(211,197,255,.2)}
    #crackmodeDashboard .dashboard-answer{color:#eee8ff}
    #crackmodeDashboard .dashboard-answer input{accent-color:#d6ff57}
    @media(max-width:600px){#crackmodeDashboard .dashboard-list-item{align-items:flex-start;flex-direction:column}#crackmodeDashboard .dashboard-profile-actions{align-items:stretch;flex-direction:column}#crackmodeDashboard .dashboard-profile-actions>*{width:100%}}

    /* CRACKMODE STUDENT DASHBOARD: refined mint + lemon theme */
    #crackmodeDashboard {
      background: radial-gradient(circle at 8% 0%, rgba(167,243,208,.42), transparent 34%), linear-gradient(145deg,#f0fdf4,#fbfff5 58%,#fffdf0) !important;
      color: #1f2937 !important;
    }
    #crackmodeDashboard .dashboard-heading {
      color: #1f2937 !important;
      background: linear-gradient(120deg,#a7f3d0,#d1fae5 58%,#fde68a) !important;
      border: 1px solid rgba(31,41,55,.08) !important;
      box-shadow: 0 14px 32px rgba(52,101,76,.12) !important;
    }
    #crackmodeDashboard .dashboard-heading .dashboard-eyebrow,
    #crackmodeDashboard .dashboard-eyebrow { color: #287653 !important; }
    #crackmodeDashboard .dashboard-heading > p:last-child { color: #365448 !important; }
    #crackmodeDashboard .dashboard-card {
      background: rgba(255,255,255,.94) !important;
      color: #1f2937 !important;
      border: 1px solid rgba(52,101,76,.14) !important;
      box-shadow: 0 10px 28px rgba(31,41,55,.07) !important;
    }
    #crackmodeDashboard .dashboard-card h2,
    #crackmodeDashboard .dashboard-card h3 { color: #1f2937 !important; }
    #crackmodeDashboard .dashboard-card p,
    #crackmodeDashboard .dashboard-empty { color: #53645a !important; }
    #crackmodeDashboard .dashboard-profile-grid p,
    #crackmodeDashboard .dashboard-profile-form,
    #crackmodeDashboard .dashboard-avatar-form,
    #crackmodeDashboard .dashboard-list-item,
    #crackmodeDashboard .dashboard-mini-card,
    #crackmodeDashboard .dashboard-progress-summary,
    #crackmodeDashboard .dashboard-assessment {
      background: #f5fff8 !important;
      color: #1f2937 !important;
      border: 1px solid #d5f2df !important;
    }
    #crackmodeDashboard .dashboard-profile-grid span,
    #crackmodeDashboard .dashboard-profile-grid strong,
    #crackmodeDashboard .dashboard-list-item strong,
    #crackmodeDashboard .dashboard-mini-card h3,
    #crackmodeDashboard .dashboard-assessment-heading,
    #crackmodeDashboard .dashboard-question legend { color: #1f2937 !important; }
    #crackmodeDashboard .dashboard-profile-grid span,
    #crackmodeDashboard .dashboard-list-item small,
    #crackmodeDashboard .dashboard-meta,
    #crackmodeDashboard .dashboard-assessment-heading p,
    #crackmodeDashboard .dashboard-assessment-status { color: #64756a !important; }
    #crackmodeDashboard .dashboard-button {
      color: #1f2937 !important;
      background: linear-gradient(120deg,#a7f3d0,#fde68a) !important;
      border: 1px solid rgba(31,41,55,.08) !important;
      box-shadow: 0 4px 12px rgba(52,101,76,.10);
    }
    #crackmodeDashboard .dashboard-button:hover { filter: brightness(.97); }
    #crackmodeDashboard .dashboard-content-link,
    #crackmodeDashboard .dashboard-resource-link { color: #24734f !important; }
    #crackmodeDashboard .dashboard-progress-summary strong { color: #24734f !important; }
    #crackmodeDashboard .dashboard-progress-summary span,
    #crackmodeDashboard .dashboard-answer { color: #34483b !important; }
    #crackmodeDashboard .dashboard-answer input { accent-color: #2f9b68 !important; }
    #crackmodeDashboard .dashboard-question { border-color: #d5f2df !important; background: #fff !important; }
    #crackmodeDashboard .dashboard-level-item.level-beginner,
    #crackmodeDashboard .dashboard-level-item.level-intermediate,
    #crackmodeDashboard .dashboard-level-item.level-advanced,
    #crackmodeDashboard .dashboard-level-item.level-expert {
      background: linear-gradient(120deg,#f3fff7,#fffbea) !important;
      border-color: #cdebd8 !important;
    }
    #crackmodeDashboard .dashboard-level-item h3,
    #crackmodeDashboard .dashboard-level-score { color: #1f2937 !important; }
    #crackmodeDashboard,
    #crackmodeDashboard .dashboard-card,
    #crackmodeDashboard .dashboard-level-item,
    #crackmodeDashboard .dashboard-list-item,
    #crackmodeDashboard .dashboard-mini-card,
    #crackmodeDashboard .dashboard-progress-summary,
    #crackmodeDashboard .dashboard-assessment,
    #crackmodeDashboard .dashboard-question,
    #crackmodeDashboard .dashboard-profile-form,
    #crackmodeDashboard .dashboard-avatar-form {
      background: #151D32 !important;
      color: #F8FAFC !important;
      border-color: #283550 !important;
    }
    #crackmodeDashboard .dashboard-profile-grid p,
    #crackmodeDashboard .dashboard-profile-form,
    #crackmodeDashboard .dashboard-avatar-form,
    #crackmodeDashboard .dashboard-list-item,
    #crackmodeDashboard .dashboard-mini-card,
    #crackmodeDashboard .dashboard-progress-summary,
    #crackmodeDashboard .dashboard-question {
      background: #1C2740 !important;
      border-color: #283550 !important;
    }
    #crackmodeDashboard .dashboard-heading {
      background: #151D32 !important;
      color: #F8FAFC !important;
      border: 1px solid #283550 !important;
      border-left: 4px solid #3B82F6 !important;
      box-shadow: 0 12px 28px rgba(0,0,0,.22) !important;
    }
    #crackmodeDashboard .dashboard-heading h1,
    #crackmodeDashboard .dashboard-card h2,
    #crackmodeDashboard .dashboard-card h3,
    #crackmodeDashboard .dashboard-profile-grid strong,
    #crackmodeDashboard .dashboard-list-item strong,
    #crackmodeDashboard .dashboard-mini-card h3,
    #crackmodeDashboard .dashboard-assessment-heading,
    #crackmodeDashboard .dashboard-question legend,
    #crackmodeDashboard .dashboard-level-item h3,
    #crackmodeDashboard .dashboard-level-score { color: #F8FAFC !important; }
    #crackmodeDashboard .dashboard-eyebrow,
    #crackmodeDashboard .dashboard-resource-link,
    #crackmodeDashboard .dashboard-content-link { color: #60A5FA !important; }
    #crackmodeDashboard .dashboard-heading > p:last-child,
    #crackmodeDashboard .dashboard-empty,
    #crackmodeDashboard .dashboard-profile-grid span,
    #crackmodeDashboard .dashboard-list-item small,
    #crackmodeDashboard .dashboard-meta,
    #crackmodeDashboard .dashboard-assessment-heading p,
    #crackmodeDashboard .dashboard-assessment-status,
    #crackmodeDashboard .dashboard-level-item p { color: #AAB6CC !important; }
    #crackmodeDashboard .dashboard-button {
      background: #3B82F6 !important;
      color: #FFFFFF !important;
      border: 1px solid #3B82F6 !important;
      box-shadow: none !important;
    }
    #crackmodeDashboard .dashboard-button:hover {
      background: #60A5FA !important;
      color: #0B1020 !important;
    }
    #crackmodeDashboard #dashboardLogout { background: #EF4444 !important; border-color: #EF4444 !important; color: #fff !important; }
    #crackmodeDashboard .dashboard-answer { color: #F8FAFC !important; }
    #crackmodeDashboard .dashboard-answer input { accent-color: #3B82F6 !important; }
    #crackmodeDashboard .dashboard-level-item.level-beginner,
    #crackmodeDashboard .dashboard-level-item.level-intermediate,
    #crackmodeDashboard .dashboard-level-item.level-advanced,
    #crackmodeDashboard .dashboard-level-item.level-expert {
      background: #1C2740 !important;
      border-color: #283550 !important;
    }
    #crackmodeDashboard .dashboard-level-item.is-locked { background: #11192B !important; }
    #crackmodeDashboard .dashboard-level-item:after { border-color: #283550 !important; }
    #crackmodeDashboard .level-node { border-color: #283550 !important; box-shadow: none !important; }

    /* CrackMode reference-led student and admin dashboard layout */
    #crackmodeDashboard {
      display:block!important;
      min-height:calc(100vh - 70px);
      padding:30px 0 64px!important;
      background:#f3f7fc!important;
      color:#1b2b43!important;
      font-family:"DM Sans",Arial,sans-serif;
    }
    #crackmodeDashboard > .container {width:min(1440px,calc(100% - 40px));max-width:1440px;margin:0 auto}
    #crackmodeDashboard .dashboard-heading {
      padding:28px 32px!important;
      margin:0 0 16px!important;
      border:1px solid #d9e7f5!important;
      border-radius:18px!important;
      background:linear-gradient(115deg,#e8f3ff 0%,#f8fbff 65%,#e4f1ff 100%)!important;
      box-shadow:0 10px 28px rgba(35,78,125,.07)!important;
      color:#183453!important;
    }
    #crackmodeDashboard .dashboard-heading h1 {margin:5px 0 8px;color:#17375d!important;font-size:clamp(28px,3vw,38px);letter-spacing:-.04em}
    #crackmodeDashboard .dashboard-heading .dashboard-eyebrow,
    #crackmodeDashboard .dashboard-eyebrow {color:#216bb4!important;font-size:11px;font-weight:800;letter-spacing:.12em}
    #crackmodeDashboard .dashboard-heading>p:last-child {margin:0;color:#637991!important}
    #crackmodeDashboard .dashboard-homebar {display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 18px;padding:0 2px}
    #crackmodeDashboard .dashboard-homebar a {color:#1769c2;font-size:13px;font-weight:700;text-decoration:none}
    #crackmodeDashboard .dashboard-homebar span {color:#8292a6;font-size:10px;font-weight:800;letter-spacing:.12em}
    #crackmodeDashboard .dashboard-layout {display:grid;grid-template-columns:248px minmax(0,1fr);gap:22px;align-items:start}
    #crackmodeDashboard .dashboard-sidebar {position:sticky;top:96px;min-width:0;padding:18px;background:#fff;border:1px solid #dce6f1;border-radius:18px;box-shadow:0 10px 28px rgba(34,65,105,.07)}
    #crackmodeDashboard .dashboard-sidebar-brand {display:flex;align-items:center;gap:11px;padding:4px 5px 18px;margin-bottom:12px;border-bottom:1px solid #edf1f6;color:#1d3858;font-family:Manrope,sans-serif;font-weight:800;font-size:17px}
    #crackmodeDashboard .dashboard-sidebar-brand small {display:block;margin-top:2px;color:#8a9aaf;font:700 9px "DM Sans",sans-serif;letter-spacing:.12em}
    #crackmodeDashboard .dashboard-sidebar-mark {display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:#eaf3ff;color:#1769c2;font-size:15px}
    #crackmodeDashboard .dashboard-shortcuts {display:grid;gap:5px}
    #crackmodeDashboard .dashboard-shortcuts a {display:grid;grid-template-columns:28px minmax(0,1fr);align-items:center;column-gap:9px;padding:10px 9px;border:1px solid transparent;border-radius:10px;background:transparent;color:#52657d;text-decoration:none;transition:background .18s,border-color .18s}
    #crackmodeDashboard .dashboard-shortcuts a:hover,#crackmodeDashboard .dashboard-shortcuts a:focus-visible {background:#edf5ff;border-color:#d8e9fb;color:#155fae;outline:none}
    #crackmodeDashboard .dashboard-shortcuts a>span {grid-row:span 2;display:grid;place-items:center;width:27px;height:27px;border-radius:8px;background:#f0f6fd;color:#2878c5;font-size:15px}
    #crackmodeDashboard .dashboard-shortcuts strong {font-size:12px;font-weight:800;line-height:1.25}
    #crackmodeDashboard .dashboard-shortcuts small {margin-top:2px;color:#8a98aa;font-size:10px;line-height:1.3}
    #crackmodeDashboard .dashboard-content {min-width:0}
    #crackmodeDashboard .dashboard-card {min-width:0;margin:0 0 18px!important;padding:22px!important;background:#fff!important;border:1px solid #dce6f1!important;border-radius:16px!important;box-shadow:0 8px 24px rgba(34,65,105,.055)!important;color:#233a56!important}
    #crackmodeDashboard .dashboard-card h2,#crackmodeDashboard .dashboard-card h3 {color:#1d3858!important}
    #crackmodeDashboard .dashboard-card p,#crackmodeDashboard .dashboard-empty {color:#71839a!important}
    #crackmodeDashboard .dashboard-account {display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,.72fr);gap:16px 22px;align-items:start}
    #crackmodeDashboard .dashboard-profile-hero {grid-column:1/-1;display:flex;align-items:center;gap:15px;margin:0 0 2px}
    #crackmodeDashboard .dashboard-profile-hero h2 {margin:2px 0 3px;font-size:22px}
    #crackmodeDashboard .dashboard-avatar {width:66px;height:66px;flex:0 0 66px;border:3px solid #e5f1fc;background:#eaf3ff;color:#1769c2;box-shadow:none}
    #crackmodeDashboard .dashboard-profile-grid {grid-column:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:0}
    #crackmodeDashboard .dashboard-profile-grid p {display:flex;flex-direction:column;gap:4px;min-width:0;margin:0;padding:11px 12px;background:#f6f9fd!important;border:1px solid #e5edf6!important;border-radius:10px}
    #crackmodeDashboard .dashboard-profile-grid span {color:#8292a6!important;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
    #crackmodeDashboard .dashboard-profile-grid strong {overflow-wrap:anywhere;color:#263f5c!important;font-size:12px}
    #crackmodeDashboard .dashboard-avatar-form,#crackmodeDashboard .dashboard-profile-form {margin:0;padding:14px;background:#f7faff!important;border:1px solid #e3edf7!important;border-radius:12px}
    #crackmodeDashboard .dashboard-avatar-form {grid-column:2;grid-row:2}
    #crackmodeDashboard .dashboard-profile-form {grid-column:2;grid-row:3}
    #crackmodeDashboard .dashboard-avatar-form label,#crackmodeDashboard .dashboard-profile-form label {display:block;margin-bottom:7px;color:#405873!important;font-size:12px;font-weight:800}
    #crackmodeDashboard .dashboard-profile-actions {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #crackmodeDashboard .dashboard-profile-actions input {min-width:0;flex:1}
    #crackmodeDashboard .dashboard-profile-form p,#crackmodeDashboard #dashboardAvatarStatus {margin:8px 0 0;color:#8493a6!important;font-size:10px}
    #crackmodeDashboard .dashboard-button {padding:10px 14px!important;border:1px solid #1769c2!important;border-radius:9px!important;background:#1769c2!important;color:#fff!important;font-size:12px;font-weight:800;cursor:pointer}
    #crackmodeDashboard .dashboard-button:hover {background:#10589f!important}
    #crackmodeDashboard #dashboardLogout {grid-column:1/-1;justify-self:start;background:#fff!important;border-color:#d4e0ed!important;color:#52657d!important}
    #crackmodeDashboard .dashboard-section-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
    #crackmodeDashboard .dashboard-section-grid .dashboard-card {margin:0!important}
    #crackmodeDashboard .dashboard-section-grid .dashboard-study-planner-card,
    #crackmodeDashboard .dashboard-section-grid .dashboard-primary-card {grid-column:span 1}
    #crackmodeDashboard .dashboard-card-heading {display:flex;align-items:center;gap:10px;margin-bottom:12px}
    #crackmodeDashboard .dashboard-card-heading>span {display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#eaf3ff;color:#1769c2;font-size:11px;font-weight:800}
    #crackmodeDashboard .dashboard-card-heading h2 {margin:0;font-size:17px}
    #crackmodeDashboard .dashboard-list-item,#crackmodeDashboard .dashboard-mini-card,#crackmodeDashboard .dashboard-progress-summary,#crackmodeDashboard .dashboard-assessment {background:#f7faff!important;border:1px solid #e4edf6!important;border-radius:11px;color:#2b425e!important}
    #crackmodeDashboard .dashboard-list-item strong,#crackmodeDashboard .dashboard-mini-card h3 {color:#263f5c!important}
    #crackmodeDashboard .dashboard-list-item small,#crackmodeDashboard .dashboard-meta {color:#8292a6!important}
    #crackmodeDashboard .dashboard-content-link,#crackmodeDashboard .dashboard-resource-link {color:#1769c2!important}
    #crackmodeDashboard .dashboard-progress-summary strong {color:#1769c2!important}
    #crackmodeDashboard .dashboard-question {background:#fff!important;border:1px solid #dce6f1!important;border-radius:11px}
    #crackmodeDashboard .dashboard-question legend {color:#263f5c!important}
    #crackmodeDashboard .dashboard-answer {color:#405873!important}
    #crackmodeDashboard .dashboard-answer input {accent-color:#1769c2}
    #crackmodeDashboard #adminDashboard {display:block;margin-top:22px!important;padding:24px!important;background:#fff!important;border:1px solid #dce6f1!important;border-radius:18px!important;box-shadow:0 8px 24px rgba(34,65,105,.055)!important}
    #crackmodeDashboard .admin-dashboard-heading {display:flex;align-items:center;justify-content:space-between;gap:18px;padding:4px 0 18px;margin-bottom:18px;border-bottom:1px solid #e9eff6}
    #crackmodeDashboard .admin-dashboard-heading h2 {margin:3px 0 5px;padding:0!important;border:0!important;font-size:24px!important;color:#1d3858!important}
    #crackmodeDashboard .admin-dashboard-heading p:last-child {margin:0;color:#71839a!important;font-size:13px}
    #crackmodeDashboard .admin-dashboard-badge {flex:0 0 auto;padding:8px 11px;border:1px solid #d8e9fb;border-radius:999px;background:#edf5ff;color:#1769c2;font-size:10px;font-weight:800;letter-spacing:.08em}
    #crackmodeDashboard #adminDashboard .admin-section-title {margin:22px 0 8px;color:#1d3858;font-size:16px}
    #crackmodeDashboard #adminDashboard .admin-status {color:#71839a;font-size:12px}
    #crackmodeDashboard #adminDashboard .dashboard-button {margin:4px 0 12px}
    #crackmodeDashboard #adminDashboard hr.admin-divider {height:1px;margin:24px 0;border:0;background:#e9eff6}
    #crackmodeDashboard #adminDashboard h2:not(.admin-dashboard-heading h2) {padding-bottom:10px;border-bottom:1px solid #e9eff6;font-size:19px}
    #crackmodeDashboard .table-scroll {overflow-x:auto;border:1px solid #e4edf6;border-radius:10px}
    #crackmodeDashboard table {min-width:620px;background:#fff}
    #crackmodeDashboard th {background:#f0f6fd;color:#3b5674;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
    #crackmodeDashboard td {color:#526780;font-size:12px}
    #crackmodeDashboard input,#crackmodeDashboard select,#crackmodeDashboard textarea {max-width:100%;border:1px solid #ccd9e7;border-radius:8px;background:#fff;color:#253c58}
    @media(max-width:1050px) {
      #crackmodeDashboard .dashboard-layout {grid-template-columns:210px minmax(0,1fr);gap:15px}
      #crackmodeDashboard .dashboard-account {grid-template-columns:1fr}
      #crackmodeDashboard .dashboard-profile-grid,#crackmodeDashboard .dashboard-avatar-form,#crackmodeDashboard .dashboard-profile-form {grid-column:1;grid-row:auto}
    }
    @media(max-width:760px) {
      #crackmodeDashboard > .container {width:calc(100% - 28px)}
      #crackmodeDashboard .dashboard-layout {grid-template-columns:1fr}
      #crackmodeDashboard .dashboard-sidebar {position:static;padding:12px}
      #crackmodeDashboard .dashboard-sidebar-brand {padding:2px 4px 10px;margin-bottom:8px}
      #crackmodeDashboard .dashboard-shortcuts {display:flex;overflow-x:auto;gap:7px;padding-bottom:4px;scroll-snap-type:x proximity}
      #crackmodeDashboard .dashboard-shortcuts a {flex:0 0 158px;scroll-snap-align:start;background:#f8fbff;border-color:#e7eef6}
      #crackmodeDashboard .dashboard-section-grid {grid-template-columns:1fr}
      #crackmodeDashboard .dashboard-section-grid .dashboard-card {grid-column:1}
      #crackmodeDashboard .dashboard-profile-grid {grid-template-columns:1fr 1fr}
    }
    @media(max-width:480px) {
      #crackmodeDashboard .dashboard-heading {padding:22px 18px!important}
      #crackmodeDashboard .dashboard-card {padding:17px!important}
      #crackmodeDashboard .dashboard-homebar span {display:none}
      #crackmodeDashboard .dashboard-profile-grid {grid-template-columns:1fr}
      #crackmodeDashboard .dashboard-profile-actions {align-items:stretch;flex-direction:column}
      #crackmodeDashboard .dashboard-profile-actions>* {width:100%}
    }
  `;

  document.head.appendChild(dashboardStyles);

  /* Final approved dark dashboard skin, applied after legacy dashboard rules. */
  const dashboardDarkStyles = document.createElement('style');
  dashboardDarkStyles.id = 'crackmode-dashboard-dark-theme';
  dashboardDarkStyles.textContent = `
    #crackmodeDashboard{background:radial-gradient(ellipse at 80% 0%,rgba(80,55,220,.2),transparent 38%),#080d25!important;color:#f4f5ff!important}
    #crackmodeDashboard .dashboard-heading{background:linear-gradient(115deg,#17194b,#111a3d 62%,#20145c)!important;border-color:#30366f!important;color:#f4f5ff!important;box-shadow:0 16px 42px rgba(0,0,0,.28)!important}
    #crackmodeDashboard .dashboard-heading h1,#crackmodeDashboard .dashboard-card h2,#crackmodeDashboard .dashboard-card h3,#crackmodeDashboard .dashboard-profile-grid strong,#crackmodeDashboard .dashboard-list-item strong,#crackmodeDashboard .dashboard-mini-card h3{color:#f4f5ff!important}
    #crackmodeDashboard .dashboard-heading>p:last-child,#crackmodeDashboard .dashboard-card p,#crackmodeDashboard .dashboard-empty,#crackmodeDashboard .dashboard-profile-grid span,#crackmodeDashboard .dashboard-list-item small,#crackmodeDashboard .dashboard-meta{color:#aab5d4!important}
    #crackmodeDashboard .dashboard-eyebrow,#crackmodeDashboard .dashboard-homebar a,#crackmodeDashboard .dashboard-content-link,#crackmodeDashboard .dashboard-resource-link{color:#a99aff!important}
    #crackmodeDashboard .dashboard-sidebar,#crackmodeDashboard .dashboard-card,#crackmodeDashboard #adminDashboard{background:linear-gradient(145deg,#151e42,#101832)!important;border-color:#2a3768!important;color:#edf0ff!important;box-shadow:0 14px 36px rgba(0,0,0,.24)!important}
    #crackmodeDashboard .dashboard-sidebar-brand{color:#f4f5ff!important;border-color:#2a3768!important}
    #crackmodeDashboard .dashboard-sidebar-brand small{color:#9ba8ca!important}
    #crackmodeDashboard .dashboard-sidebar-mark,#crackmodeDashboard .dashboard-card-heading>span{background:#252b60!important;color:#aa9cff!important}
    #crackmodeDashboard .dashboard-shortcuts a{color:#c6cdec!important}
    #crackmodeDashboard .dashboard-shortcuts a:hover,#crackmodeDashboard .dashboard-shortcuts a:focus-visible{background:#222b59!important;border-color:#414d82!important;color:#fff!important}
    #crackmodeDashboard .dashboard-shortcuts a>span{background:#252b60!important;color:#a99aff!important}
    #crackmodeDashboard .dashboard-profile-grid p,#crackmodeDashboard .dashboard-avatar-form,#crackmodeDashboard .dashboard-profile-form,#crackmodeDashboard .dashboard-list-item,#crackmodeDashboard .dashboard-mini-card,#crackmodeDashboard .dashboard-progress-summary,#crackmodeDashboard .dashboard-assessment,#crackmodeDashboard .dashboard-question{background:#0d1530!important;border-color:#2b3767!important;color:#e8ebff!important}
    #crackmodeDashboard .dashboard-avatar{background:#242b5c!important;border-color:#414d82!important;color:#fff!important}
    #crackmodeDashboard .dashboard-avatar-form label,#crackmodeDashboard .dashboard-profile-form label,#crackmodeDashboard .dashboard-question legend{color:#e7eaff!important}
    #crackmodeDashboard .dashboard-button{background:linear-gradient(110deg,#5635e8,#286cff)!important;border-color:#654cff!important;color:#fff!important}
    #crackmodeDashboard #dashboardLogout{background:#271b36!important;border-color:#69405a!important;color:#ffc3d1!important}
    #crackmodeDashboard .table-scroll{border-color:#2b3767!important}
    #crackmodeDashboard table{background:#0d1530!important}
    #crackmodeDashboard th{background:#202a54!important;color:#e6eaff!important}
    #crackmodeDashboard td{color:#c2cbe5!important;border-color:#2b3767!important}
    #crackmodeDashboard input,#crackmodeDashboard select,#crackmodeDashboard textarea{background:#0b122b!important;color:#f4f5ff!important;border-color:#354272!important}
    @media(max-width:760px){#crackmodeDashboard .dashboard-shortcuts a{background:#101a38!important;border-color:#2a3768!important}}

    /* Reference demo match: premium dashboard shell and home composition */
    #crackmodeDashboard{min-height:100vh!important;padding:0 0 44px!important;background:radial-gradient(ellipse at 70% -10%,rgba(63,70,210,.24),transparent 42%),#080d25!important;color:#f5f7ff!important}
    #crackmodeDashboard>.container{width:min(1560px,calc(100% - 34px))!important;max-width:1560px!important}
    #crackmodeDashboard .dashboard-heading{display:none!important}
    #crackmodeDashboard .dashboard-homebar{min-height:68px;margin:0 0 18px;padding:0 6px;border-bottom:1px solid rgba(107,126,210,.2)}
    #crackmodeDashboard .dashboard-homebar a{color:#a9b8ff!important}
    #crackmodeDashboard .dashboard-homebar [data-student-home]{border:1px solid #414b91!important;border-radius:999px!important;background:#171d4b!important;color:#f4f5ff!important;padding:9px 15px!important}
    #crackmodeDashboard .dashboard-homebar span{color:#8d9ac5!important}
    #crackmodeDashboard .dashboard-layout{display:grid!important;grid-template-columns:260px minmax(0,1fr)!important;gap:22px!important;align-items:start!important}
    #crackmodeDashboard .dashboard-sidebar{display:block!important;position:sticky!important;top:18px!important;min-height:calc(100vh - 36px);padding:18px 14px!important;border:1px solid #28366b!important;border-radius:20px!important;background:linear-gradient(180deg,#101936,#0c1430)!important;box-shadow:0 18px 45px rgba(0,0,0,.28)!important}
    #crackmodeDashboard .dashboard-sidebar-brand{padding:8px 7px 20px!important;margin-bottom:12px!important;border-color:#27345f!important;color:#fff!important;font-size:20px!important}
    #crackmodeDashboard .dashboard-sidebar-mark{width:42px!important;height:42px!important;border-radius:13px!important;background:linear-gradient(135deg,#4b35d5,#2769f5)!important;color:#fff!important;font-weight:900}
    #crackmodeDashboard .dashboard-sidebar-brand small{color:#8fa0d4!important}
    #crackmodeDashboard .dashboard-shortcuts{display:grid!important;gap:5px!important}
    #crackmodeDashboard .dashboard-shortcuts a{display:grid!important;grid-template-columns:30px minmax(0,1fr)!important;gap:1px 10px!important;padding:10px 9px!important;border:1px solid transparent!important;border-radius:11px!important;background:transparent!important;color:#d4dcfa!important}
    #crackmodeDashboard .dashboard-shortcuts a>span{grid-row:1/span 2!important;width:29px!important;height:29px!important;border-radius:9px!important;background:#1b2854!important;color:#a9b5ff!important}
    #crackmodeDashboard .dashboard-shortcuts a strong{font-size:12px!important;color:inherit!important}
    #crackmodeDashboard .dashboard-shortcuts a small{color:#8594c0!important;font-size:10px!important}
    #crackmodeDashboard .dashboard-shortcuts a:hover,#crackmodeDashboard .dashboard-shortcuts a:focus-visible{background:linear-gradient(100deg,#3520a4,#5224d7)!important;border-color:#6b54e8!important;color:#fff!important}
    #crackmodeDashboard .dashboard-content{min-width:0!important;padding:0 0 24px!important}
    #crackmodeDashboard .student-home-heading{position:relative;overflow:hidden;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:20px!important;min-height:154px!important;margin:0 0 20px!important;padding:28px 34px!important;border:1px solid #273c89!important;border-radius:22px!important;background:linear-gradient(110deg,#073d86 0%,#17185d 55%,#27106d 78%,#0751a2 100%)!important;box-shadow:0 18px 42px rgba(0,0,0,.22)!important}
    #crackmodeDashboard .student-home-heading:after{content:"";position:absolute;right:-40px;top:-140px;width:340px;height:340px;border:1px solid rgba(137,160,255,.22);border-radius:50%;box-shadow:0 0 0 34px rgba(137,160,255,.05),0 0 0 70px rgba(137,160,255,.035);pointer-events:none}
    #crackmodeDashboard .student-home-heading>div{position:relative;z-index:1}
    #crackmodeDashboard .student-home-heading .dashboard-eyebrow{color:#93d9ff!important}
    #crackmodeDashboard .student-home-heading h1{margin:5px 0 8px!important;color:#fff!important;font:800 clamp(28px,3vw,40px) Manrope,sans-serif!important;letter-spacing:-.04em!important}
    #crackmodeDashboard .student-home-heading p:last-child{margin:0!important;color:#d5e3ff!important;font-size:14px!important}
    #crackmodeDashboard .student-home-heading .dashboard-button{position:relative;z-index:1;border:1px solid #7c65ff!important;border-radius:999px!important;background:linear-gradient(120deg,#5632e8,#265cf5)!important;padding:12px 18px!important}
    #crackmodeDashboard .student-home-shortcuts{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:13px!important;margin:0 0 24px!important}
    #crackmodeDashboard .student-home-shortcut{min-height:112px!important;padding:16px!important;gap:6px!important;border:1px solid rgba(128,150,255,.2)!important;border-radius:16px!important;background:linear-gradient(145deg,#142451,#111a3b)!important;color:#f8faff!important;box-shadow:0 10px 25px rgba(0,0,0,.16)!important}
    #crackmodeDashboard .student-home-shortcut:nth-child(4n+1){background:linear-gradient(135deg,#075bd8,#0642a8)!important}
    #crackmodeDashboard .student-home-shortcut:nth-child(4n+2){background:linear-gradient(135deg,#7628df,#4d20a9)!important}
    #crackmodeDashboard .student-home-shortcut:nth-child(4n+3){background:linear-gradient(135deg,#009b72,#007d62)!important}
    #crackmodeDashboard .student-home-shortcut:nth-child(4n){background:linear-gradient(135deg,#f49b08,#d66a00)!important}
    #crackmodeDashboard .student-home-shortcut>span{width:36px!important;height:36px!important;background:rgba(255,255,255,.18)!important;color:#fff!important}
    #crackmodeDashboard .student-home-shortcut strong{color:#fff!important;font-size:14px!important}
    #crackmodeDashboard .student-home-shortcut small{color:rgba(255,255,255,.82)!important}
    #crackmodeDashboard .student-home-shortcut b{color:#fff!important}
    #crackmodeDashboard .student-home-feature-heading{margin:5px 0 14px!important}
    #crackmodeDashboard .student-home-feature-heading h2{color:#fff!important;font-size:23px!important}
    #crackmodeDashboard .student-home-feature-heading>span{color:#9daedc!important}
    #crackmodeDashboard .student-home-feature-grid{display:grid!important;grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr)!important;gap:18px!important;align-items:stretch!important}
    #crackmodeDashboard .student-home-feature-grid>.dashboard-card{min-width:0!important;margin:0!important;padding:19px!important;border:1px solid #303e7a!important;border-radius:19px!important;background:linear-gradient(145deg,#111a3a,#121a3b)!important;color:#f5f7ff!important;box-shadow:0 14px 34px rgba(0,0,0,.2)!important}
    #crackmodeDashboard .student-home-feature-grid .dashboard-card-heading{display:flex!important;align-items:center!important;gap:11px!important;margin-bottom:12px!important}
    #crackmodeDashboard .student-home-feature-grid .dashboard-card-heading>span{width:36px!important;height:36px!important;border-radius:12px!important;background:#252c62!important;color:#a99aff!important}
    #crackmodeDashboard .student-home-feature-grid .dashboard-card-heading h2{color:#fff!important;font-size:20px!important}
    #crackmodeDashboard .student-home-feature-grid>.dashboard-card p{color:#aebbe0!important}
    #crackmodeDashboard #competitionZone{background:linear-gradient(145deg,#111a39,#171f49)!important;border-color:#3b4a8a!important}
    #crackmodeDashboard #personalPerformanceTracker{background:linear-gradient(145deg,#101a38,#151e43)!important;border-color:#34477d!important}
    #crackmodeDashboard .cm-leaderboard-table{border-color:#354578!important;background:#101832!important}
    #crackmodeDashboard .cm-leaderboard-head{background:#202d58!important;color:#c5d1f4!important}
    #crackmodeDashboard .cm-watch-panel{height:100%!important}
    #crackmodeDashboard .dashboard-account,#crackmodeDashboard .dashboard-section-grid>.dashboard-card{background:linear-gradient(145deg,#121b3a,#101832)!important;border-color:#2b396d!important;color:#f4f6ff!important}
    #crackmodeDashboard .dashboard-account h2,#crackmodeDashboard .dashboard-section-grid h2{color:#fff!important}
    #crackmodeDashboard .dashboard-account p,#crackmodeDashboard .dashboard-section-grid p{color:#aab7d8!important}
    @media(max-width:1100px){#crackmodeDashboard .student-home-shortcuts{grid-template-columns:repeat(3,minmax(0,1fr))!important}#crackmodeDashboard .student-home-feature-grid{grid-template-columns:1fr!important}}
    @media(max-width:820px){#crackmodeDashboard .dashboard-layout{grid-template-columns:1fr!important}#crackmodeDashboard .dashboard-sidebar{position:relative!important;top:auto!important;min-height:0!important}#crackmodeDashboard .dashboard-shortcuts{display:flex!important;overflow-x:auto!important;gap:7px!important}#crackmodeDashboard .dashboard-shortcuts a{flex:0 0 150px!important}}
    @media(max-width:620px){#crackmodeDashboard>.container{width:calc(100% - 24px)!important}#crackmodeDashboard .student-home-heading{align-items:flex-start!important;flex-direction:column!important;padding:22px!important}#crackmodeDashboard .student-home-shortcuts{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important}#crackmodeDashboard .student-home-shortcut{min-height:105px!important;padding:12px!important}#crackmodeDashboard .student-home-feature-grid{grid-template-columns:1fr!important}#crackmodeDashboard .student-home-feature-heading{align-items:flex-start!important;flex-direction:column!important}}
    @media(max-width:390px){#crackmodeDashboard .student-home-shortcuts{grid-template-columns:1fr!important}}

    #crackmodeDashboard .cm-leaderboard-podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:10px;margin:18px 0 20px}
    #crackmodeDashboard .cm-podium-card{display:flex;min-width:0;min-height:174px;align-items:center;flex-direction:column;justify-content:flex-end;gap:6px;padding:14px 8px 12px;border:1px solid #354578;border-radius:15px;background:linear-gradient(160deg,#202b58,#121a3b);text-align:center}
    #crackmodeDashboard .cm-podium-1{min-height:202px;border-color:#b18a39;background:linear-gradient(160deg,#54431e,#242044)}
    #crackmodeDashboard .cm-podium-2{border-color:#7788aa;background:linear-gradient(160deg,#303c5b,#151d3a)}
    #crackmodeDashboard .cm-podium-3{border-color:#94664c;background:linear-gradient(160deg,#4a302b,#171b38)}
    #crackmodeDashboard .cm-podium-medal{font-size:24px;line-height:1}
    #crackmodeDashboard .cm-podium-avatar{display:grid;width:54px;height:54px;overflow:hidden;place-items:center;border:2px solid rgba(255,255,255,.35);border-radius:50%;background:#283565;color:#fff;font-size:20px;font-weight:800}
    #crackmodeDashboard .cm-podium-1 .cm-podium-avatar{width:64px;height:64px;border-color:#e9c66d}
    #crackmodeDashboard .cm-podium-avatar img{width:100%;height:100%;object-fit:cover}
    #crackmodeDashboard .cm-podium-name{max-width:100%;overflow:hidden;color:#fff;font-size:12px;text-overflow:ellipsis;white-space:nowrap}
    #crackmodeDashboard .cm-podium-state{max-width:100%;overflow:hidden;color:#aebbe0;font-size:10px;text-overflow:ellipsis;white-space:nowrap}
    #crackmodeDashboard .cm-podium-score{color:#f6d477;font-size:17px}
    #crackmodeDashboard .cm-podium-rank{color:#aab7d8;font-size:9px;font-weight:800;letter-spacing:.08em}
    #crackmodeDashboard .cm-leaderboard-table{overflow:hidden;border:1px solid #354578;border-radius:13px;background:#101832}
    #crackmodeDashboard .cm-leaderboard-head,#crackmodeDashboard .cm-leaderboard li{display:grid;grid-template-columns:54px minmax(0,1fr) 54px 66px;align-items:center;gap:8px}
    #crackmodeDashboard .cm-leaderboard-head{padding:10px 12px;background:#202d58;color:#bfcaf0;font-size:9px;font-weight:800;letter-spacing:.08em}
    #crackmodeDashboard .cm-leaderboard{margin:0;padding:0;list-style:none}
    #crackmodeDashboard .cm-leaderboard li{min-width:0;padding:10px 12px;border-top:1px solid #29365f;color:#fff}
    #crackmodeDashboard .cm-leaderboard li:nth-child(1){background:rgba(207,166,66,.09)}
    #crackmodeDashboard .cm-leaderboard li:nth-child(2){background:rgba(174,190,218,.07)}
    #crackmodeDashboard .cm-leaderboard li:nth-child(3){background:rgba(178,111,75,.08)}
    #crackmodeDashboard .cm-rank-medal{font-size:16px;font-weight:800}
    #crackmodeDashboard .cm-topper{display:grid;grid-template-columns:34px minmax(0,1fr);align-items:center;gap:0 9px;min-width:0}
    #crackmodeDashboard .cm-topper-avatar{grid-row:span 2;display:grid;width:34px;height:34px;overflow:hidden;place-items:center;border-radius:50%;background:#283565;color:#fff;font-size:12px;font-weight:800}
    #crackmodeDashboard .cm-topper-avatar img{width:100%;height:100%;object-fit:cover}
    #crackmodeDashboard .cm-topper strong{overflow:hidden;color:#f5f7ff;font-size:11px;text-overflow:ellipsis;white-space:nowrap}
    #crackmodeDashboard .cm-topper small{color:#9eacd4;font-size:9px}
    #crackmodeDashboard .cm-topper-attempts{color:#b9c5e8;font-size:11px;text-align:center}
    #crackmodeDashboard .cm-topper-score{color:#9fe4c8;font-size:12px;text-align:right}
    @media(max-width:540px){#crackmodeDashboard .cm-leaderboard-podium{gap:6px}#crackmodeDashboard .cm-podium-card{min-height:158px;padding:10px 4px}#crackmodeDashboard .cm-podium-1{min-height:180px}#crackmodeDashboard .cm-podium-avatar{width:44px;height:44px}#crackmodeDashboard .cm-podium-1 .cm-podium-avatar{width:52px;height:52px}#crackmodeDashboard .cm-leaderboard-head,#crackmodeDashboard .cm-leaderboard li{grid-template-columns:38px minmax(0,1fr) 38px 52px;gap:5px;padding-left:8px;padding-right:8px}}


  `;
  document.head.appendChild(dashboardDarkStyles);


  /* =======================================
     CREATE DASHBOARD
  ======================================= */

  // Tracks an intentional dashboard visit separately from Supabase session restoration.
  // Auth state refreshes must not hide a dashboard the student has opened.
  let dashboardManuallyOpened = false;

  const dashboard = document.createElement('section');

  dashboard.id = 'crackmodeDashboard';

  dashboard.innerHTML = `
    <div class="container">

      <div class="dashboard-heading">
        <p class="dashboard-eyebrow">YOUR CRACKMODE LEARNING SPACE</p>
        <h1>My Learning Hub</h1>
        <p>Track your account, courses and learning activity in one place.</p>
      </div>

      <div class="dashboard-homebar"><a href="./index.html" id="dashboardBackToHome">← Back to CrackMode home</a><button type="button" data-student-home>Student Home</button><span>MY LEARNING HUB</span></div>
      <div class="dashboard-layout"><aside class="dashboard-sidebar"><div class="dashboard-sidebar-brand"><span class="dashboard-sidebar-mark">CM</span><span>CrackMode<small>STUDENT PORTAL</small></span></div>
      <nav class="dashboard-shortcuts" aria-label="Student dashboard sections">
        <a href="#dashboardHome" data-dashboard-account><span>⌂</span><strong>Student Dashboard</strong><small>Your account details</small></a>
        <a href="#dailyStudyPlanner"><span>◷</span><strong>Daily Planner</strong><small>Plan today's study</small></a>
        <a href="#dashboardPracticeTests"><span>📝</span><strong>Practice Tests</strong><small>Attempt and review</small></a>
        <a href="#dashboardCourses"><span>🎓</span><strong>My Courses</strong><small>Your enrolled courses</small></a>
        <a href="#dashboardStudyMaterials"><span>📚</span><strong>Study Materials</strong><small>Notes and resources</small></a>
        <a href="#dashboardUpcomingClasses"><span>▶</span><strong>Upcoming Classes</strong><small>Your class schedule</small></a>
        <a href="#dashboardLearningProgress"><span>📈</span><strong>My Progress</strong><small>Track your learning</small></a>
        <a href="#dashboardLearningHistory"><span>↶</span><strong>Learning History</strong><small>Your past activity</small></a>
        <a href="#dashboardNotifications"><span>🔔</span><strong>Notifications</strong><small>Important updates</small></a>
        <a href="#dashboardRecentActivity"><span>▤</span><strong>Recent Activity</strong><small>Your latest actions</small></a>
        <a href="#officialNotificationLinks"><span>🔗</span><strong>Official Links</strong><small>Notices and applications</small></a>
        <a href="#personalPerformanceTracker"><span>📊</span><strong>Performance</strong><small>Study time and scores</small></a>
        <a href="#competitionZone"><span>🏆</span><strong>Competition</strong><small>Leaderboards and badges</small></a>
        <a href="#aiStudyAssistant"><span>🤖</span><strong>AI Assistant</strong><small>Ask and practise</small></a>
        <a href="#dashboardAchievements"><span>🏅</span><strong>Achievements</strong><small>Your milestones</small></a>
        <a href="./beginner.html"><span>🌱</span><strong>Level Up</strong><small>10 skill stages</small></a>
      </nav></aside><div class="dashboard-content">
      <section class="dashboard-student-home" id="studentHomeView">
        <div class="student-home-heading">
          <div><p class="dashboard-eyebrow">CRACKMODE STUDENT HUB</p><h1>Student Home</h1><p>Choose a shortcut to open a dedicated learning page.</p></div>
          <button type="button" class="dashboard-button" data-student-account>Student Dashboard ↗</button>
        </div>
        <div class="student-home-shortcuts" aria-label="Student feature shortcuts">
          <a class="student-home-shortcut" href="./index.html?view=jobs"><span>💼</span><strong>Government Jobs</strong><small>Recruitment and vacancies</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#dashboardPracticeTests"><span>📝</span><strong>Practice Tests</strong><small>Attempt tests and review scores</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="./index.html?view=classes"><span>🎓</span><strong>Recorded Classes</strong><small>Continue your lessons</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#officialNotificationLinks"><span>🔔</span><strong>Official Notifications</strong><small>Verified notices and links</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#dashboardStudyMaterials"><span>📚</span><strong>Study Resources</strong><small>Notes and learning materials</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#dailyStudyPlanner"><span>🗓️</span><strong>Daily Study Planner</strong><small>Plan your study routine</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#dashboardCourses"><span>🎯</span><strong>My Courses</strong><small>Your enrolled courses</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#dashboardLearningProgress"><span>📈</span><strong>My Progress</strong><small>Review learning progress</small><b>Open page ↗</b></a>
          <a class="student-home-shortcut" href="#dashboardNotifications"><span>📩</span><strong>My Notifications</strong><small>Student updates</small><b>Open page ↗</b></a>
          <button type="button" class="student-home-shortcut" data-open-crackbuddy><span>🤖</span><strong>CrackBuddy AI</strong><small>Open your study assistant</small><b>Open assistant ↗</b></button>
        </div>
        <div class="student-home-feature-heading"><div><p class="dashboard-eyebrow">YOUR LIVE LEARNING OVERVIEW</p><h2>Competition &amp; Performance</h2></div><span>Updates from your learning activity</span></div>
        <div class="student-home-feature-grid" id="studentHomeFeatureGrid"></div>
      </section>

      <div class="dashboard-card dashboard-account" id="dashboardHome">
        <div class="dashboard-profile-hero"><div class="dashboard-avatar"><span id="dashboardAvatarFallback">S</span><img id="dashboardAvatarImage" alt="Student profile photo" hidden></div><div><p class="dashboard-eyebrow">YOUR PROFILE</p><h2>Welcome, <strong id="dashboardStudentName">Student</strong></h2><p class="dashboard-empty">Your CrackMode learning account</p></div></div>
        <form id="dashboardAvatarForm" class="dashboard-avatar-form"><label for="dashboardAvatarInput">Upload profile photo</label><div class="dashboard-profile-actions"><input type="file" id="dashboardAvatarInput" accept="image/png,image/jpeg,image/webp"><button type="submit" class="dashboard-button">Save photo</button></div><p id="dashboardAvatarStatus" role="status" aria-live="polite">JPG, PNG or WebP, up to 2 MB.</p></form>
        <div class="dashboard-profile-grid">
          <p><span>Email address</span><strong id="dashboardStudentEmail"></strong></p>
          <p><span>Age</span><strong id="dashboardStudentAge">Not provided</strong></p>
          <p><span>Date of birth</span><strong id="dashboardStudentDob">Not provided</strong></p>
          <p><span>Registration date</span><strong id="dashboardStudentRegistered"></strong></p>
          <p><span>Email verification</span><strong id="dashboardStudentVerification"></strong></p>
        </div>
        <form id="dashboardProfileForm" class="dashboard-profile-form">
          <label for="dashboardDobInput">Add or update date of birth</label>
          <div class="dashboard-profile-actions">
            <input type="date" id="dashboardDobInput" name="date_of_birth" min="1900-01-01" autocomplete="bday" required aria-label="Date of birth">
            <button type="submit" class="dashboard-button">Save date of birth</button>
          </div>
          <p id="dashboardProfileStatus" role="status" aria-live="polite">Your date of birth is private and used to calculate your age.</p>
        </form>
        <button type="button" class="dashboard-button" id="dashboardLogout">Logout</button>
      </div>

      <div class="dashboard-section-grid">
        <article class="dashboard-card dashboard-study-planner-card">
          <div class="dashboard-card-heading"><span>00</span><h2>Daily Study Planner</h2></div>
          <p>Set today's study topics, tick them off and build a consistent routine.</p>
          <div id="dailyStudyPlanner" class="daily-study-planner" aria-live="polite">
            <p class="dashboard-empty">Preparing your personal study plan...</p>
          </div>
        </article>
        <article class="dashboard-card dashboard-primary-card">
          <div class="dashboard-card-heading"><span>01</span><h2>Practice Tests</h2></div>
          <p>Attempt published tests and review your scores.</p>
          <div id="dashboardPracticeTests" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading published practice tests...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>02</span><h2>My Courses</h2></div>
          <div id="dashboardCourses" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading your courses...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>03</span><h2>Study Materials</h2></div>
          <p>Open published notes and downloadable resources.</p>
          <div id="dashboardStudyMaterials" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading study materials...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>04</span><h2>Upcoming Classes</h2></div>
          <div id="dashboardUpcomingClasses" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading upcoming classes...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>05</span><h2>Learning Progress</h2></div>
          <div id="dashboardLearningProgress" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading your learning progress...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>06</span><h2>Learning History</h2></div>
          <div id="dashboardLearningHistory" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading your learning history...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>07</span><h2>Notifications</h2></div>
          <div id="dashboardNotifications" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading notifications...</p></div>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-heading"><span>08</span><h2>Recent Activity</h2></div>
          <div id="dashboardRecentActivity" class="dashboard-collection" aria-live="polite"><p class="dashboard-empty">Loading recent activity...</p></div>
        </article>
        <article class="dashboard-card cm-feature-card" id="officialNotificationLinks">
          <div class="dashboard-card-heading"><span>10</span><h2>Official Notifications &amp; Applications</h2></div>
          <p>Open official recruitment notices and application portals from verified job listings.</p>
          <div id="studentOfficialJobs" class="dashboard-collection"><p class="dashboard-empty">Loading official job links...</p></div>
        </article>
        <article class="dashboard-card cm-feature-card" id="personalPerformanceTracker">
          <div class="dashboard-card-heading"><span>11</span><h2>Personal Performance Tracker</h2></div>
          <p>Record focused study time and review subject-wise test performance.</p>
          <form id="studySessionForm" class="cm-inline-form">
            <label>Subject<input name="subject" required maxlength="80" placeholder="e.g. Indian Polity"></label>
            <label>Study date<input name="study_date" type="date" required></label>
            <label>Hours<input name="hours" type="number" min="0" max="16" value="1" required></label>
            <label>Minutes<input name="minutes" type="number" min="0" max="59" value="0" required></label>
            <button class="dashboard-button" type="submit">Save study time</button>
          </form>
          <p id="studySessionStatus" class="dashboard-empty" role="status"></p>
          <div id="personalPerformanceSummary" class="cm-performance-grid"><p class="dashboard-empty">Loading performance...</p></div>
        </article>
        <article class="dashboard-card cm-feature-card" id="competitionZone">
          <div class="dashboard-card-heading"><span>12</span><h2>Competition Zone</h2></div>
          <p>Compare quiz performance, take part in weekly challenges and earn milestones.</p>
          <form id="competitionProfileForm" class="cm-inline-form"><label>Leaderboard name<input name="display_name" required maxlength="40" placeholder="Public display name"></label><label>State / UT<select name="state" required><option value="">Choose state</option><option>Andhra Pradesh</option><option>Telangana</option><option>Karnataka</option><option>Tamil Nadu</option><option>Maharashtra</option><option>Delhi</option><option>Other</option></select></label><label class="cm-opt-in"><input type="checkbox" name="allow_public" checked> Show me on public leaderboard</label><button class="dashboard-button" type="submit">Save competition profile</button></form><p id="competitionProfileStatus" class="dashboard-empty" role="status">Choose whether to appear on the public leaderboard.</p>
          <div class="cm-competition-tabs" role="group" aria-label="Leaderboard period">
            <button type="button" class="dashboard-button is-active" data-leaderboard-period="daily">Daily</button>
            <button type="button" class="dashboard-button" data-leaderboard-period="weekly">Weekly</button>
            <button type="button" class="dashboard-button" data-leaderboard-period="state">State-wise</button>
          </div>
          <div id="competitionLeaderboard" class="dashboard-collection"><p class="dashboard-empty">Loading leaderboard...</p></div>
          <div id="studentAchievementBadges" class="cm-achievement-badges" aria-live="polite"></div>
        </article>
        <article class="dashboard-card cm-feature-card" id="aiStudyAssistant">
          <div class="dashboard-card-heading"><span>13</span><h2>AI Study Assistant</h2></div>
          <p>Ask study doubts, request explanations, generate practice questions or plan your preparation.</p>
          <div class="cm-ai-prompts">
            <button type="button" class="dashboard-button" data-ai-prompt="Explain a difficult exam question step by step.">Explain a question</button>
            <button type="button" class="dashboard-button" data-ai-prompt="Generate 5 multiple-choice practice questions with answers and explanations for my exam preparation.">Practice questions</button>
            <button type="button" class="dashboard-button" data-ai-prompt="Create a realistic 7-day personalized study plan for my government exam preparation.">Study plan</button>
          </div>
          <form id="aiStudyAssistantForm" class="cm-ai-form">
            <label for="aiStudyQuestion">Your question</label>
            <textarea id="aiStudyQuestion" name="question" rows="4" maxlength="3000" required placeholder="Ask a doubt or tell the assistant what you want to practise..."></textarea>
            <button class="dashboard-button" type="submit">Ask AI assistant</button>
          </form>
          <div id="aiStudyAssistantReply" class="cm-ai-reply" aria-live="polite">AI answers will appear here.</div>
        </article>
        <article class="dashboard-card" id="dashboardAchievements">
          <div class="dashboard-card-heading"><span>09</span><h2>Achievements</h2></div>
          <p class="dashboard-empty">Your certificates and learning milestones will appear here when achievement tracking is available.</p>
        </article>
      </div>

      <div
        class="dashboard-card"
        id="adminDashboard"
        style="display:none">

        <div class="admin-dashboard-heading">
          <div>
            <p class="dashboard-eyebrow">CRACKMODE MANAGEMENT</p>
            <h2>Admin Dashboard</h2>
            <p>Manage student accounts and review incoming enquiries from one workspace.</p>
          </div>
          <span class="admin-dashboard-badge">ADMIN WORKSPACE</span>
        </div>

        <h3 class="admin-section-title">Registered student accounts</h3>

        <p id="adminStudentStatus" class="admin-status">
          Loading student accounts...
        </p>

        <div class="admin-student-tools">
          <label for="adminStudentSearch">Search students by name or email</label>
          <input type="search" id="adminStudentSearch" placeholder="Type a name or email address" autocomplete="off">
          <button
            type="button"
            class="dashboard-button"
            id="refreshAdminStudents">
            Refresh Students
          </button>
        </div>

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
            <tbody id="adminStudentsBody"><tr><td colspan="4">Loading...</td></tr></tbody>
          </table>
        </div>

        <hr class="admin-divider">
        <h2>Assessment Results &amp; Attempt Review</h2>
        <p id="adminAssessmentResultsStatus" class="admin-status" role="status" aria-live="polite">Loading assessment attempts...</p>
        <div class="admin-student-tools">
          <label for="adminAssessmentResultsSearch">Search by exam name or student ID
            <input type="search" id="adminAssessmentResultsSearch" placeholder="Search assessment or student ID" autocomplete="off">
          </label>
          <button type="button" class="dashboard-button" id="refreshAdminAssessmentResults">Refresh Results</button>
        </div>
        <div id="adminAssessmentResultsSummary" class="admin-results-summary" aria-live="polite"></div>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Date</th><th>Assessment</th><th>Student</th><th>Student ID</th><th>Score</th><th>Result</th></tr></thead>
            <tbody id="adminAssessmentResultsBody"><tr><td colspan="6">Loading...</td></tr></tbody>
          </table>
        </div>
        <h3 class="admin-section-title">Individual Student Performance</h3>
        <p class="admin-status">Aggregated from the latest 200 recorded attempts.</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Student</th><th>Student ID</th><th>Attempts</th><th>Passed</th><th>Average</th><th>Best</th><th>Latest attempt</th></tr></thead>
            <tbody id="adminStudentPerformanceBody"><tr><td colspan="7">Loading...</td></tr></tbody>
          </table>
        </div>

        <h3 class="admin-section-title">Exam-wise Performance</h3>
        <p class="admin-status">Aggregated from the same latest 200 recorded attempts. Use the search above to filter exams.</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Assessment</th><th>Attempts</th><th>Passed</th><th>Pass rate</th><th>Average score</th><th>Best score</th><th>Latest attempt</th></tr></thead>
            <tbody id="adminExamPerformanceBody"><tr><td colspan="7">Loading...</td></tr></tbody>
          </table>
        </div>

        <hr class="admin-divider">
        <h2>Course Enquiries</h2>
        <p id="adminCourseEnquiryStatus" class="admin-status">Loading class enquiries...</p>
        <button type="button" class="dashboard-button" id="refreshCourseEnquiries">Refresh Enquiries</button>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Date</th><th>Name</th><th>Phone / Email</th><th>Course</th></tr></thead>
            <tbody id="adminCourseEnquiriesBody"><tr><td colspan="4">Loading...</td></tr></tbody>
          </table>
        </div>

        <hr class="admin-divider">
        <h2>Job / Exam Application Assistance Requests</h2>
        <p id="adminExamRequestStatus" class="admin-status">Loading application requests...</p>
        <button type="button" class="dashboard-button" id="refreshExamRequests">Refresh Application Requests</button>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Email</th><th>Exam / Job</th><th>Category</th><th>Help needed</th><th>Notes</th><th>Status</th></tr></thead>
            <tbody id="adminExamRequestsBody"><tr><td colspan="9">Loading...</td></tr></tbody>
          </table>
        </div>

        <hr class="admin-divider">
        <h2>Contact Enquiries</h2>
        <p id="adminContactEnquiryStatus" class="admin-status">Loading contact enquiries...</p>
        <button type="button" class="dashboard-button" id="refreshContactEnquiries">Refresh Contact Enquiries</button>
        <div class="table-scroll">
          <table>
            <thead><tr><th>Date</th><th>Name</th><th>Phone / Email</th><th>Topic</th><th>Message</th></tr></thead>
            <tbody id="adminContactEnquiriesBody"><tr><td colspan="5">Loading...</td></tr></tbody>
          </table>
        </div>

      </div>
      </div>
      </div>
    </div>
  `;

  if (document.body.classList.contains('beginner-page')) {
    dashboard.innerHTML = `<div class="container beginner-page-wrap"><a class="beginner-back-link" href="./dashboard.html">← Back to dashboard</a><div class="dashboard-heading beginner-page-heading"><p class="dashboard-eyebrow">CRACKMODE · BEGINNER JOURNEY</p><h1>🚀 Level Up: 10 Stages</h1><p>Pass every stage with a perfect 25/25. One wrong answer resets your journey to Stage 1.</p></div><div class="beginner-info-grid"><article><span>📚</span><strong>5 subjects</strong><small>English, Reasoning, Arithmetic, Numerical Ability and General Knowledge</small></article><article><span>📝</span><strong>50 questions</strong><small>10 from each subject · 0.5 mark each</small></article><article><span>🏆</span><strong>25/25 to pass</strong><small>All 50 answers must be correct</small></article></div><p class="beginner-page-links"><a class="btn btn-outline" href="./beginner-syllabus.html">Open Learning Roadmap →</a></p><section class="dashboard-card beginner-tests-card"><p class="dashboard-eyebrow">YOUR PROGRESS</p><h2>Your Level Up Path</h2><p id="beginnerProgressSummary">Loading your stage progress...</p><div id="beginnerStageList" class="beginner-stage-grid" aria-live="polite"></div></section></div>`;
  } else if (document.body.classList.contains('beginner-syllabus-page')) {
    dashboard.innerHTML = `<div class="container beginner-page-wrap"><a class="beginner-back-link" href="./beginner.html">← Back to Level Up</a><div class="dashboard-heading beginner-page-heading"><p class="dashboard-eyebrow">CRACKMODE · STUDY PLAN</p><h1>🗺️ Learning Roadmap</h1><p>Study these five subjects before attempting each 50-question stage.</p></div><section class="dashboard-card beginner-tests-card"><div class="beginner-syllabus-grid"><article><h2>English</h2><ul><li>Parts of speech and sentence structure</li><li>Articles, prepositions and pronouns</li><li>Tenses, subject-verb agreement and voice</li><li>Synonyms, antonyms and vocabulary</li><li>Spelling, comprehension and grammar</li></ul></article><article><h2>Reasoning</h2><ul><li>Number and letter series</li><li>Analogies and classification</li><li>Coding-decoding</li><li>Direction sense and basic logic</li><li>Calendar and patterns</li></ul></article><article><h2>Arithmetic</h2><ul><li>Basic operations and fractions</li><li>Decimals and percentages</li><li>Ratio and proportion</li><li>Averages and mensuration</li><li>Simple interest</li></ul></article><article><h2>Numerical Ability</h2><ul><li>Speed, distance and time</li><li>Profit, loss and discount</li><li>Unitary method and proportions</li><li>Work-rate basics and averages</li><li>Percentage change and calculations</li></ul></article><article><h2>General Knowledge</h2><ul><li>Indian polity and Constitution</li><li>Indian history, geography and culture</li><li>Telangana history, geography and festivals</li><li>General science and environment</li><li>Banking, economy and computer basics</li></ul></article></div><p class="beginner-syllabus-note">Difficulty increases from Stage 1 to Stage 10. Revise the subjects and practise before each test.</p><a class="btn btn-primary" href="./beginner.html">Go to Level Up →</a></section></div>`;
  } else if (document.body.classList.contains('beginner-test-page')) {
    const stage = Math.max(1, Math.min(10, Number(new URLSearchParams(window.location.search).get('stage')) || 1));
    dashboard.innerHTML = `<div class="container beginner-page-wrap"><a class="beginner-back-link" href="./beginner.html">← Back to Level Up</a><div class="dashboard-heading beginner-page-heading"><p class="dashboard-eyebrow">CRACKMODE · 50 QUESTIONS</p><h1 id="beginnerTestTitle">Level Up Challenge · Stage ${stage}</h1><p>50 questions · 25 marks · 0.5 mark each · 25/25 required to pass.</p></div><div id="beginnerTestMount" class="dashboard-card beginner-test-mount"><p>Loading your assessment...</p></div></div>`;
  }
  const siteHeader = document.querySelector('.site-header');
  const mainElement = document.querySelector('main');

  if (siteHeader && mainElement) {
    siteHeader.insertAdjacentElement('afterend', dashboard);
  } else {
    document.body.prepend(dashboard);
  }

  // Return to the public homepage in-place. Navigating to index.html here
  // reloads the page and mobile browsers may restore the old scroll position
  // (often landing on the profile photo upload form).
  // Prevent browser scroll restoration from reopening the dashboard at the
  // profile-photo form after returning to the public homepage.
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  dashboard.querySelector('#dashboardBackToHome')?.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    dashboardManuallyOpened = false;

    // Hide the dashboard with the HTML hidden state as well as inline display.
    // The !important rule below protects this from dashboard layout CSS.
    dashboard.hidden = true;
    dashboard.style.setProperty('display', 'none', 'important');
    if (mainElement) {
      mainElement.hidden = false;
      mainElement.style.display = '';
    }

    const topbar = document.querySelector('.topbar');
    const footer = document.querySelector('.footer');
    if (topbar) topbar.style.display = '';
    if (footer) footer.style.display = '';
    if (siteHeader) siteHeader.style.display = '';

    const nav = document.getElementById('mainNav');
    const toggle = document.getElementById('menuToggle');
    nav?.classList.remove('active', 'open');
    toggle?.setAttribute('aria-expanded', 'false');
    toggle?.setAttribute('aria-label', 'Open navigation');
    if (toggle) toggle.textContent = '☰';

    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    // Wait for the homepage layout to be restored before resetting scroll.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }));
  }, true);

  // Student Home is the landing view. Account details and each learning feature
  // are separate focused views. Competition and Performance remain visible on Home.
  const dashboardAccount = dashboard.querySelector('.dashboard-account');
  const studentHome = dashboard.querySelector('#studentHomeView');
  const homeFeatureGrid = dashboard.querySelector('#studentHomeFeatureGrid');
  const dashboardSectionGrid = dashboard.querySelector('.dashboard-section-grid');
  const dashboardSectionLinks = [...dashboard.querySelectorAll('.dashboard-shortcuts a[href^="#"]')];
  const performanceCard = dashboard.querySelector('#personalPerformanceTracker');
  const competitionCard = dashboard.querySelector('#competitionZone');
  // Keep the two overview cards in the Home section and control their
  // visibility explicitly so dashboard feature-view styles cannot hide them.
  if (homeFeatureGrid) {
    [performanceCard, competitionCard].forEach(item => {
      if (!item) return;
      item.hidden = false;
      item.style.removeProperty('display');
      homeFeatureGrid.append(item);
    });
  }
  const dashboardSectionCards = dashboardSectionGrid ? [...dashboardSectionGrid.children] : [];
  const showDashboardView = (card = null, activeLink = null, mode = 'home') => {
    const isHome = mode === 'home';
    if (studentHome) studentHome.style.display = isHome ? '' : 'none';
    if (dashboardAccount) dashboardAccount.style.display = mode === 'account' ? '' : 'none';
    if (homeFeatureGrid) homeFeatureGrid.style.display = isHome ? 'grid' : 'none';
    [performanceCard, competitionCard].forEach(item => {
      if (!item) return;
      item.hidden = !isHome;
      item.style.display = isHome ? 'block' : 'none';
    });
    if (dashboardSectionGrid) dashboardSectionGrid.style.display = mode === 'feature' ? '' : 'none';
    dashboardSectionCards.forEach(item => {
      item.style.display = mode === 'feature' && card === item ? '' : 'none';
    });
    dashboardSectionLinks.forEach(link => {
      const active = link === activeLink;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (mode === 'feature' && card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else dashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  dashboardSectionLinks.forEach(link => {
    link.addEventListener('click', event => {
      const href = link.getAttribute('href');
      if (link.hasAttribute('data-dashboard-account')) {
        event.preventDefault();
        showDashboardView(null, link, 'account');
        return;
      }
      const target = href ? dashboard.querySelector(href) : null;
      const card = target?.closest('.dashboard-card');
      if (!card || !dashboardSectionGrid?.contains(card)) return;
      event.preventDefault();
      showDashboardView(card, link, 'feature');
    });
  });
  dashboard.querySelectorAll('[data-student-home]').forEach(button => {
    button.addEventListener('click', () => showDashboardView(null, null, 'home'));
  });
  dashboard.querySelectorAll('[data-student-account]').forEach(button => {
    button.addEventListener('click', () => showDashboardView(null, null, 'account'));
  });
  dashboard.querySelectorAll('.student-home-shortcut[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      const target = dashboard.querySelector(link.getAttribute('href'));
      const card = target?.closest('.dashboard-card');
      if (!card || !dashboardSectionGrid?.contains(card)) return;
      event.preventDefault();
      showDashboardView(card, null, 'feature');
    });
  });
  showDashboardView(null, null, 'home');

  // Floating CrackBuddy assistant: available from the dashboard home without
  // taking up a full page section. The existing secure AI form is reused.
  const aiCard = dashboard.querySelector('#aiStudyAssistant');
  const aiNavLink = dashboard.querySelector('.dashboard-shortcuts a[href="#aiStudyAssistant"]');
  aiNavLink?.remove();
  if (aiCard) {
    aiCard.remove();
    aiCard.classList.add('cm-assistant-window');
    aiCard.setAttribute('role', 'dialog');
    aiCard.setAttribute('aria-label', 'CrackBuddy AI Study Assistant');
    aiCard.insertAdjacentHTML('afterbegin', '<div class="cm-assistant-topbar"><div><span class="cm-assistant-status-dot"></span><strong>CrackBuddy</strong><small>Your AI study companion</small></div><button type="button" class="cm-assistant-close" aria-label="Close assistant">×</button></div>');
    aiCard.querySelector('.dashboard-card-heading')?.remove();
    aiCard.querySelector('p')?.remove();
    dashboard.appendChild(aiCard);
    const assistantLauncher = document.createElement('button');
    assistantLauncher.type = 'button';
    assistantLauncher.className = 'cm-assistant-launcher';
    assistantLauncher.setAttribute('aria-label', 'Open CrackBuddy AI Study Assistant');
    assistantLauncher.innerHTML = '<span class="cm-assistant-launcher-icon">✦</span><span><strong>CrackBuddy</strong><small>Ask your study assistant</small></span>';
    dashboard.appendChild(assistantLauncher);
    const closeAssistant = () => { aiCard.classList.remove('is-open'); assistantLauncher.focus(); };
    assistantLauncher.addEventListener('click', () => {
      aiCard.classList.add('is-open');
      aiCard.querySelector('textarea')?.focus();
    });
    dashboard.querySelector('[data-open-crackbuddy]')?.addEventListener('click', () => assistantLauncher.click());
    aiCard.querySelector('.cm-assistant-close')?.addEventListener('click', closeAssistant);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && aiCard.classList.contains('is-open')) closeAssistant();
    });
    const assistantStyle = document.createElement('style');
    assistantStyle.textContent = `
      #crackmodeDashboard .cm-assistant-launcher{position:fixed;right:26px;bottom:24px;z-index:10020;display:flex;align-items:center;gap:11px;padding:12px 18px 12px 12px;border:1px solid #5b8bff;border-radius:999px;background:linear-gradient(135deg,#172554,#4338ca 58%,#2563eb);color:#fff;box-shadow:0 12px 34px rgba(37,70,170,.32);cursor:pointer;text-align:left}
      #crackmodeDashboard .cm-assistant-launcher-icon{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.16);font-size:23px}
      #crackmodeDashboard .cm-assistant-launcher strong,#crackmodeDashboard .cm-assistant-launcher small{display:block}
      #crackmodeDashboard .cm-assistant-launcher strong{font-size:13px}#crackmodeDashboard .cm-assistant-launcher small{margin-top:2px;color:#dbeafe;font-size:10px}
      #crackmodeDashboard .cm-assistant-window{display:none;position:fixed;right:26px;bottom:92px;z-index:10021;width:min(410px,calc(100vw - 28px));max-height:min(680px,calc(100vh - 125px));overflow:auto;margin:0!important;padding:18px!important;border:1px solid #cbd9f3!important;border-radius:20px!important;background:#fff!important;box-shadow:0 22px 70px rgba(15,35,80,.28)!important}
      #crackmodeDashboard .cm-assistant-window.is-open{display:block}
      #crackmodeDashboard .cm-assistant-topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:-2px 0 16px;padding-bottom:13px;border-bottom:1px solid #e7edf7}
      #crackmodeDashboard .cm-assistant-topbar strong,#crackmodeDashboard .cm-assistant-topbar small{display:block}
      #crackmodeDashboard .cm-assistant-topbar strong{color:#1e3262;font-size:16px}
      #crackmodeDashboard .cm-assistant-topbar small{margin-top:3px;color:#7b8ba6;font-size:11px}
      #crackmodeDashboard .cm-assistant-status-dot{display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:#22c55e}
      #crackmodeDashboard .cm-assistant-close{width:34px;height:34px;border:0;border-radius:50%;background:#eef2ff;color:#334155;font-size:23px;cursor:pointer}
      #crackmodeDashboard .cm-assistant-window .cm-ai-prompts{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:12px 0}
      #crackmodeDashboard .cm-assistant-window .cm-ai-prompts button{font-size:11px}
      #crackmodeDashboard .cm-assistant-window .cm-ai-form label{display:block;margin:10px 0 6px;color:#344765;font-size:12px;font-weight:700}
      #crackmodeDashboard .cm-assistant-window .cm-ai-form textarea{width:100%;min-height:90px;resize:vertical}
      #crackmodeDashboard .cm-assistant-window .cm-ai-form button{width:100%;margin-top:9px}
      #crackmodeDashboard .cm-assistant-window .cm-ai-reply{max-height:220px;overflow:auto;margin-top:12px;padding:12px;border-radius:12px;background:#f4f7ff;color:#334155;white-space:pre-wrap;font-size:13px;line-height:1.55}
      @media(max-width:600px){#crackmodeDashboard .cm-assistant-launcher{right:14px;bottom:16px;padding:9px 13px 9px 9px}#crackmodeDashboard .cm-assistant-launcher-icon{width:36px;height:36px}#crackmodeDashboard .cm-assistant-window{right:10px;bottom:78px;width:calc(100vw - 20px);max-height:calc(100vh - 100px)}}
    `;
    dashboard.appendChild(assistantStyle);
  }

  
  /* =======================================
     ADMIN STUDENT LIST
  ======================================= */

  async function loadAdminCourseEnquiries() {
    const status = $('#adminCourseEnquiryStatus');
    const body = $('#adminCourseEnquiriesBody');
    if (!status || !body || !currentSession?.user?.id) return;
    status.textContent = 'Loading course enquiries...';
    body.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
    try {
      const { data, error } = await supabase.from('course_enquiries')
        .select('name,contact,course,created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const rows = data || [];
      body.innerHTML = rows.length ? rows.map(item => '<tr><td>' +
        escapeHTML(item.created_at ? new Date(item.created_at).toLocaleString('en-IN') : '') +
        '</td><td>' + escapeHTML(item.name) + '</td><td>' + escapeHTML(item.contact) +
        '</td><td>' + escapeHTML(item.course) + '</td></tr>').join('') :
        '<tr><td colspan="4">No course enquiries received yet.</td></tr>';
      status.textContent = 'Total course enquiries: ' + rows.length;
    } catch (error) {
      console.error('Course enquiry inbox error:', error);
      status.textContent = 'Could not load enquiries. ' + (error.message || 'Run the admin inbox SQL setup.');
      body.innerHTML = '<tr><td colspan="4">Enquiry inbox unavailable.</td></tr>';
    }
  }

  async function loadAdminExamRequests() {
    const status = $('#adminExamRequestStatus');
    const body = $('#adminExamRequestsBody');
    if (!status || !body || !currentSession?.user?.id) return;
    status.textContent = 'Loading application assistance requests...';
    body.innerHTML = '<tr><td colspan="9">Loading...</td></tr>';
    try {
      const { data, error } = await supabase.from('exam_application_requests')
        .select('full_name,phone,email,exam_name,category,help_type,notes,status,created_at')
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      const rows = data || [];
      body.innerHTML = rows.length ? rows.map(item => '<tr><td>' +
        escapeHTML(formatDate(item.created_at)) + '</td><td>' + escapeHTML(item.full_name) +
        '</td><td>' + escapeHTML(item.phone) + '</td><td>' + escapeHTML(item.email || 'Not provided') +
        '</td><td>' + escapeHTML(item.exam_name) + '</td><td>' + escapeHTML(item.category) +
        '</td><td>' + escapeHTML(item.help_type) + '</td><td>' + escapeHTML(item.notes || '') +
        '</td><td>' + escapeHTML(item.status) + '</td></tr>').join('') :
        '<tr><td colspan="9">No application assistance requests received yet.</td></tr>';
      status.textContent = 'Total application assistance requests: ' + rows.length;
    } catch (error) {
      console.error('Admin application requests inbox error:', error);
      status.textContent = 'Could not load application requests. ' + (error.message || 'Check admin read access.');
      body.innerHTML = '<tr><td colspan="9">Application request inbox unavailable.</td></tr>';
    }
  }

  async function loadAdminContactEnquiries() {
    const status = $('#adminContactEnquiryStatus');
    const body = $('#adminContactEnquiriesBody');
    if (!status || !body || !currentSession?.user?.id) return;
    status.textContent = 'Loading contact enquiries...';
    body.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
    try {
      const { data, error } = await supabase.from('contact_enquiries')
        .select('name,contact,topic,message,created_at')
        .order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      const rows = data || [];
      body.innerHTML = rows.length ? rows.map(item => '<tr><td>' +
        escapeHTML(formatDate(item.created_at)) + '</td><td>' + escapeHTML(item.name) +
        '</td><td>' + escapeHTML(item.contact) + '</td><td>' + escapeHTML(item.topic) +
        '</td><td>' + escapeHTML(item.message || '') + '</td></tr>').join('') :
        '<tr><td colspan="5">No contact enquiries received yet.</td></tr>';
      status.textContent = 'Total contact enquiries: ' + rows.length;
    } catch (error) {
      console.error('Admin contact enquiries inbox error:', error);
      status.textContent = 'Could not load contact enquiries. ' + (error.message || 'Check admin read access.');
      body.innerHTML = '<tr><td colspan="5">Contact enquiry inbox unavailable.</td></tr>';
    }
  }

  async function loadAdminAssessmentResults() {
    const status = $('#adminAssessmentResultsStatus');
    const body = $('#adminAssessmentResultsBody');
    const summary = $('#adminAssessmentResultsSummary');
    if (!status || !body || !currentSession?.user?.id) return;
    status.textContent = 'Loading recorded assessment attempts...';
    body.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';
    if (summary) summary.innerHTML = '';
    try {
      const { data: attempts, error } = await supabase.from('test_attempts')
        .select('id,student_id,test_id,score,total_marks,score_percentage,passed,attempted_at')
        .order('attempted_at', { ascending: false }).limit(200);
      if (error) throw error;
      const rows = attempts || [];
      const testIds = [...new Set(rows.map(row => row.test_id).filter(Boolean))];
      let titles = new Map();
      if (testIds.length) {
        const { data: tests, error: testsError } = await supabase.from('practice_tests')
          .select('id,title').in('id', testIds);
        if (testsError) throw testsError;
        titles = new Map((tests || []).map(test => [test.id, test.title]));
      }

      // Reuse the existing admin-only user-list function to resolve attempt IDs
      // to names and email addresses. Result rows remain usable if lookup fails.
      let students = new Map();
      let studentLookupAvailable = false;
      try {
        const { data: studentData, error: studentError } = await supabase.functions.invoke(ADMIN_FUNCTION, { body: {} });
        if (studentError) throw studentError;
        if (studentData?.success === true && Array.isArray(studentData.students)) {
          studentLookupAvailable = true;
          students = new Map(studentData.students.map(student => {
            const id = student.id || student.user_id || student.uid || student.student_id;
            return [String(id || ''), {
              name: student.name || student.full_name || student.user_metadata?.full_name || '',
              email: student.email || ''
            }];
          }).filter(([id]) => id));
        }
      } catch (lookupError) {
        console.warn('Admin student names could not be resolved for assessment results:', lookupError);
      }

      const search = $('#adminAssessmentResultsSearch');
      const passedCount = rows.filter(row => row.passed).length;
      const averageScore = rows.length
        ? rows.reduce((total, row) => total + Number(row.score_percentage || 0), 0) / rows.length
        : 0;
      const passRate = rows.length ? passedCount / rows.length * 100 : 0;
      if (summary) {
        summary.innerHTML = rows.length
          ? '<div><strong>' + rows.length + '</strong><span>Attempts</span></div>' +
            '<div><strong>' + passedCount + '</strong><span>Passed</span></div>' +
            '<div><strong>' + passRate.toFixed(1) + '%</strong><span>Pass rate</span></div>' +
            '<div><strong>' + averageScore.toFixed(1) + '%</strong><span>Average score</span></div>'
          : '<p>No assessment attempts have been recorded yet.</p>';
      }
      const render = (query = '') => {
        const q = String(query).trim().toLowerCase();
        const filtered = rows.filter(row => {
          const student = students.get(String(row.student_id || '')) || {};
          return String(row.student_id || '').toLowerCase().includes(q) ||
            String(student.name || '').toLowerCase().includes(q) ||
            String(student.email || '').toLowerCase().includes(q) ||
            String(titles.get(row.test_id) || '').toLowerCase().includes(q);
        });
        body.innerHTML = filtered.length ? filtered.map(row => {
          const student = students.get(String(row.student_id || '')) || {};
          return '<tr><td>' + escapeHTML(formatDate(row.attempted_at)) + '</td><td>' +
            escapeHTML(titles.get(row.test_id) || 'Assessment') + '</td><td>' +
            escapeHTML(student.name || student.email || (studentLookupAvailable ? 'Student account unavailable' : 'Name lookup unavailable')) +
            '</td><td><code>' + escapeHTML(row.student_id || 'Unavailable') + '</code></td><td>' +
            Number(row.score || 0) + ' / ' + Number(row.total_marks || 0) + ' (' +
            Number(row.score_percentage || 0).toFixed(1) + '%)</td><td><strong class="' +
            (row.passed ? 'admin-result-passed' : 'admin-result-failed') + '">' +
            (row.passed ? 'Passed' : 'Not passed') + '</strong></td></tr>';
        }).join('') : '<tr><td colspan="6">' +
          (rows.length ? 'No attempts match this search.' : 'No assessment attempts have been recorded yet.') + '</td></tr>';
        status.textContent = q
          ? 'Showing ' + filtered.length + ' of ' + rows.length + ' recorded attempts.'
          : 'Showing ' + rows.length + ' recent assessment attempts.' +
            (studentLookupAvailable ? ' Student details lookup completed.' : ' Student names could not be resolved; IDs are shown instead.');

        // Exam-wise aggregates use the same filtered, authorized attempt set.
        const examPerformanceBody = $('#adminExamPerformanceBody');
        if (examPerformanceBody) {
          const byExam = new Map();
          filtered.forEach(row => {
            const examId = String(row.test_id || 'unknown');
            const item = byExam.get(examId) || {
              title: titles.get(row.test_id) || 'Assessment',
              attempts: 0, passed: 0, scoreTotal: 0, best: 0, latest: null
            };
            const percentage = Number(row.score_percentage || 0);
            item.attempts += 1;
            item.passed += row.passed ? 1 : 0;
            item.scoreTotal += percentage;
            item.best = Math.max(item.best, percentage);
            if (!item.latest || new Date(row.attempted_at) > new Date(item.latest)) item.latest = row.attempted_at;
            byExam.set(examId, item);
          });
          const rankedExams = [...byExam.values()].sort((a, b) =>
            b.attempts - a.attempts || a.title.localeCompare(b.title)
          );
          examPerformanceBody.innerHTML = rankedExams.length ? rankedExams.map(item => {
            const passRate = item.passed / item.attempts * 100;
            return '<tr><td>' + escapeHTML(item.title) + '</td><td>' + item.attempts +
              '</td><td>' + item.passed + '</td><td>' + passRate.toFixed(1) +
              '%</td><td>' + (item.scoreTotal / item.attempts).toFixed(1) +
              '%</td><td>' + item.best.toFixed(1) + '%</td><td>' +
              escapeHTML(formatDate(item.latest)) + '</td></tr>';
          }).join('') : '<tr><td colspan="7">' +
            (filtered.length ? 'No exam performance data is available.' : 'No exams match this search.') +
            '</td></tr>';
        }
      };
      render(search?.value || '');

      // Build per-student aggregates from the same authorized attempt rows.
      // No additional database columns or sample data are introduced.
      const performanceBody = $('#adminStudentPerformanceBody');
      if (performanceBody) {
        const byStudent = new Map();
        rows.forEach(row => {
          const studentId = String(row.student_id || '');
          if (!studentId) return;
          const item = byStudent.get(studentId) || { attempts: 0, passed: 0, scoreTotal: 0, best: 0, latest: null };
          const percentage = Number(row.score_percentage || 0);
          item.attempts += 1;
          item.passed += row.passed ? 1 : 0;
          item.scoreTotal += percentage;
          item.best = Math.max(item.best, percentage);
          if (!item.latest || new Date(row.attempted_at) > new Date(item.latest)) item.latest = row.attempted_at;
          byStudent.set(studentId, item);
        });
        const ranked = [...byStudent.entries()].sort((a, b) => b[1].attempts - a[1].attempts || b[1].scoreTotal / b[1].attempts - a[1].scoreTotal / a[1].attempts);
        performanceBody.innerHTML = ranked.length ? ranked.map(([studentId, item]) => {
          const student = students.get(studentId) || {};
          return '<tr><td>' + escapeHTML(student.name || student.email || 'Student') +
            '</td><td><code>' + escapeHTML(studentId) + '</code></td><td>' + item.attempts +
            '</td><td>' + item.passed + '</td><td>' + (item.scoreTotal / item.attempts).toFixed(1) +
            '%</td><td>' + item.best.toFixed(1) + '%</td><td>' + escapeHTML(formatDate(item.latest)) + '</td></tr>';
        }).join('') : '<tr><td colspan="7">No student performance data is available yet.</td></tr>';
      }

      if (search && search.dataset.bound !== 'true') {
        search.addEventListener('input', () => render(search.value));
        search.dataset.bound = 'true';
      }
    } catch (error) {
      console.error('Admin assessment results error:', error);
      status.textContent = 'Assessment results could not be loaded. ' + (error.message || 'Check admin read permissions for test_attempts and practice_tests.');
      body.innerHTML = '<tr><td colspan="6">Results are unavailable until the database grants this admin account read access.</td></tr>';
    }
  }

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
      const searchInput = $('#adminStudentSearch');
      const renderStudents = (query = '') => {
        const normalizedQuery = String(query).trim().toLowerCase();
        const filtered = students.filter(student =>
          String(student.name || '').toLowerCase().includes(normalizedQuery) ||
          String(student.email || '').toLowerCase().includes(normalizedQuery)
        );
        if (!students.length) {
          body.innerHTML = '<tr><td colspan="4">No student accounts found.</td></tr>';
        } else if (!filtered.length) {
          body.innerHTML = '<tr><td colspan="4">No students match this search.</td></tr>';
        } else {
          body.innerHTML = filtered.map((student, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHTML(student.name || 'Not provided')}</td>
              <td>${escapeHTML(student.email || '')}</td>
              <td>${escapeHTML(formatDate(student.registeredAt))}</td>
            </tr>
          `).join('');
        }
        status.textContent = normalizedQuery
          ? `Showing ${filtered.length} of ${students.length} registered students.`
          : `Total registered students: ${students.length}`;
      };
      renderStudents(searchInput?.value || '');
      if (searchInput && searchInput.dataset.bound !== 'true') {
        searchInput.addEventListener('input', () => renderStudents(searchInput.value));
        searchInput.dataset.bound = 'true';
      }
      adminLoadedUserId = user.id;
      await Promise.all([loadAdminCourseEnquiries(), loadAdminExamRequests(), loadAdminContactEnquiries(), loadAdminAssessmentResults()]);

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

  dashboard.style.display = (dashboardManuallyOpened || document.body.classList.contains('dashboard-page') || document.body.classList.contains('beginner-page') || document.body.classList.contains('beginner-test-page') || document.body.classList.contains('beginner-syllabus-page')) ? 'block' : 'none';

  const dateOfBirth = user.user_metadata?.date_of_birth || '';
  const profileName = $('#dashboardStudentName');
  const profileEmail = $('#dashboardStudentEmail');
  const registered = $('#dashboardStudentRegistered');
  const verification = $('#dashboardStudentVerification');
  const profileDob = $('#dashboardStudentDob');
  const profileAge = $('#dashboardStudentAge');
  if (profileName) profileName.textContent = name;
  if (profileEmail) profileEmail.textContent = email;
  if (registered) registered.textContent = formatDate(user.created_at);
  if (verification) verification.textContent = user.email_confirmed_at ? 'Verified' : 'Pending verification';
  if (profileDob) profileDob.textContent = dateOfBirth
    ? new Date(dateOfBirth + 'T00:00:00').toLocaleDateString('en-IN', { dateStyle: 'long' })
    : 'Not provided';
  if (profileAge) profileAge.textContent = calculateStudentAge(dateOfBirth);
  const dobInput = $('#dashboardDobInput');
  if (dobInput) { dobInput.value = dateOfBirth; dobInput.max = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || '';
  const navAvatar = $('#navStudentAvatar');
  const navAvatarFallback = $('#navStudentAvatarFallback');
  const navLoginLabel = $('#mainNav .nav-login-label');
  if (navAvatar) {
    navAvatar.hidden = !avatarUrl;
    if (avatarUrl) navAvatar.src = avatarUrl;
    navAvatar.alt = name + ' profile photo';
  }
  if (navAvatarFallback) {
    navAvatarFallback.hidden = Boolean(avatarUrl);
    navAvatarFallback.textContent = name.trim().charAt(0).toUpperCase() || 'S';
  }
  if (navLoginLabel) navLoginLabel.textContent = 'My Dashboard';

  const homeNavPhoto = $('#homeNavProfilePhoto');
  const homeNavFallback = $('#homeNavProfileFallback');
  const homeNavToggle = $('#menuToggle');
  if (homeNavToggle) homeNavToggle.classList.add('has-student-profile');
  if (homeNavPhoto) {
    homeNavPhoto.hidden = !avatarUrl;
    if (avatarUrl) homeNavPhoto.src = avatarUrl;
    else homeNavPhoto.removeAttribute('src');
    homeNavPhoto.alt = name + ' profile photo';
  }
  if (homeNavFallback) {
    homeNavFallback.hidden = Boolean(avatarUrl);
    homeNavFallback.textContent = name.trim().charAt(0).toUpperCase() || 'S';
  }
  const homeMenuSymbol = homeNavToggle?.querySelector('.menu-toggle-symbol');
  if (homeMenuSymbol) homeMenuSymbol.hidden = true;

  const homeProfile = $('#homeStudentProfile');
  const homeProfileName = $('#homeProfileName');
  const homeProfileAvatar = $('#homeProfileAvatar');
  const homeProfileInitial = $('#homeProfileInitial');
  const homeProfileSubline = $('#homeProfileSubline');
  if (homeProfile) homeProfile.hidden = false;
  if (homeProfileName) homeProfileName.textContent = name;
  if (homeProfileSubline) homeProfileSubline.textContent = email || 'Your preparation journey continues';
  if (homeProfileAvatar) {
    homeProfileAvatar.hidden = !avatarUrl;
    if (avatarUrl) homeProfileAvatar.src = avatarUrl;
    else homeProfileAvatar.removeAttribute('src');
    homeProfileAvatar.alt = name + ' profile photo';
  }
  if (homeProfileInitial) {
    homeProfileInitial.hidden = Boolean(avatarUrl);
    homeProfileInitial.textContent = name.trim().charAt(0).toUpperCase() || 'S';
  }
  const avatarImage = $('#dashboardAvatarImage');
  const avatarFallback = $('#dashboardAvatarFallback');
  if (avatarImage) { avatarImage.src = avatarUrl; avatarImage.hidden = !avatarUrl; }
  if (avatarFallback) { avatarFallback.hidden = Boolean(avatarUrl); avatarFallback.textContent = name.trim().charAt(0).toUpperCase() || 'S'; }

  const isAdmin =
    email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const adminDashboard = $('#adminDashboard');

  if (isAdmin) {
    showElement(adminDashboard);
    loadAdminStudents();
    loadAdminCourseEnquiries();
    loadAdminExamRequests();
    loadAdminContactEnquiries();
  } else {
    hideElement(adminDashboard);
  }

  const loginButton = $('#mainNav button.nav-login');

  if (loginButton) {
    const label = loginButton.querySelector('.nav-login-label');
    if (label) label.textContent = 'My Dashboard';
    else loginButton.textContent = 'My Dashboard';
  }

  showElement($('#navLogout'));
  if (document.body.classList.contains('dashboard-page')) renderDailyStudyPlanner(user.id);
  if (document.body.classList.contains('dashboard-page')) {
    loadOfficialStudentJobs();
    loadPersonalPerformance(session);
    loadCompetitionZone(session, 'daily');
    loadStudentAchievements(session);
  }
  loadDashboardLevels(session);
  if (document.body.classList.contains("dashboard-page")) {
    loadDashboardLearningContent(session);
    const targetId = window.location.hash.slice(1);
    if (['dashboardStudyMaterials','dashboardPracticeTests','dashboardLearningProgress'].includes(targetId)) {
      requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }
}
   
   



/* Load this student's verified scores and published assessments. */
async function loadDashboardLevels(session) {
  const list = $('#dashboardLevels');
  const panel = $('#dashboardAssessment');
  if (document.body.classList.contains('beginner-page') && session?.user?.id) { await loadBeginnerProgress(session); return; }
  if (document.body.classList.contains('beginner-test-page') && session?.user?.id) { await loadBeginnerTestPage(session); return; }
  if (document.body.classList.contains('beginner-syllabus-page')) return;
  if (!list) return;
  if (panel) { panel.hidden = true; panel.innerHTML = ''; }
  list.innerHTML = '<p class="dashboard-empty">Loading published tests and levels...</p>';
  const levels = [
    { key: 'beginner', label: 'Beginner', icon: '🌱', subtitle: 'Start your journey', previous: null },
    { key: 'intermediate', label: 'Intermediate', icon: '⚔️', subtitle: 'Build your strength', previous: 'beginner' },
    { key: 'advanced', label: 'Advanced', icon: '🔥', subtitle: 'Prove your skill', previous: 'intermediate' },
    { key: 'expert', label: 'Expert', icon: '👑', subtitle: 'Master level', previous: 'advanced' }
  ];
  let progress = new Map();
  let tests = new Map();
  let testsUnavailable = false;
  if (session?.user?.id) {
    try {
      const { data, error } = await supabase.from('student_level_progress')
        .select('level,best_score,total_marks,score_percentage,passed,unlocked,updated_at')
        .eq('student_id', session.user.id);
      if (error) throw error;
      progress = new Map((data || []).map(row => [row.level, row]));
    } catch (error) {
      console.warn('Student level progress is not available:', error);
    }
  }
  try {
    const { data, error } = await supabase.from('practice_tests')
      .select('id,title,level,pass_percentage,total_marks,starts_at,duration_minutes,scheduled')
      .eq('is_published', true)
      .order('created_at', { ascending: true });
    if (error) throw error;
    for (const test of data || []) {
      const key = String(test.level || '').toLowerCase();
      if (!tests.has(key)) tests.set(key, []);
      tests.get(key).push(test);
    }
  } catch (error) {
    testsUnavailable = true;
    console.error('Published practice tests could not be loaded:', error);
  }
  const visibleLevels = document.body.classList.contains('beginner-page') ? levels.filter(level => level.key === 'beginner') : levels;
  list.innerHTML = visibleLevels.map(level => {
    const p = progress.get(level.key);
    const prior = level.previous ? progress.get(level.previous) : null;
    const unlocked = !level.previous || Boolean(prior?.passed) || Boolean(p?.unlocked);
    const score = p?.score_percentage !== null && p?.score_percentage !== undefined
      ? `${Number(p.score_percentage).toFixed(2)}% (${p.best_score ?? 0}/${p.total_marks ?? 0})`
      : 'Not attempted';
    const status = p?.passed ? 'Passed' : unlocked ? 'Available' : 'Locked until previous level is passed';
    const available = tests.get(level.key) || [];
    const passMark = Number(available[0]?.pass_percentage ?? 70);
    const inBeginnerPage = document.body.classList.contains('beginner-page');
    const buttons = !unlocked ? '' :
      inBeginnerPage && level.key !== 'beginner' ? '' :
      !inBeginnerPage && level.key === 'beginner'
        ? '<button type="button" class="dashboard-button dashboard-open-level">Enter Beginner Level →</button>'
        : available.length
          ? available.map(test => { const startAt = test.scheduled && test.starts_at ? new Date(test.starts_at) : null; const isUpcoming = startAt && startAt.getTime() > Date.now(); const isExpired = startAt && startAt.getTime() + Number(test.duration_minutes || 20) * 60000 < Date.now(); const timing = isUpcoming ? 'Starts ' + formatDate(test.starts_at) : isExpired ? 'Exam window ended' : 'Available now'; return `<button type="button" class="dashboard-button dashboard-start-test" data-test-id="${escapeHTML(test.id)}" ${isUpcoming || isExpired ? 'disabled' : ''}>${escapeHTML(test.title || 'Start assessment')} · ${timing} · ${Number(test.duration_minutes || 20)} min · Pass ${Number(test.pass_percentage ?? 70)}%</button>`; }).join('')
          : `<p class="dashboard-empty">${testsUnavailable ? 'Tests are temporarily unavailable. Please try again later.' : 'No published assessment is available for this level yet.'}</p>`;
    return `<article class="dashboard-level-item level-${level.key} ${unlocked ? '' : 'is-locked'}" data-level="${level.key}">
      <div class="level-node">${unlocked ? level.icon : '🔒'}</div>
      <div class="dashboard-level-main">
        <span class="level-kicker">${level.subtitle}</span><h3>${level.label}</h3>
        <p>${status} · Pass mark: ${passMark}%</p><p>Best score: ${escapeHTML(score)}</p>
        ${p?.updated_at ? `<p>Last attempt: ${escapeHTML(formatDate(p.updated_at))}</p>` : ''}
        <div class="dashboard-level-actions">${buttons}</div>
      </div>
      <div class="dashboard-level-score">${p?.passed ? '🏆 Passed' : unlocked ? '⭐ Ready' : '🔒 Locked'}</div>
    </article>`;
  }).join('');
  list.querySelectorAll('.dashboard-start-test').forEach(button => button.addEventListener('click', () => {
    if (!session?.user?.id) {
      document.dispatchEvent(new CustomEvent('crackmode:request-login', { detail: { message: 'Please sign in to attempt this test and save your score.' } }));
      return;
    }
    startDashboardAssessment(button.dataset.testId, session);
  }));
  list.querySelectorAll('.dashboard-open-level').forEach(button => button.addEventListener('click', () => {
    if (!session?.user?.id) {
      document.dispatchEvent(new CustomEvent('crackmode:request-login', { detail: { message: 'Please sign in to begin the Beginner level.' } }));
      return;
    }
    window.location.href = './beginner.html';
  }));
  list.querySelectorAll('.dashboard-level-item[data-level="beginner"]').forEach(card => {
    if (!document.body.classList.contains('beginner-page')) {
      card.setAttribute('role', 'link');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'Open Beginner Level page');
      const openBeginner = event => {
        if (event.target.closest('button')) return;
        if (!session?.user?.id) {
          document.dispatchEvent(new CustomEvent('crackmode:request-login', { detail: { message: 'Please sign in to begin the Beginner level.' } }));
          return;
        }
        window.location.href = './beginner.html';
      };
      card.addEventListener('click', openBeginner);
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openBeginner(event); }
      });
    }
  });
}
async function startDashboardAssessment(testId, session) {
  const panel = $('#dashboardAssessment');
  if (!panel || !testId || !session?.user?.id) return;
  panel.hidden = false;
  panel.innerHTML = '<p>Loading assessment...</p>';
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  const { data, error } = await supabase.rpc('get_level_test', { p_test_id: testId });
  if (error) { panel.innerHTML = `<p class="dashboard-empty">${escapeHTML(error.message || 'Could not open this assessment.')}</p>`; return; }
  const test = data;
  if (!test || !Array.isArray(test.questions) || !test.questions.length) { panel.innerHTML = '<p class="dashboard-empty">This assessment has no questions yet.</p>'; return; }
  const durationSeconds = Math.max(60, Number(test.duration_minutes || 20) * 60);
  const deadline = Date.now() + durationSeconds * 1000;
  const questionCount = test.questions.length;
  panel.innerHTML = `<div class="dashboard-assessment-heading"><div><h3>${escapeHTML(test.title)}</h3><p>${escapeHTML(test.level)} level · Pass mark: ${Number(test.pass_percentage || 70)}% · <strong id="dashboardAssessmentTimer" aria-live="off">${Math.floor(durationSeconds / 60)}:00</strong> remaining</p></div><button type="button" class="dashboard-button dashboard-close-test">Close</button></div>
    <section class="dashboard-exam-progress" aria-label="Assessment answer progress">
      <div class="dashboard-exam-progress-top"><strong>Question navigator</strong><span id="dashboardAnsweredCount" aria-live="polite">0 of ${questionCount} answered</span></div>
      <div class="dashboard-exam-progress-track" role="progressbar" aria-label="Questions answered" aria-valuemin="0" aria-valuemax="${questionCount}" aria-valuenow="0"><span id="dashboardAnsweredBar"></span></div>
      <div class="dashboard-exam-palette" aria-label="Jump to a question">${test.questions.map((q,index)=>`<button type="button" class="dashboard-exam-palette-item" data-question-index="${index}" aria-label="Go to question ${index+1}" aria-current="false">${index+1}</button>`).join('')}</div>
      <p class="dashboard-exam-palette-help">Select a number to jump to that question. Answered questions are highlighted.</p>
    </section>
    <form id="dashboardAssessmentForm">${test.questions.map((q, index) => `<fieldset class="dashboard-question" id="dashboard-question-${index}"><legend>${index + 1}. ${escapeHTML(q.prompt)}</legend>${(q.options || []).map((option, n) => `<label class="dashboard-answer"><input type="radio" name="question_${escapeHTML(q.id)}" value="${n}"><span>${escapeHTML(option)}</span></label>`).join('')}</fieldset>`).join('')}<button class="dashboard-button dashboard-submit-test" type="submit">Submit assessment</button><p class="dashboard-assessment-status" role="status"></p></form>`;
  let timerId = null;
  let submitted = false;
  const stopTimer = () => { if (timerId !== null) { clearInterval(timerId); timerId = null; } };
  panel.querySelector('.dashboard-close-test')?.addEventListener('click', () => { stopTimer(); panel.hidden = true; panel.innerHTML = ''; });
  const form = panel.querySelector('#dashboardAssessmentForm');
  const paletteButtons = [...panel.querySelectorAll('.dashboard-exam-palette-item')];
  const updateAnswerProgress = () => {
    const answered = test.questions.reduce((count, q) =>
      count + (form.querySelector(`input[name="question_${CSS.escape(q.id)}"]:checked`) ? 1 : 0), 0);
    const countNode = panel.querySelector('#dashboardAnsweredCount');
    const bar = panel.querySelector('#dashboardAnsweredBar');
    const track = panel.querySelector('.dashboard-exam-progress-track');
    if (countNode) countNode.textContent = answered + ' of ' + questionCount + ' answered';
    if (bar) bar.style.width = (answered / questionCount * 100) + '%';
    if (track) track.setAttribute('aria-valuenow', String(answered));
    paletteButtons.forEach((button, index) => {
      const q = test.questions[index];
      const selected = form.querySelector(`input[name="question_${CSS.escape(q.id)}"]:checked`);
      button.classList.toggle('is-answered', Boolean(selected));
      button.setAttribute('aria-current', 'false');
    });
  };
  form.addEventListener('change', updateAnswerProgress);
  paletteButtons.forEach(button => button.addEventListener('click', () => {
    const target = panel.querySelector('#dashboard-question-' + Number(button.dataset.questionIndex));
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    paletteButtons.forEach(item => item.setAttribute('aria-current', String(item === button)));
  }));
  updateAnswerProgress();
  const submitAssessment = async (autoSubmitted = false) => {
    if (submitted) return;
    submitted = true;
    stopTimer();
    const button = form.querySelector('.dashboard-submit-test');
    const status = form.querySelector('.dashboard-assessment-status');
    const answers = test.questions.map(q => { const selected = form.querySelector(`input[name="question_${CSS.escape(q.id)}"]:checked`); return { question_id: q.id, selected_option: selected ? Number(selected.value) : null }; });
    button.disabled = true; button.textContent = 'Calculating score...';
    status.textContent = autoSubmitted ? 'Time is over. Submitting your answers...' : 'Your answers are being checked securely.';
    const result = await supabase.rpc('submit_level_test', { p_test_id: test.id, p_answers: answers });
    if (result.error) { submitted = false; status.textContent = result.error.message || 'Could not submit this assessment.'; button.disabled = false; button.textContent = 'Try submitting again'; return; }
    const score = result.data || {};
    const answeredCount = answers.filter(answer => answer.selected_option !== null).length;
    panel.innerHTML = `<div class="dashboard-assessment-result"><span class="dashboard-result-kicker">${escapeHTML(test.title || 'Assessment')}</span><h3>${score.passed ? 'Assessment passed' : 'Assessment completed'}</h3><p class="dashboard-result-score">${Number(score.score || 0)} / ${Number(score.total_marks || 0)} marks · ${Number(score.percentage || 0).toFixed(2)}%</p><div class="dashboard-result-details"><span><strong>${answeredCount}/${questionCount}</strong> answered</span><span><strong>${questionCount - answeredCount}</strong> unanswered</span><span><strong>${Number(score.pass_percentage ?? 70)}%</strong> pass mark</span></div><p>${score.passed ? 'Well done. The next level is now unlocked.' : `Keep practising. You need at least ${Number(score.pass_percentage ?? 70)}% to unlock the next level.`}</p><button type="button" class="dashboard-button dashboard-result-close">Back to my levels</button></div>`;
    panel.querySelector('.dashboard-result-close')?.addEventListener('click', () => { panel.hidden = true; panel.innerHTML = ''; });
    await loadDashboardLevels(session);
  };
  form?.addEventListener('submit', async event => { event.preventDefault(); await submitAssessment(false); });
  const updateTimer = () => {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const timer = panel.querySelector('#dashboardAssessmentTimer');
    if (timer) timer.textContent = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
    if (remaining <= 0) submitAssessment(true);
  };
  updateTimer();
  timerId = setInterval(updateTimer, 1000);
}

/* Load published courses, lessons, materials, tests and the student's own activity. */
async function loadDashboardLearningContent(session) {
  const userId = session && session.user && session.user.id;
  if (!userId) return;
  const setHTML = (id, html) => { const node = $('#' + id); if (node) node.innerHTML = html; };
  const empty = message => '<p class="dashboard-empty">' + escapeHTML(message) + '</p>';
  const targets = ['dashboardCourses','dashboardStudyMaterials','dashboardPracticeTests','dashboardLearningHistory','dashboardLearningProgress','dashboardUpcomingClasses','dashboardNotifications'];
  const names = ['courses','study materials','practice tests','test history','learning progress','upcoming classes','notifications'];
  const reportError = (index, error) => {
    console.error(names[index] + ' loading error:', error);
    setHTML(targets[index], empty('Could not load ' + names[index] + '. ' + (error && error.message ? error.message : 'Please refresh and try again.')));
  };
  const results = await Promise.allSettled([
    supabase.from('course_enrollments').select('course_id,status,enrolled_at').eq('student_id', userId).order('enrolled_at', { ascending: false }),
    supabase.from('study_materials').select('id,title,file_url,created_at,course_id').eq('is_published', true).order('created_at', { ascending: false }).limit(12),
    supabase.from('practice_tests').select('id,title,description,level,pass_percentage,total_marks,created_at,starts_at,duration_minutes,scheduled').eq('is_published', true).order('created_at', { ascending: true }),
    supabase.from('test_attempts').select('id,test_id,score,total_marks,score_percentage,passed,attempted_at').eq('student_id', userId).order('attempted_at', { ascending: false }).limit(8),
    supabase.from('lesson_progress').select('id,lesson_id,completed,last_viewed_at').eq('student_id', userId).order('last_viewed_at', { ascending: false }).limit(30),
    supabase.from('class_sessions').select('id,title,starts_at,meeting_url').eq('is_published', true).gte('starts_at', new Date().toISOString()).order('starts_at', { ascending: true }).limit(8),
    supabase.from('student_notifications').select('id,title,message,is_read,created_at').eq('student_id', userId).order('created_at', { ascending: false }).limit(8)
  ]);
  const data = results.map((result, index) => {
    if (result.status === 'rejected') { reportError(index, result.reason); return null; }
    if (result.value.error) { reportError(index, result.value.error); return null; }
    return result.value.data || [];
  });
  const enrollments = data[0], materials = data[1], tests = data[2], attempts = data[3], progress = data[4], classes = data[5], notifications = data[6];
  let historicalTestTitles = new Map((tests || []).map(test => [test.id, test.title]));
  if (attempts && attempts.length) {
    const historicalIds = [...new Set(attempts.map(attempt => attempt.test_id).filter(Boolean))];
    if (historicalIds.length) {
      const historicalTests = await supabase.from('practice_tests').select('id,title').in('id', historicalIds);
      if (historicalTests.error) {
        console.warn('Historical examination titles could not be loaded:', historicalTests.error);
      } else {
        historicalTestTitles = new Map((historicalTests.data || []).map(test => [test.id, test.title]));
      }
    }
  }

  if (enrollments) {
    const courseIds = [...new Set(enrollments.map(row => row.course_id).filter(Boolean))];
    let courses = [], lessons = [];
    if (courseIds.length) {
      const [courseResult, lessonResult] = await Promise.all([
        supabase.from('courses').select('id,title,description').in('id', courseIds).eq('is_published', true),
        supabase.from('lessons').select('id,course_id,title,position').in('course_id', courseIds).eq('is_published', true).order('position', { ascending: true })
      ]);
      if (courseResult.error) reportError(0, courseResult.error); else courses = courseResult.data || [];
      if (lessonResult.error) console.warn('Course lesson counts could not be loaded:', lessonResult.error); else lessons = lessonResult.data || [];
    }
    const courseMap = new Map(courses.map(course => [course.id, course]));
    const cards = enrollments.map(enrollment => {
      const course = courseMap.get(enrollment.course_id);
      if (!course) return '';
      const count = lessons.filter(lesson => lesson.course_id === course.id).length;
      return '<article class="dashboard-mini-card"><h3>' + escapeHTML(course.title) + '</h3><p>' + escapeHTML(course.description || 'Course learning content') + '</p><p class="dashboard-meta">' + count + ' published lesson' + (count === 1 ? '' : 's') + ' · ' + escapeHTML(enrollment.status || 'pending') + '</p></article>';
    }).filter(Boolean);
    setHTML('dashboardCourses', cards.length ? cards.join('') : empty(enrollments.length ? 'Your enrolled courses are not currently published.' : 'No course enrolments are linked to your account yet. Enquiries are not counted as enrolments.'));
  }

  if (materials) setHTML('dashboardStudyMaterials', materials.length ? materials.map(item =>
    '<article class="dashboard-list-item"><div><strong>' + escapeHTML(item.title) + '</strong><small>' + escapeHTML(item.created_at ? new Date(item.created_at).toLocaleDateString('en-IN') : 'Resource') + '</small></div><a class="dashboard-content-link" href="' + safeURL(item.file_url) + '" target="_blank" rel="noopener noreferrer">Open / Download ↗</a></article>'
  ).join('') : empty('No published study materials are available yet.'));

  if (tests) {
    const attemptMap = new Map((attempts || []).map(attempt => [attempt.test_id, attempt]));
    setHTML('dashboardPracticeTests', tests.length ? tests.map(test => {
      const last = attemptMap.get(test.id);
      const lastText = last ? ' · Last score ' + Number(last.score_percentage || 0) + '%' : '';
      return '<article class="dashboard-list-item"><div><strong>' + escapeHTML(test.title) + '</strong><small>' + escapeHTML(test.level) + ' · ' + Number(test.total_marks) + ' marks · Pass ' + Number(test.pass_percentage) + '%' + lastText + '</small></div><button type="button" class="dashboard-button dashboard-content-test" data-test-id="' + escapeHTML(test.id) + '">Start test</button></article>';
    }).join('') : empty('No published practice tests are available yet.'));
    $('#dashboardPracticeTests')?.querySelectorAll('.dashboard-content-test').forEach(button =>
      button.addEventListener('click', () => startDashboardAssessment(button.dataset.testId, session))
    );
  }

  if (attempts) {
    const completedAttempts = attempts.length;
    const passedAttempts = attempts.filter(attempt => attempt.passed).length;
    const averageScore = completedAttempts
      ? attempts.reduce((total, attempt) => total + Number(attempt.score_percentage || 0), 0) / completedAttempts
      : 0;
    const bestScore = completedAttempts
      ? Math.max(...attempts.map(attempt => Number(attempt.score_percentage || 0)))
      : 0;
    const passRate = completedAttempts ? passedAttempts / completedAttempts * 100 : 0;
    const summary = completedAttempts
      ? '<div class="dashboard-history-summary">' +
        '<div><strong>' + completedAttempts + '</strong><span>Recent attempts</span></div>' +
        '<div><strong>' + passedAttempts + '</strong><span>Passed</span></div>' +
        '<div><strong>' + passRate.toFixed(1) + '%</strong><span>Pass rate</span></div>' +
        '<div><strong>' + averageScore.toFixed(1) + '%</strong><span>Average score</span></div>' +
        '<div><strong>' + bestScore.toFixed(1) + '%</strong><span>Best score</span></div>' +
        '</div>'
      : '';
    const trend = completedAttempts
      ? '<section class="dashboard-score-trend" aria-label="Recent assessment score trend">' +
        '<div class="dashboard-score-trend-heading"><strong>Recent score trend</strong><span>Last ' + completedAttempts + ' attempts</span></div>' +
        '<div class="dashboard-score-bars" role="list">' +
        attempts.slice().reverse().map((attempt, index) => {
          const score = Math.max(0, Math.min(100, Number(attempt.score_percentage || 0)));
          const dateLabel = attempt.attempted_at
            ? new Date(attempt.attempted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
            : 'Date unavailable';
          const title = historicalTestTitles.get(attempt.test_id) || 'Practice assessment';
          return '<div class="dashboard-score-bar-item" role="listitem" aria-label="' +
            escapeHTML(title + ': ' + score.toFixed(1) + ' percent on ' + dateLabel) + '">' +
            '<strong>' + score.toFixed(0) + '%</strong><span class="dashboard-score-bar-track"><i style="height:' +
            score + '%"></i></span><small>' + escapeHTML(dateLabel) + '</small></div>';
        }).join('') + '</div></section>'
      : '';
    const rows = completedAttempts ? attempts.map(attempt =>
      '<article class="dashboard-list-item dashboard-history-item"><div><strong>' +
      escapeHTML(historicalTestTitles.get(attempt.test_id) || 'Practice assessment') +
      '</strong><small>' + (attempt.passed ? 'Passed' : 'Not passed') + ' · ' +
      escapeHTML(attempt.attempted_at ? new Date(attempt.attempted_at).toLocaleString('en-IN') : 'Date unavailable') +
      '</small></div><span class="dashboard-meta">' + Number(attempt.score_percentage || 0).toFixed(1) +
      '% <small>(' + Number(attempt.score || 0) + '/' + Number(attempt.total_marks || 0) + ')</small></span></article>'
    ).join('') : empty('Your assessment history will appear here after your first test.');
    setHTML('dashboardLearningHistory', summary + trend + rows);
  }

  if (progress) {
    const completed = progress.filter(item => item.completed).length;
    const remaining = progress.length - completed;
    const completionRate = progress.length ? Math.round(completed / progress.length * 100) : 0;
    const progressVisual = progress.length
      ? '<div class="dashboard-lesson-progress"><div class="dashboard-lesson-progress-top"><strong>' +
        completionRate + '%</strong><span>Completion across latest ' + progress.length + ' lesson records</span></div>' +
        '<div class="dashboard-lesson-progress-track" role="progressbar" aria-label="Recent lesson completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        completionRate + '"><span style="width:' + completionRate + '%"></span></div>' +
        '<div class="dashboard-lesson-progress-legend"><span>' + completed + ' completed</span><span>' +
        remaining + ' in progress / not completed</span></div></div>'
      : empty('Your lesson progress will appear after you start an enrolled course.');
    setHTML('dashboardLearningProgress', '<div class="dashboard-progress-summary"><strong>' + completed + '</strong><span>completed lesson' + (completed === 1 ? '' : 's') + ' in latest records</span></div>' + progressVisual);
    setHTML('dashboardRecentActivity', progress.length ? progress.slice(0, 6).map(item =>
      '<article class="dashboard-list-item"><div><strong>' + (item.completed ? 'Lesson completed' : 'Lesson opened') + '</strong><small>' + escapeHTML(item.last_viewed_at ? new Date(item.last_viewed_at).toLocaleString('en-IN') : '') + '</small></div></article>'
    ).join('') : empty('No lesson activity yet.'));
  }

  if (classes) setHTML('dashboardUpcomingClasses', classes.length ? classes.map(item =>
    '<article class="dashboard-list-item"><div><strong>' + escapeHTML(item.title) + '</strong><small>' + escapeHTML(new Date(item.starts_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })) + '</small></div>' + (item.meeting_url ? '<a class="dashboard-content-link" href="' + safeURL(item.meeting_url) + '" target="_blank" rel="noopener noreferrer">Join ↗</a>' : '') + '</article>'
  ).join('') : empty('No upcoming classes have been published.'));

  if (notifications) setHTML('dashboardNotifications', notifications.length ? notifications.map(item =>
    '<article class="dashboard-list-item"><div><strong>' + escapeHTML(item.title) + '</strong><small>' + escapeHTML(item.message) + '</small><small>' + escapeHTML(item.created_at ? new Date(item.created_at).toLocaleString('en-IN') : '') + '</small></div><span class="dashboard-meta">' + (item.is_read ? 'Read' : 'New') + '</span></article>'
  ).join('') : empty('You have no notifications yet.'));
}


/* Personal daily planner. Plans are stored locally per student and calendar day. */
function renderDailyStudyPlanner(userId) {
  const root = $('#dailyStudyPlanner');
  if (!root || !userId) return;
  const dateKey = new Date().toLocaleDateString('en-CA');
  const storageKey = 'crackmode-study-plan:' + userId + ':' + dateKey;
  let tasks = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    tasks = Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'string' && typeof item.topic === 'string') : [];
  } catch (error) {
    console.warn('Daily study plan could not be read:', error);
  }
  const save = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(tasks)); }
    catch (error) { console.error('Daily study plan could not be saved:', error); }
  };
  const render = () => {
    const completed = tasks.filter(task => task.done).length;
    const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
    root.innerHTML = `
      <div class="study-planner-summary">
        <div><strong>${completed}/${tasks.length}</strong><span>topics completed today</span></div>
        <strong>${percent}%</strong>
      </div>
      <div class="study-planner-track" role="progressbar" aria-label="Today's study progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>
      <form class="study-planner-form" id="dailyStudyPlannerForm">
        <label class="visually-hidden" for="dailyStudyTopic">Study topic</label>
        <input id="dailyStudyTopic" name="topic" maxlength="100" required placeholder="Add a topic (e.g. Indian Polity)">
        <button type="submit" class="dashboard-button">Add topic</button>
      </form>
      <div class="study-planner-tasks">
        ${tasks.length ? tasks.map(task => `
          <div class="study-planner-task ${task.done ? 'is-complete' : ''}">
            <label><input type="checkbox" data-study-task="${escapeHTML(task.id)}" ${task.done ? 'checked' : ''}><span>${escapeHTML(task.topic)}</span></label>
            <button type="button" class="study-planner-remove" data-remove-study-task="${escapeHTML(task.id)}" aria-label="Remove ${escapeHTML(task.topic)}">×</button>
          </div>`).join('') : '<p class="dashboard-empty">No topics added yet. Add your first study topic above.</p>'}
      </div>
      <p class="study-planner-note">Your plan is saved in this browser for today. It resets to a new list tomorrow.</p>
    `;
  };
  if (!root.dataset.plannerBound) {
    root.dataset.plannerBound = 'true';
    root.addEventListener('submit', event => {
      if (event.target.id !== 'dailyStudyPlannerForm') return;
      event.preventDefault();
      const input = root.querySelector('#dailyStudyTopic');
      const topic = String(input?.value || '').trim();
      if (!topic) return;
      tasks.push({ id: 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), topic, done: false });
      save();
      render();
      root.querySelector('#dailyStudyTopic')?.focus();
    });
    root.addEventListener('change', event => {
      const id = event.target?.dataset?.studyTask;
      if (!id) return;
      tasks = tasks.map(task => task.id === id ? { ...task, done: event.target.checked } : task);
      save();
      render();
    });
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-study-task]');
      if (!button) return;
      tasks = tasks.filter(task => task.id !== button.dataset.removeStudyTask);
      save();
      render();
    });
  }
  render();
}


/* Student performance, competition and AI tools. All student records are scoped by RLS. */
async function loadOfficialStudentJobs() {
  const root = $('#studentOfficialJobs'); if (!root) return;
  try {
    const { data, error } = await supabase.from('crackmode_jobs')
      .select('title,organization,notification_url,application_url,last_date,status')
      .eq('status','published').order('last_date',{ascending:true}).limit(30);
    if (error) throw error;
    const now = new Date();
    const rows = (data || []).filter(row => {
      if (!row.notification_url && !row.application_url) return false;
      if (!row.last_date) return true;
      const deadline = new Date(row.last_date + 'T23:59:59');
      return !Number.isNaN(deadline.getTime()) && deadline >= now;
    });
    root.innerHTML = rows.length ? rows.map(row => {
      const notice = row.notification_url ? '<a class="dashboard-content-link" href="'+safeURL(row.notification_url)+'" target="_blank" rel="noopener noreferrer">Official notification / PDF ↗</a>' : '<span class="dashboard-meta">Notification link not added</span>';
      const apply = row.application_url ? '<a class="dashboard-content-link" href="'+safeURL(row.application_url)+'" target="_blank" rel="noopener noreferrer">Apply on official website ↗</a>' : '';
      return '<article class="dashboard-list-item"><strong>'+escapeHTML(row.title)+'</strong><small>'+escapeHTML(row.organization || 'Recruitment')+(row.last_date?' · Last date: '+escapeHTML(row.last_date):'')+'</small><div class="cm-official-actions">'+notice+apply+'</div></article>';
    }).join('') : '<p class="dashboard-empty">No published official links are available yet.</p>';
  } catch(error) { console.warn('Official job links unavailable:',error); root.innerHTML='<p class="dashboard-empty">Official links could not be loaded. Please check again later.</p>'; }
}

async function loadPersonalPerformance(session) {
  const root=$('#personalPerformanceSummary'); if(!root||!session?.user?.id)return;
  const userId=session.user.id;
  const dateInput=$('#studySessionForm [name="study_date"]');
  if(dateInput&&!dateInput.value)dateInput.value=new Date().toLocaleDateString('en-CA');
  try {
    const [studyResult,attemptResult,testResult]=await Promise.race([Promise.all([
      supabase.from('student_study_sessions').select('subject,study_date,duration_minutes').eq('student_id',userId).order('study_date',{ascending:false}).limit(500),
      supabase.from('test_attempts').select('test_id,score_percentage,attempted_at').eq('student_id',userId).order('attempted_at',{ascending:false}).limit(500),
      supabase.from('practice_tests').select('id,title,subject')
    ]),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Performance data request timed out. Please refresh and check your Supabase connection.')),15000))]);
    if(studyResult.error)throw studyResult.error;
    if(attemptResult.error)throw attemptResult.error;
    const tests=new Map((testResult.data||[]).map(test=>[test.id,test]));
    const studies=studyResult.data||[], attempts=attemptResult.data||[];
    const today=new Date().toLocaleDateString('en-CA'), weekStart=new Date(), monthStart=new Date();weekStart.setDate(weekStart.getDate()-6);weekStart.setHours(0,0,0,0);monthStart.setDate(1);monthStart.setHours(0,0,0,0);
    const todayMinutes=studies.filter(row=>row.study_date===today).reduce((sum,row)=>sum+Number(row.duration_minutes||0),0);
    const weekMinutes=studies.filter(row=>new Date(row.study_date+'T00:00:00')>=weekStart).reduce((sum,row)=>sum+Number(row.duration_minutes||0),0);
    const monthMinutes=studies.filter(row=>new Date(row.study_date+'T00:00:00')>=monthStart).reduce((sum,row)=>sum+Number(row.duration_minutes||0),0);
    const bySubject=new Map();
    attempts.forEach(row=>{const subject=tests.get(row.test_id)?.subject||'Uncategorised';const item=bySubject.get(subject)||{total:0,count:0,best:0};item.total+=Number(row.score_percentage||0);item.count++;item.best=Math.max(item.best,Number(row.score_percentage||0));bySubject.set(subject,item);});
    const subjects=[...bySubject.entries()].map(([subject,item])=>({subject,average:item.total/item.count,count:item.count})).sort((a,b)=>a.average-b.average);
    const averageScore=attempts.length?attempts.reduce((sum,row)=>sum+Number(row.score_percentage||0),0)/attempts.length:0;
    const ring=(label,value,goal,detail)=>'<div class="cm-watch-ring-card"><div class="cm-watch-ring" style="--ring-progress:'+Math.min(100,Math.round(value/goal*100))+'%"><div class="cm-watch-ring-inner"><strong>'+detail+'</strong><small>'+label+'</small></div></div><span class="cm-watch-goal">'+Math.min(100,Math.round(value/goal*100))+'% of goal</span></div>';
    root.innerHTML='<div class="cm-watch-panel"><div class="cm-watch-heading"><div><span class="cm-watch-kicker">YOUR STUDY ACTIVITY</span><h3>Today at a glance</h3></div><span class="cm-watch-live">● LIVE SUMMARY</span></div><div class="cm-watch-rings">'+ring('Today',todayMinutes,180,Math.floor(todayMinutes/60)+'h '+todayMinutes%60+'m')+ring('7 days',weekMinutes,1260,Math.floor(weekMinutes/60)+'h '+weekMinutes%60+'m')+ring('This month',monthMinutes,5400,Math.floor(monthMinutes/60)+'h '+monthMinutes%60+'m')+'</div><div class="cm-watch-metrics"><div><span>TEST ATTEMPTS</span><strong>'+attempts.length+'</strong></div><div><span>AVERAGE SCORE</span><strong>'+(attempts.length?averageScore.toFixed(1)+'%':'--')+'</strong></div><div><span>SUBJECTS TRACKED</span><strong>'+subjects.length+'</strong></div></div></div><div class="cm-subject-performance"><div class="cm-watch-heading"><div><span class="cm-watch-kicker">SUBJECT BREAKDOWN</span><h3>Where you can improve</h3></div></div>'+(subjects.length?subjects.map(item=>'<div class="cm-subject-row"><span>'+escapeHTML(item.subject)+'</span><strong>'+item.average.toFixed(1)+'%</strong><div class="study-planner-track"><span style="width:'+Math.max(0,Math.min(100,item.average))+'%"></span></div>'+(item.average<50?'<small class="cm-weak-topic">Needs revision</small>':'')+'</div>').join(''):'<p class="dashboard-empty">Subject analysis will appear after tests are tagged with a subject.</p>')+'</div><p class="dashboard-meta">Daily goal: 3 study hours. Weekly and monthly totals are calculated from your saved study sessions.</p>';
  } catch(error){console.warn('Performance tracker unavailable:',error);root.innerHTML='<p class="dashboard-empty">Performance data is not ready. Apply the CrackMode performance SQL setup, then refresh.</p>';}
}
document.addEventListener('submit',async event=>{
  if(event.target?.id!=='studySessionForm')return;
  event.preventDefault();const form=event.target,status=$('#studySessionStatus'),data=new FormData(form);
  if(!currentSession?.user?.id){if(status)status.textContent='Please sign in again.';return;}
  const hours=Number(data.get('hours')),minutes=Number(data.get('minutes')),duration=hours*60+minutes;
  if(duration<1||duration>960){if(status)status.textContent='Enter study time between 1 minute and 16 hours.';return;}
  const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
  try{const {error}=await supabase.from('student_study_sessions').insert({student_id:currentSession.user.id,subject:String(data.get('subject')).trim(),study_date:data.get('study_date'),duration_minutes:duration});if(error)throw error;status.textContent='Study time saved.';form.reset();const dateInput=form.querySelector('[name="study_date"]');if(dateInput)dateInput.value=new Date().toLocaleDateString('en-CA');await loadPersonalPerformance(currentSession);}
  catch(error){console.error('Study session save failed:',error);status.textContent=error.message||'Could not save study time. Apply the SQL setup first.';}
  finally{if(button)button.disabled=false;}
});

async function loadCompetitionZone(session,period='daily') {
 const root=$('#competitionLeaderboard');if(!root||!session?.user?.id)return;
 root.innerHTML='<p class="dashboard-empty">Loading leaderboard...</p>';
 try{
  const {data,error}=await supabase.rpc('get_crackmode_leaderboard',{p_period:period});
  if(error)throw error;
  const rows=data||[];
  if(!rows.length){root.innerHTML='<div class="cm-leaderboard-empty"><span class="cm-empty-trophy">🏆</span><strong>No rankings yet</strong><p>No opted-in quiz scores are available for this period. Complete a practice test and keep your competition profile public to appear here.</p></div>';return;}
  const avatarMarkup=row=>row.avatar_url?'<img src="'+safeURL(row.avatar_url)+'" alt="'+escapeHTML(row.display_name||'Student')+' profile photo" loading="lazy">':'<span class="cm-topper-initial">'+escapeHTML((row.display_name||'S').trim().charAt(0).toUpperCase())+'</span>';
  const podiumOrder=[rows.find(row=>Number(row.rank)===2),rows.find(row=>Number(row.rank)===1),rows.find(row=>Number(row.rank)===3)].filter(Boolean);
  const podium=podiumOrder.length?'<section class="cm-leaderboard-podium" aria-label="Top three students">'+podiumOrder.map(row=>{const rank=Number(row.rank),medal=rank===1?'🥇':rank===2?'🥈':'🥉';return '<article class="cm-podium-card cm-podium-'+rank+'"><span class="cm-podium-medal">'+medal+'</span><span class="cm-podium-avatar">'+avatarMarkup(row)+'</span><strong class="cm-podium-name">'+escapeHTML(row.display_name||'Student')+'</strong><small class="cm-podium-state">'+escapeHTML(row.state||'')+'</small><b class="cm-podium-score">'+Number(row.average_score||0).toFixed(1)+'%</b><span class="cm-podium-rank">RANK #'+rank+'</span></article>';}).join('')+'</section>':'';
  root.innerHTML=podium+'<div class="cm-leaderboard-table"><div class="cm-leaderboard-head"><span>RANK</span><span>STUDENT</span><span>TESTS</span><span>SCORE</span></div><ol class="cm-leaderboard">'+rows.map(row=>{const rank=Number(row.rank),medal=rank===1?'🥇':rank===2?'🥈':rank===3?'🥉':'#'+rank;return '<li class="cm-rank-'+rank+'"><span class="cm-rank-medal">'+medal+'</span><span class="cm-topper"><span class="cm-topper-avatar">'+avatarMarkup(row)+'</span><strong>'+escapeHTML(row.display_name||'Student')+'</strong><small>'+escapeHTML(row.state||'')+'</small></span><span class="cm-topper-attempts">'+Number(row.attempts||0)+'</span><b class="cm-topper-score">'+Number(row.average_score||0).toFixed(1)+'%</b></li>';}).join('')+'</ol></div>';
 }catch(error){console.warn('Competition leaderboard unavailable:',error);root.innerHTML='<p class="dashboard-empty">Leaderboard setup is incomplete. Apply supabase/add_student_features.sql and refresh.</p>';}
}
document.addEventListener('submit',async event=>{
 if(event.target?.id!=='competitionProfileForm')return;
 event.preventDefault();const form=event.target,data=new FormData(form),status=$('#competitionProfileStatus');
 if(!currentSession?.user?.id)return;
 try{
  const {error}=await supabase.from('student_competition_profiles').upsert({student_id:currentSession.user.id,display_name:String(data.get('display_name')).trim(),state:String(data.get('state')),allow_public:data.get('allow_public')==='on',avatar_url:currentSession.user.user_metadata?.avatar_url||currentSession.user.user_metadata?.picture||null},{onConflict:'student_id'});
  if(error)throw error;
  if(status)status.textContent='Competition profile saved. Your public name and state are shown only if you opted in.';
  await loadCompetitionZone(currentSession,'daily');
 }catch(error){console.error('Competition profile save failed:',error);if(status)status.textContent=error.message||'Could not save competition profile. Apply the competition SQL setup first.';}
});
document.addEventListener('click',event=>{
 const button=event.target.closest('#competitionZone [data-leaderboard-period]');if(!button)return;
 document.querySelectorAll('#competitionZone [data-leaderboard-period]').forEach(item=>item.classList.toggle('is-active',item===button));
 loadCompetitionZone(currentSession,button.dataset.leaderboardPeriod);
});
async function loadStudentAchievements(session){
 const root=$('#studentAchievementBadges');if(!root||!session?.user?.id)return;
 try{const {count,error}=await supabase.from('test_attempts').select('id',{count:'exact',head:true}).eq('student_id',session.user.id);if(error)throw error;
 const badges=[{label:'First Attempt',earned:(count||0)>=1,icon:'🎯'},{label:'10 Tests',earned:(count||0)>=10,icon:'📘'},{label:'25 Tests',earned:(count||0)>=25,icon:'🏆'}];
 root.innerHTML=badges.map(badge=>'<span class="cm-achievement '+(badge.earned?'is-earned':'')+'">'+badge.icon+' '+badge.label+(badge.earned?' · Earned':' · Locked')+'</span>').join('');
 }catch(error){root.innerHTML='<p class="dashboard-empty">Achievement badges will appear after performance setup.</p>';}
}
document.addEventListener('submit',async event=>{
 if(event.target?.id!=='aiStudyAssistantForm')return;
 event.preventDefault();const input=$('#aiStudyQuestion'),reply=$('#aiStudyAssistantReply'),button=event.target.querySelector('button[type="submit"]'),question=String(input?.value||'').trim();
 if(!currentSession?.user||!question)return;if(button){button.disabled=true;button.textContent='Thinking...';}reply.textContent='Preparing an explanation...';
 try{const {data,error}=await supabase.functions.invoke('crackmode-study-assistant',{body:{question}});if(error)throw error;const answer=data?.answer||data?.message;if(!answer)throw new Error('The assistant did not return an answer.');reply.textContent=answer;}
 catch(error){console.error('AI assistant error:',error);reply.textContent='AI assistant setup is not complete yet. The secure Supabase AI function and its API key must be deployed before answers can be generated.';}
 finally{if(button){button.disabled=false;button.textContent='Ask AI assistant';}}
});
document.addEventListener('click',event=>{
 const button=event.target.closest('#aiStudyAssistant [data-ai-prompt]');if(!button)return;const input=$('#aiStudyQuestion');if(input){input.value=button.dataset.aiPrompt;input.focus();}
});

/* Open the private student dashboard only after the student clicks My Dashboard. */
function openStudentDashboard(session, view = 'home') {
  if (!session || !session.user || !dashboard) {
    showToast('Student session is not available. Please log in again.');
    return;
  }

  // The real student dashboard is rendered dynamically on index.html.
  // Keep it visible across later Supabase auth-state refresh events.
  dashboardManuallyOpened = true;
  dashboard.hidden = false;
  dashboard.style.removeProperty('display');
  showDashboard(session);
  showDashboardView(null, null, view);
  dashboard.style.display = 'block';
  if (mainElement) mainElement.style.display = 'none';

  const topbar = document.querySelector('.topbar');
  const footer = document.querySelector('.footer');
  const siteHeader = document.querySelector('.site-header');
  if (topbar) topbar.style.display = 'none';
  if (footer) footer.style.display = 'none';
  if (siteHeader) siteHeader.style.display = 'none';

  const nav = document.getElementById('mainNav');
  const toggle = document.getElementById('menuToggle');
  nav?.classList.remove('active');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Open navigation');
  if (toggle) toggle.textContent = '☰';

  window.scrollTo({ top: 0, behavior: 'auto' });
}

$('#dashboardAvatarForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const status=$('#dashboardAvatarStatus'), input=$('#dashboardAvatarInput'), file=input?.files?.[0];
  if(!currentSession?.user||!file){if(status)status.textContent='Choose a photo before saving.';return;}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){if(status)status.textContent='Choose a JPG, PNG or WebP image smaller than 2 MB.';return;}
  const button=$('#dashboardAvatarForm button[type="submit"]');if(button){button.disabled=true;button.textContent='Uploading...';}
  try{
    const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
    const path=`${currentSession.user.id}/avatar-${Date.now()}.${ext}`;
    const {error:uploadError}=await supabase.storage.from('student-avatars').upload(path,file,{contentType:file.type,cacheControl:'3600',upsert:false});
    if(uploadError)throw uploadError;
    const {data:urlData}=supabase.storage.from('student-avatars').getPublicUrl(path);
    const {data,error}=await supabase.auth.updateUser({data:{avatar_url:urlData.publicUrl}});if(error)throw error;
    currentSession={...currentSession,user:data.user};
    const img=$('#dashboardAvatarImage');if(img){img.src=urlData.publicUrl;img.hidden=false;}
    const fallback=$('#dashboardAvatarFallback');if(fallback)fallback.hidden=true;
    const navAvatar=$('#navStudentAvatar');if(navAvatar){navAvatar.src=urlData.publicUrl;navAvatar.hidden=false;navAvatar.alt=(currentSession.user.user_metadata?.full_name||currentSession.user.user_metadata?.name||'Student')+' profile photo';}
    const navFallback=$('#navStudentAvatarFallback');if(navFallback)navFallback.hidden=true;
    if(status)status.textContent='Profile photo updated successfully.';if(input)input.value='';
  }catch(error){console.error('Avatar upload error:',error);if(status)status.textContent=error.message||'Photo upload failed. Check storage setup.';}
  finally{if(button){button.disabled=false;button.textContent='Save photo';}}
});

/* Save the student's date of birth to their authenticated profile. */
$('#dashboardProfileForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const status = $('#dashboardProfileStatus');
  const dateOfBirth = $('#dashboardDobInput')?.value;
  if (!currentSession?.user) {
    if (status) status.textContent = 'Please log in again before updating your profile.';
    return;
  }
  if (!dateOfBirth || new Date(dateOfBirth + 'T00:00:00') > new Date()) {
    if (status) status.textContent = 'Enter a valid date of birth that is not in the future.';
    return;
  }
  const saveButton = $('#dashboardProfileForm button[type="submit"]');
  if (saveButton) {
    saveButton.disabled = true;
    saveButton.textContent = 'Saving...';
  }
  try {
    const { data, error } = await supabase.auth.updateUser({
      data: { date_of_birth: dateOfBirth }
    });
    if (error) throw error;
    if (data?.user && currentSession) {
      currentSession = { ...currentSession, user: data.user };
      $('#dashboardStudentDob').textContent =
        new Date(dateOfBirth + 'T00:00:00').toLocaleDateString('en-IN', { dateStyle: 'long' });
      $('#dashboardStudentAge').textContent = calculateStudentAge(dateOfBirth);
    }
    if (status) status.textContent = 'Date of birth saved successfully.';
  } catch (error) {
    console.error('Profile update error:', error);
    if (status) status.textContent = error.message || 'Could not save your date of birth.';
  } finally {
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.textContent = 'Save date of birth';
    }
  }
});

/* =======================================
   HIDE DASHBOARD
======================================= */

function hideDashboard() {
  dashboardManuallyOpened = false;
  currentSession = null;
  adminLoadedUserId = '';

  dashboard.hidden = true;
  dashboard.style.setProperty('display', 'none', 'important');
  if (mainElement) { mainElement.hidden = false; mainElement.style.display = ''; }

  // Show homepage header and footer again
  const footer = document.querySelector('.footer');
  const topbar = document.querySelector('.topbar');
  const siteHeader = document.querySelector('.site-header');

  if (footer) footer.style.display = '';
  if (topbar) topbar.style.display = '';
  if (siteHeader) siteHeader.style.display = '';

  const loginButton = $('#mainNav button.nav-login');

  if (loginButton) {
    const label = loginButton.querySelector('.nav-login-label');
    if (label) label.textContent = 'Student Login';
    else loginButton.textContent = 'Student Login';
    loginButton.setAttribute('data-open-modal', 'loginModal');
    loginButton.onclick = null;
  }
  const navAvatar = $('#navStudentAvatar');
  if (navAvatar) { navAvatar.hidden = true; navAvatar.removeAttribute('src'); }
  const navFallback = $('#navStudentAvatarFallback');
  if (navFallback) navFallback.hidden = true;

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
    if (document.body.classList.contains('dashboard-page') || document.body.classList.contains('beginner-page') || document.body.classList.contains('beginner-test-page') || document.body.classList.contains('beginner-syllabus-page')) { window.location.href = './index.html'; return; }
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

  $('#refreshAdminAssessmentResults')?.addEventListener('click', () => {
    loadAdminAssessmentResults();
  });

  $('#refreshCourseEnquiries')?.addEventListener('click', () => {
    loadAdminCourseEnquiries();
  });

  $('#refreshExamRequests')?.addEventListener('click', () => {
    loadAdminExamRequests();
  });

  $('#refreshContactEnquiries')?.addEventListener('click', () => {
    loadAdminContactEnquiries();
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

      const authNavButton = document.querySelector('#mainNav button.nav-login');
      if (authNavButton) {
        const label = authNavButton.querySelector('.nav-login-label');
        if (label) label.textContent = session?.user ? 'My Dashboard' : 'Student Login';
        else authNavButton.textContent = session?.user ? 'My Dashboard' : 'Student Login';
      }

      if (session) {
        const oauthCallback = sessionStorage.getItem('crackmode_open_dashboard_after_oauth') === '1' ||
          new URLSearchParams(window.location.search).has('code') ||
          /(?:^|[&#])access_token=/.test(window.location.hash);
        if (event === 'SIGNED_IN' && oauthCallback) {
          sessionStorage.removeItem('crackmode_open_dashboard_after_oauth');
          openStudentDashboard(session);
        } else {
          showDashboard(session);
        }
        refreshJobAdmin(session);
      } else if (event === 'SIGNED_OUT') {
        // Only an explicit sign-out should clear an already-open dashboard.
        // INITIAL_SESSION can arrive without a session during OAuth/session
        // restoration; hiding the dashboard for that event causes a login bounce.
        hideDashboard();
        refreshJobAdmin(null);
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
      // Supabase may finish OAuth URL processing before the auth-state listener
      // is attached. Consume the intent here as a second, reliable callback path.
      const shouldOpenDashboard = sessionStorage.getItem('crackmode_open_dashboard_after_oauth') === '1';
      if (shouldOpenDashboard) {
        sessionStorage.removeItem('crackmode_open_dashboard_after_oauth');
        openStudentDashboard(data.session);
      } else {
        showDashboard(data.session);
      }
    } else {
      hideDashboard();
      if (!document.body.classList.contains("dashboard-page") && !document.body.classList.contains("beginner-page") && !document.body.classList.contains("beginner-test-page") && !document.body.classList.contains("beginner-syllabus-page")) await loadDashboardLevels(null);
      // Do not clear the pending OAuth marker here. getSession() can run
      // before Supabase finishes processing the OAuth URL. The SIGNED_IN
      // listener above will consume the marker when the session is ready.
      if (document.body.classList.contains('dashboard-page') || document.body.classList.contains('beginner-page') || document.body.classList.contains('beginner-test-page') || document.body.classList.contains('beginner-syllabus-page')) window.location.href = './index.html';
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
    const upcomingGrid = $('#upcomingJobsGrid');
    if (!jobGrid && !upcomingGrid) return;
    if (jobGrid) jobGrid.innerHTML = '<p>Loading government jobs...</p>';
    if (upcomingGrid) upcomingGrid.innerHTML = '<p>Loading upcoming jobs...</p>';
    try {
      const { data, error } = await supabase.from('crackmode_jobs').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      const records = data || [];
      const statusOf = job => String(getValue(job, ['status','Status'], 'published')).trim().toLowerCase();
      const isApplicationClosed = job => {
        const rawDate = getValue(job, ['last_date','LastDate','lastDate','application_deadline','deadline'], '');
        if (!rawDate) return false;
        const deadline = new Date(rawDate);
        if (Number.isNaN(deadline.getTime())) return false;
        deadline.setHours(23, 59, 59, 999);
        return deadline.getTime() < Date.now();
      };
      const published = records.filter(job => statusOf(job) === 'published' && !isApplicationClosed(job));
      const upcoming = records.filter(job => ['upcoming','coming soon','coming_soon'].includes(statusOf(job)) && !isApplicationClosed(job));
      const renderCard = job => {
        const title = getValue(job, ['title','Title','job_title','JobTitle','jobTitle','Job Title','job_name','name'], 'Government Job');
        const organization = getValue(job, ['organization','Organization','department','Department','company','Company'], '');
        const location = getValue(job, ['location','Location','state','State'], '');
        const qualification = getValue(job, ['qualification','Qualification','education','Education'], '');
        const lastDate = getValue(job, ['last_date','LastDate','lastDate','application_deadline','deadline'], '');
        const description = getValue(job, ['description'], '');
        const ageLimit = getValue(job, ['age_limit'], '');
        const vacancies = getValue(job, ['vacancies'], '');
        const salary = getValue(job, ['salary'], '');
        const feeGeneral = getValue(job, ['fee_general'], '');
        const feeObc = getValue(job, ['fee_obc'], '');
        const feeScSt = getValue(job, ['fee_sc_st'], '');
        const feeEws = getValue(job, ['fee_ews'], '');
        const feePwd = getValue(job, ['fee_pwd'], '');
        const notification = getValue(job, ['notification_url'], '');
        const steps = getValue(job, ['application_steps'], '');
        const link = getValue(job, ['application_url'], '');
        const category = getValue(job, ['category'], '');
        const fees = [['General',feeGeneral],['OBC',feeObc],['SC/ST',feeScSt],['EWS',feeEws],['PwD',feePwd]].filter(item => item[1] !== '');
        const feeMarkup = fees.length ? '<p><strong>Application fee:</strong> ' + fees.map(item => escapeHTML(item[0] + ': ' + item[1])).join(' | ') + '</p>' : '';
        const stepMarkup = steps ? '<details class="job-application-steps"><summary>How to apply</summary><p>' + escapeHTML(steps).replace(/\\n/g, '<br>') + '</p></details>' : '';
        const notificationMarkup = notification ? '<p><a class="small-link" href="' + safeURL(notification) + '" target="_blank" rel="noopener noreferrer">Official notification ↗</a></p>' : '';
        const apply = link && statusOf(job) === 'published' ? '<a class="btn btn-primary" href="' + safeURL(link) + '" target="_blank" rel="noopener noreferrer">Apply on official website ↗</a>' : '';
        const adminActions = window.crackmodeIsJobAdmin ? '<div class="job-admin-actions"><button type="button" class="btn btn-outline" data-edit-job="' + escapeHTML(job.id) + '">Edit</button><button type="button" class="btn btn-outline" data-delete-job="' + escapeHTML(job.id) + '">Delete</button></div>' : '';
        return '<article class="job-card" data-category="' + escapeHTML(category) + '"><div class="job-card-content"><h3>' + escapeHTML(title) + '</h3>' + (organization ? '<p><strong>Organization:</strong> ' + escapeHTML(organization) + '</p>' : '') + (location ? '<p><strong>Location:</strong> ' + escapeHTML(location) + '</p>' : '') + (qualification ? '<p><strong>Qualification:</strong> ' + escapeHTML(qualification) + '</p>' : '') + (ageLimit ? '<p><strong>Age limit:</strong> ' + escapeHTML(ageLimit) + '</p>' : '') + (vacancies ? '<p><strong>Vacancies:</strong> ' + escapeHTML(vacancies) + '</p>' : '') + (salary ? '<p><strong>Salary:</strong> ' + escapeHTML(salary) + '</p>' : '') + (lastDate ? '<p><strong>Last Date:</strong> ' + escapeHTML(lastDate) + '</p>' : '') + feeMarkup + (description ? '<p>' + escapeHTML(description) + '</p>' : '') + notificationMarkup + stepMarkup + apply + adminActions + '</div></article>';
      };
      if (jobGrid) jobGrid.innerHTML = published.length ? published.map(renderCard).join('') : '<div class="job-empty-state"><strong>No published jobs are available right now.</strong><p>Please check again later.</p></div>';
      if (upcomingGrid) upcomingGrid.innerHTML = upcoming.length ? upcoming.map(renderCard).join('') : '<div class="job-empty-state"><strong>No upcoming jobs have been announced yet.</strong><p>Upcoming notifications will appear here after the admin adds a Jobs row with status set to upcoming.</p></div>';
    } catch (error) {
      console.error('Job loading error:', error);
      const message = escapeHTML(error?.message || 'Check the Jobs table permissions in Supabase.');
      if (jobGrid) jobGrid.innerHTML = '<div class="job-empty-state"><strong>Unable to load published jobs.</strong><p>' + message + '</p><button type="button" class="btn btn-outline" id="retryJobs">Try again</button></div>';
      if (upcomingGrid) upcomingGrid.innerHTML = '<div class="job-empty-state"><strong>Unable to load upcoming jobs.</strong><p>' + message + '</p></div>';
      $('#retryJobs', jobGrid)?.addEventListener('click', loadJobs);
    }
  }
  /* =======================================
     COURSE ENQUIRY FORM
  ======================================= */

  const enrollForm = $('#enrollForm');

  if (enrollForm) {
    enrollForm.addEventListener('submit', async event => {
      event.preventDefault();
      const name = $('#enrollForm [name="name"]')?.value.trim();
      const contact = $('#enrollForm [name="contact"]')?.value.trim();
      const course = $('#enrollForm [name="course"]')?.value.trim();
      const button = enrollForm.querySelector('button[type="submit"]');
      const hint = enrollModal?.querySelector('.form-hint');

      if (!name || !contact || !course) {
        if (hint) hint.textContent = 'Please enter your name and phone number or email.';
        return;
      }

      if (button) { button.disabled = true; button.textContent = 'Sending enquiry...'; }
      if (hint) hint.textContent = 'Submitting your enquiry securely...';
      try {
        const { data: savedRequest, error } = await supabase.from('course_enquiries')
          .insert({ name, contact, course, student_id: currentSession?.user?.id || null })
          .select('id').single();
        if (error) throw error;
        const notification = await supabase.functions.invoke('notify-admin-request', {
          body: { request_type: 'course_enquiry', request_id: savedRequest.id }
        });
        if (notification.error) console.error('Course enquiry email notification failed:', notification.error);
        enrollForm.reset();
        if (hint) hint.textContent = 'Your enquiry has been sent. The CrackMode team can follow up using the contact details you provided.';
        showToast('Course enquiry submitted successfully.');
        setTimeout(() => closeModal(enrollModal), 1400);
      } catch (error) {
        console.error('Course enquiry submission error:', error);
        if (hint) hint.textContent = error.message || 'Could not send your enquiry. Please try again.';
      } finally {
        if (button) { button.disabled = false; button.textContent = 'Submit enquiry'; }
      }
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
    contactForm.addEventListener('submit', async event => {
      event.preventDefault();
      const values = new FormData(contactForm);
      const request = {
        name: String(values.get('name') || '').trim(),
        contact: String(values.get('contact') || '').trim(),
        topic: String(values.get('topic') || '').trim(),
        message: String(values.get('message') || '').trim() || null,
        student_id: currentSession?.user?.id || null
      };
      const button = contactForm.querySelector('button[type="submit"]');
      const status = contactForm.querySelector('.form-hint');
      if (!request.name || !request.contact) {
        if (status) status.textContent = 'Please enter your name and contact details.';
        return;
      }
      if (button) { button.disabled = true; button.textContent = 'Sending enquiry...'; }
      if (status) status.textContent = 'Submitting your enquiry securely...';
      try {
        const { data: savedRequest, error } = await supabase.from('contact_enquiries')
          .insert(request).select('id').single();
        if (error) throw error;
        const notification = await supabase.functions.invoke('notify-admin-request', {
          body: { request_type: 'contact_enquiry', request_id: savedRequest.id }
        });
        if (notification.error) console.error('Contact enquiry email notification failed:', notification.error);
        contactForm.reset();
        if (status) status.textContent = 'Your enquiry has been received. Our team will contact you.';
        showToast('Enquiry submitted successfully.');
      } catch (error) {
        console.error('Contact enquiry submission error:', error);
        if (status) status.textContent = error?.message || 'Unable to submit your enquiry. Please try again.';
      } finally {
        if (button) { button.disabled = false; button.innerHTML = 'Prepare enquiry <span>→</span>'; }
      }
    });
  }

  /* =======================================
     FOOTER YEAR
  ======================================= */

  const yearElement = $('#year');

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }

  async function loadBeginnerProgress(session) {
    const list = $('#beginnerStageList'), summary = $('#beginnerProgressSummary'); if (!list) return;
    list.innerHTML = '<p class="dashboard-empty">Loading stages...</p>';
    try {
      const { data, error } = await supabase.from('beginner_stage_progress').select('current_stage,highest_unlocked,passed_stages,completed').eq('student_id', session.user.id).maybeSingle(); if (error) throw error;
      const current = Number(data?.current_stage || 1), passed = Array.isArray(data?.passed_stages) ? data.passed_stages : [];
      if (summary) summary.textContent = data?.completed ? 'All 10 stages completed. Excellent work!' : 'Current stage: ' + current + ' of 10 · Perfect score required: 25/25';
      list.innerHTML = Array.from({length:10}, (_,i) => { const stage=i+1, done=passed.includes(stage), active=!data?.completed && stage===current, locked=!done&&!active; return '<article class="beginner-stage-card '+(done?'is-passed':active?'is-current':'is-locked')+'"><span class="beginner-stage-icon">'+(done?'🏆':locked?'🔒':'🌱')+'</span><div><small>BEGINNER STAGE '+String(stage).padStart(2,'0')+'</small><h3>Stage '+stage+'</h3><p>'+(done?'Passed':active?'Available now':'Locked until previous stage is passed')+'</p></div>'+(active?'<button class="btn btn-primary beginner-stage-open" data-stage="'+stage+'">Start test →</button>':'')+'</article>'; }).join('');
      list.querySelectorAll('.beginner-stage-open').forEach(button => button.addEventListener('click', () => { window.location.href='./beginner-test.html?stage='+button.dataset.stage; }));
      if (data?.completed) list.insertAdjacentHTML('beforeend','<p class="beginner-complete-note">🎉 You completed all 10 Level Up stages with perfect scores.</p>');
    } catch (error) { console.error('Beginner progress error:',error); list.innerHTML='<p class="dashboard-empty">Could not load Beginner progress. Apply supabase/beginner_10_stage_system.sql in Supabase, then refresh. '+escapeHTML(error.message||'')+'</p>'; }
  }

  async function loadBeginnerTestPage(session) {
    const mount=$('#beginnerTestMount'), stage=Math.max(1,Math.min(10,Number(new URLSearchParams(window.location.search).get('stage'))||1)); if(!mount)return;
    mount.innerHTML='<p>Loading 50 questions...</p>';
    const {data,error}=await supabase.rpc('get_beginner_stage',{p_stage:stage});
    if(error){mount.innerHTML='<p class="dashboard-empty">'+escapeHTML(error.message||'Could not open this stage.')+'</p><a class="btn btn-primary" href="./beginner.html">Return to Level Up</a>';return;}
    if(!data?.session_id||!Array.isArray(data.questions)||data.questions.length!==50){mount.innerHTML='<p class="dashboard-empty">This stage is not ready. It must contain 50 questions.</p>';return;}
    const subjects=['English','Reasoning','Arithmetic','Numerical Ability','General Knowledge'];
    mount.innerHTML='<div class="beginner-test-summary"><strong>Stage '+stage+'</strong><span>50 questions</span><span>25 total marks</span><span>Pass: 25/25</span></div><section class="beginner-exam-progress" aria-label="Assessment progress"><div class="beginner-exam-progress-top"><strong>Answer progress</strong><span id="beginnerAnsweredCount" aria-live="polite">0 of 50 answered</span></div><div class="beginner-exam-progress-track"><span id="beginnerAnsweredBar"></span></div><div class="beginner-question-palette" aria-label="Jump to a question">'+Array.from({length:50},(_,i)=>'<button type="button" class="beginner-palette-item" data-question-number="'+(i+1)+'" aria-label="Go to question '+(i+1)+'">'+(i+1)+'</button>').join('')+'</div><p class="beginner-palette-help">Select a number to jump to that question. Answered questions are highlighted.</p></section><form id="beginnerStageForm">'+subjects.map(subject=>'<section class="beginner-subject-section"><h2>'+escapeHTML(subject)+' <small>10 questions</small></h2>'+data.questions.filter(q=>q.subject===subject).map(q=>'<fieldset class="dashboard-question" id="beginner-question-'+escapeHTML(q.id)+'"><legend>'+q.position+'. '+escapeHTML(q.prompt)+'</legend>'+q.options.map((option,index)=>'<label class="dashboard-answer"><input type="radio" name="question_'+q.id+'" value="'+index+'" required><span>'+escapeHTML(option)+'</span></label>').join('')+'</fieldset>').join('')+'</section>').join('')+'<button class="btn btn-primary beginner-submit" type="submit">Submit Stage '+stage+'</button><p class="beginner-submit-status" role="status"></p></form>';
    const form=$('#beginnerStageForm',mount);
    const answeredCount=$('#beginnerAnsweredCount',mount),answeredBar=$('#beginnerAnsweredBar',mount);
    const paletteButtons=$('.beginner-palette-item',mount);
    const updateExamProgress=()=>{
      const answered=data.questions.filter(q=>form?.querySelector('input[name="question_'+CSS.escape(q.id)+'"]:checked')).length;
      if(answeredCount)answeredCount.textContent=answered+' of 50 answered';
      if(answeredBar)answeredBar.style.width=(answered/50*100)+'%';
      paletteButtons.forEach(button=>{
        const question=data.questions.find(q=>Number(q.position)===Number(button.dataset.questionNumber));
        const selected=question&&form?.querySelector('input[name="question_'+CSS.escape(question.id)+'"]:checked');
        button.classList.toggle('is-answered',Boolean(selected));
        button.setAttribute('aria-pressed',selected?'true':'false');
      });
    };
    form?.addEventListener('change',updateExamProgress);
    paletteButtons.forEach(button=>button.addEventListener('click',()=>{
      const question=data.questions.find(q=>Number(q.position)===Number(button.dataset.questionNumber));
      const target=question&&$('#beginner-question-'+CSS.escape(String(question.id)),mount);
      target?.scrollIntoView({behavior:'smooth',block:'center'});
    }));
    updateExamProgress();
    form?.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=form.querySelector('.beginner-submit');
      const status=form.querySelector('.beginner-submit-status');
      const answers=data.questions.map(q=>{
        const selected=form.querySelector('input[name="question_'+CSS.escape(q.id)+'"]:checked');
        return {question_id:q.id,selected_option:selected?Number(selected.value):null};
      });
      const unanswered=answers.filter(answer=>answer.selected_option===null);
      if(unanswered.length){
        status.textContent=unanswered.length+' question'+(unanswered.length===1?' is':'s are')+' still unanswered. Please complete every question before submitting.';
        const firstMissing=data.questions.find(q=>answers.find(answer=>answer.question_id===q.id)?.selected_option===null);
        const firstMissingField=firstMissing&&$('#beginner-question-'+CSS.escape(String(firstMissing.id)),mount);
        firstMissingField?.scrollIntoView({behavior:'smooth',block:'center'});
        firstMissingField?.querySelector('input')?.focus({preventScroll:true});
        return;
      }
      if(!window.confirm('Submit Stage '+stage+' now? You have answered all 50 questions. Your answers will be checked securely.'))return;
      button.disabled=true;
      button.textContent='Checking your answers...';
      status.textContent='Your score is being checked securely. Please keep this page open.';
      try{
        const result=await supabase.rpc('submit_beginner_stage',{p_session_id:data.session_id,p_answers:answers});
        if(result.error)throw result.error;
        const score=result.data;
        if(!score||typeof score!=='object'||!Number.isFinite(Number(score.score))||!Number.isFinite(Number(score.correct_count))){
          throw new Error('The server returned an invalid result. Please contact support before retrying.');
        }
        const passed=Boolean(score.passed);
        const resultTitle=passed?'🏆 Perfect score!':'Keep practising';
        const resultMessage=passed
          ?(score.completed?'You have completed all 10 Level Up stages!':'Stage '+Number(score.next_stage)+' is now unlocked.')
          :'You did not score 25/25. Your Beginner journey has been reset to Stage 1.';
        mount.innerHTML='<div class="beginner-result"><p class="dashboard-eyebrow">STAGE '+stage+' RESULT</p><h2>'+resultTitle+'</h2><p class="beginner-result-score">'+Number(score.score).toFixed(1)+' / 25 marks</p><p>'+Number(score.correct_count)+' correct out of 50 · '+(passed?'Passed':'Not passed')+'</p><p>'+escapeHTML(resultMessage)+'</p><a class="btn btn-primary" href="./beginner.html">'+(passed?'Continue to stages':'Return to Stage 1')+'</a></div>';
      }catch(error){
        console.error('Beginner stage submission failed:',error);
        status.textContent=error?.message||'Submission failed. Check your connection and try again.';
        button.disabled=false;
        button.textContent='Try submitting again';
      }
    });
  }


  /* EXAM APPLICATION ASSISTANCE */
  const examApplicationForm = $('#examApplicationForm');
  const applicationFormStatus = $('#applicationFormStatus');
  if (examApplicationForm) {
    examApplicationForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!currentSession?.user?.id) {
        if (applicationFormStatus) applicationFormStatus.textContent = 'Please sign in before sending an application assistance request.';
        $('#mainNav .nav-login')?.click();
        return;
      }
      const values = new FormData(examApplicationForm);
      const request = {
        student_id: currentSession.user.id,
        full_name: String(values.get('full_name') || '').trim(),
        phone: String(values.get('phone') || '').trim(),
        email: String(values.get('email') || '').trim() || null,
        exam_name: String(values.get('exam_name') || '').trim(),
        category: String(values.get('category') || '').trim(),
        help_type: String(values.get('help_type') || '').trim(),
        notes: String(values.get('notes') || '').trim() || null
      };
      const button = examApplicationForm.querySelector('button[type="submit"]');
      if (button) { button.disabled = true; button.textContent = 'Sending request...'; }
      if (applicationFormStatus) applicationFormStatus.textContent = 'Submitting securely...';
      try {
        const { data: savedRequest, error } = await supabase.from('exam_application_requests')
          .insert(request).select('id').single();
        if (error) throw error;
        const notification = await supabase.functions.invoke('notify-admin-request', {
          body: { request_type: 'exam_application', request_id: savedRequest.id }
        });
        if (notification.error) console.error('Exam application email notification failed:', notification.error);
        examApplicationForm.reset();
        if (applicationFormStatus) applicationFormStatus.textContent = 'Your request has been received and saved to your account.';
        showToast('Application assistance request submitted.');
      } catch (error) {
        console.error('Exam application request error:', error);
        if (applicationFormStatus) applicationFormStatus.textContent =
          error?.code === '42P01' || String(error?.message || '').toLowerCase().includes('schema cache')
            ? 'The application request database is not set up yet. The site administrator must run the latest Supabase schema.'
            : (error?.message || 'Unable to submit your request. Please try again.');
      } finally {
        if (button) { button.disabled = false; button.textContent = 'Send application request ↗'; }
      }
    });
  }

  /* =======================================
     JOB ADMIN: UI VISIBILITY IS SUPPLEMENTARY.
     Supabase RLS is the actual security boundary.
  ======================================= */

  async function refreshJobAdmin(session) {
    const panel = $('#jobAdminPanel');
    window.crackmodeIsJobAdmin = false;
    if (panel) panel.hidden = true;
    if (!session?.user || String(session.user.email || '').toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      await loadJobs();
      return;
    }
    try {
      const { data, error } = await supabase.from('admin_users')
        .select('user_id').eq('user_id', session.user.id).maybeSingle();
      if (error) throw error;
      window.crackmodeIsJobAdmin = Boolean(data);
      if (panel) panel.hidden = !data;
    } catch (error) {
      console.error('Job admin permission check failed:', error);
      window.crackmodeIsJobAdmin = false;
      if (panel) panel.hidden = true;
    }
    await loadJobs();
    if (window.crackmodeIsJobAdmin) {
      await loadAdminJobList();
      await loadPendingJobApprovals();
    }
  }

  function setJobFormStatus(message) {
    const status = $('#jobAdminStatus');
    if (status) status.textContent = message;
  }

  function resetJobForm() {
    const form = $('#jobAdminForm');
    form?.reset();
    if ($('#jobEditId')) $('#jobEditId').value = '';
    const submit = $('#jobAdminSubmit');
    if (submit) submit.textContent = 'Save job';
    setJobFormStatus('');
  }

  async function loadAdminJobList() {
    const list = $('#jobAdminList');
    if (!list || !window.crackmodeIsJobAdmin) return;
    const { data, error } = await supabase.from('crackmode_jobs')
      .select('id,title,status,last_date').order('created_at', { ascending: false });
    if (error) { list.textContent = 'Unable to load admin job list: ' + error.message; return; }
    list.innerHTML = (data || []).map(job =>
      '<div class="job-admin-list-row"><span><strong>' + escapeHTML(job.title) + '</strong><small>' + escapeHTML(job.status) + (job.last_date ? ' · Last date: ' + escapeHTML(job.last_date) : '') + '</small></span><button type="button" class="btn btn-outline" data-edit-job="' + escapeHTML(job.id) + '">Edit</button></div>'
    ).join('') || '<p>No jobs added yet.</p>';
  }

  async function loadPendingJobApprovals() {
    const list = $('#jobPendingList');
    const count = $('#jobPendingCount');
    if (!list || !window.crackmodeIsJobAdmin) return;
    const { data, error } = await supabase.from('crackmode_jobs')
      .select('id,title,organization,category,notification_url,source_name,discovered_at,source_url,qualification,age_limit,vacancies,salary,application_start_date,last_date,fee_general,fee_obc,fee_sc_st,fee_ews,fee_pwd')
      .eq('status', 'draft').not('source_url', 'is', null)
      .order('discovered_at', { ascending: false });
    if (error) {
      list.textContent = 'Unable to load pending discoveries: ' + error.message;
      if (count) count.textContent = 'Unavailable';
      return;
    }
    const pending = data || [];
    if (count) count.textContent = pending.length + ' pending';
    list.innerHTML = pending.map(job => {
      const source = job.notification_url || job.source_url || '';
      const sourceLink = source && /^https?:\/\//i.test(source)
        ? '<a class="job-source-link" href="' + escapeHTML(source) + '" target="_blank" rel="noopener noreferrer">Open official source ↗</a>' : '';
      const discovered = job.discovered_at ? new Date(job.discovered_at).toLocaleString('en-IN') : 'Date unavailable';
      const fields = [
        ['Qualification', job.qualification], ['Age limit', job.age_limit],
        ['Vacancies', job.vacancies], ['Salary', job.salary],
        ['Application start', job.application_start_date], ['Last date', job.last_date],
        ['General fee', job.fee_general], ['OBC fee', job.fee_obc],
        ['SC/ST fee', job.fee_sc_st], ['EWS fee', job.fee_ews], ['PwD fee', job.fee_pwd]
      ];
      const completed = fields.filter(item => item[1]).length;
      const details = fields.map(item => '<span><b>' + escapeHTML(item[0]) + ':</b> ' + escapeHTML(item[1] || 'Needs verification') + '</span>').join(' · ');
      return '<div class="job-admin-list-row job-pending-row"><div class="job-pending-info"><strong>' + escapeHTML(job.title) + '</strong><small>' + escapeHTML(job.organization || job.source_name || 'Official source') + ' · ' + escapeHTML(job.category || 'Government') + ' · Found: ' + escapeHTML(discovered) + ' · ' + completed + '/' + fields.length + ' details extracted</small><p class="job-pending-extracted">' + details + '</p>' + sourceLink + '</div><div class="job-pending-actions"><button type="button" class="btn btn-outline" data-edit-job="' + escapeHTML(job.id) + '">Review / edit</button><button type="button" class="btn btn-primary" data-approve-job="' + escapeHTML(job.id) + '">Approve & publish</button><button type="button" class="btn btn-outline" data-reject-job="' + escapeHTML(job.id) + '">Reject</button></div></div>';
    }).join('') || '<p>No automatic discoveries are waiting for approval.</p>';
  }

  const jobAdminForm = $('#jobAdminForm');
  jobAdminForm?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!window.crackmodeIsJobAdmin) { setJobFormStatus('Admin permission is required.'); return; }
    const formData = new FormData(jobAdminForm);
    const value = name => String(formData.get(name) || '').trim();
    const record = {
      title: value('title'), organization: value('organization'), location: value('location'),
      category: value('category'), qualification: value('qualification'), age_limit: value('age_limit'),
      vacancies: value('vacancies'), salary: value('salary'), application_start_date: value('application_start_date') || null,
      last_date: value('last_date') || null, fee_general: value('fee_general'), fee_obc: value('fee_obc'),
      fee_sc_st: value('fee_sc_st'), fee_ews: value('fee_ews'), fee_pwd: value('fee_pwd'),
      description: value('description'), application_steps: value('application_steps'),
      notification_url: value('notification_url'), application_url: value('application_url'),
      status: value('status')
    };
    if (!record.title) { setJobFormStatus('Enter a job title.'); return; }
    for (const key of ['application_url','notification_url']) {
      if (record[key] && !/^https?:\/\//i.test(record[key])) { setJobFormStatus('Links must start with http:// or https://'); return; }
    }
    const editId = value('id');
    const submit = $('#jobAdminSubmit');
    if (submit) submit.disabled = true;
    setJobFormStatus('Saving job...');
    try {
      const request = editId
        ? supabase.from('crackmode_jobs').update(record).eq('id', editId)
        : supabase.from('crackmode_jobs').insert(record);
      const { error } = await request;
      if (error) throw error;
      resetJobForm();
      setJobFormStatus('Job saved successfully.');
      await loadAdminJobList();
      await loadPendingJobApprovals();
      await loadJobs();
    } catch (error) {
      console.error('Save job error:', error);
      setJobFormStatus(error.message || 'Could not save job. Check the Supabase setup.');
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  $('#jobAdminReset')?.addEventListener('click', resetJobForm);
  async function handleJobAdminAction(event) {
    const approveButton = event.target.closest('[data-approve-job]');
    const rejectButton = event.target.closest('[data-reject-job]');
    const editButton = event.target.closest('[data-edit-job]');
    const deleteButton = event.target.closest('[data-delete-job]');
    const id = approveButton?.dataset.approveJob || rejectButton?.dataset.rejectJob || editButton?.dataset.editJob || deleteButton?.dataset.deleteJob;
    if (!id || !window.crackmodeIsJobAdmin) return;
    if (approveButton) {
      const { data: approvalJob, error: approvalReadError } = await supabase.from('crackmode_jobs').select('title,qualification,age_limit,vacancies,last_date,notification_url').eq('id', id).single();
      if (approvalReadError) { setJobFormStatus(approvalReadError.message); return; }
      const missing = ['qualification','age_limit','vacancies','last_date'].filter(key => !approvalJob?.[key]);
      const warning = missing.length ? '\\n\\nStill blank: ' + missing.join(', ') + '. Please review the official notification and edit these fields before publishing.' : '';
      if (!confirm('Publish this job on the public CrackMode website? All extracted details must be checked against the official notification.' + warning)) return;
      const { error } = await supabase.from('crackmode_jobs').update({ status: 'published' }).eq('id', id).eq('status', 'draft');
      if (error) { setJobFormStatus(error.message); return; }
      setJobFormStatus('Job approved and published.');
      await loadPendingJobApprovals(); await loadAdminJobList(); await loadJobs();
      return;
    }
    if (rejectButton) {
      if (!confirm('Reject and remove this automatically collected item?')) return;
      const { error } = await supabase.from('crackmode_jobs').delete().eq('id', id).eq('status', 'draft');
      if (error) { setJobFormStatus(error.message); return; }
      setJobFormStatus('Discovery rejected.');
      await loadPendingJobApprovals(); await loadAdminJobList();
      return;
    }
    if (deleteButton) {
      if (!confirm('Delete this job notification?')) return;
      const { error } = await supabase.from('crackmode_jobs').delete().eq('id', id);
      if (error) { setJobFormStatus(error.message); return; }
      await loadAdminJobList(); await loadJobs(); return;
    }
    const { data, error } = await supabase.from('crackmode_jobs').select('*').eq('id', id).single();
    if (error) { setJobFormStatus(error.message); return; }
    const form = $('#jobAdminForm');
    Object.entries(data || {}).forEach(([key, value]) => {
      const field = form?.elements.namedItem(key);
      if (field && value !== null) field.value = value;
    });
    if ($('#jobEditId')) $('#jobEditId').value = id;
    if ($('#jobAdminSubmit')) $('#jobAdminSubmit').textContent = 'Update job';
    form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  ['#jobAdminList','#jobPendingList','#jobGrid','#upcomingJobsGrid'].forEach(selector => {
    $(selector)?.addEventListener('click', handleJobAdminAction);
  });

  /* =======================================
     INITIALIZE JOBS
  ======================================= */

  // Load job/admin data, then read the session again. The first session read can
  // become stale if a student signs in while refreshJobAdmin is still running.
  const { data: initialAuth } = await supabase.auth.getSession();
  currentSession = initialAuth?.session || null;
  await refreshJobAdmin(currentSession);

  // Re-check Supabase after the async work so an older signed-out result cannot
  // re-apply the auth gate over a successful login.
  const { data: latestAuth, error: latestAuthError } = await supabase.auth.getSession();
  if (latestAuthError) console.error('Final session check failed:', latestAuthError);
  currentSession = latestAuth?.session || currentSession || null;

  // Public homepage behaviour: authentication is optional for browsing.
  // Supabase keeps a valid session between visits, but restoring it must never
  // force-open the private dashboard or block the public homepage.
  document.body.classList.remove('crackmode-auth-required', 'crackmode-auth-checking');
  if (authWelcomeScreen) authWelcomeScreen.hidden = true;
  if (loginModal) loginModal.dataset.loginRequired = 'false';

  const authNavButton = document.querySelector('#mainNav button.nav-login');
  if (authNavButton) {
    const label = authNavButton.querySelector('.nav-login-label');
    if (label) label.textContent = currentSession?.user ? 'My Dashboard' : 'Student Login';
    else authNavButton.textContent = currentSession?.user ? 'My Dashboard' : 'Student Login';
  }

  if (currentSession?.user) {
    const oauthDashboardPending = sessionStorage.getItem('crackmode_open_dashboard_after_oauth') === '1';
    if (oauthDashboardPending) {
      sessionStorage.removeItem('crackmode_open_dashboard_after_oauth');
      openStudentDashboard(currentSession);
    } else {
      showDashboard(currentSession);
    }
  } else {
    hideDashboard();
  }

});
