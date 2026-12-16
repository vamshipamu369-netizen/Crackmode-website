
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

    // Close menu after clicking a navigation link
    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mainNav.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Close menu when pressing Escape
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        mainNav.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }


  // =====================================
  // 2. JOB CATEGORY FILTER
  // =====================================

  document.addEventListener('click', event => {
    const filter = event.target.closest('.filter');

    if (!filter) return;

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


  // =====================================
  // STUDENT LOGIN AND MODAL CONTROLS
  // =====================================

  document.addEventListener('click', event => {
    const openButton = event.target.closest('[data-open-modal]');
    const closeButton = event.target.closest('[data-close-modal]');

    if (openButton) {
      const modalId = openButton.dataset.openModal;
      const modal = document.getElementById(modalId);

      if (modal) {
        modal.classList.add('active');
      }
    }

    if (closeButton) {
      const modal = closeButton.closest('.modal-backdrop');

      if (modal) {
        modal.classList.remove('active');
      }
    }

    if (event.target.classList.contains('modal-backdrop')) {
      event.target.classList.remove('active');
    }
  });

  // =====================================
  // 3. LOAD JOBS FROM SUPABASE
  // =====================================

  loadJobs();

});


// =====================================
// 4. SUPABASE JOB LOADING FUNCTION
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

      // Official notification link
      if (job['Notification url']) {

        const notificationLink = document.createElement('a');

        notificationLink.href = job['Notification url'];
        notificationLink.target = '_blank';
        notificationLink.rel = 'noopener noreferrer';
        notificationLink.textContent = 'Official notification';

        card.append(notificationLink);
      }

      // Online application link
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
