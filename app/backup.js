// ============================================================
//  The Rail Roster — Backup Module
//  Session 155 (2026-05-27)
//
//  Provides manual snapshots of the user's personal sheet to a
//  dedicated Drive folder. Pairs with Restore (next push).
//
//  Depends on globals: driveRequest, driveFindOrCreateFolder,
//  driveEnsureSetup, driveCache, state, showToast
// ============================================================

// ── 1. CENTRALIZED CONFIG ─────────────────────────────────────
// Per stability rules: every value the team might want to tweak
// lives here. NEVER hardcode these strings elsewhere.
const BACKUP_CONFIG = {
  folderName: 'Backups',           // subfolder inside the vault
  filenamePrefix: 'Rail Roster Backup',
  timestampFormat: 'YYYY-MM-DD HH:mm',
  schemaVersion: 'v1.0',           // bump when personal sheet schema changes
  retentionPolicy: 'keep-all',     // 'keep-all' | 'rolling-30-day' (future)
};

// All user-facing strings — single place for copy edits / future i18n
const BACKUP_UI_TEXT = {
  creatingToast:  'Creating backup…',
  successToast:   'Backup saved: ',
  errorToast:     'Backup failed: ',
  noVaultError:   'Drive setup not ready. Try again in a moment.',
  notSignedIn:    'Sign in to back up your collection.',
  listEmpty:      'No backups yet. Tap "Back Up Now" to create one.',
  listLoadError:  'Could not load your backups.',
  defaultLabel:   'manual',
  autoLabelPrefix:'auto-',
  // Restore strings
  restoreConfirmTitle: 'Restore from backup?',
  restoreConfirmBody:  'Your current collection will be saved as an automatic backup first, then replaced with this snapshot. You can undo this restore by restoring the "before-restore" backup.',
  restoreConfirmOk:    'Restore',
  restoreSavingNow:    'Saving your current state…',
  restoreCopying:      'Copying backup into place…',
  restoreSwapping:     'Switching to restored sheet…',
  restoreReloading:    'Reloading your collection…',
  restoreSuccess:      'Restore complete! Your previous state is saved.',
  restoreFailed:       'Restore failed: ',
  restoreRevertedNote: '(your sheet was not changed)',
};

// ── 2. STATE ──────────────────────────────────────────────────
var backupCache = {
  folderId: null,        // ID of the Backups subfolder (cached)
  lastList: null,        // last fetched list, for UI
  lastListAt: 0,         // timestamp of last list fetch (ms)
};

// ── 3. INTERNAL HELPERS ───────────────────────────────────────

