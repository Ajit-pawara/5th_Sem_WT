/* ==========================================================================
   FLMS — Faculty Leave Management System
   Vanilla JS · no framework · no build step
   --------------------------------------------------------------------------
   Structure
     1. Utils          6. Notifications     11. Clock
     2. Data + Store   7. Command palette   12. Counters & charts
     3. Domain logic   8. Theme             13. Renderers
     4. Toasts         9. Counters          14. Router / auth / events
     5. Modal         10. Confetti
   Pure logic in §3 is exported on window.FLMS so tests.html can unit-test it.
   ========================================================================== */
(function () {
  'use strict';

  /* ══════════════════════════════════════════════════ 1. UTILS ══════════ */
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const icon = (name, cls = 'icon icon-sm') => `<svg class="${cls}"><use href="#i-${name}"></use></svg>`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => new Date(`${s}T00:00:00`);

  /** Whole days between two ISO dates, inclusive. Returns 0 when invalid. */
  function dayCount(from, to) {
    if (!from || !to) return 0;
    const a = parseISO(from), b = parseISO(to);
    if (isNaN(a) || isNaN(b)) return 0;
    const n = Math.round((b - a) / 86400000) + 1;
    return n > 0 ? n : 0;
  }
  const fmtDate = (s) => parseISO(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtShort = (s) => parseISO(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  const monthName = (m) => new Date(2000, m, 1).toLocaleDateString('en-US', { month: 'short' });
  const relTime = (s) => {
    const diff = Date.now() - parseISO(s).getTime();
    const mins = Math.round(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`;
    const days = Math.round(hrs / 24);
    if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
    const mo = Math.round(days / 30);
    return `${mo} month${mo > 1 ? 's' : ''} ago`;
  };
  const debounce = (fn, ms = 180) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const greetFor = (h) => (h < 5 ? 'Working late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night');
  const todayISO = () => iso(new Date());

  const LEAVE_META = {
    'Casual Leave':     { short: 'CL', tint: 't-brand',  color: '#6366f1' },
    'Sick Leave':       { short: 'SL', tint: 't-rose',   color: '#f43f5e' },
    'Earned Leave':     { short: 'EL', tint: 't-green',  color: '#10b981' },
    'Emergency Leave':  { short: 'EM', tint: 't-amber',  color: '#f59e0b' },
    'Special Leave':    { short: 'SP', tint: 't-sky',    color: '#0ea5e9' },
  };
  const ENTITLEMENT = { 'Casual Leave': 10, 'Sick Leave': 8, 'Earned Leave': 12, 'Emergency Leave': 5, 'Special Leave': 3 };
  const STATUS_ICON = { Approved: 'check-circle', Pending: 'clock', Rejected: 'x-circle' };
  const STATUS_TINT = { Approved: 't-green', Pending: 't-amber', Rejected: 't-rose' };

  /* ═══════════════════════════════════════════ 2. DATA + STORE ═════════ */
  const DAY = 86400000;
  const day = (offset) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setTime(d.getTime() + offset * DAY); return iso(d); };

  const SEED_FACULTY = [
    { id: 'F001', name: 'Robin Pawara',  dept: 'Information Technology', desig: 'Assistant Professor', email: 'robin@gcek.ac.in',   phone: '+91 98765 43210', joined: '12 July 2022',     empId: 'GCEK-IT-102', avatar: 'avatar-robin.svg',  address: 'Dept. of IT, GCEK Karad' },
    { id: 'F002', name: 'Anita Deshmukh', dept: 'Information Technology', desig: 'Professor & HOD',      email: 'anita@gcek.ac.in',   phone: '+91 98230 11223', joined: '04 June 2015',      empId: 'GCEK-IT-001', avatar: 'avatar-anita.svg',  address: 'Dept. of IT, GCEK Karad' },
    { id: 'F003', name: 'Suresh Patil',   dept: 'Mechanical Engineering', desig: 'Associate Professor', email: 'suresh@gcek.ac.in',  phone: '+91 97650 44556', joined: '19 August 2018',    empId: 'GCEK-ME-207', avatar: 'avatar-suresh.svg', address: 'Dept. of ME, GCEK Karad' },
    { id: 'F004', name: 'Kavita Shinde',  dept: 'Civil Engineering',      desig: 'Assistant Professor', email: 'kavita@gcek.ac.in',  phone: '+91 90960 77889', joined: '25 January 2020',    empId: 'GCEK-CE-114', avatar: 'avatar-kavita.svg', address: 'Dept. of CE, GCEK Karad' },
    { id: 'F005', name: 'Vikram Jadhav',  dept: 'Electrical Engineering', desig: 'Lecturer',             email: 'vikram@gcek.ac.in',  phone: '+91 88880 33221', joined: '02 September 2023',  empId: 'GCEK-EE-330', avatar: 'avatar-vikram.svg', address: 'Dept. of EE, GCEK Karad' },
    { id: 'F006', name: 'Meera Joshi',    dept: 'Computer Engineering',  desig: 'Assistant Professor', email: 'meera@gcek.ac.in',   phone: '+91 99700 66554', joined: '11 November 2019',   empId: 'GCEK-CO-088', avatar: 'avatar-kavita.svg', address: 'Dept. of CE(Comp), GCEK Karad' },
  ];

  const ME = 'F001';
  const SEED_LEAVES = [
    // ---- Robin (faculty view) : approved ----
    { id: 101, fid: ME, type: 'Earned Leave', from: day(-131), to: day(-128), applied: day(-138), status: 'Approved', reason: 'Family function out of town', decided: day(-136) },
    { id: 102, fid: ME, type: 'Sick Leave',   from: day(-122), to: day(-122), applied: day(-122), status: 'Approved', reason: 'Down with viral fever',       decided: day(-122) },
    { id: 103, fid: ME, type: 'Casual Leave', from: day(-100), to: day(-99),  applied: day(-104), status: 'Approved', reason: 'Personal documentation work',  decided: day(-103) },
    { id: 104, fid: ME, type: 'Casual Leave', from: day(-76),  to: day(-76),  applied: day(-80),  status: 'Approved', reason: 'Bank work and home shifting',  decided: day(-79) },
    { id: 105, fid: ME, type: 'Earned Leave', from: day(-65),  to: day(-62),  applied: day(-72),  status: 'Approved', reason: 'Village work at native place',decided: day(-71) },
    { id: 106, fid: ME, type: 'Casual Leave', from: day(-46),  to: day(-45),  applied: day(-49),  status: 'Approved', reason: 'Two days for house renovation',decided: day(-48) },
    { id: 107, fid: ME, type: 'Sick Leave',   from: day(-30),  to: day(-29),  applied: day(-30),  status: 'Approved', reason: 'Severe migraine, doctor advised rest', decided: day(-30) },
    { id: 108, fid: ME, type: 'Emergency Leave', from: day(-24), to: day(-24), applied: day(-24), status: 'Approved', reason: 'Urgent family emergency at home',    decided: day(-24) },
    { id: 109, fid: ME, type: 'Casual Leave', from: day(-25),  to: day(-24),  applied: day(-30),  status: 'Rejected', reason: 'Clashed with internal exam duty',   decided: day(-29) },
    { id: 110, fid: ME, type: 'Earned Leave', from: day(-58),  to: day(-57),  applied: day(-62),  status: 'Rejected', reason: 'Study leave already sanctioned',     decided: day(-61) },
    { id: 111, fid: ME, type: 'Casual Leave', from: day(5),    to: day(7),    applied: day(-2),   status: 'Pending',  reason: 'Attending cousin’s wedding in Pune' },
    { id: 112, fid: ME, type: 'Sick Leave',   from: day(2),    to: day(2),    applied: day(0),    status: 'Pending',  reason: 'Dental procedure at city clinic' },
    { id: 113, fid: ME, type: 'Earned Leave', from: day(21),   to: day(24),   applied: day(-1),   status: 'Pending',  reason: 'Annual trip with family' },
    // ---- other faculty (admin view) ----
    { id: 201, fid: 'F002', type: 'Sick Leave',      from: day(-7),  to: day(-6), applied: day(-8),  status: 'Approved', reason: 'Post-operative recovery', decided: day(-8) },
    { id: 202, fid: 'F003', type: 'Casual Leave',    from: day(-24), to: day(-23),applied: day(-28), status: 'Approved', reason: 'Home renovation work',   decided: day(-27) },
    { id: 203, fid: 'F004', type: 'Earned Leave',    from: day(-14), to: day(-10),applied: day(-20), status: 'Approved', reason: 'Medical leave for parent',decided: day(-19) },
    { id: 204, fid: 'F005', type: 'Emergency Leave', from: day(0),   to: day(0),  applied: day(-1),  status: 'Approved', reason: 'Vehicle breakdown on highway', decided: day(-1) },
    { id: 205, fid: 'F002', type: 'Casual Leave',    from: day(-18), to: day(-18),applied: day(-21), status: 'Approved', reason: 'Daughter school admission',decided: day(-20) },
    { id: 206, fid: 'F006', type: 'Earned Leave',    from: day(-52), to: day(-48),applied: day(-58), status: 'Approved', reason: 'Conference travel abroad',  decided: day(-57) },
    { id: 207, fid: 'F003', type: 'Casual Leave',    from: day(9),   to: day(10), applied: day(1),   status: 'Pending',  reason: 'Sister’s engagement ceremony' },
    { id: 208, fid: 'F004', type: 'Sick Leave',      from: day(12),  to: day(12), applied: day(1),   status: 'Pending',  reason: 'Food poisoning' },
    { id: 209, fid: 'F006', type: 'Casual Leave',    from: day(-10), to: day(-9), applied: day(-13), status: 'Rejected', reason: 'University examination duty', decided: day(-12) },
    { id: 210, fid: 'F005', type: 'Special Leave',   from: day(28),  to: day(29), applied: day(3),   status: 'Pending',  reason: 'Attending a national workshop' },
  ];

  const Store = {
    KEY: 'flms.v2',
    read() {
      try { return JSON.parse(localStorage.getItem(Store.KEY)) || null; } catch { return null; }
    },
    write(data) { localStorage.setItem(Store.KEY, JSON.stringify(data)); },
    reset() { localStorage.removeItem(Store.KEY); location.reload(); },
  };

  let state = Store.read() || {
    leaves: SEED_LEAVES.map((l) => ({ ...l, days: dayCount(l.from, l.to) })),
    profile: { ...SEED_FACULTY[0] },
    faculty: SEED_FACULTY,
    theme: null, // null = follow system
    readNotifs: [],
  };
  const save = () => Store.write(state);

  const me = () => state.profile;
  const faculty = (id) => state.faculty.find((f) => f.id === id) || SEED_FACULTY[0];
  const myLeaves = () => state.leaves.filter((l) => l.fid === ME);
  const visibleLeaves = () => (currentUser === 'admin' ? state.leaves : myLeaves());

  let currentUser = null;   // 'faculty' | 'admin'
  let calRef = new Date();

  /* ═════════════════════════════════════════ 3. DOMAIN LOGIC ══════════ */
  const Domain = {
    dayCount,
    inRange(dateStr, from, to) { return dateStr >= from && dateStr <= to; },
    leavesOn(dateStr, leaves) {
      return leaves.filter((l) => l.status !== 'Rejected' && Domain.inRange(dateStr, l.from, l.to));
    },
    statusCounts(leaves) {
      return {
        total: leaves.length,
        approved: leaves.filter((l) => l.status === 'Approved').length,
        pending: leaves.filter((l) => l.status === 'Pending').length,
        rejected: leaves.filter((l) => l.status === 'Rejected').length,
      };
    },
    /** Entitlement minus approved days actually consumed. */
    balance(leaves, type) {
      const entitled = ENTITLEMENT[type] ?? 0;
      const used = leaves
        .filter((l) => l.type === type && l.status === 'Approved')
        .reduce((sum, l) => sum + l.days, 0);
      return { type, entitled, used, left: Math.max(0, entitled - used) };
    },
    allBalances(leaves) { return Object.keys(ENTITLEMENT).map((t) => Domain.balance(leaves, t)); },
    daysTaken(leaves) { return leaves.filter((l) => l.status === 'Approved').reduce((s, l) => s + l.days, 0); },
    byType(leaves) {
      const map = {};
      Object.keys(LEAVE_META).forEach((t) => { map[t] = { type: t, count: 0, days: 0 }; });
      leaves.forEach((l) => { if (map[l.type]) { map[l.type].count++; map[l.type].days += l.days; } });
      return Object.values(map).filter((r) => r.count > 0);
    },
    /** Days applied per month for the trailing `n` months up to the current month. */
    monthlyTrend(leaves, n = 8) {
      const now = new Date();
      const out = [];
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
        const days = leaves
          .filter((l) => l.from.slice(0, 7) === key)
          .reduce((s, l) => s + l.days, 0);
        out.push({ key, label: monthName(d.getMonth()), days, isNow: i === 0 });
      }
      return out;
    },
    search(leaves, query, status) {
      const q = (query || '').trim().toLowerCase();
      return leaves.filter((l) => {
        if (status && status !== 'All' && l.status !== status) return false;
        if (!q) return true;
        const f = faculty(l.fid);
        return `${l.type} ${l.reason} ${l.status} ${fmtDate(l.from)} ${fmtDate(l.to)} ${f.name} ${f.dept}`
          .toLowerCase().includes(q);
      });
    },
    sort(list, key = 'from') {
      return [...list].sort((a, b) => (a[key] < b[key] ? 1 : a[key] > b[key] ? -1 : b.id - a.id));
    },
    upcoming(leaves) {
      const t = todayISO();
      return Domain.sort(leaves.filter((l) => l.to >= t && l.status !== 'Rejected'));
    },
    validate(form) {
      const errors = [];
      const from = form.from, to = form.to, reason = (form.reason || '').trim();
      if (!from) errors.push('Pick a "from" date.');
      if (!to) errors.push('Pick a "to" date.');
      if (from && to && dayCount(from, to) === 0) errors.push('The "to" date must be on or after the "from" date.');
      if (reason.length < 10) errors.push('Please write a slightly longer reason (at least 10 characters).');
      if (from && from < todayISO() && !form.allowPast) errors.push('Leave cannot start in the past.');
      return errors;
    },
    canApprove(role) { return role === 'admin'; },
    /* `s` is used to pick a class from a fixed map — never interpolated raw,
       so an unexpected status string cannot inject markup into the attribute. */
    statusBadge(s) {
      const cls = { Approved: 'approved', Pending: 'pending', Rejected: 'rejected' }[s] || 'pending';
      return `<span class="status ${cls}">${esc(s)}</span>`;
    },
    typeTag(type) {
      const m = LEAVE_META[type] || LEAVE_META['Casual Leave'];
      const name = LEAVE_META[type] ? type : 'Casual Leave';
      return `<span class="type-tag"><i style="--tint:${m.color}"></i>${esc(name)}</span>`;
    },
    initials(name) {
      return name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    },
  };

  /* ═════════════════════════════════════════════ 4. TOASTS ════════════ */
  const TINTS = { success: 't-green', error: 't-rose', info: 't-brand', warn: 't-amber' };
  function toast(msg, type = 'success', title = null) {
    const map = {
      success: ['check-circle', 'Done'], error: ['x-circle', 'Problem'],
      info: ['info', 'Heads up'], warn: ['alert', 'Careful'],
    };
    const [ic, defTitle] = map[type] || map.info;
    const host = $('toastHost');
    if (!host) return;                      // logic-only pages (tests.html) have no toast host
    const t = document.createElement('div');
    t.className = `toast ${TINTS[type] || TINTS.info}`;
    t.innerHTML = `
      <span class="ic">${icon(ic)}</span>
      <div><b>${esc(title || defTitle)}</b><p>${esc(msg)}</p></div>
      <button class="x" aria-label="Dismiss">${icon('x', 'icon icon-sm')}</button>
      <i class="life" style="animation-duration:4200ms"></i>`;
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 220); };
    t.querySelector('.x').onclick = kill;
    host.appendChild(t);
    while (host.children.length > 4) host.firstElementChild.remove();
    setTimeout(kill, 4200);
  }

  /* ════════════════════════════════════════════ 5. MODAL ══════════════ */
  let lastFocus = null;
  function openModal({ title, sub = '', body, footer = '', width }) {
    closeModal();
    lastFocus = document.activeElement;
    const host = $('modalHost');
    host.innerHTML = `
      <div class="scrim" data-close-modal></div>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${width ? `style="width:min(${width},calc(100vw - 32px))"` : ''}>
        <div class="modal-head">
          <div><h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
          <button class="icon-btn" data-close-modal aria-label="Close">${icon('x')}</button>
        </div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>`;
    host.classList.remove('hidden');
    $('scrim').classList.add('hidden');
    $$('[data-close-modal]', host).forEach((b) => (b.onclick = closeModal));
    const focusable = () => $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', host.querySelector('.modal'))
      .filter((n) => !n.disabled && n.offsetParent !== null);
    setTimeout(() => { const f = focusable(); (f[1] || f[0])?.focus(); }, 40);
    host.onkeydown = (e) => {
      if (e.key !== 'Tab') return;
      const f = focusable();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
  }
  function closeModal() {
    const host = $('modalHost');
    if (!host.classList.contains('hidden')) host.classList.add('hidden');
    host.innerHTML = '';
    lastFocus?.focus?.();
  }

  /* ═══════════════════════════════════════════ 6. NOTIFICATIONS ═══════ */
  function buildNotifications() {
    const list = [];
    const t = todayISO();
    state.leaves
      .filter((l) => (currentUser === 'admin' ? true : l.fid === ME))
      .forEach((l) => {
        const who = faculty(l.fid);
        if (l.status === 'Pending') {
          list.push({
            id: `p${l.id}`, tone: 't-amber', ic: 'inbox',
            title: currentUser === 'admin' ? `New request · ${who.name}` : 'Request under review',
            body: `${l.type} · ${fmtShort(l.from)} – ${fmtShort(l.to)} (${l.days} day${l.days > 1 ? 's' : ''})`,
            at: l.applied, unread: !state.readNotifs.includes(`p${l.id}`), kind: 'leave', leaveId: l.id,
          });
        } else {
          list.push({
            id: `d${l.id}`, tone: STATUS_TINT[l.status] || 't-brand', ic: STATUS_ICON[l.status],
            title: `${l.type} ${l.status.toLowerCase()}`,
            body: currentUser === 'admin' ? `${who.name} · ${fmtShort(l.from)} – ${fmtShort(l.to)}` : `${fmtShort(l.from)} – ${fmtShort(l.to)} · ${l.days} day${l.days > 1 ? 's' : ''}`,
            at: l.decided || l.applied, unread: !state.readNotifs.includes(`d${l.id}`), kind: 'leave', leaveId: l.id,
          });
        }
        if (l.from <= t && l.to >= t && l.status === 'Approved') {
          list.push({
            id: `o${l.id}`, tone: 't-green', ic: 'calendar',
            title: 'You are on leave today', body: `${l.type} ends ${fmtDate(l.to)}`,
            at: l.from, unread: false, kind: 'leave', leaveId: l.id,
          });
        }
      });
    list.push({
      id: 'sys1', tone: 't-brand', ic: 'sparkle', title: 'Leave circular 2026–27 published',
      body: 'Casual leave capped at 10 days. Emergency leave now needs an attachment.',
      at: day(-15), unread: !state.readNotifs.includes('sys1'), kind: 'system',
    });
    return list.sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  function renderNotifications() {
    const list = buildNotifications();
    const unread = list.filter((n) => n.unread);
    $('notifPip').classList.toggle('hidden', unread.length === 0);
    $('notifList').innerHTML = list.slice(0, 8).map((n) => `
      <div class="notif ${n.unread ? 'unread' : ''}" data-notif="${n.id}" data-leave="${n.leaveId || ''}">
        <span class="ic ${n.tone}">${icon(n.ic)}</span>
        <div><b>${esc(n.title)}</b><p>${esc(n.body)}</p><time>${relTime(n.at)}</time></div>
        ${n.unread ? '<i class="read-dot"></i>' : ''}
      </div>`).join('') || '<div class="empty"><b>All caught up</b><p>No notifications yet.</p></div>';
  }

  function renderActivity() {
    const events = buildNotifications().filter((n) => n.kind === 'leave').slice(0, 5);
    $('activityFeed').innerHTML = events.map((n) => `
      <div class="feed-item">
        <span class="feed-ic ${n.tone}">${icon(n.ic)}</span>
        <div>
          <p>${n.title}${currentUser === 'admin' ? ` — <b>${esc(faculty(n.leaveId ? state.leaves.find((l) => l.id === n.leaveId)?.fid : ME).name)}</b>` : ''}</p>
          <time>${relTime(n.at)}</time>
        </div>
      </div>`).join('') || '<div class="empty"><b>Nothing yet</b><p>Activity will appear here.</p></div>';
  }

  /* ══════════════════════════════════════ 7. COMMAND PALETTE ═════════ */
  const PAGES = [
    { page: 'dashboard', label: 'Dashboard', desc: 'Overview of your leave status', ic: 'grid' },
    { page: 'apply', label: 'Apply for Leave', desc: 'Create a new leave request', ic: 'file-plus' },
    { page: 'leaves', label: 'My Leaves', desc: 'Search and filter your history', ic: 'list' },
    { page: 'calendar', label: 'Leave Calendar', desc: 'See your scheduled leave days', ic: 'calendar' },
    { page: 'profile', label: 'My Profile', desc: 'Faculty details and balance', ic: 'user' },
  ];
  let cmdkItems = [];
  let cmdkSel = 0;

  function cmdkOpen() {
    cmdkSel = 0;
    $('cmdkHost').classList.remove('hidden');
    $('cmdkInput').value = '';
    cmdkRender('');
    setTimeout(() => $('cmdkInput').focus(), 30);
  }
  function cmdkClose() { $('cmdkHost').classList.add('hidden'); }

  function cmdkRender(qRaw) {
    const q = qRaw.trim().toLowerCase();
    const actions = [
      { label: 'Toggle dark mode', desc: 'Switch theme instantly', ic: 'moon', run: () => toggleTheme() },
      { label: 'Export leave history (CSV)', desc: 'Download a spreadsheet', ic: 'download', run: () => exportCSV() },
      { label: 'Print current page', desc: 'Open the browser print dialog', ic: 'print', run: () => window.print() },
      { label: 'Jump to today', desc: 'Calendar — go to current month', ic: 'calendar', run: () => { calRef = new Date(); navigate('calendar'); renderCalendar(); } },
      { label: 'Reset demo data', desc: 'Restore the original sample records', ic: 'refresh', run: () => confirmReset() },
    ];
    if (currentUser === 'admin') {
      actions.unshift({ label: 'Open admin panel', desc: 'Review pending requests', ic: 'shield', run: () => navigate('admin') });
    }
    actions.push({ label: 'Sign out', desc: 'Return to the login screen', ic: 'logout', run: () => logout() });

    const pages = PAGES.filter((p) => p.page !== 'admin' || currentUser === 'admin')
      .map((p) => ({ ...p, kind: 'page', run: () => navigate(p.page) }));
    const leaves = q
      ? visibleLeaves()
          .filter((l) => `${l.type} ${l.reason} ${faculty(l.fid).name}`.toLowerCase().includes(q))
          .slice(0, 5)
          .map((l) => ({ label: `${l.type} · ${fmtShort(l.from)}`, desc: `${faculty(l.fid).name} — ${l.reason}`, ic: 'file-plus', kind: 'leave', leaveId: l.id, run: () => openLeaveDetail(l.id) }))
      : [];

    let items = [];
    if (!q) items = [...pages, ...actions];
    else {
      items = [
        ...pages.filter((p) => `${p.label} ${p.desc}`.toLowerCase().includes(q)),
        ...actions.filter((a) => `${a.label} ${a.desc}`.toLowerCase().includes(q)),
        ...leaves,
      ];
    }
    cmdkItems = items;
    cmdkSel = 0;
    $('cmdkList').innerHTML = items.length
      ? items.map((it, i) => `<div class="cmdk-item ${i === 0 ? 'sel' : ''}" data-i="${i}">
            <span class="ic">${icon(it.ic)}</span>
            <div><b>${esc(it.label)}</b><small>${esc(it.desc)}</small></div>
            <span class="kbd">${it.kind === 'page' ? 'Go' : '↵'}</span>
          </div>`).join('')
      : `<div class="empty" style="padding:30px 16px"><img src="assets/empty-state.svg" alt=""><b>No matches</b><p>Try “casual”, “apply”, or “dark”.</p></div>`;
  }
  function cmdkMove(step) {
    if (!cmdkItems.length) return;
    cmdkSel = (cmdkSel + step + cmdkItems.length) % cmdkItems.length;
    $$('.cmdk-item', $('cmdkList')).forEach((n, i) => n.classList.toggle('sel', i === cmdkSel));
    $$('.cmdk-item', $('cmdkList'))[cmdkSel]?.scrollIntoView({ block: 'nearest' });
  }
  function cmdkRun() {
    const it = cmdkItems[cmdkSel];
    if (!it) return;
    cmdkClose();
    it.run?.();
  }

  /* ════════════════════════════════════════════ 8. THEME ═════════════ */
  function applyTheme(mode) {
    const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const ti = $('themeIcon');
    if (ti) ti.innerHTML = `<use href="#i-${dark ? 'sun' : 'moon'}"></use>`;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#070a14' : '#4f46e5');
    state.theme = mode; save();
  }
  function toggleTheme() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    applyTheme(dark ? 'light' : 'dark');
    toast(dark ? 'Switched to light mode' : 'Dark mode on — easier on the eyes at night', 'info', 'Theme');
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.theme === 'auto' || !state.theme) applyTheme('auto'); });

  /* ═══════════════════════════════════════ 9. ANIMATED COUNTERS ══════ */
  /* Animated count-up. Falls back to a hard commit if rAF is throttled
     (background tab / headless) so numbers are never left at a stale value. */
  function countTo(node, target, dur = 750) {
    if (!node) return;
    const from = Number(String(node.textContent).replace(/\D/g, '')) || 0;
    if (REDUCED || from === target) { node.textContent = target; return; }
    let done = false;
    const finish = () => { if (!done) { done = true; node.textContent = target; } };
    const t0 = performance.now();
    (function tick(now) {
      if (done) return;
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = Math.round(from + (target - from) * eased);
      if (p < 1) requestAnimationFrame(tick); else finish();
    })(performance.now());
    setTimeout(finish, dur + 120);
  }

  /* ═══════════════════════════════════════════ 10. CONFETTI ═══════════ */
  function confetti(n = 90) {
    if (REDUCED) return;
    const cv = $('confetti');
    if (!cv) return;                        // logic-only pages have no canvas
    const ctx = cv.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#6366f1', '#8b5cf6', '#22d3ee', '#10b981', '#f59e0b', '#f43f5e'];
    const parts = Array.from({ length: n }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 260,
      y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 11,
      vy: Math.random() * -11 - 3,
      w: 6 + Math.random() * 7,
      h: 9 + Math.random() * 9,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.34,
      color: colors[(Math.random() * colors.length) | 0],
    }));
    const start = performance.now();
    (function frame(now) {
      const life = now - start;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += 0.34; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - life / 2400);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (life < 2400) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(start);
  }

  /* ═════════════════════════════════════ 11. LIVE CLOCK ══════════════ */
  function tickClock() {
    const now = new Date();
    $('clockTime').textContent = now.toLocaleTimeString('en-IN', { hour12: false });
    $('clockDate').textContent = now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
    if (currentUser) {
      const line = $('greetLine');
      const g = `${greetFor(now.getHours())}, <span id="welcomeName">${esc(me().name.split(' ')[0])}</span>`;
      if (line && line.innerHTML !== g) line.innerHTML = g;
    }
  }

  /* ══════════════════════════════════════ 12. CHART BUILDERS ═════════ */
  function sparkline(node, values) {
    if (!node) return;
    const max = Math.max(...values, 1);
    const step = 74 / Math.max(values.length - 1, 1);
    const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(27 - (v / max) * 24).toFixed(1)}`);
    node.setAttribute('d', `M${pts.join(' L')}`);
    const len = node.getTotalLength ? node.getTotalLength() : 200;
    node.style.strokeDasharray = len;
    node.style.strokeDashoffset = REDUCED ? 0 : len;
    node.style.animation = REDUCED ? 'none' : `drawLine 1.1s var(--ease) forwards`;
  }

  function renderBars() {
    const data = Domain.monthlyTrend(visibleLeaves(), 8);
    const max = Math.max(...data.map((d) => d.days), 1);
    $('barChart').innerHTML = data.map((d, i) => `
      <div class="col ${d.isNow ? 'now' : ''}" data-i="${i}" title="${d.label}: ${d.days} day${d.days === 1 ? '' : 's'}">
        <div class="track"><div class="fill" style="height:${Math.max((d.days / max) * 100, d.days ? 7 : 0)}%;animation-delay:${i * 55}ms"></div></div>
        <span>${d.days}</span>
      </div>`).join('');
    $('barChartX').innerHTML = data.map((d) => `<span>${d.label}</span>`).join('');
    const peak = data.reduce((a, b) => (b.days > a.days ? b : a), data[0]);
    $('trendPeak').textContent = peak.days ? `Peak ${peak.label} · ${peak.days}d` : 'No data yet';
  }

  function renderDonut() {
    const rows = Domain.byType(visibleLeaves());
    const total = rows.reduce((s, r) => s + r.count, 0);
    const R = 44, C = 2 * Math.PI * R;
    let acc = 0;
    $('donutSvg').innerHTML = rows.map((r) => {
      const frac = r.count / (total || 1);
      const el = `<circle class="seg" r="${R}" cx="60" cy="60" stroke="${(LEAVE_META[r.type] || LEAVE_META['Casual Leave']).color}"
        stroke-dasharray="${(frac * C).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc * C).toFixed(2)}"><title>${r.type}: ${r.count}</title></circle>`;
      acc += frac;
      return el;
    }).join('') || `<circle r="${R}" cx="60" cy="60" stroke="var(--line)" stroke-dasharray="${C} ${C}"></circle>`;
    $('donutTotal').textContent = total;
    $('donutLegend').innerHTML = rows.map((r) => `
      <div><i style="background:${(LEAVE_META[r.type] || LEAVE_META['Casual Leave']).color}"></i><span>${esc(r.type.replace(' Leave', ''))}</span><b>${r.count}</b></div>`).join('');
  }

  function renderRings() {
    const bals = Domain.allBalances(myLeaves()).slice(0, 3);
    const R = 40, C = 2 * Math.PI * R;
    $('ringWrap').innerHTML = bals.map((b) => {
      const pct = b.entitled ? Math.min(b.left / b.entitled, 1) : 0;
      const cls = pct > 0.5 ? 'ok' : pct > 0.2 ? 'warn' : 'crit';
      return `<div class="ring ${cls}">
        <svg viewBox="0 0 100 100">
          <circle class="track" cx="50" cy="50" r="${R}"></circle>
          <circle class="fill" cx="50" cy="50" r="${R}" stroke-dasharray="${C.toFixed(1)}"
            stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}" style="transition-delay:${0.1}s"></circle>
        </svg>
        <b>${b.left}<em>of ${b.entitled}</em></b>
        <div class="ring-label">${esc(b.type.replace(' Leave', ''))}</div>
      </div>`;
    }).join('');
  }

  /* ═══════════════════════════════════════ 13. RENDERERS ═════════════ */
  function leaveRow(l, i = 0) {
    const m = LEAVE_META[l.type] || LEAVE_META['Casual Leave'];
    return `<div class="leave-row ${m.tint}" data-leave="${l.id}" style="animation-delay:${i * 55}ms">
      <span class="leave-thumb">${m.short}</span>
      <span class="leave-main">
        <strong>${esc(l.type)}</strong>
        <small>${fmtDate(l.from)} — ${fmtDate(l.to)} · <b>${l.days}</b> day${l.days > 1 ? 's' : ''}</small>
        <small class="why">${esc(l.reason)}</small>
      </span>
      ${Domain.statusBadge(l.status)}
    </div>`;
  }

  function renderDashboard() {
    const mine = myLeaves();
    const c = Domain.statusCounts(mine);
    countTo($('statTotal'), c.total); countTo($('statApproved'), c.approved);
    countTo($('statPending'), c.pending); countTo($('statRejected'), c.rejected);

    $('statTotalSub').innerHTML = `${Domain.daysTaken(mine)} days sanctioned`;
    $('statApprovedSub').innerHTML = c.total ? `${Math.round((c.approved / c.total) * 100)}% approval rate` : 'No requests yet';
    $('statPendingSub').innerHTML = c.pending ? 'Oldest is ' + relTime(Domain.sort(mine.filter((l) => l.status === 'Pending'), 'applied')[0].applied) : 'Nothing waiting';
    $('statRejectedSub').innerHTML = c.rejected ? 'Re-submit with a clearer reason' : 'Clean record 🎉';

    sparkline($('sparkTotal'), Domain.monthlyTrend(mine, 8).map((d) => d.days));
    sparkline($('sparkApproved'), Domain.monthlyTrend(mine.filter((l) => l.status === 'Approved'), 8).map((d) => d.days));
    sparkline($('sparkPending'), Domain.monthlyTrend(mine.filter((l) => l.status === 'Pending'), 8).map((d) => d.days));
    sparkline($('sparkRejected'), Domain.monthlyTrend(mine.filter((l) => l.status === 'Rejected'), 8).map((d) => d.days));

    $('recentList').innerHTML = Domain.sort(mine).slice(0, 4).map(leaveRow).join('')
      || `<div class="empty"><img src="assets/empty-state.svg" alt=""><b>No applications yet</b><p>Your submitted requests will show up here.</p><button class="btn btn-primary btn-sm" data-go="apply">Apply for leave</button></div>`;

    renderRings(); renderBars(); renderDonut(); renderActivity();

    const cl = Domain.balance(mine, 'Casual Leave');
    $('sideClLeft').textContent = cl.left;
    requestAnimationFrame(() => { $('sideClBar').style.width = `${(cl.left / cl.entitled) * 100}%`; });
    $('navPendingBadge').textContent = c.pending;
  }

  function renderApply() {
    $('applyBalances').innerHTML = Domain.allBalances(myLeaves()).map((b) => {
      const pct = b.entitled ? (b.left / b.entitled) * 100 : 0;
      const cls = pct > 50 ? 'ok' : pct > 20 ? 'warn' : 'crit';
      return `<div class="bar-item">
        <div class="bar-top"><span>${esc(b.type)}</span><b>${b.left} <em>/ ${b.entitled} left</em></b></div>
        <div class="bar"><i class="${cls}" style="width:${pct}%"></i></div>
      </div>`;
    }).join('');
  }

  let leavesFilter = 'All';
  function renderLeaves() {
    const q = $('searchLeaves').value;
    const all = visibleLeaves();
    const counts = Domain.statusCounts(all);
    $('nAll').textContent = counts.total; $('nPending').textContent = counts.pending;
    $('nApproved').textContent = counts.approved; $('nRejected').textContent = counts.rejected;
    $('clearSearch').classList.toggle('on', !!q);

    const rows = Domain.sort(Domain.search(all, q, leavesFilter));
    $('resultCount').innerHTML = `<b>${rows.length}</b> of ${all.length} request${all.length === 1 ? '' : 's'}`;
    $('leaveTable').innerHTML = rows.length ? rows.map((l, i) => {
      const who = faculty(l.fid);
      return `<tr style="animation-delay:${Math.min(i * 35, 500)}ms">
        <td>${Domain.typeTag(l.type)}</td>
        <td>${fmtDate(l.from)}</td>
        <td>${fmtDate(l.to)}</td>
        <td class="num">${l.days}</td>
        <td>${fmtDate(l.applied)}</td>
        <td>${Domain.statusBadge(l.status)}</td>
        <td><div class="row-actions">
          <button class="btn btn-ghost btn-xs" data-view="${l.id}">View</button>
          ${l.status === 'Pending' && l.fid === ME ? `<button class="btn btn-danger btn-xs" data-cancel="${l.id}">Cancel</button>` : ''}
        </div></td>
      </tr>`;
    }).join('') : `<tr><td colspan="7">
        <div class="empty"><img src="assets/empty-state.svg" alt="">
          <b>No matching requests</b><p>Try a different search term or clear the filter.</p>
          <button class="btn btn-ghost btn-sm" id="clearFilters">Clear filters</button>
        </div></td></tr>`;
    const cf = $('clearFilters');
    if (cf) cf.onclick = () => { $('searchLeaves').value = ''; leavesFilter = 'All'; syncChips(); renderLeaves(); };
  }
  function syncChips() { $$('#filterChips .chip').forEach((c) => c.classList.toggle('active', c.dataset.filter === leavesFilter)); }

  function renderCalendar() {
    const y = calRef.getFullYear(), m = calRef.getMonth();
    $('calTitle').textContent = calRef.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const first = new Date(y, m, 1), last = new Date(y, m + 1, 0).getDate();
    const prevLast = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const t = todayISO();
    const cells = [];
    for (let i = lead - 1; i >= 0; i--) cells.push({ d: prevLast - i, muted: true, date: null });
    for (let d = 1; d <= last; d++) {
      const date = `${y}-${pad(m + 1)}-${pad(d)}`;
      const evs = visibleLeaves().filter((l) => Domain.inRange(date, l.from, l.to));
      cells.push({ d, date, today: date === t, events: evs });
    }
    while (cells.length % 7) cells.push({ d: cells.length % 7, muted: true, date: null });

    $('calGrid').innerHTML = cells.map((c, i) => {
      const pills = (c.events || []).slice(0, 2).map((l, j) =>
        `<div class="cal-pill ${l.status.toLowerCase()}" style="animation-delay:${i * 12 + j * 40}ms" title="${esc(l.type)} — ${esc(l.reason)}">${esc(l.type.replace(' Leave', ''))}</div>`).join('');
      const more = (c.events || []).length > 2 ? `<span class="num more">+${c.events.length - 2} more</span>` : '';
      return `<button class="cal-day ${c.muted ? 'muted' : ''} ${c.today ? 'today' : ''}" style="animation-delay:${Math.min(i * 8, 300)}ms"
        ${c.date ? `data-date="${c.date}"` : 'disabled'}>
        <span class="num">${c.d}</span>${pills}${more}
      </button>`;
    }).join('');

    const upcoming = Domain.upcoming(visibleLeaves());
    $('upcomingList').innerHTML = upcoming.length ? upcoming.slice(0, 6).map((l) => {
      const m2 = LEAVE_META[l.type] || LEAVE_META['Casual Leave'];
      return `<div class="timeline-item ${m2.tint}" data-leave="${l.id}">
        <span class="timeline-rail"><i></i><span></span></span>
        <div style="flex:1;min-width:0">
          <b>${esc(l.type)}</b>
          <small>${fmtDate(l.from)} — ${fmtDate(l.to)} · ${l.days} day${l.days > 1 ? 's' : ''}</small>
        </div>
        ${Domain.statusBadge(l.status)}
      </div>`;
    }).join('') : '<div class="empty"><img src="assets/empty-state.svg" alt=""><b>No upcoming leave</b><p>Plan it early to avoid clashes.</p></div>';

    const monthLeaves = visibleLeaves().filter((l) => l.from.slice(0, 7) === `${y}-${pad(m + 1)}`);
    const c = Domain.statusCounts(monthLeaves);
    $('calSummary').innerHTML = `
      <div class="rings" style="gap:0;justify-content:space-between">
        <div class="ring ok"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="40"></circle>
          <circle class="fill" cx="50" cy="50" r="40" stroke-dasharray="251.3" stroke-dashoffset="${(251.3 * (1 - (c.approved / (c.total || 1)))).toFixed(1)}"></circle></svg><b>${c.approved}</b></div>
        <div class="ring warn"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="40"></circle>
          <circle class="fill" cx="50" cy="50" r="40" stroke-dasharray="251.3" stroke-dashoffset="${(251.3 * (1 - (c.pending / (c.total || 1)))).toFixed(1)}"></circle></svg><b>${c.pending}</b></div>
        <div class="ring crit"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="40"></circle>
          <circle class="fill" cx="50" cy="50" r="40" stroke-dasharray="251.3" stroke-dashoffset="${(251.3 * (1 - (c.rejected / (c.total || 1)))).toFixed(1)}"></circle></svg><b>${c.rejected}</b></div>
      </div>
      <div class="legend" style="margin-top:14px">
        <div><i style="background:var(--green-500)"></i><span>Approved</span><b>${monthLeaves.filter((l) => l.status === 'Approved').reduce((s, l) => s + l.days, 0)}d</b></div>
        <div><i style="background:var(--amber-500)"></i><span>Pending</span><b>${monthLeaves.filter((l) => l.status === 'Pending').reduce((s, l) => s + l.days, 0)}d</b></div>
        <div><i style="background:var(--rose-500)"></i><span>Rejected</span><b>${monthLeaves.filter((l) => l.status === 'Rejected').reduce((s, l) => s + l.days, 0)}d</b></div>
      </div>`;
  }

  function renderProfile() {
    const p = me();
    const set = (id, v) => { const n = $(id); if (n) n.textContent = v; };
    ['pfName', 'dName'].forEach((id) => set(id, p.name));
    ['pfRole', 'dDesig'].forEach((id) => set(id, p.desig));
    ['pfDeptPill', 'dDept'].forEach((id) => set(id, p.dept));
    ['pfEmail', 'dEmail'].forEach((id) => set(id, p.email));
    ['pfPhone', 'dPhone'].forEach((id) => set(id, p.phone));
    ['pfEmpId', 'dEmpId'].forEach((id) => set(id, p.empId));
    set('pfAddress', p.address); set('dJoined', p.joined);
    $('pfAvatar').src = `assets/${p.avatar}`;
    $('dTaken').textContent = `${Domain.daysTaken(myLeaves())} days`;

    const fields = [p.name, p.dept, p.desig, p.email, p.phone, p.empId, p.address, p.joined];
    const filled = fields.filter((f) => f && String(f).trim().length > 1).length;
    const pct = Math.round((filled / fields.length) * 100);
    $('completePct').textContent = `${pct}%`;
    requestAnimationFrame(() => { $('completeBar').style.width = `${pct}%`; });

    $('pfBalCards').innerHTML = Domain.allBalances(myLeaves()).map((b) => {
      const m = LEAVE_META[b.type] || LEAVE_META['Casual Leave'];
      return `<div class="bal-card" style="--tint:${m.color}">
        <b>${b.left}<span style="font-size:15px;color:var(--faint);font-weight:600">/${b.entitled}</span></b>
        <span>${esc(b.type)}</span>
        <small>${b.used} day${b.used === 1 ? '' : 's'} used</small>
      </div>`;
    }).join('');

    $('balCards').innerHTML = `<div class="callout">${icon('info')}
      <div><b>Casual leave left: ${Domain.balance(myLeaves(), 'Casual Leave').left} days.</b>
      You have applied for ${Domain.statusCounts(myLeaves()).pending} request(s) still pending approval.</div></div>`;

    $('pfDecisions').innerHTML = Domain.sort(myLeaves().filter((l) => l.status !== 'Pending')).slice(0, 4)
      .map((l) => `<div class="timeline-item ${(LEAVE_META[l.type] || LEAVE_META['Casual Leave']).tint}">
        <span class="timeline-rail"><i></i><span></span></span>
        <div style="flex:1;min-width:0"><b>${esc(l.type)}</b><small>${fmtDate(l.from)} — ${fmtDate(l.to)}</small></div>
        ${Domain.statusBadge(l.status)}</div>`).join('')
      || '<p class="hint">No decisions yet.</p>';
  }

  function renderAdmin() {
    const all = state.leaves;
    const t = todayISO();
    $('adminFaculty').textContent = state.faculty.length;
    $('adminDeptCount').textContent = new Set(state.faculty.map((f) => f.dept)).size;
    $('adminPending').textContent = all.filter((l) => l.status === 'Pending').length;
    $('adminPendingTag').textContent = `${all.filter((l) => l.status === 'Pending').length} pending`;
    const away = new Set(Domain.leavesOn(t, all).map((l) => l.fid));
    $('adminAway').textContent = away.size;
    $('navAdminBadge').textContent = all.filter((l) => l.status === 'Pending').length;

    const pending = Domain.sort(all.filter((l) => l.status === 'Pending'), 'applied');
    $('adminTable').innerHTML = pending.length ? pending.map((l, i) => {
      const f = faculty(l.fid);
      return `<tr style="animation-delay:${i * 40}ms">
        <td><span class="who"><img src="assets/${f.avatar}" alt=""><span><b>${esc(f.name)}</b><small>${esc(f.dept)}</small></span></span></td>
        <td>${Domain.typeTag(l.type)}</td>
        <td>${fmtShort(l.from)}<br><small style="color:var(--faint)">${fmtShort(l.to)}</small></td>
        <td class="num">${l.days}</td>
        <td><div class="reason-cell">${esc(l.reason)}</div></td>
        <td><div class="row-actions">
          <button class="btn btn-ghost btn-xs" data-view="${l.id}">View</button>
          <button class="btn btn-success btn-xs" data-decide="${l.id}|Approved">Approve</button>
          <button class="btn btn-danger btn-xs" data-decide="${l.id}|Rejected">Reject</button>
        </div></td>
      </tr>`;
    }).join('') : `<tr><td colspan="6"><div class="empty">
        <img src="assets/celebrate.svg" alt=""><b>All caught up 🎉</b>
        <p>There are no pending leave requests right now.</p></div></td></tr>`;

    $('whoGrid').innerHTML = away.size
      ? Array.from(away).map((id) => {
          const f = faculty(id); const l = Domain.leavesOn(t, all).find((x) => x.fid === id);
          return `<div class="who-card"><img src="assets/${f.avatar}" alt=""><span><b>${esc(f.name)}</b><small>${esc(l.type.replace(' Leave', ''))} · till ${fmtShort(l.to)}</small></span></div>`;
        }).join('')
      : '<p class="hint">Everyone is present today. 🎉</p>';

    const byDept = {};
    all.forEach((l) => { const d = faculty(l.fid).dept; byDept[d] = (byDept[d] || 0) + 1; });
    const rows = Object.entries(byDept).sort((a, b) => b[1] - a[1]);
    const max = Math.max(...rows.map((r) => r[1]), 1);
    $('deptChart').innerHTML = rows.map(([d, n], i) => `
      <div class="dept-row">
        <span title="${esc(d)}">${esc(d.replace(' Engineering', ' Engg.'))}</span>
        <div class="bar"><i style="width:${(n / max) * 100}%;animation-delay:${i * 70}ms"></i></div>
        <b>${n}</b>
      </div>`).join('');
  }

  /* ══════════════════════════════════ 14. LEAVE DETAIL MODAL ═════════ */
  function openLeaveDetail(id) {
    const l = state.leaves.find((x) => x.id === id);
    if (!l) return;
    const f = faculty(l.fid);
    const canAct = Domain.canApprove(currentUser) && l.status === 'Pending';
    const steps = [
      { cls: 'done', title: 'Request submitted', sub: `${fmtDate(l.applied)} · by ${esc(f.name)}` },
      { cls: l.status === 'Pending' ? 'pending' : 'done', title: l.status === 'Pending' ? 'Waiting for HOD approval' : 'Reviewed by the HOD', sub: l.decided ? fmtDate(l.decided) : 'Pending action' },
      { cls: l.status === 'Rejected' ? 'rejected' : l.status === 'Approved' ? 'done' : 'pending', title: `Decision: ${l.status}`, sub: l.decided ? `Recorded on ${fmtDate(l.decided)}` : 'Not decided yet' },
    ];
    const bal = Domain.balance(
      (l.fid === ME ? myLeaves() : state.leaves.filter((x) => x.fid === l.fid)), l.type);
    openModal({
      title: l.type, sub: `${f.name} · ${f.dept}`, width: '640px',
      body: `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px">
          <img src="assets/${f.avatar}" alt="" style="width:46px;height:46px;border-radius:50%">
          <div><b style="font-size:15px">${esc(f.name)}</b>
          <div style="font-size:12.5px;color:var(--muted)">${esc(f.desig)} · ${esc(f.empId)}</div></div>
          <div style="margin-left:auto">${Domain.statusBadge(l.status)}</div>
        </div>
        <div class="kv">
          <div><span>From</span><b>${fmtDate(l.from)}</b></div>
          <div><span>To</span><b>${fmtDate(l.to)}</b></div>
          <div><span>Total days</span><b>${l.days} day${l.days > 1 ? 's' : ''}</b></div>
          <div><span>Applied on</span><b>${fmtDate(l.applied)}</b></div>
          <div style="grid-column:1/-1"><span>Reason</span><b style="font-weight:550;line-height:1.55">${esc(l.reason)}</b></div>
          <div><span>${esc(l.type)} balance</span><b>${bal.left} of ${bal.entitled} left</b></div>
          <div><span>Attachment</span><b>${l.file ? esc(l.file) : 'None'}</b></div>
        </div>
        <h4 class="section-title" style="margin-top:0">Approval trail</h4>
        <div class="timeline">${steps.map((s) => `<div class="tl-item ${s.cls}"><b>${s.title}</b><small>${s.sub}</small></div>`).join('')}</div>`,
      footer: `${canAct ? `
        <button class="btn btn-danger" data-decide="${l.id}|Rejected">${icon('x')} Reject</button>
        <button class="btn btn-success" data-decide="${l.id}|Approved">${icon('check')} Approve</button>`
        : l.status === 'Pending' && l.fid === ME
          ? `<button class="btn btn-danger" data-cancel="${l.id}">Cancel this request</button>
             <button class="btn btn-ghost" data-close-modal>Close</button>`
          : '<button class="btn btn-ghost" data-close-modal>Close</button>'}`,
    });
  }

  function decide(id, status) {
    const l = state.leaves.find((x) => x.id === id);
    if (!l || l.status !== 'Pending') return;
    l.status = status; l.decided = todayISO(); save();
    closeModal();
    renderAll();
    if (status === 'Approved') confetti();
    toast(`${faculty(l.fid).name}'s ${l.type} for ${l.days} day${l.days > 1 ? 's' : ''} ${status.toLowerCase()}.`, status === 'Approved' ? 'success' : 'info', 'Decision recorded');
  }

  function cancelLeave(id) {
    const l = state.leaves.find((x) => x.id === id);
    if (!l) return;
    state.leaves = state.leaves.filter((x) => x.id !== id);
    save(); closeModal(); renderAll();
    toast(`Your ${l.type} request was cancelled and removed from the calendar.`, 'info', 'Request cancelled');
  }

  /* ═════════════════════════════════════ 15. ROUTER / AUTH ═══════════ */
  const PAGE_TITLE = { dashboard: 'Dashboard', apply: 'Apply for Leave', leaves: 'My Leaves', calendar: 'Leave Calendar', profile: 'My Profile', admin: 'Admin Panel' };
  function navigate(page) {
    if (page === 'admin' && !Domain.canApprove(currentUser)) { toast('Only administrators can open that panel.', 'warn'); return; }
    $$('.page').forEach((p) => p.classList.remove('active-page'));
    const target = $('page-' + page);
    if (!target) return;
    target.classList.add('active-page');
    $$('.nav-item[data-page]').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
    $('crumb').textContent = PAGE_TITLE[page] || page;
    $('sidebar').classList.remove('open');
    $('navScrim').classList.add('hidden');
    if (page === 'leaves') renderLeaves();
    if (page === 'calendar') renderCalendar();
    if (page === 'profile') renderProfile();
    if (page === 'admin') renderAdmin();
    if (page === 'apply') renderApply();
    window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#' + page);
  }

  function renderAll() {
    if (currentUser === 'admin') renderAdmin();
    renderDashboard(); renderNotifications(); renderActivity();
    if ($('page-leaves').classList.contains('active-page')) renderLeaves();
    if ($('page-calendar').classList.contains('active-page')) renderCalendar();
    if ($('page-profile').classList.contains('active-page')) renderProfile();
    if ($('page-apply').classList.contains('active-page')) renderApply();
  }

  const ACCOUNTS = {
    'faculty@gcek.ac.in': { pw: '123456', role: 'faculty' },
    'admin@gcek.ac.in': { pw: 'admin123', role: 'admin' },
  };

  function startApp(role) {
    currentUser = role;
    sessionStorage.setItem('flmsUser', role);
    const isAdmin = role === 'admin';
    $('loginPage').classList.add('hidden');
    $('app').classList.remove('hidden');
    $('adminNav').classList.toggle('hidden', !isAdmin);
    $('topName').textContent = isAdmin ? 'Dr. Anita Deshmukh' : me().name;
    $('topRole').textContent = isAdmin ? 'Administrator · HOD' : 'Faculty · IT Dept.';
    $('topAvatar').src = isAdmin ? 'assets/avatar-admin.svg' : `assets/${me().avatar}`;
    $$('.nav-item[data-page]').forEach((b) => (b.onclick = () => navigate(b.dataset.page)));
    renderAll();
    navigate(isAdmin ? 'admin' : 'dashboard');
    toast(isAdmin ? 'Signed in as administrator. 2 requests need review.' : `Welcome back, ${me().name.split(' ')[0]}! Your portal is live.`, 'success', 'Signed in');
  }

  function logout() {
    sessionStorage.removeItem('flmsUser');
    currentUser = null;
    closeModal();
    cmdkClose();
    $('app').classList.add('hidden');
    $('loginPage').classList.remove('hidden');
    $('loginPassword').value = '';
    $('loginEmail').focus();
    toast('You have been signed out safely.', 'info', 'Signed out');
  }

  function confirmReset() {
    openModal({
      title: 'Reset demo data?', sub: 'This restores the original sample records.',
      body: `<div class="callout amber">${icon('alert')}<div>Every leave request, profile change and read-notification will be cleared and the default sample data will be loaded again.</div></div>`,
      footer: `<button class="btn btn-ghost" data-close-modal>Keep my data</button>
               <button class="btn btn-danger" id="doReset">${icon('refresh')} Reset everything</button>`,
    });
    $('doReset').onclick = () => Store.reset();
  }

  /* ═══════════════════════════════════════ 16. CSV / EDIT ════════════ */
  function exportCSV() {
    const rows = Domain.sort(Domain.search(visibleLeaves(), $('searchLeaves').value, leavesFilter));
    const head = ['ID', 'Faculty', 'Department', 'Leave Type', 'From', 'To', 'Days', 'Applied On', 'Status', 'Reason'];
    const csv = [head, ...rows.map((l) => {
      const f = faculty(l.fid);
      return [l.id, f.name, f.dept, l.type, l.from, l.to, l.days, l.applied, l.status, `"${l.reason.replace(/"/g, '""')}"`];
    })].map((r) => r.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url; a.download = `flms-leaves-${todayISO()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast(`${rows.length} request${rows.length === 1 ? '' : 's'} exported as CSV.`, 'success', 'Export ready');
  }

  function openEditProfile() {
    const p = me();
    const f = (id, label, val) => `<div class="field"><label class="field-label" for="e${id}">${label}</label><input class="control" id="e${id}" value="${esc(val)}"></div>`;
    openModal({
      title: 'Edit profile', sub: 'Changes are saved in this browser only.', width: '620px',
      body: `<form id="editForm"><div class="form-grid">
        ${f('Name', 'Full name', p.name)}${f('EmpId', 'Employee ID', p.empId)}
        ${f('Dept', 'Department', p.dept)}${f('Desig', 'Designation', p.desig)}
        ${f('Email', 'Email', p.email)}${f('Phone', 'Phone', p.phone)}
        ${f('Joined', 'Joined on', p.joined)}${f('Address', 'Cabin / address', p.address)}
      </div></form>`,
      footer: `<button class="btn btn-ghost" data-close-modal>Cancel</button>
               <button class="btn btn-primary" id="saveProfile">${icon('check')} Save changes</button>`,
    });
    $('saveProfile').onclick = () => {
      const g = (id) => $(`e${id}`).value.trim();
      const missing = ['Name', 'EmpId', 'Dept', 'Desig', 'Email'].filter((k) => !g(k));
      if (missing.length) { toast(`Please fill: ${missing.join(', ')}.`, 'warn', 'Incomplete'); return; }
      state.profile = { ...p, name: g('Name'), empId: g('EmpId'), dept: g('Dept'), desig: g('Desig'), email: g('Email'), phone: g('Phone'), joined: g('Joined'), address: g('Address') };
      save(); closeModal(); renderAll();
      toast('Your profile has been updated.', 'success', 'Saved');
    };
  }

  /* ══════════════════════════════════ 17. EVENTS / BOOTSTRAP ════════ */
  function bind() {
    // ---------- auth ----------
    $('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('loginEmail').value.trim().toLowerCase();
      const pw = $('loginPassword').value;
      const acc = ACCOUNTS[email];
      const btn = $('loginBtn');
      if (!acc || acc.pw !== pw) {
        $('emailWrap').classList.add('invalid'); $('passWrap').classList.add('invalid');
        toast('Those credentials do not match a demo account. Use the buttons below the form.', 'error', 'Login failed');
        setTimeout(() => { $('emailWrap').classList.remove('invalid'); $('passWrap').classList.remove('invalid'); }, 1600);
        return;
      }
      btn.disabled = true;
      btn.innerHTML = `${icon('refresh', 'icon icon-sm')} Signing in…`;
      setTimeout(() => { btn.disabled = false; btn.innerHTML = `Sign in to portal ${icon('arrow-right')}`; startApp(acc.role); }, 480);
    });
    $('togglePass').onclick = () => {
      const i = $('loginPassword');
      const show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      $('togglePass').innerHTML = `<svg class="icon icon-sm"><use href="#i-${show ? 'eye-off' : 'eye'}"></use></svg>`;
    };
    $$('.demo-card').forEach((b) => (b.onclick = () => {
      const isAdmin = b.dataset.demo === 'admin';
      $('loginEmail').value = isAdmin ? 'admin@gcek.ac.in' : 'faculty@gcek.ac.in';
      $('loginPassword').value = isAdmin ? 'admin123' : '123456';
      $('loginForm').requestSubmit();
    }));
    $('forgotLink').onclick = (e) => { e.preventDefault(); toast('Demo project — passwords are fixed. Faculty: 123456 · Admin: admin123.', 'info', 'Demo credentials'); };

    // ---------- shell ----------
    $('themeToggle').onclick = toggleTheme;
    $('menuBtn').onclick = () => { $('sidebar').classList.add('open'); $('navScrim').classList.remove('hidden'); };
    $('navScrim').onclick = () => { $('sidebar').classList.remove('open'); $('navScrim').classList.add('hidden'); };
    $('logoutBtn').onclick = logout;
    $('shortcutBtn').onclick = showShortcuts;
    $('searchTrigger').onclick = cmdkOpen;
    $('resetAll').onclick = confirmReset;
    $('editProfile').onclick = openEditProfile;
    $('printProfile').onclick = () => window.print();
    $('printBtn').onclick = () => window.print();
    $('exportBtn').onclick = exportCSV;

    // ---------- notifications ----------
    $('notifBtn').onclick = (e) => {
      e.stopPropagation();
      const open = $('notifPop').classList.contains('hidden');
      $('notifPop').classList.toggle('hidden', !open);
      $('notifBtn').setAttribute('aria-expanded', String(open));
      if (open) { renderNotifications(); buildNotifications().forEach((n) => { if (n.unread) state.readNotifs.push(n.id); }); save(); renderNotifications(); }
    };
    $('notifRefresh').onclick = () => { state.readNotifs = []; save(); renderNotifications(); toast('Activity refreshed — all notifications marked as new.', 'info', 'Refreshed'); };
    $('markAllRead').onclick = () => { state.readNotifs = buildNotifications().map((n) => n.id); save(); renderNotifications(); toast('All notifications marked as read.', 'success', 'Done'); };
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.pop-wrap')) $('notifPop').classList.add('hidden');
    });
    $('notifList').addEventListener('click', (e) => {
      const row = e.target.closest('[data-notif]');
      if (!row) return;
      const id = row.dataset.leave;
      if (id) { $('notifPop').classList.add('hidden'); openLeaveDetail(Number(id)); }
    });

    // ---------- apply form ----------
    const recalc = () => {
      const a = $('fromDate').value, b = $('toDate').value;
      const n = dayCount(a, b);
      $('daysChip').classList.toggle('ready', n > 0);
      $('daysText').textContent = n > 0 ? `${n} day${n > 1 ? 's' : ''} total` : 'Select dates';
      $('toDate').min = a || '';
    };
    $('fromDate').addEventListener('change', recalc);
    $('toDate').addEventListener('change', recalc);
    $('reason').addEventListener('input', (e) => {
      const n = e.target.value.length;
      const c = $('charCount');
      c.textContent = `${n}/400`;
      c.classList.toggle('warn', n > 340);
    });
    $('leaveType').addEventListener('change', () => {
      const t = $('leaveType').value;
      toast(`Applying for ${t}. ${Domain.balance(myLeaves(), t).left} day(s) remaining.`, 'info', 'Leave type');
    });

    const dz = $('dropzone'), fi = $('fileInput');
    const showFile = (f) => {
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { toast('That file is larger than 2 MB. Please attach a smaller one.', 'error', 'File too big'); return; }
      $('fileSlot').innerHTML = `<div class="file-chip" style="margin-top:10px">
        <span class="ic">${icon('file-plus')}</span>
        <div><b>${esc(f.name)}</b><small>${(f.size / 1024).toFixed(0)} KB · ready to upload</small></div>
        <button class="btn btn-ghost btn-xs rm" type="button" id="rmFile" aria-label="Remove file">${icon('x')}</button></div>`;
      $('rmFile').onclick = () => { $('fileSlot').innerHTML = ''; fi.value = ''; };
    };
    dz.onclick = () => fi.click();
    dz.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); } };
    fi.onchange = () => showFile(fi.files[0]);
    ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
    dz.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) showFile(f); });

    $('leaveForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const data = { from: $('fromDate').value, to: $('toDate').value, reason: $('reason').value, type: $('leaveType').value };
      const errors = Domain.validate(data);
      if (errors.length) { errors.forEach((m) => toast(m, 'error', 'Check the form')); return; }
      const bal = Domain.balance(myLeaves(), data.type);
      const days = dayCount(data.from, data.to);
      if (days > bal.left) {
        toast(`You only have ${bal.left} ${data.type.toLowerCase()} left this year. Shorten the request or choose another type.`, 'warn', 'Insufficient balance');
        return;
      }
      const file = $('fileInput').files[0];
      const leave = {
        id: Date.now() % 1000000, fid: ME, type: data.type, from: data.from, to: data.to,
        days, applied: todayISO(), status: 'Pending', reason: data.reason.trim(),
        file: file ? file.name : null,
      };
      state.leaves.unshift(leave);
      state.readNotifs = state.readNotifs.filter((x) => x !== `p${leave.id}`);
      save();
      e.target.reset();
      $('daysText').textContent = 'Select dates';
      $('daysChip').classList.remove('ready');
      $('charCount').textContent = '0/400';
      $('fileSlot').innerHTML = '';
      renderAll();
      confetti();
      navigate('leaves');
      toast(`${data.type} for ${days} day${days > 1 ? 's' : ''} sent to the HOD for approval.`, 'success', 'Application submitted');
    });
    $('resetForm').addEventListener('click', () => {
      setTimeout(() => { $('daysText').textContent = 'Select dates'; $('daysChip').classList.remove('ready'); $('charCount').textContent = '0/400'; $('fileSlot').innerHTML = ''; }, 0);
    });

    // ---------- leaves page ----------
    $('searchLeaves').addEventListener('input', debounce(renderLeaves, 140));
    $('clearSearch').onclick = () => { $('searchLeaves').value = ''; renderLeaves(); $('searchLeaves').focus(); };
    $('filterChips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      leavesFilter = chip.dataset.filter;
      syncChips();
      renderLeaves();
    });
    $('bulkApprove').onclick = () => {
      const pending = state.leaves.filter((l) => l.status === 'Pending');
      if (!pending.length) { toast('There is nothing pending to approve.', 'info'); return; }
      openModal({
        title: `Approve ${pending.length} request${pending.length > 1 ? 's' : ''}?`,
        sub: 'All pending requests will be sanctioned at once.',
        body: `<div class="table-scroll"><table><tbody>${pending.map((l) => {
          const f = faculty(l.fid);
          return `<tr><td><span class="who"><img src="assets/${f.avatar}" alt=""><span><b>${esc(f.name)}</b><small>${esc(f.dept)}</small></span></span></td>
            <td>${Domain.typeTag(l.type)}</td><td>${fmtShort(l.from)} – ${fmtShort(l.to)}</td><td class="num">${l.days}</td></tr>`;
        }).join('')}</tbody></table></div>`,
        footer: `<button class="btn btn-ghost" data-close-modal>Cancel</button>
                 <button class="btn btn-success" id="doBulk">${icon('check')} Approve all</button>`,
      });
      $('doBulk').onclick = () => {
        pending.forEach((l) => { l.status = 'Approved'; l.decided = todayISO(); });
        save(); closeModal(); renderAll(); confetti();
        toast(`${pending.length} request${pending.length > 1 ? 's' : ''} approved and calendar updated.`, 'success', 'Bulk approval done');
      };
    };

    // ---------- calendar ----------
    const shift = (n) => { calRef = new Date(calRef.getFullYear(), calRef.getMonth() + n, 1); renderCalendar(); };
    $('prevMonth').onclick = () => shift(-1);
    $('nextMonth').onclick = () => shift(1);
    const jumpToday = () => { calRef = new Date(); renderCalendar(); toast('Showing the current month.', 'info', 'Calendar'); };
    $('todayBtn').onclick = jumpToday;
    $('calToday2').onclick = jumpToday;
    $('calGrid').addEventListener('click', (e) => {
      const cell = e.target.closest('[data-date]');
      if (!cell) return;
      const evs = state.leaves.filter((l) => Domain.inRange(cell.dataset.date, l.from, l.to) && (currentUser === 'admin' || l.fid === ME));
      if (evs.length) openLeaveDetail(evs[0].id);
      else toast(`No leave on ${fmtDate(cell.dataset.date)}.`, 'info', 'Free day');
    });

    // ---------- bar chart tooltips ----------
    $('barChart').addEventListener('mousemove', (e) => {
      const col = e.target.closest('.col');
      const tip = $('barTip');
      if (!col) { tip.classList.remove('show'); return; }
      const data = Domain.monthlyTrend(visibleLeaves(), 8)[Number(col.dataset.i)];
      tip.innerHTML = `<b>${data.days} day${data.days === 1 ? '' : 's'}</b><small>${data.label} ${data.key.split('-')[0]}</small>`;
      const box = $('barChart').getBoundingClientRect();
      tip.style.left = `${e.clientX - box.left}px`;
      tip.style.top = `${e.clientY - box.top}px`;
      tip.classList.add('show');
    });
    $('barChart').addEventListener('mouseleave', () => $('barTip').classList.remove('show'));

    // ---------- global delegation ----------
    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) { navigate(go.dataset.go); return; }
      const view = e.target.closest('[data-view]');
      if (view) { openLeaveDetail(Number(view.dataset.view)); return; }
      const dec = e.target.closest('[data-decide]');
      if (dec) { const [id, st] = dec.dataset.decide.split('|'); decide(Number(id), st); return; }
      const can = e.target.closest('[data-cancel]');
      if (can) { cancelLeave(Number(can.dataset.cancel)); return; }
      const row = e.target.closest('[data-leave]');
      if (row) { openLeaveDetail(Number(row.dataset.leave)); return; }
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) { closeModal(); return; }
      if (e.target.closest('[data-close-cmdk]')) { cmdkClose(); return; }
      const notif = e.target.closest('.cmdk-item');
      if (notif) { cmdkSel = Number(notif.dataset.i); cmdkRun(); return; }

      // ripple on interactive surfaces
      const btn = e.target.closest('.btn, .chip, .nav-item, .quick, .theme-switch, .icon-btn, .cal-day');
      if (btn && !REDUCED) {
        const r = btn.getBoundingClientRect();
        const s = document.createElement('span');
        s.className = 'ripple';
        s.style.left = `${e.clientX - r.left}px`;
        s.style.top = `${e.clientY - r.top}px`;
        if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
        btn.appendChild(s);
        setTimeout(() => s.remove(), 580);
      }
    });

    // ---------- command palette keys ----------
    $('cmdkInput').addEventListener('input', (e) => cmdkRender(e.target.value));
    $('cmdkInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); cmdkMove(1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); cmdkMove(-1); }
      if (e.key === 'Enter') { e.preventDefault(); cmdkRun(); }
    });

    // ---------- keyboard shortcuts ----------
    document.addEventListener('keydown', (e) => {
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdkOpen(); return; }
      if (e.key === 'Escape') {
        if (!$('cmdkHost').classList.contains('hidden')) return cmdkClose();
        if (!$('modalHost').classList.contains('hidden')) return closeModal();
        if (!$('notifPop').classList.contains('hidden')) return $('notifPop').classList.add('hidden');
        if ($('sidebar').classList.contains('open')) { $('sidebar').classList.remove('open'); $('navScrim').classList.add('hidden'); }
        return;
      }
      if (typing) return;
      if (e.key === '?') { e.preventDefault(); showShortcuts(); return; }
      if (e.key === 'd' && !e.ctrlKey && !e.metaKey) navigate('dashboard');
      if (e.key === 'a' && !e.ctrlKey && !e.metaKey) navigate('apply');
      if (e.key === 'l' && !e.ctrlKey && !e.metaKey) navigate('leaves');
      if (e.key === 'c' && !e.ctrlKey && !e.metaKey) navigate('calendar');
      if (e.key === 't' && !e.ctrlKey && !e.metaKey) applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      if (e.key === '/') { e.preventDefault(); navigate('leaves'); setTimeout(() => $('searchLeaves').focus(), 120); }
    });

    // ---------- live updates ----------
    setInterval(tickClock, 1000);
    setInterval(() => { if (currentUser) { renderNotifications(); renderActivity(); } }, 60000);
  }

  function showShortcuts() {
    const rows = [
      ['Ctrl / ⌘ + K', 'Open the command palette'],
      ['D', 'Go to dashboard'], ['A', 'Apply for leave'], ['L', 'My leave history'],
      ['C', 'Open calendar'], ['/', 'Search leave history'],
      ['?', 'Show this help'], ['Esc', 'Close anything open'],
      ['T', 'Toggle dark mode'],
    ];
    openModal({
      title: 'Keyboard shortcuts', sub: 'Work faster without touching the mouse.', width: '520px',
      body: `<div class="table-scroll"><table><tbody>${rows.map(([k, v]) =>
        `<tr><td style="width:150px"><span class="kbd">${esc(k)}</span></td><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>`,
      footer: '<button class="btn btn-primary" data-close-modal>Got it</button>',
    });
  }

  /* ═══════════════════════════════════════════ 18. BOOTSTRAP ═════════ */
  function boot() {
    // tests.html loads this file for its pure logic only; the app shell is not present there.
    if (!$('app') || !$('boot')) return;
    applyTheme(state.theme || 'auto');
    bind();
    tickClock();
    setTimeout(() => $('boot').classList.add('done'), 260);

    const session = sessionStorage.getItem('flmsUser');
    if (session) startApp(session);
    const hash = location.hash.slice(1);
    if (!session && hash) history.replaceState(null, '', location.pathname);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* exported for the test page */
  window.FLMS = { Domain, Store, SEED_FACULTY, LEAVE_META, ENTITLEMENT, dayCount, fmtDate, relTime, toast, confetti, get state() { return state; } };
})();
