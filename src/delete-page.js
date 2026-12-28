// delete-account.html: sign in, confirm, gone. Google Play needs a way to
// delete an account without the app, so this never starts the app's own sync.
import { loadBackend } from './core/sync.js';
import { eraseAccount } from './core/account.js';
import { h } from './core/ui.js';

const act = document.getElementById('act');
const say = h('p', { class: 'doc-say', role: 'status' });
const show = (...kids) => act.replaceChildren(...kids, say);
const button = (label, cls, onclick) => h('button', { class: 'btn ' + cls, onclick }, label);

let backend = null;
// loaded early, so the tap can open Google's window before the browser blocks it
const ready = loadBackend().then(b => { backend = b; }, () => {});

function start(text = '') {
  say.textContent = text;
  show(button('Sign in with Google', 'btn--teal', async (e) => {
    e.currentTarget.disabled = true;
    if (!backend) await ready;
    if (!backend) return start('Couldn’t reach the sign-in service. Check your connection and reload the page.');
    try { const { user } = await backend.signIn(); confirm(user); } catch (err) {
      start(/popup-closed|cancelled-popup/.test(err.code || '') ? '' : /popup-blocked/.test(err.code || '') ? 'The sign-in window was blocked. Try again.' : 'Sign-in didn’t work. Try again.');
    }
  }));
}
function confirm(user) {
  say.textContent = '';
  const cancel = async () => { await backend.signOut(); start('Signed out. Nothing was deleted.'); };
  show(h('p', {}, 'Signed in as ', h('strong', {}, user.email || user.displayName || 'your Google account'), '.'),
    button('Delete this account', 'btn--tomato', async () => {
      act.querySelectorAll('button').forEach(b => { b.disabled = true; });
      say.textContent = 'Deleting…';
      try {
        await eraseAccount(backend, user.uid);
        say.textContent = 'Done. Your Parlour account and everything synced to it are deleted.'; show();
      } catch {
        confirm(user); say.textContent = 'Some of it couldn’t be deleted. Check your connection and try again.';
      }
    }),
    button('Cancel', '', cancel));
}
start();
