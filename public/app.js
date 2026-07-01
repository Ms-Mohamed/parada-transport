const view = document.getElementById('view');

const FIELD_LABELS = {
  adresse: 'Adresse',
  pointRamassage: 'Point de ramassage',
  transport: 'Transport',
  telephone: 'Numéro de téléphone',
  remarques: 'Remarques',
};

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function api(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) throw new Error('request_failed');
  return res.json();
}

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

// ---------- Routing ----------
function navigateToSections() {
  location.hash = '';
}
function navigateToSection(section) {
  location.hash = `#section/${encodeURIComponent(section)}`;
}
function navigateToEmployee(section, id) {
  location.hash = `#employee/${encodeURIComponent(section)}/${id}`;
}
function navigateToNewEmployee(section) {
  location.hash = `#new-employee/${encodeURIComponent(section)}`;
}

window.addEventListener('hashchange', render);
render();

function render() {
  const hash = location.hash.slice(1);
  if (!hash) return renderSections();
  const parts = hash.split('/');
  if (parts[0] === 'section') return renderEmployeeList(decodeURIComponent(parts[1]));
  if (parts[0] === 'employee') return renderEmployeeForm(decodeURIComponent(parts[1]), Number(parts[2]));
  if (parts[0] === 'new-employee') return renderNewEmployeeForm(decodeURIComponent(parts[1]));
  renderSections();
}

// ---------- View: Sections ----------
async function renderSections() {
  view.innerHTML = '<div class="empty-state">Chargement...</div>';
  const sections = await api('/api/sections');
  if (!sections.length) {
    view.innerHTML = '<div class="empty-state">Aucune section trouvée.</div>';
    return;
  }
  view.innerHTML = `
    <div class="animate-enter">
      <div class="grid">
        ${sections.map((s) => `
          <button class="section-btn" data-section="${escapeHtml(s.section)}">
            ${escapeHtml(s.section)}
            <span class="count ${s.remaining > 0 ? 'remaining' : 'done'}">
              ${s.remaining > 0 ? `${s.remaining} à compléter` : 'Tout est à jour ✓'}
            </span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
  view.querySelectorAll('.section-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigateToSection(btn.dataset.section));
  });
}

// ---------- View: Employee list within a section ----------
async function renderEmployeeList(section) {
  view.innerHTML = '<div class="empty-state">Chargement...</div>';
  const employees = await api(`/api/employees?section=${encodeURIComponent(section)}`);

  view.innerHTML = `
    <div class="animate-enter">
      <button class="back-btn">&larr; Retour aux sections</button>
      <h2>${escapeHtml(section)}</h2>
      <input type="text" class="search-box" placeholder="Rechercher votre nom..." />
      <button class="add-profile-btn">
        + Vous n'êtes pas dans la liste ? Créer un profil
      </button>
      <ul class="employee-list" id="emp-list"></ul>
    </div>
  `;

  view.querySelector('.back-btn').addEventListener('click', navigateToSections);
  view.querySelector('.add-profile-btn').addEventListener('click', () => navigateToNewEmployee(section));

  const list = view.querySelector('#emp-list');
  function draw(items) {
    if (!items.length) {
      list.innerHTML = '<div class="empty-state">Aucun résultat.</div>';
      return;
    }
    list.innerHTML = items.map((e) => `
      <li class="employee-item" data-id="${e.id}">
        <div>
          <div class="name">${escapeHtml(e.nom)}</div>
          <div class="matricule">Matricule: ${escapeHtml(e.matricule || '—')} · ${escapeHtml(e.categorie || '')}</div>
        </div>
        <span class="badge ${e.complete ? 'done' : 'remaining'}">${e.complete ? 'Complet' : 'À compléter'}</span>
      </li>
    `).join('');
    list.querySelectorAll('.employee-item').forEach((item) => {
      item.addEventListener('click', () => navigateToEmployee(section, Number(item.dataset.id)));
    });
  }
  draw(employees);

  view.querySelector('.search-box').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    draw(employees.filter((emp) => emp.nom.toLowerCase().includes(q)));
  });
}

