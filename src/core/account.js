// Deleting a player's account: everything the cloud holds about them, then the
// sign-in itself. Page-free, because delete-account.html uses it as well as
// Settings. `backend` is the one sync.js loads.
//
// The sync document goes last. It holds the friend list, so if anything
// fails partway, trying again still knows where to look.
export async function eraseAccount(backend, uid) {
  const doc = await backend.get('users/' + uid);
  let friends = [];
  try { friends = JSON.parse(doc?.keys?.friends?.j || '[]'); } catch { /* nothing to read */ }
  const gone = (paths) => Promise.all(paths.map(p => backend.del(p)));
  // "added you" notes still waiting for a friend, and the ones waiting here
  await gone(friends.map(f => `profiles/${f.uid}/inbox/${uid}`));
  await gone((await backend.list(`profiles/${uid}/inbox`)).map(n => `profiles/${uid}/inbox/${n.id}`));
  await gone((await backend.where('matches', 'players', 'array-contains', uid)).map(m => 'matches/' + m.id));
  await gone((await backend.where('codes', 'uid', '==', uid)).map(c => 'codes/' + c.id));
  await gone([`profiles/${uid}`]);
  await gone([`users/${uid}`]);
  await backend.deleteUser();
}
