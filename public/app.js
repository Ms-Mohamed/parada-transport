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
          <span style="margin: 0 10px; color: #ccc;">|</span>
          <a href="#" id="register-link" style="color: #10b981; text-decoration: none; font-size: 0.85rem; font-weight: 500;">Nouvel employé ?</a>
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

  view.querySelector('#register-link').addEventListener('click', (e) => {
    e.preventDefault();
    renderRegister();
  });
}

// ---------- View: Register ----------
function renderRegister() {
  view.innerHTML = `
    <div class="animate-enter" style="max-width: 680px; margin: 0 auto;">
      <button class="back-btn" id="back-to-login">&larr; Retour</button>
      <div class="form-card">
        <h2>Créer un profil</h2>
        <p style="margin-bottom: 20px; color: var(--text-muted); font-size: 0.9rem;">
          Vous êtes nouveau ? Entrez vos informations de base pour commencer.
        </p>
        <form id="register-form">
          <label for="reg-nom">Nom complet *</label>
          <input type="text" id="reg-nom" placeholder="Ex: John Doe" required />

          <label for="reg-matricule">Matricule (optionnel)</label>
          <input type="text" id="reg-matricule" placeholder="Votre matricule" />

          <label for="reg-section">Section (optionnel)</label>
          <input type="text" id="reg-section" placeholder="Ex: MAINTENANCE" />

          <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;" />

          <label for="reg-adresse">Adresse (optionnel)</label>
          <input type="text" id="reg-adresse" placeholder="Votre adresse complète" />

          <label for="reg-point">Point de ramassage (optionnel)</label>
          <input type="text" id="reg-point" placeholder="Ex: Aouama" />

          <label for="reg-tel">Numéro de téléphone (optionnel)</label>
          <input type="tel" id="reg-tel" placeholder="06XXXXXXXX" />

          <label for="reg-transport">Transport (optionnel)</label>
          <input type="text" id="reg-transport" placeholder="Optionnel" />

          <label for="reg-remarques">Remarques (optionnel)</label>
          <textarea id="reg-remarques" placeholder="Optionnel"></textarea>

          <button type="submit" class="submit-btn" id="reg-btn" style="background-color: #10b981;">S'inscrire</button>
        </form>
      </div>
    </div>
  `;

  view.querySelector('#back-to-login').addEventListener('click', () => {
    init();
  });

  view.querySelector('#register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = view.querySelector('#reg-nom').value.trim();
    const matricule = view.querySelector('#reg-matricule').value.trim();
    const section = view.querySelector('#reg-section').value.trim();
    const adresse = view.querySelector('#reg-adresse').value.trim();
    const pointRamassage = view.querySelector('#reg-point').value.trim();
    const telephone = view.querySelector('#reg-tel').value.trim();
    const transport = view.querySelector('#reg-transport').value.trim();
    const remarques = view.querySelector('#reg-remarques').value.trim();
    const btn = view.querySelector('#reg-btn');
    
    if (!nom) return;

    btn.disabled = true;
    btn.textContent = 'Création...';

    try {
      const res = await api('/api/employee/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom, matricule, section, adresse, pointRamassage, telephone, transport, remarques })
      });
      currentEmployee = res;
      currentEmployee._loginNom = nom;
      showToast('Profil créé ! Veuillez compléter les infos.');
      init();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "S'inscrire";
      if (err.message === 'already_exists') {
        showToast('Ce nom existe déjà. Essayez de vous connecter.', true);
      } else {
        showToast('Erreur lors de la création.', true);
      }
    }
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
        <div style="display: flex; align-items: center;">
          <button class="submit-btn" id="batch-delete-btn" style="margin: 0 10px 0 0; padding: 0.5rem 1rem; width: auto; background-color: #ef4444; display: none;">Supprimer (<span id="selected-count">0</span>)</button>
          <input type="text" id="admin-search" placeholder="Rechercher par nom..." style="padding: 0.5rem; margin-right: 15px; border: 1px solid #ddd; border-radius: 4px; width: 250px; font-size: 0.9rem;">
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

  let allEmployees = [];
  try {
    allEmployees = await api('/api/employees', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
  } catch (err) {
    view.querySelector('#table-container').innerHTML = `<div style="color: #ef4444;">Erreur de chargement. Veuillez vous reconnecter.</div>`;
    return;
  }

  const batchDeleteBtn = view.querySelector('#batch-delete-btn');
  if (batchDeleteBtn) {
    batchDeleteBtn.addEventListener('click', async () => {
      const selectedIds = Array.from(view.querySelectorAll('.row-checkbox:checked')).map(cb => cb.value);
      if (selectedIds.length === 0) return;
      if (confirm(`Êtes-vous sûr de vouloir supprimer ${selectedIds.length} employé(s) ?`)) {
        // Optimistic UI update
        allEmployees = allEmployees.filter(emp => !selectedIds.includes(String(emp.id)));
        
        // Re-apply search
        const searchInput = view.querySelector('#admin-search');
        const val = searchInput ? searchInput.value.toLowerCase().trim() : '';
        if (!val) renderTable(allEmployees);
        else {
          const searchWords = val.split(/\s+/);
          renderTable(allEmployees.filter(emp => searchWords.every(word => (emp.nom || '').toLowerCase().includes(word))));
        }
        
        if (batchDeleteBtn) batchDeleteBtn.style.display = 'none';

        api('/api/employee/delete-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
          body: JSON.stringify({ ids: selectedIds })
        }).then(() => {
          showToast(`${selectedIds.length} employé(s) supprimé(s)`);
        }).catch(() => {
          showToast('Erreur de synchronisation', true);
        });
      }
    });
  }

  function renderTable(data) {
    if (data.length === 0) {
      view.querySelector('#table-container').innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Aucun employé trouvé.</div>';
      return;
    }

    let tableHtml = `
      <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
        <thead>
          <tr style="border-bottom: 2px solid #eee;">
            <th style="padding: 12px; width: 40px; text-align: center;"><input type="checkbox" id="select-all" style="cursor: pointer;"></th>
            <th style="padding: 12px; min-width: 150px;">Nom complet</th>
            <th style="padding: 12px;">Matricule</th>
            <th style="padding: 12px;">Section</th>
            <th style="padding: 12px;">Adresse</th>
            <th style="padding: 12px;">Point Ramassage</th>
            <th style="padding: 12px;">Transport</th>
            <th style="padding: 12px;">Téléphone</th>
            <th style="padding: 12px; text-align: center;">Actions</th>
          </tr>
        </thead>
        <tbody>
    `;

    data.forEach(emp => {
      tableHtml += `
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 12px; text-align: center;"><input type="checkbox" class="row-checkbox" value="${emp.id}" style="cursor: pointer;"></td>
          <td style="padding: 12px; font-weight: 500; color: #111827;">${escapeHtml(emp.nom)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.matricule)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.section)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.adresse)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.pointRamassage)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.transport)}</td>
          <td style="padding: 12px;">${escapeHtml(emp.telephone)}</td>
          <td style="padding: 12px; text-align: center;">
            <button class="delete-btn" data-id="${emp.id}" style="background: none; border: none; color: #ef4444; cursor: pointer; padding: 4px 8px; border-radius: 4px;" title="Supprimer">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            </button>
          </td>
        </tr>
      `;
    });

    tableHtml += `</tbody></table>`;
    view.querySelector('#table-container').innerHTML = tableHtml;

    // Attach event listeners for delete buttons
    view.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        if (confirm('Êtes-vous sûr de vouloir supprimer cet employé ?')) {
          // Optimistic UI update: remove from global array
          allEmployees = allEmployees.filter(emp => String(emp.id) !== String(id));
          
          // Re-apply current search filter to update view immediately
          const searchInput = view.querySelector('#admin-search');
          const val = searchInput ? searchInput.value.toLowerCase().trim() : '';
          
          if (!val) {
            renderTable(allEmployees);
          } else {
            const searchWords = val.split(/\s+/);
            const filtered = allEmployees.filter(emp => {
              const nom = (emp.nom || '').toLowerCase();
              return searchWords.every(word => nom.includes(word));
            });
            renderTable(filtered);
          }

          // Background sync
          api(`/api/employee/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
          }).then(() => {
            showToast('Employé supprimé avec succès');
          }).catch(err => {
            showToast('Erreur de synchronisation (suppression)', true);
          });
        }
      });
    });

    const selectAllCb = view.querySelector('#select-all');
    const rowCbs = view.querySelectorAll('.row-checkbox');
    const updateBatchBtn = () => {
      const selected = Array.from(view.querySelectorAll('.row-checkbox:checked')).length;
      const bBtn = view.querySelector('#batch-delete-btn');
      const bSpan = view.querySelector('#selected-count');
      if (bBtn && bSpan) {
        if (selected > 0) {
          bBtn.style.display = 'inline-block';
          bSpan.textContent = selected;
        } else {
          bBtn.style.display = 'none';
        }
      }
    };

    if (selectAllCb) {
      selectAllCb.addEventListener('change', (e) => {
        rowCbs.forEach(cb => cb.checked = e.target.checked);
        updateBatchBtn();
      });
    }

    rowCbs.forEach(cb => {
      cb.addEventListener('change', () => {
        if (selectAllCb) {
          selectAllCb.checked = rowCbs.length > 0 && Array.from(view.querySelectorAll('.row-checkbox:checked')).length === rowCbs.length;
        }
        updateBatchBtn();
      });
    });
    updateBatchBtn(); // Reset button state on render
  }

  renderTable(allEmployees);

  view.querySelector('#admin-search').addEventListener('input', (e) => {
    const val = e.target.value.toLowerCase().trim();
    if (!val) {
      renderTable(allEmployees);
      return;
    }
    const searchWords = val.split(/\s+/);
    const filtered = allEmployees.filter(emp => {
      const nom = (emp.nom || '').toLowerCase();
      return searchWords.every(word => nom.includes(word));
    });
    renderTable(filtered);
  });
}

// ---------- View: Employee update form ----------
function renderEmployeeForm(emp) {
  const needsAdresse = !emp.adresse || emp.adresse.trim() === '';
  const needsPoint = !emp.pointRamassage || emp.pointRamassage.trim() === '';
  const needsTel = !emp.telephone || emp.telephone.trim() === '';
  const needsTransport = !emp.transport || emp.transport.trim() === '';

  const adresseHtml = needsAdresse ? `
    <label for="adresse">Adresse (optionnel)</label>
    <input type="text" id="adresse" value="" placeholder="Votre adresse complète" />
  ` : '';

  const pointHtml = needsPoint ? `
    <label for="pointRamassage">Point de ramassage (optionnel)</label>
    <input type="text" id="pointRamassage" value="" placeholder="Ex: Aouama (Dakhla Bouhsain)" />
  ` : '';

  const telHtml = needsTel ? `
    <label for="telephone">Numéro de téléphone (optionnel)</label>
    <input type="tel" id="telephone" value="" placeholder="06XXXXXXXX" />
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