// ---------- View: Employee update form ----------
async function renderEmployeeForm(section, id) {
  view.innerHTML = '<div class="empty-state">Chargement...</div>';
  const emp = await api(`/api/employee/${id}`);

  view.innerHTML = `
    <div class="animate-enter">
      <button class="back-btn">&larr; Retour à la liste</button>
      <div class="form-card">
        <h2>${escapeHtml(emp.nom)}</h2>
        <div class="meta">Matricule: ${escapeHtml(emp.matricule || '—')} · ${escapeHtml(emp.section)} · ${escapeHtml(emp.categorie || '')}</div>
        <form id="emp-form">
          <label for="adresse">Adresse *</label>
          <input type="text" id="adresse" value="${escapeHtml(emp.adresse)}" placeholder="Votre adresse complète" />

          <label for="pointRamassage">Point de ramassage *</label>
          <input type="text" id="pointRamassage" value="${escapeHtml(emp.pointRamassage)}" placeholder="Ex: Aouama (Dakhla Bouhsain)" />

          <label for="telephone">Numéro de téléphone *</label>
          <input type="tel" id="telephone" value="${escapeHtml(emp.telephone)}" placeholder="06XXXXXXXX" />

          <label for="transport">Transport (si connu)</label>
          <input type="text" id="transport" value="${escapeHtml(emp.transport)}" placeholder="Optionnel" />

          <label for="remarques">Remarques</label>
          <textarea id="remarques" placeholder="Optionnel">${escapeHtml(emp.remarques)}</textarea>

          <button type="submit" class="submit-btn">Enregistrer</button>
        </form>
      </div>
    </div>
  `;

  view.querySelector('.back-btn').addEventListener('click', () => navigateToSection(section));

  view.querySelector('#emp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      adresse: view.querySelector('#adresse').value,
      pointRamassage: view.querySelector('#pointRamassage').value,
      telephone: view.querySelector('#telephone').value,
      transport: view.querySelector('#transport').value,
      remarques: view.querySelector('#remarques').value,
    };
    if (!payload.adresse || !payload.pointRamassage || !payload.telephone) {
      alert('Merci de remplir au minimum: Adresse, Point de ramassage, et Téléphone.');
      return;
    }
    await api(`/api/employee/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    showToast('Enregistré ✓');
    setTimeout(() => navigateToSection(section), 500);
  });
}

// ---------- View: Create new employee form ----------
async function renderNewEmployeeForm(section) {
  view.innerHTML = `
    <div class="animate-enter">
      <button class="back-btn">&larr; Retour à la liste</button>
      <div class="form-card">
        <h2>Nouveau Profil</h2>
        <div class="meta">Section: ${escapeHtml(section)}</div>
        <form id="new-emp-form">
          <label for="nom">Nom complet *</label>
          <input type="text" id="nom" placeholder="Votre nom et prénom" required />

          <label for="matricule">Matricule</label>
          <input type="text" id="matricule" placeholder="Optionnel" />

          <label for="categorie">Catégorie</label>
          <input type="text" id="categorie" placeholder="Optionnel (ex: MOI, MOD...)" />

          <label for="adresse">Adresse *</label>
          <input type="text" id="adresse" placeholder="Votre adresse complète" required />

          <label for="pointRamassage">Point de ramassage *</label>
          <input type="text" id="pointRamassage" placeholder="Ex: Aouama (Dakhla Bouhsain)" required />

          <label for="telephone">Numéro de téléphone *</label>
          <input type="tel" id="telephone" placeholder="06XXXXXXXX" required />

          <label for="transport">Transport (si connu)</label>
          <input type="text" id="transport" placeholder="Optionnel" />

          <label for="remarques">Remarques</label>
          <textarea id="remarques" placeholder="Optionnel"></textarea>

          <button type="submit" class="submit-btn">Créer et Enregistrer</button>
        </form>
      </div>
    </div>
  `;

  view.querySelector('.back-btn').addEventListener('click', () => navigateToSection(section));

  view.querySelector('#new-emp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      section: section,
      nom: view.querySelector('#nom').value,
      matricule: view.querySelector('#matricule').value,
      categorie: view.querySelector('#categorie').value,
      adresse: view.querySelector('#adresse').value,
      pointRamassage: view.querySelector('#pointRamassage').value,
      telephone: view.querySelector('#telephone').value,
      transport: view.querySelector('#transport').value,
      remarques: view.querySelector('#remarques').value,
    };
    if (!payload.nom || !payload.adresse || !payload.pointRamassage || !payload.telephone) {
      alert('Merci de remplir les champs obligatoires (Nom, Adresse, Point de ramassage, et Téléphone).');
      return;
    }
    
    const submitBtn = view.querySelector('.submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Création en cours...';

    await api('/api/employee', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    showToast('Profil créé et enregistré ✓');
    setTimeout(() => navigateToSection(section), 500);
  });
}
