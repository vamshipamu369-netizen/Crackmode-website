import { supabase } from './supabase-config.js';

const ADMIN_EMAIL = 'vamshipamu369@gmail.com';
const ROOT_ID = 'crackmodeAdminContent';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status = (id, message, bad = false) => {
  const node = document.getElementById(id);
  if (node) { node.textContent = message; node.dataset.state = bad ? 'error' : 'ok'; }
};

async function initAdminContent() {
  const { data: { session } = {} } = await supabase.auth.getSession();
  if (!session?.user?.email || session.user.email.toLowerCase() !== ADMIN_EMAIL) return;
  const dashboard = document.getElementById('adminDashboard');
  if (!dashboard || document.getElementById(ROOT_ID)) return;

  const root = document.createElement('section');
  root.id = ROOT_ID;
  root.className = 'cm-admin-content';
  root.innerHTML = `
    <div class="cm-admin-head"><div><p class="cm-admin-eyebrow">CONTENT STUDIO</p><h2>Learning content management</h2><p>Create and publish courses, video lessons, study materials and live classes.</p></div><span class="cm-admin-tag">ADMIN ONLY</span></div>
    <div class="cm-admin-tabs" role="tablist" aria-label="Content management sections">
      <button type="button" class="is-active" data-tab="courses">Courses & lessons</button>
      <button type="button" data-tab="materials">Study materials</button>
      <button type="button" data-tab="live">Live classes</button>
    </div>
    <section class="cm-admin-panel" data-panel="courses">
      <div class="cm-admin-columns">
        <form id="cmCourseForm" class="cm-admin-form">
          <h3>Create course</h3>
          <label>Course title<input name="title" required maxlength="140" placeholder="e.g. Telangana Group 4 Preparation"></label>
          <label>Description<textarea name="description" rows="3" maxlength="1200" placeholder="Explain what students will learn"></textarea></label>
          <label class="cm-check"><input type="checkbox" name="published"> Publish course for students</label>
          <button type="submit">Save course</button><p id="cmCourseStatus" class="cm-admin-status" role="status"></p>
        </form>
        <form id="cmLessonForm" class="cm-admin-form">
          <h3>Add video lesson</h3>
          <label>Course<select name="course_id" id="cmLessonCourse" required><option value="">Load courses first</option></select></label>
          <label>Lesson title<input name="title" required maxlength="140"></label>
          <label>Description<textarea name="description" rows="2" maxlength="1200"></textarea></label>
          <label>Video source<select name="video_provider"><option value="youtube">YouTube</option><option value="stream">Hosted video URL (Stream)</option></select></label>
          <label>YouTube or playback URL<input name="content_url" type="url" required placeholder="https://..."></label>
          <label>Subject<input name="subject" maxlength="80" placeholder="Mathematics, Reasoning, English..."></label>
          <label>Difficulty<select name="level"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
          <label>Teacher name<input name="teacher_name" maxlength="100"></label>
          <label>Thumbnail URL<input name="thumbnail_url" type="url" placeholder="https://... (optional)"></label>
          <label class="cm-check"><input type="checkbox" name="published"> Publish lesson</label>
          <button type="submit">Save lesson</button><p id="cmLessonStatus" class="cm-admin-status" role="status"></p>
          <small>For direct video files, use a secure video provider playback URL. Do not paste private API tokens here. Secure direct file-upload integration is a separate server-side setup.</small>
        </form>
      </div>
      <div class="cm-admin-list-head"><h3>Existing courses</h3><button type="button" data-refresh="courses">Refresh</button></div>
      <div id="cmCoursesList" class="cm-admin-list" aria-live="polite">Loading courses…</div>
      <div class="cm-admin-list-head"><h3>Recent lessons</h3><button type="button" data-refresh="lessons">Refresh</button></div>
      <div id="cmLessonsList" class="cm-admin-list" aria-live="polite">Loading lessons…</div>
    </section>
    <section class="cm-admin-panel" data-panel="materials" hidden>
      <form id="cmMaterialForm" class="cm-admin-form cm-admin-form-wide">
        <h3>Add study material</h3>
        <label>Title<input name="title" required maxlength="160"></label>
        <label>Course (optional)<select name="course_id" id="cmMaterialCourse"><option value="">General material</option></select></label>
        <label>PDF or resource URL<input name="file_url" type="url" required placeholder="https://..."></label>
        <label class="cm-check"><input type="checkbox" name="published"> Publish for students</label>
        <button type="submit">Save material</button><p id="cmMaterialStatus" class="cm-admin-status" role="status"></p>
      </form>
      <div class="cm-admin-list-head"><h3>Existing study materials</h3><button type="button" data-refresh="materials">Refresh</button></div>
      <div id="cmMaterialsList" class="cm-admin-list" aria-live="polite">Loading materials…</div>
    </section>
    <section class="cm-admin-panel" data-panel="live" hidden>
      <form id="cmLiveForm" class="cm-admin-form cm-admin-form-wide">
        <h3>Schedule a live class</h3>
        <label>Class title<input name="title" required maxlength="160"></label>
        <label>Related course (optional)<select name="course_id" id="cmLiveCourse"><option value="">General live class</option></select></label>
        <label>Date and time<input name="starts_at" type="datetime-local" required></label>
        <label>Joining URL<input name="meeting_url" type="url" placeholder="https://..." required></label>
        <label class="cm-check"><input type="checkbox" name="published"> Publish schedule for students</label>
        <button type="submit">Save live class</button><p id="cmLiveStatus" class="cm-admin-status" role="status"></p>
      </form>
      <div class="cm-admin-list-head"><h3>Scheduled live classes</h3><button type="button" data-refresh="live">Refresh</button></div>
      <div id="cmLiveList" class="cm-admin-list" aria-live="polite">Loading live classes…</div>
    </section>
  `;
  dashboard.appendChild(root);
  addStyles();
  bindTabs(root);
  bindForms(root);
  await Promise.all([loadCourses(), loadLessons(), loadMaterials(), loadLiveClasses()]);
}

