
import { supabase } from './supabase-config.js';

// =====================================
// CRACKMODE WEBSITE
// =====================================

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

  const toast = document.getElementById('toast');

  // =====================================
  // TOAST MESSAGE
  // =====================================

  let toastTimer;

  function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3500);
  }

  // =====================================
  // MOBILE MENU
  // =====================================

  if (menuToggle && mainNav) {

    menuToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.toggle('open');

      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mainNav.classList.remove('open');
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

        if (courseInput) courseInput.value = course;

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

      if (mainNav) mainNav.classList.remove('open');

      if (menuToggle) {
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    }
  });

  // =====================================
  // LOGIN / REGISTRATION FORM SWITCH
  // =====================================

  function displayLogin() {
    loginForm.style.display = 'grid';
    registerForm.style.display = 'none';

    showRegister.style.display = 'inline-block';
    showLogin.style.display = 'none';

    authDescription.textContent =
      'Login to your CrackMode student account.';

    authSwitchText.textContent = 'New to CrackMode?';
    authMessage.textContent = '';
    document.getElementById('loginTitle').textContent = 'Student login';
  }

  function displayRegistration() {
    loginForm.style.display = 'none';
    registerForm.style.display = 'grid';

    showRegister.style.display = 'none';
    showLogin.style.display = 'inline-block';

    authDescription.textContent =
      'Create your free CrackMode student account.';

    authSwitchText.textContent = 'Already registered?';
    authMessage.textContent = '';
    document.getElementById('loginTitle').textContent =
      'Create student account';
  }

  showRegister.addEventListener('click', displayRegistration);
  showLogin.addEventListener('click', displayLogin);

  // =====================================
  // STUDENT REGISTRATION WITH SUPABASE
  // =====================================

  registerForm.addEventListener('submit', async event => {
    event.preventDefault();

    const name = registerForm.elements.name.value.trim();
    const email = registerForm.elements.email.value.trim();
    const password = registerForm.elements.password.value;
    const confirmPassword =
      registerForm.elements.confirmPassword.value;

    if (name.length < 2) {
      authMessage.textContent = 'Please enter your full name.';
      return;
    }

    if (password.length < 8) {
      authMessage.textContent =
        'Password must contain at least 8 characters.';
      return;
    }

    if (password !== confirmPassword) {
      authMessage.textContent = 'Passwords do not match.';
      return;
    }

    const submitButton =
      document.getElementById('registerSubmit');

    submitButton.disabled = true;
    submitButton.textContent = 'Creating account...';
    authMessage.textContent = '';

    try {

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        registerForm.reset();
        closeModal(loginModal);
        showToast('Registration successful. Welcome to CrackMode!');
      } else {
        registerForm.reset();

        authMessage.textContent =
          'Registration received. Please check your email for a verification link before logging in.';
      }

    } catch (error) {

      console.error('Registration error:', error);

      authMessage.textContent =
        error.message || 'Registration failed. Please try again.';

    } finally {

      submitButton.disabled = false;
      submitButton.textContent = 'Create account';

    }
  });

  // =====================================
  // STUDENT LOGIN WITH SUPABASE
  // =====================================

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();

    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;

    const submitButton =
      document.getElementById('loginSubmit');

    submitButton.disabled = true;
    submitButton.textContent = 'Logging in...';
    authMessage.textContent = '';

    try {

      const { data, error } = await supabase.auth.signUp({
  email,
  password,
  options: {
    data: {
      full_name: name
    },
    emailRedirectTo:
      'https://vamshipamu369-netizen.github.io/Crackmode-website/'
  }
});

      if (error) throw error;

      if (!data.session) {
        throw new Error('Login could not be completed. Please try again.');
      }

      loginForm.reset();
      closeModal(loginModal);

      showToast('Login successful. Welcome to CrackMode!');

    } catch (error) {

      console.error('Login error:', error);

      authMessage.textContent =
        error.message || 'Login failed. Check your email and password.';

    } finally {

      submitButton.disabled = false;
      submitButton.textContent = 'Login';

    }
  });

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
  // LOAD JOBS FROM SUPABASE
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
  // DEMO ENQUIRY FORMS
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

  const contactForm = document.getElementById('contactForm');

  if (contactForm) {
    contactForm.addEventListener('submit', event => {
      event.preventDefault();

      showToast(
        'This contact form is not connected to a submission service yet.'
      );
    });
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

      if (job['Notification url']) {

        const notificationLink = document.createElement('a');

        notificationLink.href = job['Notification url'];
        notificationLink.target = '_blank';
        notificationLink.rel = 'noopener noreferrer';
        notificationLink.textContent = 'Official notification';

        card.append(notificationLink);
      }

      if (job['Apply url']) {

        const applyLink = document.createElement('a');

        applyLink.href = job['Apply url'];
        applyLink.target = '_blank';
        applyLink.rel = 'noopener noreferrer';
        applyLink.textContent = 'Apply online';

        card.append(applyLink);
      }

      jobGrid.append(card);

    });

  } catch (error) {

    console.error('Could not load jobs:', error);

    jobGrid.textContent =
      'Unable to load job notifications. Please try again later.';

  }
}
