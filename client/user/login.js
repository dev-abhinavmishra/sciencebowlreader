// Log in / create account, both on /user/login.
// ?mode=signup opens the sign-up tab; ?redirect=/path is where to go afterwards.

const params = new URLSearchParams(window.location.search);
const redirect = params.get('redirect') || '';

const $ = id => document.getElementById(id);
const loginForm = $('login-form');
const signupForm = $('signup-form');

const authTabsEl = document.querySelector('.auth-tabs');
let authThumbEl = null;
let authThumbReady = false;
if (authTabsEl) {
  authTabsEl.classList.add('m-slide-group');
  authThumbEl = document.createElement('span');
  authThumbEl.className = 'm-slide-thumb';
  authThumbEl.setAttribute('aria-hidden', 'true');
  authTabsEl.prepend(authThumbEl);
}

function syncAuthThumb (instant = false) {
  if (!authTabsEl || !authThumbEl) return;
  const active = authTabsEl.querySelector('.auth-tab.active, .auth-tab[aria-selected="true"]');
  if (!active || active.offsetWidth === 0) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const skip = instant || reduced || !authThumbReady;
  if (skip) authThumbEl.style.transition = 'none';
  authThumbEl.style.opacity = '1';
  authThumbEl.style.width = `${active.offsetWidth}px`;
  authThumbEl.style.height = `${active.offsetHeight}px`;
  authThumbEl.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
  if (skip) {
    authThumbEl.getBoundingClientRect();
    authThumbEl.style.transition = '';
    authThumbReady = true;
  }
}

window.addEventListener('resize', () => syncAuthThumb(true), { passive: true });

function alertBox (el, message = '') {
  el.hidden = !message;
  el.textContent = message;
}

function show (view) {
  loginForm.hidden = view !== 'login';
  signupForm.hidden = view !== 'signup';
  for (const tab of document.querySelectorAll('.auth-tab')) {
    const on = tab.dataset.mode === view;
    tab.setAttribute('aria-selected', String(on));
    tab.classList.toggle('active', on);
  }
  window.requestAnimationFrame(() => syncAuthThumb(false));
  alertBox($('auth-alert'));
  document.title = `${view === 'signup' ? 'Create account' : 'Log in'} · Science Bowl Reader`;
  const first = document.querySelector(`#${view === 'signup' ? 'signup-form' : 'login-form'} input:not([tabindex="-1"])`);
  first?.focus();
}

async function post (url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Try again in a moment.');
  }
  return data;
}

async function submitting (form, fn) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await fn(Object.fromEntries(new FormData(form)));
  } finally {
    button.disabled = false;
  }
}

// Go to the next page with a flag that lets it show a short welcome note.
function enter (data) {
  const target = data.redirect || '/';
  window.location.href = target + (target.includes('?') ? '&' : '?') + '_loggedIn=1';
}

loginForm.addEventListener('submit', ev => {
  ev.preventDefault();
  submitting(loginForm, async ({ identifier, password }) => {
    try {
      enter(await post('/auth/email/login', { identifier, password, redirect }));
    } catch (err) {
      alertBox($('auth-alert'), err.message);
    }
  });
});

signupForm.addEventListener('submit', ev => {
  ev.preventDefault();
  submitting(signupForm, async (fields) => {
    try {
      enter(await post('/auth/email/signup', { ...fields, redirect }));
    } catch (err) {
      alertBox($('auth-alert'), err.message);
    }
  });
});

for (const tab of document.querySelectorAll('.auth-tab')) {
  tab.addEventListener('click', () => show(tab.dataset.mode));
}

show(params.get('mode') === 'signup' ? 'signup' : 'login');
if (params.get('error') === 'banned') {
  alertBox($('auth-alert'), 'This account has been suspended. If you think this is a mistake, contact the site admins.');
} else if (params.get('error')) {
  alertBox($('auth-alert'), 'Could not sign you in. Please try again.');
}