function addStyles() {
  // Styling is provided by reference-light-redesign.css so the admin studio matches the rest of the site.
}

function bindTabs(root) {
  root.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    root.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('is-active', b === button));
    root.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== button.dataset.tab; });
  }));
  root.querySelectorAll('[data-refresh]').forEach(button => button.addEventListener('click', () => refresh(button.dataset.refresh)));
}

function bindForms(root) {
  root.querySelector('#cmCourseForm').addEventListener('submit', async e => {
    e.preventDefault(); const f=e.currentTarget, v=Object.fromEntries(new FormData(f));
    const {error}=await supabase.from('courses').insert({title:v.title.trim(),description:v.description||'',is_published:f.published.checked});
    status('cmCourseStatus',error?.message||'Course saved.'); if(error) status('cmCourseStatus',error.message,true); else {f.reset();await loadCourses();}
  });
  root.querySelector('#cmLessonForm').addEventListener('submit', async e => {
    e.preventDefault(); const f=e.currentTarget,v=Object.fromEntries(new FormData(f));
    const {error}=await supabase.from('lessons').insert({course_id:v.course_id,title:v.title.trim(),description:v.description||'',content_url:v.content_url,video_provider:v.video_provider,subject:v.subject||'',level:v.level,teacher_name:v.teacher_name||'',thumbnail_url:v.thumbnail_url||null,is_published:f.published.checked});
    if(error) status('cmLessonStatus',error.message,true); else {status('cmLessonStatus','Lesson saved.');f.reset();await loadLessons();}
  });
  root.querySelector('#cmMaterialForm').addEventListener('submit', async e => {
    e.preventDefault(); const f=e.currentTarget,v=Object.fromEntries(new FormData(f));
    const {error}=await supabase.from('study_materials').insert({title:v.title.trim(),course_id:v.course_id||null,file_url:v.file_url,is_published:f.published.checked});
    if(error) status('cmMaterialStatus',error.message,true); else {status('cmMaterialStatus','Study material saved.');f.reset();await loadMaterials();}
  });
  root.querySelector('#cmLiveForm').addEventListener('submit', async e => {
    e.preventDefault(); const f=e.currentTarget,v=Object.fromEntries(new FormData(f));
    const startsAt=new Date(v.starts_at);
    if(!v.starts_at||!Number.isFinite(startsAt.getTime())){status('cmLiveStatus','Enter a valid date and time for this live class.',true);return;}
    const {error}=await supabase.from('class_sessions').insert({title:v.title.trim(),course_id:v.course_id||null,starts_at:startsAt.toISOString(),meeting_url:v.meeting_url,is_published:f.published.checked});
    if(error) status('cmLiveStatus',error.message,true); else {status('cmLiveStatus','Live class scheduled.');f.reset();await loadLiveClasses();}
  });
  root.addEventListener('click', async e => {
    const btn=e.target.closest('[data-action]'); if(!btn)return;
    const {table,id,publish}=btn.dataset;
    if(btn.dataset.action==='delete' && confirm('Delete this item? This cannot be undone.')){
      const {error}=await supabase.from(table).delete().eq('id',id);
      if(error) alert(error.message); else await refresh(table==='courses'?'courses':table==='lessons'?'lessons':table==='study_materials'?'materials':'live');
    }
    if(btn.dataset.action==='toggle'){
      const {error}=await supabase.from(table).update({is_published:publish!=='true'}).eq('id',id);
      if(error) alert(error.message); else await refresh(table==='courses'?'courses':table==='lessons'?'lessons':table==='study_materials'?'materials':'live');
    }
  });
}

