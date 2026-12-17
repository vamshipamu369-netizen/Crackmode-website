
import { supabase } from './supabase-config.js';

// =====================================
// CRACKMODE WEBSITE CONFIGURATION
// =====================================

const SITE_URL =
  'https://vamshipamu369-netizen.github.io/Crackmode-website/';

document.addEventListener('DOMContentLoaded', () => {
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');

  const loginModal = document.getElementById('loginModal');
  const enrollModal = document.getElementById('enrollModal');

  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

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

  // =====================================
  // TOAST MESSAGE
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
  // LOGIN / REGISTRATION FORM SWITCH
  // =====================================

  function displayLogin() {
    if (!loginForm || !registerForm) return;

    loginForm.style.display = 'grid';
    registerForm.style.display = 'none';

    if (showRegister) {
      showRegister.style.display = 'inline-block';
    }

    if (showLogin) {
      showLogin.style.display = 'none';
    }

    if (authDescription) {
      authDescription.textContent =
        'Login to your CrackMode student account.';
    }

    if (authSwitchText) {
      authSwitchText.textContent = 'New to CrackMode?';
    }

    const title = document.getElementById('loginTitle');

    if (title) {
      title.textContent = 'Student login';
    }

    showAuthMessage('');

    if (pendingVerificationEmail) {
      showResendButton();
    } else {
      hideResendButton();
    }
  }

  function displayRegistration() {
    if (!loginForm || !registerForm) return;

    loginForm.style.display = 'none';
    registerForm.style.display = 'grid';

    if (showRegister) {
      showRegister.style.display = 'none';
    }

    if (showLogin) {
      showLogin.style.display = 'inline-block';
    }

    if (authDescription) {
      authDescription.textContent =
        'Create your free CrackMode student account.';
    }

    if (authSwitchText) {
      authSwitchText.textContent = 'Already registered?';
    }

    const title = document.getElementById('loginTitle');

    if (title) {
      title.textContent = 'Create student account';
    }

    showAuthMessage('');
    hideResendButton();
  }

  if (showRegister) {
    showRegister.addEventListener('click', displayRegistration);
  }

  if (showLogin) {
    showLogin.addEventListener('click', displayLogin);
  }

  // =====================================
  // STUDENT REGISTRATION
  // =====================================

  if (registerForm) {
    registerForm.addEventListener('submit', async event => {
      event.preventDefault();

      const name = registerForm.elements.name.value.trim();
      const email = registerForm.elements.email.value.trim();
      const password = registerForm.elements.password.value;
      const confirmPassword =
        registerForm.elements.confirmPassword.value;

      if (name.length < 2) {
        showAuthMessage('Please enter your full name.');
        return;
      }

      if (password.length < 8) {
        showAuthMessage(
          'Password must contain at least 8 characters.'
        );
        return;
      }

      if (password !== confirmPassword) {
        showAuthMessage('Passwords do not match.');
        return;
      }

      const submitButton =
        document.getElementById('registerSubmit');

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Creating account...';
      }

      showAuthMessage('');
      hideResendButton();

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

        registerForm.reset();

        if (data.session) {
          pendingVerificationEmail = '';
          hideResendButton();

          closeModal(loginModal);

          showToast(
            'Registration successful. Welcome to CrackMode!'
          );
        } else {
          pendingVerificationEmail = email;

          showResendButton();

          showAuthMessage(
            'Registration received. Please check your email and click the verification link before logging in. You can resend the email if needed.'
          );
        }
      } catch (error) {
        console.error('Registration error:', error);

        showAuthMessage(
          error.message || 'Registration failed. Please try again.'
        );
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = 'Create account';
        }
      }
    });
  }

  // =====================================
  // RESEND EMAIL VERIFICATION
  // =====================================

  if (resendVerification) {
    hideResendButton();

    resendVerification.addEventListener('click', async () => {
      const email =
        pendingVerificationEmail ||
        (loginForm?.elements.email.value || '').trim();

      if (!email) {
        showAuthMessage(
          'Enter the email address you used to register.'
        );
        return;
      }

      resendVerification.disabled = true;
      resendVerification.textContent = 'Sending...';

      try {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email,
          options: {
            emailRedirectTo: SITE_URL
          }
        });

        if (error) throw error;

        pendingVerificationEmail = email;

        showAuthMessage(
          'Verification email sent. Check your inbox and spam folder.'
        );
      } catch (error) {
        console.error('Resend verification error:', error);

        showAuthMessage(
          error.message ||
          'Could not resend the email. Please try again later.'
        );
      } finally {
        resendVerification.disabled = false;
        resendVerification.textContent =
          'Resend verification email';
      }
    });
  }

  // =====================================
  // STUDENT LOGIN
  // =====================================

  if (loginForm) {
    loginForm.addEventListener('submit', async event => {
      event.preventDefault();

      const email = loginForm.elements.email.value.trim();
      const password = loginForm.elements.password.value;

      const submitButton =
        document.getElementById('loginSubmit');

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Logging in...';
      }

      showAuthMessage('');
      hideResendButton();

      try {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        if (!data.session) {
          throw new Error(
            'Login could not be completed. Please try again.'
          );
        }

        loginForm.reset();
        pendingVerificationEmail = '';

        hideResendButton();

        closeModal(loginModal);

        showToast(
          'Login successful. Welcome to CrackMode!'
        );
      } catch (error) {
        console.error('Login error:', error);

        const message = error.message || '';

        if (
          message.toLowerCase().includes('email not confirmed')
        ) {
          pendingVerificationEmail = email;

          showResendButton();

          showAuthMessage(
            'Your email is not verified yet. Check your inbox or click Resend verification email.'
          );
        } else {
          showAuthMessage(
            message || 'Login failed. Check your email and password.'
          );
        }
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = 'Login';
        }
      }
    });
  }

  // =====================================
  // JOB CATEGORY FILTER
  // =====================================

  document.querySelectorAll('.filter').forEach(filter => {
    filter.addEventListener('click', () => {
      const category = filter.dataset.filter;

      document.querySelectorAll('.job-card').forEach(card => {
        const jobCategory = card.dataset.category;

        card.style.display =
          category === 'all' || jobCategory === category
            ? ''
            : 'none';
      });

      document.querySelectorAll('.filter').forEach(button => {
        button.classList.remove('active');
      });

      filter.classList.add('active');
    });
  });

  // =====================================
  // LOAD JOBS
  // =====================================

  loadJobs();

  // =====================================
  // FOOTER YEAR
  // =====================================

  const year = document.getElementById('year');

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // =====================================
  // COURSE ENQUIRY FORM
  // =====================================

  const enrollForm = document.getElementById('enrollForm');

  if (enrollForm) {
    enrollForm.addEventListener('submit', event => {
      event.preventDefault();

      showToast(
        'This enquiry form is not connected to a submission service yet.'
      );

      enrollForm.reset();
      closeModal(enrollModal);
    });
  }

  // =====================================
  // CONTACT FORM
  // =====================================

  const contactForm = document.getElementById('contactForm');

  if (contactForm) {
    contactForm.addEventListener('submit', event => {
      event.preventDefault();

      showToast(
        'This contact form is not connected to a submission service yet.'
      );
    });
  }

  // =====================================
  // AUTHENTICATION REDIRECT ERRORS
  // =====================================

  const hashParams = new URLSearchParams(
    window.location.hash.substring(1)
  );

  const queryParams = new URLSearchParams(
    window.location.search
  );

  const authError =
    hashParams.get('error_description') ||
    queryParams.get('error_description');

  if (authError) {
    openModal(loginModal);

    // URLSearchParams already decodes the value.
    showAuthMessage(authError.replace(/\+/g, ' '));

    // Remove authentication error parameters from the URL.
    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );
  }
});


