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
  if (!res.ok) {
    if (res.status === 404) throw new Error('not_found');
    if (res.status === 429) throw new Error('too_many_requests');
    if (res.status === 401) throw new Error('unauthorized');
    throw new Error('request_failed');
  }
  return res.json();
}

function showToast(message, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast';
  if (isError) el.style.backgroundColor = '#ef4444';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// Global state
let currentEmployee = null;
let adminToken = null;

// ---------- Routing ----------
function init() {
  if (adminToken) {
    renderAdminDashboard();
  } else if (currentEmployee) {
    renderEmployeeForm(currentEmployee);
  } else {
    renderLogin();
  }
}

init();

// ---------- View: Login ----------
function renderLogin() {
  view.innerHTML = `
    <div class="animate-enter" style="max-width: 680px; margin: 0 auto;">
      <div class="form-card">
        <h2>Identification</h2>
        <p style="margin-bottom: 20px; color: var(--text-muted); font-size: 0.9rem;">
          Veuillez saisir votre nom complet pour accéder à vos informations.
        </p>
        <form id="login-form">
          <label for="nom">Nom complet *</label>
          <input type="text" id="nom" placeholder="Ex: John Doe" required />

          <button type="submit" class="submit-btn" id="login-btn">Se connecter</button>
        </form>
        <div style="text-align: center; margin-top: 1.5rem;">
          <a href="#" id="rh-login-link" style="color: var(--primary); text-decoration: none; font-size: 0.85rem; font-weight: 500;">Accès RH</a>
        </div>
      </div>
    </div>
  `;

  view.querySelector('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = view.querySelector('#nom').value.trim();
    const btn = view.querySelector('#login-btn');
    
    if (!nom) return;

    btn.disabled = true;
    btn.textContent = 'Vérification...';

    try {
      const url = `/api/employee/secure?nom=${encodeURIComponent(nom)}`;
      const emp = await api(url);
      currentEmployee = emp;
      // We must keep the credentials typed by the user to use in the PUT request
      currentEmployee._loginNom = nom;
      
      init();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Se connecter';
      if (err.message === 'not_found') {
        showToast("Nom introuvable. Vérifiez l'orthographe.", true);
      } else if (err.message === 'too_many_requests') {
        showToast('Trop de tentatives. Veuillez patienter.', true);
      } else {
        showToast('Erreur de connexion. Réessayez plus tard.', true);
      }
    }
  });

  view.querySelector('#rh-login-link').addEventListener('click', (e) => {
    e.preventDefault();
    renderAdminLogin();
  });
}

// ---------- View: Admin Login ----------
function renderAdminLogin() {
  view.innerHTML = `
    <div class="animate-enter" style="max-width: 680px; margin: 0 auto;">
      <button class="back-btn" id="back-to-login">&larr; Retour</button>
      <div class="form-card">
        <h2>Accès Ressources Humaines</h2>
        <p style="margin-bottom: 20px; color: var(--text-muted); font-size: 0.9rem;">
          Veuillez vous authentifier pour accéder à la base de données.
        </p>
        <form id="admin-login-form">
          <label for="admin-user">Identifiant *</label>
          <input type="text" id="admin-user" placeholder="Login RH" required />

          <label for="admin-pass">Mot de passe *</label>
          <input type="password" id="admin-pass" placeholder="Mot de passe" required />

          <button type="submit" class="submit-btn" id="admin-login-btn">Se connecter</button>
        </form>
      </div>
    </div>
  `;

  view.querySelector('#back-to-login').addEventListener('click', () => {
    init();
  });

  view.querySelector('#admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = view.querySelector('#admin-user').value.trim();
    const password = view.querySelector('#admin-pass').value.trim();
    const btn = view.querySelector('#admin-login-btn');
    
    if (!username || !password) return;

    btn.disabled = true;
    btn.textContent = 'Connexion...';

    try {
      const res = await api('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      adminToken = res.token;
      init();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Se connecter';
      if (err.message === 'unauthorized') {
        showToast('Identifiants RH incorrects.', true);
      } else {
        showToast('Erreur de connexion au serveur.', true);
      }
    }
  });
}

