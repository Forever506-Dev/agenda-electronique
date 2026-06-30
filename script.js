/* ============================================================
   script.js — Agenda Électronique (avec calendrier annuel)
   ------------------------------------------------------------
   Sommaire :
   1) Données + sauvegarde (localStorage)
   2) Outils de date (en heure locale)
   3) Formulaire : ajout ET modification d'un événement
   4) Liste : affichage, filtres, jour sélectionné
   5) Calendrier : vue MOIS et vue ANNÉE, navigation
   6) Actions sur les cartes (cocher / supprimer / éditer)
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ====================== Éléments de la page ====================== */
  const form        = document.getElementById('eventForm');
  const formPanel   = document.getElementById('formPanel');
  const formTitle   = document.getElementById('formTitle');
  const submitBtn   = document.getElementById('submitBtn');
  const cancelBtn   = document.getElementById('cancelEdit');

  const titleInput  = document.getElementById('title');
  const dateInput   = document.getElementById('date');
  const timeInput   = document.getElementById('time');
  const catInput    = document.getElementById('category');
  const reminderInput = document.getElementById('reminder');
  const noteInput   = document.getElementById('note');

  const listEl      = document.getElementById('eventList');
  const emptyState  = document.getElementById('emptyState');
  const filtersEl   = document.getElementById('filters');
  const listTitle   = document.getElementById('listTitle');
  const dayBar      = document.getElementById('dayFilterBar');
  const dayBarLabel = document.getElementById('dayFilterLabel');
  const clearDayBtn = document.getElementById('clearDay');

  const todayEl     = document.getElementById('today');
  const statTotal   = document.getElementById('statTotal');
  const statUpcoming= document.getElementById('statUpcoming');
  const statDone    = document.getElementById('statDone');

  // Calendrier
  const calTitle    = document.getElementById('calTitle');
  const calGrid     = document.getElementById('calGrid');
  const calMonth    = document.getElementById('calMonth');
  const calYear     = document.getElementById('calYear');
  const prevBtn     = document.getElementById('prevBtn');
  const nextBtn     = document.getElementById('nextBtn');
  const todayBtn    = document.getElementById('todayBtn');
  const viewToggle  = document.getElementById('viewToggle');

  const STORAGE_KEY = 'agenda.events';

  /* ====================== État de l'application ====================== */
  let events        = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  let currentFilter = 'all';     // 'all' | 'upcoming' | 'done'
  let selectedDay   = null;      // "AAAA-MM-JJ" ou null (jour cliqué dans le calendrier)
  let editingId     = null;      // id de l'événement en cours de modification, ou null
  let viewMode      = 'month';   // 'month' | 'year'

  const now      = new Date();
  let viewYear   = now.getFullYear();   // année affichée par le calendrier
  let viewMonth  = now.getMonth();      // mois affiché (0 = janvier)

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  }

  /* ====================== Outils de date (heure LOCALE) ====================== */
  const NOMS = { travail: 'Travail', perso: 'Personnel', sante: 'Santé', etudes: 'Études', autre: 'Autre' };
  const REMINDERS = { 0: "à l'heure", 10: '10 min avant', 30: '30 min avant', 60: '1 h avant', 1440: '1 jour avant' };
  const moisAnneeFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
  const moisFmt      = new Intl.DateTimeFormat('fr-FR', { month: 'long' });
  const longFmt      = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // "AAAA-MM-JJ" à partir d'une date, en heure locale (pas d'UTC).
  function isoDay(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const j = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${j}`;
  }
  // "AAAA-MM-JJ" -> objet Date local.
  function parseLocal(iso) {
    const [y, m, j] = iso.split('-').map(Number);
    return new Date(y, m - 1, j);
  }
  const todayIso = isoDay(new Date());

  // Met une majuscule à la première lettre.
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Libellé lisible d'une date ("Aujourd'hui", "Demain", sinon date complète).
  function labelForDate(iso) {
    const diff = Math.round((parseLocal(iso) - parseLocal(todayIso)) / 86400000);
    if (diff === 0)  return "Aujourd'hui";
    if (diff === 1)  return "Demain";
    if (diff === -1) return "Hier";
    return cap(longFmt.format(parseLocal(iso)));
  }

  // Indice du jour de la semaine, lundi = 0 ... dimanche = 6.
  function weekdayMondayFirst(d) { return (d.getDay() + 6) % 7; }

  // Affiche la date du jour dans l'en-tête.
  todayEl.textContent = cap(longFmt.format(new Date()));

  /* ====================== Index : événements par jour ====================== */
  // Construit un objet { "AAAA-MM-JJ": [événements...] } pour le calendrier.
  function buildEventsByDay() {
    const map = {};
    events.forEach((ev) => {
      (map[ev.date] = map[ev.date] || []).push(ev);
    });
    return map;
  }

  /* ====================== FORMULAIRE : ajout ou modification ====================== */
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    // Rappel : 'none' -> pas de rappel (null), sinon nombre de minutes avant.
    const reminderVal = reminderInput.value === 'none' ? null : Number(reminderInput.value);

    const donnees = {
      title: titleInput.value.trim(),
      date: dateInput.value,
      time: timeInput.value,
      category: catInput.value,
      note: noteInput.value.trim(),
      reminder: reminderVal
    };

    if (editingId !== null) {
      // Mode modification : on met à jour l'événement existant.
      const ev = events.find((x) => x.id === editingId);
      if (ev) Object.assign(ev, donnees, { notified: false });
      exitEditMode();
    } else {
      // Mode ajout : on crée un nouvel événement.
      events.push({ id: Date.now(), done: false, notified: false, ...donnees });
      // On amène le calendrier sur le mois du nouvel événement.
      const d = parseLocal(donnees.date);
      viewYear = d.getFullYear();
      viewMonth = d.getMonth();
    }

    // Si un rappel est demandé, on s'assure d'avoir l'autorisation de notifier.
    if (reminderVal !== null) demanderPermissionNotif();

    save();
    form.reset();
    refresh();
    checkReminders();   // vérifie tout de suite (utile si le rappel est déjà dû)
    titleInput.focus();
  });

  // Passe le formulaire en mode "modification".
  function startEdit(id) {
    const ev = events.find((x) => x.id === id);
    if (!ev) return;
    editingId = id;
    titleInput.value = ev.title;
    dateInput.value  = ev.date;
    timeInput.value  = ev.time || '';
    catInput.value   = ev.category;
    reminderInput.value = (ev.reminder == null) ? 'none' : String(ev.reminder);
    noteInput.value  = ev.note || '';

    formTitle.textContent = "Modifier l'événement";
    submitBtn.textContent = "Enregistrer";
    cancelBtn.hidden = false;
    formPanel.classList.add('editing');
    titleInput.focus();
    formPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Revient au mode "ajout".
  function exitEditMode() {
    editingId = null;
    formTitle.textContent = "Ajouter un événement";
    submitBtn.textContent = "+ Ajouter à l'agenda";
    cancelBtn.hidden = true;
    formPanel.classList.remove('editing');
  }

  cancelBtn.addEventListener('click', () => { form.reset(); exitEditMode(); });

  /* ====================== FILTRES (Tous / À venir / Terminés) ====================== */
  filtersEl.addEventListener('click', (e) => {
    const b = e.target.closest('.filter');
    if (!b) return;
    currentFilter = b.dataset.filter;
    filtersEl.querySelectorAll('.filter').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    renderList();
  });

  // Bouton "Voir tout" : annule le jour sélectionné.
  clearDayBtn.addEventListener('click', () => {
    selectedDay = null;
    refresh();
  });

  /* ====================== Clic sur une carte (cocher / supprimer / éditer) ====================== */
  listEl.addEventListener('click', (e) => {
    const carte = e.target.closest('.event');
    if (!carte) return;
    const id = Number(carte.dataset.id);

    if (e.target.classList.contains('event-check')) {
      const ev = events.find((x) => x.id === id);
      if (ev) { ev.done = !ev.done; save(); refresh(); }
      return;
    }
    if (e.target.classList.contains('event-delete')) {
      events = events.filter((x) => x.id !== id);
      if (editingId === id) exitEditMode();
      save(); refresh();
      return;
    }
    // Clic ailleurs sur la carte -> modification.
    if (e.target.closest('.event-body')) startEdit(id);
  });

  /* ====================== NAVIGATION DU CALENDRIER ====================== */
  prevBtn.addEventListener('click', () => { stepCalendar(-1); });
  nextBtn.addEventListener('click', () => { stepCalendar(1); });

  // Recule / avance d'un mois (vue mois) ou d'une année (vue année).
  function stepCalendar(dir) {
    if (viewMode === 'year') {
      viewYear += dir;
    } else {
      viewMonth += dir;
      if (viewMonth < 0)  { viewMonth = 11; viewYear--; }
      if (viewMonth > 11) { viewMonth = 0;  viewYear++; }
    }
    renderCalendar();
  }

  // Revient au mois courant et sélectionne aujourd'hui.
  todayBtn.addEventListener('click', () => {
    viewMode = 'month';
    setToggle('month');
    viewYear = now.getFullYear();
    viewMonth = now.getMonth();
    selectedDay = todayIso;
    dateInput.value = todayIso;
    refresh();
  });

  // Bascule entre vue Mois et vue Année.
  viewToggle.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    viewMode = b.dataset.view;
    setToggle(viewMode);
    renderCalendar();
  });
  function setToggle(mode) {
    viewToggle.querySelectorAll('button').forEach((x) =>
      x.classList.toggle('active', x.dataset.view === mode));
  }

  // Sélectionne un jour (clic dans le calendrier).
  function selectDay(iso) {
    selectedDay = (selectedDay === iso) ? null : iso; // re-cliquer désélectionne
    if (selectedDay) dateInput.value = selectedDay;   // pré-remplit le formulaire
    refresh();
  }

  /* ====================== AFFICHAGE DU CALENDRIER ====================== */
  function renderCalendar() {
    if (viewMode === 'year') {
      calMonth.hidden = true;
      calYear.hidden  = false;
      calTitle.textContent = viewYear;
      renderYearView();
    } else {
      calMonth.hidden = false;
      calYear.hidden  = true;
      calTitle.textContent = cap(moisAnneeFmt.format(new Date(viewYear, viewMonth, 1)));
      renderMonthView();
    }
  }

  // ---- Vue MOIS : grille de 6 semaines ----
  function renderMonthView() {
    const byDay = buildEventsByDay();
    calGrid.innerHTML = '';

    const premier    = new Date(viewYear, viewMonth, 1);
    const offset     = weekdayMondayFirst(premier);                  // cases avant le 1er
    const nbJours    = new Date(viewYear, viewMonth + 1, 0).getDate(); // jours du mois
    const totalCells = Math.ceil((offset + nbJours) / 7) * 7;          // multiple de 7

    for (let i = 0; i < totalCells; i++) {
      const numero = i - offset + 1;                 // numéro du jour (peut être hors mois)
      const date   = new Date(viewYear, viewMonth, numero);
      const iso    = isoDay(date);

      const cell = document.createElement('div');
      cell.className = 'cal-day';
      if (date.getMonth() !== viewMonth) cell.classList.add('other-month');
      if (iso === todayIso)              cell.classList.add('today');
      if (iso === selectedDay)           cell.classList.add('selected');

      // Numéro du jour
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = date.getDate();
      cell.appendChild(num);

      // Points de couleur pour les événements du jour (3 max + compteur)
      const evs = byDay[iso] || [];
      if (evs.length) {
        const dots = document.createElement('div');
        dots.className = 'cal-dots';
        evs.slice(0, 3).forEach((ev) => {
          const d = document.createElement('span');
          d.className = `dot cat-${ev.category}`;
          dots.appendChild(d);
        });
        if (evs.length > 3) {
          const more = document.createElement('span');
          more.className = 'cal-more';
          more.textContent = `+${evs.length - 3}`;
          dots.appendChild(more);
        }
        cell.appendChild(dots);
      }

      cell.addEventListener('click', () => {
        // Si on clique un jour d'un autre mois, on s'y déplace.
        if (date.getMonth() !== viewMonth) { viewYear = date.getFullYear(); viewMonth = date.getMonth(); }
        selectDay(iso);
      });
      calGrid.appendChild(cell);
    }
  }

  // ---- Vue ANNÉE : 12 mini-mois ----
  function renderYearView() {
    const byDay = buildEventsByDay();
    calYear.innerHTML = '';
    const initiales = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

    for (let m = 0; m < 12; m++) {
      const mini = document.createElement('div');
      mini.className = 'mini-month';

      // Titre cliquable -> ouvre la vue mois correspondante.
      const titre = document.createElement('div');
      titre.className = 'mini-title';
      titre.textContent = cap(moisFmt.format(new Date(viewYear, m, 1)));
      titre.addEventListener('click', () => {
        viewMode = 'month'; setToggle('month');
        viewMonth = m; renderCalendar();
      });
      mini.appendChild(titre);

      // En-tête des initiales de jours
      const wd = document.createElement('div');
      wd.className = 'mini-weekdays';
      initiales.forEach((l) => { const s = document.createElement('span'); s.textContent = l; wd.appendChild(s); });
      mini.appendChild(wd);

      // Grille des jours
      const grid = document.createElement('div');
      grid.className = 'mini-grid';
      const offset  = weekdayMondayFirst(new Date(viewYear, m, 1));
      const nbJours = new Date(viewYear, m + 1, 0).getDate();

      for (let i = 0; i < offset; i++) {
        const vide = document.createElement('span');
        vide.className = 'mini-day empty';
        grid.appendChild(vide);
      }
      for (let j = 1; j <= nbJours; j++) {
        const iso = isoDay(new Date(viewYear, m, j));
        const cell = document.createElement('span');
        cell.className = 'mini-day';
        if (iso === todayIso)  cell.classList.add('today');
        if (byDay[iso])        cell.classList.add('has-events');
        cell.textContent = j;
        cell.addEventListener('click', () => {
          viewMode = 'month'; setToggle('month');
          viewMonth = m;
          selectDay(iso);
        });
        grid.appendChild(cell);
      }
      mini.appendChild(grid);
      calYear.appendChild(mini);
    }
  }

  /* ====================== AFFICHAGE DE LA LISTE ====================== */
  function renderList() {
    // 1) Filtrage
    let visibles = events.filter((ev) => {
      if (selectedDay && ev.date !== selectedDay) return false;
      if (currentFilter === 'done')     return ev.done;
      if (currentFilter === 'upcoming') return !ev.done && ev.date >= todayIso;
      return true;
    });

    // 2) Tri chronologique (date puis heure)
    visibles.sort((a, b) =>
      (a.date + (a.time || '00:00')).localeCompare(b.date + (b.time || '00:00')));

    // 3) Statistiques (sur l'ensemble des événements)
    statTotal.textContent    = events.length;
    statDone.textContent     = events.filter((e) => e.done).length;
    statUpcoming.textContent = events.filter((e) => !e.done && e.date >= todayIso).length;

    // 4) Bandeau "jour sélectionné"
    if (selectedDay) {
      dayBar.hidden = false;
      dayBarLabel.textContent = labelForDate(selectedDay);
      listTitle.textContent = 'Événements du jour';
    } else {
      dayBar.hidden = true;
      listTitle.textContent = 'Mes événements';
    }

    // 5) Rendu
    listEl.innerHTML = '';
    if (visibles.length === 0) {
      emptyState.style.display = 'block';
      emptyState.querySelector('p').innerHTML = selectedDay
        ? "Aucun événement ce jour-là.<br />Ajoute-en un à gauche !"
        : "Aucun événement pour le moment.<br />Ajoute ton premier événement à gauche !";
      return;
    }
    emptyState.style.display = 'none';

    // Regroupement par date
    const groupes = {};
    visibles.forEach((ev) => { (groupes[ev.date] = groupes[ev.date] || []).push(ev); });

    Object.keys(groupes).forEach((dateIso) => {
      const groupe = document.createElement('div');
      groupe.className = 'date-group';

      const label = document.createElement('div');
      label.className = 'date-group-label';
      label.textContent = labelForDate(dateIso);
      groupe.appendChild(label);

      groupes[dateIso].forEach((ev) => groupe.appendChild(carteEvenement(ev)));
      listEl.appendChild(groupe);
    });
  }

  // Crée la carte HTML d'un événement.
  function carteEvenement(ev) {
    const carte = document.createElement('div');
    carte.className = `event cat-${ev.category}` + (ev.done ? ' done' : '');
    carte.dataset.id = ev.id;

    const heure = ev.time ? `🕐 ${ev.time}` : '';
    const rappel = (ev.reminder != null)
      ? `<span class="event-reminder">🔔 ${REMINDERS[ev.reminder] || 'rappel'}</span>`
      : '';
    carte.innerHTML = `
      <input type="checkbox" class="event-check" ${ev.done ? 'checked' : ''} aria-label="Marquer comme fait" />
      <div class="event-body" title="Cliquer pour modifier">
        <div class="event-title">${escapeHtml(ev.title)}</div>
        <div class="event-meta">
          <span class="event-cat-tag">${NOMS[ev.category] || 'Autre'}</span>
          ${heure ? `<span>${heure}</span>` : ''}
          ${rappel}
        </div>
        ${ev.note ? `<div class="event-note">${escapeHtml(ev.note)}</div>` : ''}
      </div>
      <button class="event-delete" aria-label="Supprimer">🗑️</button>
    `;
    return carte;
  }

  // Protection contre l'injection de HTML (faille XSS).
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* ====================== RAPPELS (notifications) ====================== */
  const toastsEl = document.getElementById('toasts');

  // Demande l'autorisation d'afficher des notifications système (une seule fois).
  function demanderPermissionNotif() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  // Date/heure complète d'un événement (heure par défaut 09:00 si non renseignée).
  function dateHeureEvenement(ev) {
    const [y, m, j] = ev.date.split('-').map(Number);
    const [hh, mm] = (ev.time || '09:00').split(':').map(Number);
    return new Date(y, m - 1, j, hh, mm, 0);
  }

  // Affiche un toast + une notification système (si autorisée).
  function notifierEvenement(ev) {
    const corps = ev.title + (ev.time ? ' · ' + ev.time : '');
    afficherToast('Rappel', corps);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('🔔 Rappel — Agenda', { body: corps });
    }
  }

  // Vérifie les événements et déclenche les rappels arrivés à échéance.
  function checkReminders() {
    const maintenant = Date.now();
    let changed = false;
    events.forEach((ev) => {
      if (ev.reminder == null || ev.notified || ev.done) return;
      const debut  = dateHeureEvenement(ev).getTime();
      const rappel = debut - ev.reminder * 60000;
      // On notifie si l'heure du rappel est passée, mais pas trop après le début.
      if (maintenant >= rappel && maintenant <= debut + 5 * 60000) {
        notifierEvenement(ev);
        ev.notified = true;
        changed = true;
      }
    });
    if (changed) { save(); renderList(); }
  }

  // Crée une petite notification visuelle en bas à droite.
  function afficherToast(titre, corps) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `
      <span class="toast-icon">🔔</span>
      <div>
        <div class="toast-title"></div>
        <div class="toast-body"></div>
      </div>`;
    t.querySelector('.toast-title').textContent = titre;
    t.querySelector('.toast-body').textContent = corps;
    toastsEl.appendChild(t);
    setTimeout(() => { t.classList.add('hide'); setTimeout(() => t.remove(), 300); }, 8000);
  }

  /* ====================== Rafraîchissement global ====================== */
  function refresh() {
    renderCalendar();
    renderList();
  }

  /* ====================== Démarrage ====================== */
  refresh();

  // Rappels : si des événements en ont, on (re)demande l'autorisation,
  // on vérifie tout de suite, puis toutes les 30 secondes.
  if (events.some((ev) => ev.reminder != null)) demanderPermissionNotif();
  checkReminders();
  setInterval(checkReminders, 30000);
});