// =====================================
// SUPABASE JOB LOADING FUNCTION
// =====================================

async function loadJobs() {
  const jobGrid = document.getElementById('jobGrid');

  if (!jobGrid) return;

  try {
    const { data: jobs, error } = await supabase
      .from('Jobs')
      .select('*')
      .eq('Status', 'published');

    if (error) throw error;

    jobGrid.innerHTML = '';

    if (!jobs || jobs.length === 0) {
      jobGrid.textContent =
        'No published job notifications available.';
      return;
    }

    jobs.forEach(job => {
      const card = document.createElement('article');

      card.className = 'job-card';

      card.dataset.category =
        (job['Category'] || '').toLowerCase().trim();

      const title = document.createElement('h3');
      title.textContent = job['Title'] || 'Government Job';

      const department = document.createElement('p');
      department.className = 'job-org';
      department.textContent = job['Department'] || '';

      const location = document.createElement('p');
      location.textContent = job['Location'] || '';

      const qualification = document.createElement('p');
      qualification.textContent = job['Qualification'] || '';

      const vacancies = document.createElement('p');
      vacancies.textContent = job['Vacancies']
        ? `Vacancies: ${job['Vacancies']}`
        : '';

      const deadline = document.createElement('p');
      deadline.textContent = job['Application end']
        ? `Last date: ${job['Application end']}`
        : '';

      card.append(
        title,
        department,
        location,
        qualification,
        vacancies,
        deadline
      );

      const notificationUrl = job['Notification url'];
      const applyUrl = job['Apply url'];

      if (notificationUrl) {
        try {
          const url = new URL(notificationUrl);

          if (
            url.protocol === 'https:' ||
            url.protocol === 'http:'
          ) {
            const notificationLink =
              document.createElement('a');

            notificationLink.href = url.href;
            notificationLink.target = '_blank';
            notificationLink.rel = 'noopener noreferrer';
            notificationLink.textContent =
              'Official notification';

            card.append(notificationLink);
          }
        } catch {
          console.warn(
            'Invalid notification URL:',
            notificationUrl
          );
        }
      }

      if (applyUrl) {
        try {
          const url = new URL(applyUrl);

          if (
            url.protocol === 'https:' ||
            url.protocol === 'http:'
          ) {
            const applyLink = document.createElement('a');

            applyLink.href = url.href;
            applyLink.target = '_blank';
            applyLink.rel = 'noopener noreferrer';
            applyLink.textContent = 'Apply online';

            card.append(applyLink);
          }
        } catch {
          console.warn(
            'Invalid application URL:',
            applyUrl
          );
        }
      }

      jobGrid.append(card);
    });
  } catch (error) {
    console.error('Could not load jobs:', error);

    jobGrid.textContent =
      'Unable to load job notifications. Please try again later.';
  }
              }