// Format a date as "2026-05-27 14:32" — used in backup filenames
function _bkpTimestamp(d) {
  d = d || new Date();
  function p(n) { return String(n).padStart(2, '0'); }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
         ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

// Friendlier "X minutes ago" / "2 days ago" for the backup list UI
function _bkpRelativeTime(isoString) {
  if (!isoString) return '';
  const then = new Date(isoString).getTime();
  if (!then) return '';
  const diffMs = Date.now() - then;
  const min = Math.round(diffMs / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return min + ' min ago';
  const hr = Math.round(min / 60);
  if (hr < 24) return hr + ' hr ago';
  const days = Math.round(hr / 24);
  if (days < 30) return days + ' day' + (days === 1 ? '' : 's') + ' ago';
  const months = Math.round(days / 30);
  return months + ' month' + (months === 1 ? '' : 's') + ' ago';
}

// Format bytes as a human-readable size (used in list UI)
function _bkpFormatSize(bytes) {
  if (!bytes || isNaN(bytes)) return '';
  const n = parseInt(bytes, 10);
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / (1024 * 1024)).toFixed(1) + ' MB';
}

// Get (and cache) the Backups folder inside the vault.
// Creates the folder on first call.
async function _backupGetFolderId() {
  if (backupCache.folderId) return backupCache.folderId;

  await driveEnsureSetup();
  if (!driveCache.vaultId) {
    throw new Error(BACKUP_UI_TEXT.noVaultError);
  }

  const folderId = await driveFindOrCreateFolder(
    BACKUP_CONFIG.folderName,
    driveCache.vaultId
  );
  backupCache.folderId = folderId;
  return folderId;
}

// ── 4. PUBLIC API ─────────────────────────────────────────────

// Manual snapshot. Returns { id, name } on success, throws on failure.
// v0.9.2077: `sheetId` backs up a sheet that is NOT the open one (a move
// writes into another collection's sheet; the Movement Log tab is added to
// it). Left out = the open sheet, exactly as before.
async function backupCreate(label, sheetId) {
  const _sid = sheetId || (state && state.personalSheetId);
  if (!state || !_sid) {
    throw new Error(BACKUP_UI_TEXT.notSignedIn);
  }

  const folderId = await _backupGetFolderId();
  const lbl = (label || BACKUP_UI_TEXT.defaultLabel).trim();
  const name = BACKUP_CONFIG.filenamePrefix +
               ' - ' + _bkpTimestamp() +
               ' - ' + lbl;

  // Drive's copy endpoint: POST /files/{id}/copy with metadata in body
  const copied = await driveRequest(
    'POST',
    '/files/' + _sid + '/copy?fields=id,name,createdTime,size',
    { name: name, parents: [folderId] }
  );

  if (!copied || !copied.id) {
    throw new Error('Drive copy returned no ID');
  }

  // Invalidate list cache so next View shows the new backup
  backupCache.lastList = null;
  backupCache.lastListAt = 0;

  console.log('[Backup] Created:', name, copied.id);
  return { id: copied.id, name: copied.name || name };
}

// Auto snapshot — called by the app before destructive ops.
// `reason` becomes part of the filename label, e.g. "before-import".
async function backupCreateAuto(reason, sheetId) {
  const label = BACKUP_UI_TEXT.autoLabelPrefix + (reason || 'unknown');
  return backupCreate(label, sheetId);
}

// List all backups in the Backups folder, newest first.
async function backupList() {
  const folderId = await _backupGetFolderId();

  // Drive Files API: query files in folder, sheets only, not trashed
  const q = encodeURIComponent(
    "'" + folderId + "' in parents and " +
    "mimeType='application/vnd.google-apps.spreadsheet' and " +
    "trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,createdTime,size,modifiedTime)');
  const res = await driveRequest(
    'GET',
    '/files?q=' + q + '&fields=' + fields + '&orderBy=createdTime desc&pageSize=200'
  );

  const files = (res && res.files) || [];
  backupCache.lastList = files;
  backupCache.lastListAt = Date.now();
  return files;
}

// Remove a backup: moves it to Drive trash, where the user can recover it for
// 30 days. Honors the "no permanent delete" convention.
//
// v0.9.1263 (audit 2026-08-02 round 2, finding R5): the comment above this
// function used to promise exactly that, in a sentence that contradicted
// itself — "Delete a backup permanently (moves to Drive trash — user can
// recover for 30 days)" — while the code underneath was a bare
// `DELETE /files/<id>`, which is Drive's IRREVERSIBLE form. It does not visit
// the trash. There is no undo, and nothing on the way there says so.
//
// Every other removal in this app already does the recoverable thing and says
// which one it is doing: _trashDriveFile (app-collection.js), the two photo
// paths at app-collection.js:2714 and photo-inbox.js, and drive.js:1199. This
// file was the only bare DELETE left. The danger was not what it did today —
// nothing in the UI calls this yet — but what the next person builds on top of
// it, having read the comment and reasonably decided no confirmation step or
// undo was needed.
async function backupDelete(backupId) {
  if (!backupId) throw new Error('No backup ID');
  await driveRequest('PATCH', '/files/' + backupId + '?fields=id', { trashed: true });
  backupCache.lastList = null;
  backupCache.lastListAt = 0;
  console.log('[Backup] Moved to trash (recoverable for 30 days):', backupId);
}


// Restore from a backup. The careful one — multi-step with rollback.
// Returns the new personal sheet ID on success.
async function backupRestore(backupId, opts) {
  opts = opts || {};
  if (!backupId) throw new Error('No backup ID');
  if (!state || !state.personalSheetId) {
    throw new Error(BACKUP_UI_TEXT.notSignedIn);
  }
  if (typeof driveRequest !== 'function') {
    throw new Error('Drive not initialized');
  }

  const oldPersonalId = state.personalSheetId;
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : function(){};

  // Step A: Auto-snapshot current state (safety net)
  onProgress(BACKUP_UI_TEXT.restoreSavingNow);
  let preRestoreSnapshot = null;
  try {
    preRestoreSnapshot = await backupCreateAuto('before-restore');
    console.log('[Restore] Pre-restore snapshot:', preRestoreSnapshot.name);
  } catch (e) {
    // Auto-snapshot is required — without it, restore is too dangerous
    // trashfolder (2026-11-29, review round 2): keep a refusal's own words (the
    // Rail Roster folder in the Drive trash) so the member reads WHY, not "try again".
    const _x = new Error('Could not save pre-restore snapshot: ' + (e.message || e));
    if (e && e.rrWords) _x.rrWords = e.rrWords;
    throw _x;
  }

  // Step B: Copy the backup into the vault folder (NOT the Backups subfolder)
  // The copy becomes the new active personal sheet.
  onProgress(BACKUP_UI_TEXT.restoreCopying);
  await driveEnsureSetup();
  const personalSheetName = (typeof _getPersonalSheetName === 'function')
    ? _getPersonalSheetName()
    : 'The Rail Roster - Restored Collection';

  let copied;
  try {
    copied = await driveRequest(
      'POST',
      '/files/' + backupId + '/copy?fields=id,name',
      { name: personalSheetName, parents: [driveCache.vaultId] }
    );
  } catch (e) {
    throw new Error(BACKUP_UI_TEXT.restoreFailed + (e.message || e) +
      ' ' + BACKUP_UI_TEXT.restoreRevertedNote);
  }
  if (!copied || !copied.id) {
    throw new Error(BACKUP_UI_TEXT.restoreFailed + 'Drive copy returned no ID ' +
      BACKUP_UI_TEXT.restoreRevertedNote);
  }
  const newPersonalId = copied.id;
  console.log('[Restore] New active sheet:', newPersonalId);

  // Step C: Move the OLD personal sheet into the Backups folder, renamed
  onProgress(BACKUP_UI_TEXT.restoreSwapping);
  try {
    const backupsFolderId = await _backupGetFolderId();
    const replacedName = 'Replaced by restore - ' + _bkpTimestamp() + ' - (was active)';
    // Find old sheet's current parent
    const oldMeta = await driveRequest('GET', '/files/' + oldPersonalId + '?fields=parents');
    const oldParents = (oldMeta && oldMeta.parents) ? oldMeta.parents.join(',') : driveCache.vaultId;
    await driveRequest(
      'PATCH',
      '/files/' + oldPersonalId + '?addParents=' + backupsFolderId +
        '&removeParents=' + oldParents + '&fields=id',
      { name: replacedName }
    );
  } catch (e) {
    console.warn('[Restore] Old sheet rename/move failed (non-fatal):', e);
    // Non-fatal — the old sheet stays where it was, but we still switch.
  }

  // Step D: Point the app at the new sheet
  rrSetHomeSheet(newPersonalId, 'restore');   // v0.9.2058: the ONE writer (collections.js)
  localStorage.setItem('lv_personal_id', newPersonalId);
  if (typeof driveWriteConfig === 'function') {
    try {
      await driveWriteConfig({
        personalSheetId: newPersonalId,
        vaultId: driveCache.vaultId,
        photosId: driveCache.photosId,
        soldPhotosId: driveCache.soldPhotosId,
      });
    } catch (e) {
      console.warn('[Restore] Config update failed (non-fatal):', e);
    }
  }

  // Step E: Reload personal data
  //
  // v0.9.1408 — CLEAR THE LOCAL SNAPSHOT FIRST. loadPersonalData paints the
  // lv_personal_cache snapshot instantly before it fetches (app-data.js — the
  // v0.9.826 "always show the last snapshot" fast path), and that snapshot is
  // still the OLD sheet's data at this point. So a restore that had just
  // repointed the app at the NEW sheet would flash — or on a flaky connection,
  // STAY on — the very data the user restored away from, under a "Restore
  // successful" message. This is the one moment the cache must not win: drop it
  // so the reload comes only from the new sheet, which then rewrites the cache
  // fresh. Same keys app-collection.js and app-data.js already remove elsewhere.
  try {
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('') : 'lv_personal_cache'));
    localStorage.removeItem((typeof rrPersonalCacheKey === 'function' ? rrPersonalCacheKey('ts') : 'lv_personal_cache_ts'));
  } catch (e) { /* private-mode storage; the reload below still fetches fresh */ }

  onProgress(BACKUP_UI_TEXT.restoreReloading);
  if (typeof loadPersonalData === 'function') {
    try { await loadPersonalData(); } catch (e) { console.warn('[Restore] Reload failed:', e); }
  }

  // Invalidate cached list so next View shows the new auto-backup
  backupCache.lastList = null;
  backupCache.lastListAt = 0;

  return { newPersonalSheetId: newPersonalId, preRestoreBackup: preRestoreSnapshot };
}

