// CrackMode website JavaScript

import { supabase } from './supabase-config.js';

document.addEventListener('DOMContentLoaded', async () => {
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
      jobGrid.textContent = 'No published job notifications available.';
      return;
    }

    jobs.forEach(job => {
      const card = document.createElement('article');
      card.className = 'job-card';

      card.dataset.category = (job['Category'] || '').toLowerCase();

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
});
// Job category filter
document.addEventListener('click', function (event) {
  const filter = event.target.closest('.filter');

  if (!filter) return;

  const category = filter.dataset.filter;
  const jobCards = document.querySelectorAll('.job-card');

  jobCards.forEach(card => {
    const jobCategory = card.dataset.category;

    if (category === 'all' || jobCategory === category) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  });

  document.querySelectorAll('.filter').forEach(button => {
    button.classList.remove('active');
  });

  filter.classList.add('active');
});
// Job category filter
document.addEventListener('click', function (event) {
  const filter = event.target.closest('.filter');
  if (!filter) return;

  const category = filter.dataset.filter;

  document.querySelectorAll('.job-card').forEach(card => {
    const jobCategory = card.dataset.category;

    card.style.display =
      category === 'all' || jobCategory === category ? '' : 'none';
  });

  document.querySelectorAll('.filter').forEach(button => {
    button.classList.remove('active');
  });


  filter.classList.add('active');
});
// Mobile navigation menu
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

if (menuToggle && mainNav) {
  menuToggle.addEventListener('click', function () {
    mainNav.classList.toggle('open');
  });

  mainNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', function () {
      mainNav.classList.remove('open');
    });
  });
}

  mainNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', function () {
      mainNav.classList.remove('active');
    });
  });
}
