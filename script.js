
import { supabase } from './supabase-config.js';

// =====================================
// CRACKMODE CONFIGURATION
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
  const resetPasswordForm = document.getElementById('resetPasswordForm');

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
  // DISPLAY LOGIN FORM
  // =====================================

  function displayLogin(message = '') {
    if (loginForm) loginForm.style.display = 'grid';
    if (registerForm) registerForm.style.display = 'none';

    if (resetPasswordForm) {
      resetPasswordForm.style.display = 'none';
    }

    if (forgotPassword) {
      forgotPassword.style.display = 'inline-block';
      forgotPassword.disabled = false;
      forgotPassword.textContent = 'Forgot password?';
    }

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

    showAuthMessage(message);

    if (pendingVerificationEmail) {
      showResendButton();
    } else {
      hideResendButton();
    }
  }

  // =====================================
  // DISPLAY REGISTRATION FORM
  // =====================================

  function displayRegistration() {
    if (loginForm) loginForm.style.display = 'none';
    if (registerForm) registerForm.style.display = 'grid';

    if (resetPasswordForm) {
      resetPasswordForm.style.display = 'none';
    }

    if (forgotPassword) {
      forgotPassword.style.display = 'none';
    }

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

  // =====================================
  // DISPLAY PASSWORD RECOVERY FORM
  // =====================================

  function displayPasswordRecovery() {
    if (!resetPasswordForm) {
      showAuthMessage(
        'Password reset form could not be found. Please refresh the page.'
      );
      return;
    }

    if (loginForm) loginForm.style.display = 'none';
    if (registerForm) registerForm.style.display = 'none';

    resetPasswordForm.style.display = 'grid';

    if (forgotPassword) {
      forgotPassword.style.display = 'none';
    }

    if (showRegister) {
      showRegister.style.display = 'none';
    }

    if (showLogin) {
      showLogin.style.display = 'inline-block';
    }

    hideResendButton();

    if (authDescription) {
      authDescription.textContent =
        'Enter and confirm your new password.';
    }

    if (authSwitchText) {
      authSwitchText.textContent =
        'Choose a strong password for your account.';
    }

    const title = document.getElementById('loginTitle');

    if (title) {
      title.textContent = 'Reset your password';
    }

    showAuthMessage('Enter your new password below.');
    openModal(loginModal);
  }

  if (showRegister) {
    showRegister.addEventListener('click', displayRegistration);
  }

  if (showLogin) {
    showLogin.addEventListener('click', () => {
      if (resetPasswordForm) resetPasswordForm.reset();
      displayLogin();
    });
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
  // FORGOT PASSWORD
  // =====================================

  if (forgotPassword) {
    forgotPassword.addEventListener('click', async event => {
      event.preventDefault();

      const emailInput = loginForm?.elements.email;
      const email = emailInput?.value.trim() || '';

      if (!email) {
        showAuthMessage(
          'Please enter your registered email address first.'
        );

        emailInput?.focus();
        return;
      }

      forgotPassword.disabled = true;
      forgotPassword.textContent = 'Sending reset email...';

      showAuthMessage('');

      try {
        const { error } =
          await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: SITE_URL
          });

        if (error) throw error;

        showAuthMessage(
          'Password reset email sent. Open your inbox and click the reset link. Check your spam folder too.'
        );
      } catch (error) {
        console.error('Password reset email error:', error);

        showAuthMessage(
          error.message ||
          'Could not send the password reset email. Please try again.'
        );
      } finally {
        forgotPassword.disabled = false;
        forgotPassword.textContent = 'Forgot password?';
      }
    });
  } else {
    console.error(
      'Forgot Password button not found. Check the HTML ID: forgotPassword.'
    );
  }

  // =====================================
  // HANDLE PASSWORD RECOVERY LINK
  // =====================================

  supabase.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') {
      displayPasswordRecovery();
    }
  });

  // =====================================
  // SAVE NEW PASSWORD
  // =====================================

  if (resetPasswordForm) {
    resetPasswordForm.addEventListener('submit', async event => {
      event.preventDefault();

      const newPassword =
        resetPasswordForm.elements.password.value;

      const confirmNewPassword =
        resetPasswordForm.elements.confirmPassword.value;

      if (newPassword.length < 8) {
        showAuthMessage(
          'Your new password must contain at least 8 characters.'
        );
        return;
      }

      if (newPassword !== confirmNewPassword) {
        showAuthMessage(
          'New password and confirmation do not match.'
        );
        return;
      }

      const submitButton =
        document.getElementById('resetPasswordSubmit');

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Saving password...';
      }

      showAuthMessage('');

      try {
        const { error } = await supabase.auth.updateUser({
          password: newPassword
        });

        if (error) throw error;

        resetPasswordForm.reset();

        displayLogin(
          'Your password has been changed successfully. You can now log in with your new password.'
        );

        showToast('Password updated successfully.');
      } catch (error) {
        console.error('Password update error:', error);

        showAuthMessage(
          error.message ||
          'Could not update your password. Please open a fresh reset email and try again.'
        );
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = 'Save new password';
        }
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
            message ||
            'Login failed. Check your email and password.'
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
  // JOB CATEGORY FILTERS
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
    showAuthMessage(authError);

    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );
  }
});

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
    console.error('Job grid not found. Check the HTML ID: jobGrid.');
    return;
  }

  jobGrid.innerHTML = '<p>Loading job notifications...</p>';

  try {
    const { data, error } = await supabase
      .from('Jobs')
      .select('*');

    if (error) {
      throw error;
    }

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

          <p>
            Location: ${escapeHTML(location || 'Not specified')}
          </p>

          <p>
            Qualification:
            ${escapeHTML(qualification || 'Check official notification')}
          </p>

          <p>
            Vacancies: ${escapeHTML(vacancies || 'Not specified')}
          </p>

          <p>
            Last date: ${escapeHTML(lastDate || 'Check notification')}
          </p>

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

    // Apply the currently selected filter after loading jobs.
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