function row(table,item,description) {
  const label=item.title||'Untitled';
  const published=item.is_published;
  return `<div class="cm-admin-row"><div><strong>${esc(label)}</strong><small>${esc(description)} · ${published?'Published':'Draft'}</small></div><div class="cm-admin-actions"><button type="button" data-action="toggle" data-table="${table}" data-id="${item.id}" data-publish="${published}">${published?'Unpublish':'Publish'}</button><button type="button" class="cm-danger" data-action="delete" data-table="${table}" data-id="${item.id}">Delete</button></div></div>`;
}
async function loadCourses(){
  const {data,error}=await supabase.from('courses').select('id,title,description,is_published').order('created_at',{ascending:false}).limit(100);
  const list=document.getElementById('cmCoursesList'); if(!list)return;
  if(error){list.textContent=error.message;return;}
  list.innerHTML=data.length?data.map(x=>row('courses',x,x.description||'Course')).join():'<p>No courses created yet.</p>';
  ['cmLessonCourse','cmMaterialCourse','cmLiveCourse'].forEach(id=>{const el=document.getElementById(id);if(el){const first=id==='cmLessonCourse'?'<option value="">Select course</option>':'<option value="">General content</option>';el.innerHTML=first+data.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+'</option>').join('');}});
}
async function loadLessons(){
  const {data,error}=await supabase.from('lessons').select('id,title,description,is_published,video_provider,level').order('created_at',{ascending:false}).limit(100);
  const list=document.getElementById('cmLessonsList');if(!list)return;
  if(error){list.textContent=error.message;return;}
  list.innerHTML=data.length?data.map(x=>row('lessons',x,(x.video_provider||'video')+' · '+(x.level||'beginner'))).join():'<p>No lessons created yet.</p>';
}
async function loadMaterials(){
  const {data,error}=await supabase.from('study_materials').select('id,title,is_published,file_url').order('created_at',{ascending:false}).limit(100);
  const list=document.getElementById('cmMaterialsList');if(!list)return;
  if(error){list.textContent=error.message;return;}
  list.innerHTML=data.length?data.map(x=>row('study_materials',x,'Study material')).join():'<p>No study materials uploaded yet.</p>';
}
async function loadLiveClasses(){
  const {data,error}=await supabase.from('class_sessions').select('id,title,starts_at,is_published,meeting_url').order('starts_at',{ascending:false}).limit(100);
  const list=document.getElementById('cmLiveList');if(!list)return;
  if(error){list.textContent=error.message;return;}
  list.innerHTML=data.length?data.map(x=>row('class_sessions',x,new Date(x.starts_at).toLocaleString('en-IN'))).join():'<p>No live classes scheduled yet.</p>';
}
async function refresh(which){
  if(which==='courses')return loadCourses();
  if(which==='lessons')return loadLessons();
  if(which==='materials')return loadMaterials();
  if(which==='live')return loadLiveClasses();
}
const observer=new MutationObserver(()=>{if(document.getElementById('adminDashboard')&&!document.getElementById(ROOT_ID))initAdminContent().catch(e=>console.error('Admin content panel:',e));});
observer.observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('DOMContentLoaded',()=>initAdminContent().catch(e=>console.error('Admin content panel:',e)));
