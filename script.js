
// CrackMode website JavaScript

import { supabase } from './supabase-config.js';

document.addEventListener('DOMContentLoaded', () => {

  // =====================================
  // 1. MOBILE NAVIGATION MENU
  // =====================================

  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');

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
  // 2. MODAL OPEN AND CLOSE
  // =====================================

  function openModal(modalId) {
    const modal = document.getElementById(modalId);

    if (!modal) {
      console.error('Modal not found:', modalId);
      return;
    }

    modal.classList.add('active', 'open');
    modal.setAttribute('aria-hidden', 'false');

    const firstInput = modal.querySelector(
      'input:not([type="hidden"]), button'
    );

    if (firstInput) {
      firstInput.focus();
    }
  }

  function closeModal(modal) {
    if (!modal) return;

    modal.classList.remove('active', 'open');
    modal.setAttribute('aria-hidden', 'true');
  }

  // Open buttons
  document.querySelectorAll('[data-open-modal]').forEach(button => {

    button.addEventListener('click', event => {
      event.preventDefault();

      const modalId = button.dataset.openModal;
      openModal(modalId);

      // Course enquiry details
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

  // Close buttons
  document.querySelectorAll('[data-close-modal]').forEach(button => {

    button.addEventListener('click', () => {
      closeModal(button.closest('.modal-backdrop'));
    });

  });

  // Close by clicking the dark background
  document.querySelectorAll('.modal-backdrop').forEach(modal => {

    modal.addEventListener('click', event => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });

  });

  // Close modal with Escape key
  document.addEventListener('keydown', event => {

    if (event.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach(modal => {
        closeModal(modal);
      });

      if (mainNav) {
        mainNav.classList.remove('open');
      }

      if (menuToggle) {
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    }

  });


  // =====================================
  // 3. JOB CATEGORY FILTER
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
  // 4. LOAD JOBS FROM SUPABASE
  // =====================================

  loadJobs();

});


// =====================================
// 5. SUPABASE JOB LOADING FUNCTION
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

      // Official notification
      if (job['Notification url']) {

        const notificationLink = document.createElement('a');

        notificationLink.href = job['Notification url'];
        notificationLink.target = '_blank';
        notificationLink.rel = 'noopener noreferrer';
        notificationLink.textContent = 'Official notification';

        card.append(notificationLink);
      }

      // Apply online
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
