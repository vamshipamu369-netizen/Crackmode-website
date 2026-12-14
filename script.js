// CrackMode website JavaScript

import { supabase } from './supabase-config.js';

document.addEventListener('DOMContentLoaded', async () => {
  const jobGrid = document.getElementById('jobGrid');

  if (!jobGrid) return;

  try {
    const { data: jobs, error } = await supabase
      .from('Jobs')
      .select('*')
      .eq('Status', 'published')
      .eq('Status', 'published');

    if (error) throw error;

    jobGrid.innerHTML = '';

    if (!jobs || jobs.length === 0) {
      jobGrid.innerHTML = '<p>No published job notifications available.</p>';
      return;
    }

    jobs.forEach(job => {
      const category = (job.category || '').toLowerCase();
      const card = document.createElement('article');
      card.className = 'job-card';
      card.dataset.category = category;

      const title = document.createElement('h3');
      title.textContent = job.title || 'Government Job';

      const department = document.createElement('p');
      department.className = 'job-org';
      department.textContent = job.department || '';

      const location = document.createElement('p');
      location.textContent = job.location || '';

      const qualification = document.createElement('p');
      qualification.textContent = job.qualification || '';

      const deadline = document.createElement('p');
      deadline.textContent = job.application_end
        ? `Last date: ${job.application_end}`
        : '';

      card.append(title, department, location, qualification, deadline);

      if (job.notification_url) {
        const link = document.createElement('a');
        link.href = job.notification_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Official notification';
        card.append(link);
      }

      if (job.apply_url) {
        const link = document.createElement('a');
        link.href = job.apply_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Apply online';
        card.append(link);
      }

      jobGrid.append(card);
    });

  } catch (error) {
    console.error('Could not load jobs:', error);
alert(error.message);
    jobGrid.textContent = 'Unable to load job notifications. Please try again later.';
  }
});