// ---------- View: Admin Dashboard ----------
async function renderAdminDashboard() {
  view.innerHTML = `
    <div class="animate-enter" style="max-width: 1400px; margin: 0 auto; padding: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <h2>Base de données Employés</h2>
        <div>
          <button class="submit-btn" id="export-btn" style="margin: 0 10px 0 0; padding: 0.5rem 1rem; width: auto; background-color: #10b981;">Exporter (Excel)</button>
          <button class="back-btn" id="admin-logout-btn" style="margin: 0;">Se déconnecter</button>
        </div>
      </div>
      <div class="form-card" style="padding: 0; overflow-x: auto; width: 100%;">
        <div id="table-container" style="padding: 20px; text-align: center;">Chargement des données...</div>
      </div>
    </div>
  `;

  view.querySelector('#admin-logout-btn').addEventListener('click', () => {
    adminToken = null;
    init();
  });

  view.querySelector('#export-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    const btn = view.querySelector('#export-btn');
    const oldText = btn.textContent;
    btn.textContent = 'Exportation...';
    btn.disabled = true;

    try {
      const res = await fetch('/api/export', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'transport_export.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      showToast("Erreur lors de l'exportation.", true);
    } finally {
      btn.textContent = oldText;
      btn.disabled = false;
    }
  });

  try {
    const employees = await api('/api/employees', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });

    let tableHtml = `
      <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
        <thead>
          <tr style="border-bottom: 2px solid #eee;">
            <th style="padding: 12px; min-width: 150px;">Nom complet</th>
            <th style="padding: 12px;">Matricule</th>
            <th style="padding: 12px;">Section</th>
            <th style="padding: 12px;">Adresse</th>
            <th style="padding: 12px;">Point Ramassage</th>
            <th style="padding: 12px;">Transport</th>
            <th style="padding: 12px;">Téléphone</th>
          </tr>
        </thead>
        <tbody>
    `;

    employees.forEach(emp => {
      tableHtml += `
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 12px; font-weight: 500; color: #111827;">${escapeHtml(emp.nom)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.matricule)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.section)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.adresse)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.pointRamassage)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.transport)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.telephone)}</td>
        </tr>
      `;
    });

    tableHtml += `</tbody></table>`;
    view.querySelector('#table-container').innerHTML = tableHtml;

  } catch (err) {
    view.querySelector('#table-container').innerHTML = `<div style="color: #ef4444;">Erreur de chargement. Veuillez vous reconnecter.</div>`;
  }
}

// ---------- View: Employee update form ----------
function renderEmployeeForm(emp) {
  const needsAdresse = !emp.adresse || emp.adresse.trim() === '';
  const needsPoint = !emp.pointRamassage || emp.pointRamassage.trim() === '';
  const needsTel = !emp.telephone || emp.telephone.trim() === '';
  const needsTransport = !emp.transport || emp.transport.trim() === '';

  const adresseHtml = needsAdresse ? `
    <label for="adresse">Adresse *</label>
    <input type="text" id="adresse" value="" placeholder="Votre adresse complète" required />
  ` : '';

  const pointHtml = needsPoint ? `
    <label for="pointRamassage">Point de ramassage *</label>
    <input type="text" id="pointRamassage" value="" placeholder="Ex: Aouama (Dakhla Bouhsain)" required />
  ` : '';

  const telHtml = needsTel ? `
    <label for="telephone">Numéro de téléphone *</label>
    <input type="tel" id="telephone" value="" placeholder="06XXXXXXXX" required />
  ` : '';

  const transportHtml = needsTransport ? `
    <label for="transport">Transport (si connu)</label>
    <input type="text" id="transport" value="" placeholder="Optionnel" />
  ` : '';

  const needsRemarques = !emp.remarques || emp.remarques.trim() === '';
  const remarquesHtml = needsRemarques ? `
    <label for="remarques">Remarques</label>
    <textarea id="remarques" placeholder="Optionnel"></textarea>
  ` : '';

  const hasFieldsToUpdate = needsAdresse || needsPoint || needsTel || needsTransport || needsRemarques;

  view.innerHTML = `
    <div class="animate-enter" style="max-width: 680px; margin: 0 auto;">
      <button class="back-btn" id="logout-btn">&larr; Se déconnecter</button>
      <div class="form-card">
        <h2>${escapeHtml(emp.nom)}</h2>
        <div class="meta">Matricule: ${escapeHtml(emp.matricule || '—')} · ${escapeHtml(emp.sectionraw || emp.section || '')} · ${escapeHtml(emp.categorie || '')}</div>
        
        ${hasFieldsToUpdate ? `
          <form id="emp-form">
            ${adresseHtml}
            ${pointHtml}
            ${telHtml}
            ${transportHtml}
            ${remarquesHtml}
            <button type="submit" class="submit-btn" id="save-btn">Enregistrer</button>
          </form>
        ` : `
          <div style="text-align: center; padding: 2rem 0; color: #10b981; font-weight: 500;">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 1rem;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            <p>Toutes vos informations sont à jour !</p>
          </div>
        `}
      </div>
    </div>
  `;

  view.querySelector('#logout-btn').addEventListener('click', () => {
    currentEmployee = null;
    init();
  });

  if (hasFieldsToUpdate) {
    view.querySelector('#emp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = view.querySelector('#save-btn');
      
      const payload = {
        id: emp.id,
        nom: emp._loginNom,
        adresse: needsAdresse ? view.querySelector('#adresse').value : emp.adresse,
        pointRamassage: needsPoint ? view.querySelector('#pointRamassage').value : emp.pointRamassage,
        telephone: needsTel ? view.querySelector('#telephone').value : emp.telephone,
        transport: needsTransport ? view.querySelector('#transport').value : emp.transport,
        remarques: needsRemarques ? view.querySelector('#remarques').value : emp.remarques,
      };
      
      if (!payload.adresse || !payload.pointRamassage || !payload.telephone) {
        alert('Merci de remplir au minimum: Adresse, Point de ramassage, et Téléphone.');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Enregistrement...';

      try {
        const updated = await api('/api/employee/secure', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        showToast('Enregistré ✓');
        // Update local state so filled fields disappear
        Object.assign(currentEmployee, updated);
        // Re-render to hide completed fields or show success message
        init();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Enregistrer';
        showToast('Erreur lors de la sauvegarde.', true);
      }
    });
  }
}