// ── 5. UI INTEGRATION ─────────────────────────────────────────

// Wired to the "Back Up Now" button in prefs.js
async function uiBackupNow() {
  try {
    if (typeof showToast === 'function') showToast(BACKUP_UI_TEXT.creatingToast);
    const result = await backupCreate(BACKUP_UI_TEXT.defaultLabel);
    if (typeof showToast === 'function') {
      showToast(BACKUP_UI_TEXT.successToast + result.name);
    }
  } catch (e) {
    console.error('[Backup] uiBackupNow failed:', e);
    if (typeof showToast === 'function') {
      showToast(rrSaveError(e, 'the backup', { kept: false }));
    }
  }
}

// Wired to the "View Backups" button in prefs.js — opens a modal
async function uiBackupList() {
  // Build modal shell
  let modal = document.getElementById('backup-list-modal');
  if (modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'backup-list-modal';
  modal.style.cssText =
    'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;' +
    'display:flex;align-items:center;justify-content:center;padding:1rem';
  modal.innerHTML =
    '<div style="background:var(--surface,#fff);color:var(--text,#111);' +
      'border-radius:12px;max-width:680px;width:100%;max-height:85vh;max-height:85dvh;' +
      'display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,0.4)">' +
      '<div style="padding:1rem 1.25rem;border-bottom:1px solid var(--border,#ddd);' +
        'display:flex;align-items:center;justify-content:space-between">' +
        '<strong style="font-size:1.05rem">Your Backups</strong>' +
        '<button aria-label="Close" onclick="document.getElementById(\'backup-list-modal\').remove()" ' +
          'style="background:none;border:none;color:var(--text,#111);' +
          'font-size:1.5rem;cursor:pointer;line-height:1;padding:0 0.25rem">×</button>' +
      '</div>' +
      '<div id="backup-list-body" style="padding:1rem 1.25rem;overflow:auto;flex:1">' +
        '<div style="text-align:center;color:var(--text-dim,#777);padding:2rem 0">' +
          'Loading…</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);

  rrDismissGuard(modal);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")

  // Fetch and render
  const body = document.getElementById('backup-list-body');
  try {
    const files = await backupList();
    if (!files.length) {
      body.innerHTML =
        '<div style="text-align:center;color:var(--text-dim,#777);padding:2rem 0">' +
        BACKUP_UI_TEXT.listEmpty + '</div>';
      return;
    }
    body.innerHTML =
      '<div style="font-size:0.85rem;color:var(--text-dim,#777);margin-bottom:0.75rem">' +
        files.length + ' backup' + (files.length === 1 ? '' : 's') +
        '' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:0.5rem">' +
        files.map(function(f) {
          return '<div style="display:flex;align-items:center;gap:0.75rem;' +
            // v0.9.1990: --surface-alt was never defined — the rows fell back to
            // near-white under cream text. The card colour every theme defines.
            'padding:0.65rem 0.75rem;background:var(--surface2);' +
            'border-radius:8px;border:1px solid var(--border)">' +
            '<div style="flex:1;min-width:0">' +
              '<div style="font-weight:600;font-size:0.9rem;word-break:break-word">' +
                (f.name || 'Unnamed backup') + '</div>' +
              '<div style="font-size:0.75rem;color:var(--text-dim,#777);margin-top:0.15rem">' +
                _bkpRelativeTime(f.createdTime) +
                (f.size ? ' &middot; ' + _bkpFormatSize(f.size) : '') +
              '</div>' +
            '</div>' +
            '<a href="https://docs.google.com/spreadsheets/d/' + f.id + '" ' +
              'target="_blank" rel="noopener" ' +
              'style="font-size:0.78rem;color:var(--text-dim,#777);text-decoration:none;' +
              'padding:0.35rem 0.6rem;border:1px solid var(--border,#ddd);' +
              'border-radius:6px">Open</a>' +
            '<button onclick="uiBackupRestore(\'' + f.id + '\', \'' + (f.name||'').replace(/\'/g,"\\\'") + '\')" ' +
              'style="font-size:0.78rem;color:#fff;background:var(--accent,#4a7);border:none;' +
              'padding:0.4rem 0.7rem;border-radius:6px;cursor:pointer;font-weight:600">Restore</button>' +
          '</div>';
        }).join('') +
      '</div>';
  } catch(e) {
    console.error('[Backup] List failed:', e);
    body.innerHTML =
      '<div style="text-align:center;color:#c44;padding:2rem 0">' +
      BACKUP_UI_TEXT.listLoadError + '<br><span style="font-size:0.8rem;color:var(--text-dim)">' +
      (e.message || '') + '</span></div>';
  }
}

// ══ v0.9.1763 — "Recently Removed", beside the backups ═══════════════════
// The list of what has left the sheet, and one button to put it back. Same
// shell as Your Backups above so there is one recovery screen to learn, not two.
async function uiTrashList() {
  let modal = document.getElementById('trash-list-modal');
  if (modal) modal.remove();
  modal = document.createElement('div');
  modal.id = 'trash-list-modal';
  modal.style.cssText = 'position:fixed;inset:0;background:var(--scrim);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
  modal.innerHTML =
    '<div style="background:var(--surface);color:var(--text);border-radius:12px;max-width:680px;width:100%;max-height:85vh;max-height:85dvh;display:flex;flex-direction:column;border:1.5px solid var(--border)">' +
      '<div style="padding:1rem 1.25rem;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">' +
        '<strong style="font-size:1.05rem">Recently Removed</strong>' +
        '<button aria-label="Close" onclick="document.getElementById(\'trash-list-modal\').remove()" style="background:none;border:none;color:var(--text);font-size:1.5rem;cursor:pointer;line-height:1;padding:0 0.25rem">\u00d7</button>' +
      '</div>' +
      '<div id="trash-list-body" style="padding:1rem 1.25rem;overflow:auto;flex:1">' +
        '<div style="text-align:center;color:var(--text-dim);padding:2rem 0">Loading\u2026</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);
  if (window.BackStack && BackStack.wire) BackStack.wire(modal);
  rrDismissGuard(modal);   // v0.9.1790: a backdrop click does nothing (Brad: "never close if you pick outside")

  const body = document.getElementById('trash-list-body');
  try {
    const rows = (typeof rrTrashList === 'function') ? await rrTrashList(25) : [];
    if (!rows.length) {
      body.innerHTML = '<div style="text-align:center;color:var(--text-dim);padding:2rem 0">Nothing has been removed yet.<br><span style="font-size:0.8rem">When something is, a copy is kept here and you can put it back from this screen.</span></div>';
      return;
    }
    body.innerHTML =
      '<div style="font-size:0.85rem;color:var(--text-dim);margin-bottom:0.75rem">The last ' + rows.length + ' thing' + (rows.length === 1 ? '' : 's') + ' removed from your sheet. Nothing here is ever deleted.</div>' +
      '<div style="display:flex;flex-direction:column;gap:0.5rem">' +
      rows.map(function (t) {
        // what it was: the item number, then the first few cells that say something
        const what = t.cells.slice(1, 5).filter(function (c) { return c && c.trim(); }).join(' \u00b7 ');
        const when = (typeof _bkpRelativeTime === 'function' && t.when) ? _bkpRelativeTime(t.when) : (t.when || '').slice(0, 10);
        // 2026-12-02 (addlink): a removed OWN Want item (added from a store link) is
        // named by its Name — its item number is a code the app made, never shown
        const _wn = (t.tab === 'Want-Upgrade List' && typeof rrWuCol === 'function') ? String(t.cells[rrWuCol('Name')] || '').trim() : '';
        const label = _wn ? _wn : ((t.itemNum || '(no number)') + (what ? ' \u2014 ' + what : ''));
        return '<div style="display:flex;align-items:center;gap:0.75rem;padding:0.65rem 0.75rem;background:var(--surface2);border-radius:8px;border:1px solid var(--border)"' + (t.restored ? ' data-restored="1"' : '') + '>' +
            '<div style="flex:1;min-width:0">' +
              '<div style="font-weight:600;font-size:0.9rem;word-break:break-word">' + rrEsc(label.slice(0, 120)) + '</div>' +
              '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:0.15rem">' +
                rrEsc(t.tab) + ' \u00b7 ' + rrEsc(when) + (t.why ? ' \u00b7 ' + rrEsc(t.why.slice(0, 60)) : '') +
                (t.invId ? ' \u00b7 ID ' + rrEsc(t.invId) : '') +
              '</div>' +
            '</div>' +
            (t.restored
              ? '<span style="font-size:0.78rem;color:var(--text-dim);padding:0.4rem 0.7rem">Put back</span>'
              : '<button onclick="uiTrashRestore(' + t.archiveRow + ',\'' + rrJsArg(_wn ? '' : t.itemNum) + '\',\'' + rrJsArg(_wn) + '\')" style="font-size:0.78rem;color:var(--on-accent);background:var(--accent);border:none;padding:0.4rem 0.7rem;border-radius:6px;cursor:pointer;font-weight:600;white-space:nowrap">Put it back</button>') +
          '</div>';
      }).join('') + '</div>';
  } catch (e) {
    console.error('[trash] list failed:', e);
    body.innerHTML = '<div style="text-align:center;color:var(--danger);padding:2rem 0">Could not read your removed rows.<br><span style="font-size:0.8rem;color:var(--text-dim)">' + rrEsc((e && e.message) || '') + '</span></div>';
  }
}

async function uiTrashRestore(archiveRow, itemNum, shownName) {
  const name = shownName ? ('\u201c' + shownName + '\u201d') : (itemNum ? ('No. ' + itemNum) : 'this row');   // addlink: an own Want item by its name
  const okGo = await appConfirm('Put ' + name + ' back?\n\nIt returns to the list it came from, with its condition, box, photos and Inventory ID exactly as they were \u2014 at the bottom of that list rather than its old position.', { ok: 'Put it back' })
  if (!okGo) return;
  if (typeof showToast === 'function') showToast('Putting it back\u2026', 2000);
  const res = (typeof rrTrashRestore === 'function') ? await rrTrashRestore(archiveRow) : { ok: false, reason: 'not available' };
  if (res && res.ok) {
    if (typeof showToast === 'function') showToast('\u2713 ' + name + ' is back in ' + (res.tab || 'your collection') + ' \u2014 tap Sync from Sheet to see it.', 6000);
  } else if (res && res.reason === 'present') {
    if (typeof showToast === 'function') showToast(name + ' is already in your collection \u2014 nothing was added.', 5000, true);
  } else if (res && res.reason === 'already') {
    if (typeof showToast === 'function') showToast(name + ' was already put back earlier.', 5000, true);
  } else if (res && res.reason === 'offline') {
    if (typeof showToast === 'function') showToast('You\u2019re offline \u2014 try again when you\u2019re back.', 5000, true);
  } else {
    if (typeof showToast === 'function') showToast('Could not put it back \u2014 ' + ((res && res.reason) || 'try again') + '.', 6000, true);
  }
  await uiTrashList();      // redraw so the line shows its new state
}
if (typeof window !== 'undefined') { window.uiTrashList = uiTrashList; window.uiTrashRestore = uiTrashRestore; }

// Wired to the Restore button in the View Backups modal.
async function uiBackupRestore(backupId, backupName) {
  // Confirmation dialog
  const confirmMsg = BACKUP_UI_TEXT.restoreConfirmBody +
    '\n\nBackup: ' + rrEsc(backupName || backupId);
  const ok = await appConfirm(confirmMsg, {
    title: BACKUP_UI_TEXT.restoreConfirmTitle,
    ok: BACKUP_UI_TEXT.restoreConfirmOk,
    danger: true,
  });
  if (!ok) return;

  // Close the list modal so progress shows clearly
  const listModal = document.getElementById('backup-list-modal');
  if (listModal) listModal.remove();

  // Build progress modal
  let prog = document.getElementById('backup-progress-modal');
  if (prog) prog.remove();
  prog = document.createElement('div');
  prog.id = 'backup-progress-modal';
  prog.style.cssText =
    'position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:10000;' +
    'display:flex;align-items:center;justify-content:center;padding:1rem';
  prog.innerHTML =
    '<div style="background:var(--surface,#fff);color:var(--text,#111);' +
      'border-radius:12px;max-width:420px;width:100%;padding:1.5rem;text-align:center">' +
      '<div style="font-weight:700;font-size:1rem;margin-bottom:0.75rem">Restoring…</div>' +
      '<div id="backup-progress-msg" style="font-size:0.9rem;color:var(--text-dim,#777)">Starting…</div>' +
    '</div>';
  document.body.appendChild(prog);
  const msgEl = document.getElementById('backup-progress-msg');

  try {
    const result = await backupRestore(backupId, {
      onProgress: function(m) { if (msgEl) msgEl.textContent = m; },
    });
    // Done — replace progress with success
    prog.remove();
    const successName = (result.preRestoreBackup && result.preRestoreBackup.name) || '';
    let done = document.createElement('div');
    done.id = 'backup-progress-modal';
    done.style.cssText = prog.style.cssText;
    done.innerHTML =
      '<div style="background:var(--surface,#fff);color:var(--text,#111);' +
        'border-radius:12px;max-width:480px;width:100%;padding:1.5rem;text-align:center">' +
        '<div style="font-weight:700;font-size:1.05rem;margin-bottom:0.5rem;color:var(--t-accent)">' +
          BACKUP_UI_TEXT.restoreSuccess + '</div>' +
        (successName
          ? '<div style="font-size:0.82rem;color:var(--text-dim,#777);margin-bottom:1rem">' +
            'Your previous state: <br><strong>' + successName + '</strong></div>'
          : '') +
        '<button onclick="document.getElementById(\'backup-progress-modal\').remove();' +
          'if(typeof showPage===\'function\') showPage(\'dashboard\',null);" ' +
          'style="background:var(--accent,#4a7);color:#fff;border:none;padding:0.6rem 1.5rem;' +
          'border-radius:8px;font-weight:600;cursor:pointer">Done</button>' +
      '</div>';
    document.body.appendChild(done);
  } catch (e) {
    console.error('[Restore] Failed:', e);
    prog.remove();
    showToast(rrSaveError(e, 'the restore', { kept: false }), 6000, true);
  }
}

// ── 6. EXPOSE GLOBALS ─────────────────────────────────────────
window.backupCreate     = backupCreate;
window.backupCreateAuto = backupCreateAuto;
window.backupList       = backupList;
window.backupDelete     = backupDelete;
window.uiBackupNow      = uiBackupNow;
window.uiBackupList     = uiBackupList;
window.backupRestore    = backupRestore;
window.uiBackupRestore  = uiBackupRestore;
window.BACKUP_CONFIG    = BACKUP_CONFIG;
window.BACKUP_UI_TEXT   = BACKUP_UI_TEXT;
