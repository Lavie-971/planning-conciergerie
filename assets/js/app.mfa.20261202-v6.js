/* Planning Conciergerie — MFA TOTP opt-in
 * Uses Supabase Auth REST directly because the application uses a custom REST auth layer.
 */
(function () {
  'use strict';
  const URL = 'https://pezxvjollptmwmadykfk.supabase.co';
  const KEY = 'sb_publishable_18iXDJZ_uUphC2DeZA60wQ__cZTIiC_';
  const SESSION_KEY = 'conciergerie_sb_session';
  const nativeFetch = window.fetch.bind(window);

  function readSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; }
  }
  // Bloque l'affichage dès le début du chargement lorsqu'une session existante doit être contrôlée.
  if (readSession() && readSession().access_token) document.documentElement.style.visibility = 'hidden';

  function jwtAal(token) {
    try {
      const payload = token.split('.')[1];
      const b64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=');
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const claims = JSON.parse(new TextDecoder().decode(bytes));
      return typeof claims.aal === 'string' ? claims.aal : 'aal1';
    } catch (_) { throw new Error('Session de connexion invalide.'); }
  }
  function saveAuthSession(data) {
    if (!data || !data.access_token || !data.refresh_token) return;
    const old = readSession() || {};
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)),
      user: data.user || old.user
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }
  async function request(path, token, method, body) {
    const response = await nativeFetch(URL + '/auth/v1/' + path, {
      method: method || 'GET',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: body == null ? undefined : JSON.stringify(body)
    });
    let data = {};
    try { data = await response.clone().json(); } catch (_) {}
    if (!response.ok) throw new Error(data.msg || data.message || data.error_description || 'Erreur MFA (' + response.status + ').');
    return data;
  }
  async function freshSession() {
    let session = readSession();
    if (!session || !session.refresh_token) throw new Error('Reconnecte-toi pour gérer la sécurité de ton compte.');
    if (session.expires_at && session.expires_at > Math.floor(Date.now() / 1000) + 60) return session;
    const response = await nativeFetch(URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) throw new Error(data.error_description || 'Session expirée. Reconnecte-toi.');
    session = saveAuthSession(data);
    return session;
  }
  function codeDialog(title, message) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:12000;background:rgba(15,28,35,.58);display:flex;align-items:center;justify-content:center;padding:18px;';
      overlay.innerHTML = '<div style="width:min(390px,100%);background:var(--surface,#fff);color:var(--ink,#17252d);border:1px solid var(--line,#ddd);border-radius:14px;padding:22px;box-shadow:0 18px 60px #0003"><h2 style="margin:0 0 8px;font-size:19px"></h2><p style="font-size:13px;line-height:1.5;margin:0 0 14px"></p><input inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="Code à 6 chiffres" style="box-sizing:border-box;width:100%;padding:12px;border:1px solid var(--line,#ccc);border-radius:8px;font-size:20px;letter-spacing:5px;text-align:center"><div class="mfa-error" style="min-height:20px;color:#b33;font-size:12px;margin-top:7px"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button type="button" class="btn mfa-cancel">Annuler</button><button type="button" class="btn primary mfa-submit">Vérifier</button></div></div>';
      overlay.querySelector('h2').textContent = title;
      overlay.querySelector('p').textContent = message;
      const input = overlay.querySelector('input');
      const finish = value => { overlay.remove(); resolve(value); };
      overlay.querySelector('.mfa-cancel').addEventListener('click', () => finish(null));
      overlay.addEventListener('click', e => { if (e.target === overlay) finish(null); });
      overlay.querySelector('.mfa-submit').addEventListener('click', () => {
        const value = input.value.replace(/\D/g, '').slice(0, 6);
        if (value.length !== 6) { overlay.querySelector('.mfa-error').textContent = 'Saisis les 6 chiffres de ton application.'; return; }
        finish(value);
      });
      input.addEventListener('keydown', e => { if (e.key === 'Enter') overlay.querySelector('.mfa-submit').click(); });
      document.body.appendChild(overlay);
      input.focus();
    });
  }
  async function completeChallenge(token, factorId, purpose) {
    const challenge = await request('factors/' + encodeURIComponent(factorId) + '/challenge', token, 'POST', {});
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = await codeDialog('Vérification en deux étapes', purpose || 'Ouvre ton application d’authentification et saisis le code à 6 chiffres.');
      if (!code) throw new Error('Vérification annulée.');
      try {
        const verified = await request('factors/' + encodeURIComponent(factorId) + '/verify', token, 'POST', {
          challenge_id: challenge.id,
          code: code
        });
        if (verified.access_token && verified.refresh_token) saveAuthSession(verified);
        return verified;
      } catch (error) {
        if (attempt === 2) throw error;
        const again = await codeDialog('Code non valide', 'Le code ne correspond pas. Réessaie avec le code actuellement affiché dans ton application.');
        if (!again) throw new Error('Vérification annulée.');
        try {
          const verified = await request('factors/' + encodeURIComponent(factorId) + '/verify', token, 'POST', {
            challenge_id: challenge.id,
            code: again
          });
          if (verified.access_token && verified.refresh_token) saveAuthSession(verified);
          return verified;
        } catch (secondError) {
          if (attempt === 1) throw secondError;
        }
      }
    }
    throw new Error('Vérification MFA impossible.');
  }
  async function listUserFactors(token) {
    // The supported user-facing MFA list comes from GET /auth/v1/user.
    // Supabase Auth returns the signed-in user's factors on user.factors.
    const response = await nativeFetch(URL + '/auth/v1/user', {
      method: 'GET',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + token,
        Accept: 'application/json'
      },
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.msg || data.message || data.error_description || 'Impossible de lire les facteurs MFA (' + response.status + ').');
    }
    return Array.isArray(data.factors) ? data.factors : [];
  }

  function showStartupLock(message) {
    document.documentElement.style.visibility = '';
    let overlay = document.getElementById('mfaStartupLock');
    if (overlay) overlay.remove();
    overlay = document.createElement('div');
    overlay.id = 'mfaStartupLock';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:20000;background:var(--bg,#f7f8f6);color:var(--ink,#17252d);display:flex;align-items:center;justify-content:center;padding:20px;';
    const card = document.createElement('div');
    card.style.cssText = 'width:min(420px,100%);padding:24px;border:1px solid var(--line,#ddd);border-radius:14px;background:var(--surface,#fff);box-shadow:0 12px 40px #0002;text-align:center;';
    const title = document.createElement('h2');
    title.textContent = '🔐 Vérification de sécurité requise';
    title.style.cssText = 'font-size:19px;margin:0 0 10px;';
    const detail = document.createElement('p');
    detail.textContent = message || 'La double authentification doit être confirmée avant d’ouvrir Planning Conciergerie.';
    detail.style.cssText = 'font-size:13px;line-height:1.5;margin:0 0 18px;';
    const retry = document.createElement('button');
    retry.type = 'button'; retry.className = 'btn primary'; retry.textContent = 'Réessayer';
    retry.style.cssText = 'width:100%;margin-bottom:8px;';
    retry.addEventListener('click', () => {
      overlay.remove();
      document.documentElement.style.visibility = 'hidden';
      enforceStoredSessionMfa();
    });
    const logout = document.createElement('button');
    logout.type = 'button'; logout.className = 'btn'; logout.textContent = 'Se déconnecter';
    logout.style.cssText = 'width:100%;';
    logout.addEventListener('click', () => {
      try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
      window.location.reload();
    });
    card.append(title, detail, retry, logout);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  async function enforceStoredSessionMfa() {
    const stored = readSession();
    if (!stored || !stored.access_token) {
      document.documentElement.style.visibility = '';
      return;
    }
    try {
      const session = await freshSession();
      const factors = await listUserFactors(session.access_token);
      const factor = factors.find(f => f.status === 'verified');
      if (factor && jwtAal(session.access_token) !== 'aal2') {
        const purpose = factor.factor_type === 'phone'
          ? 'Saisis le code reçu par SMS pour terminer la connexion.'
          : 'Ouvre ton application d’authentification et saisis le code à 6 chiffres.';
        await completeChallenge(session.access_token, factor.id, purpose);
        window.location.reload();
        return;
      }
      document.documentElement.style.visibility = '';
    } catch (error) {
      showStartupLock(error && error.message ? error.message : 'Impossible de confirmer la double authentification.');
    }
  }

  async function activeTotp(token) {
    const factors = await listUserFactors(token);
    return factors.find(f => f.factor_type === 'totp' && f.status === 'verified') || null;
  }
  let pendingEnrollment = null;

  // Intercepte uniquement les connexions par mot de passe. Les autres appels Auth restent inchangés.
  window.fetch = async function (input, init) {
    const response = await nativeFetch(input, init);
    try {
      const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
      const method = (init && init.method) || (input && input.method) || 'GET';
      if (method.toUpperCase() !== 'POST' || !/\/auth\/v1\/token\?grant_type=password(?:&|$)/.test(rawUrl) || !response.ok) return response;
      const login = await response.clone().json();
      if (!login.access_token) return response;
      const factors = await listUserFactors(login.access_token);
      const factor = factors.find(f => f.factor_type === 'totp' && f.status === 'verified');
      if (!factor) return response;
      try {
        const challenge = await request('factors/' + encodeURIComponent(factor.id) + '/challenge', login.access_token, 'POST', {});
        const code = await codeDialog('Double authentification', 'Saisis le code à 6 chiffres de ton application pour terminer la connexion.');
        if (!code) return new Response(JSON.stringify({ message: 'Vérification en deux étapes annulée.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
        const verified = await request('factors/' + encodeURIComponent(factor.id) + '/verify', login.access_token, 'POST', { challenge_id: challenge.id, code: code });
        if (verified.access_token && verified.refresh_token) {
          verified.user = verified.user || login.user;
          return new Response(JSON.stringify(verified), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({ message: 'La vérification MFA n’a pas abouti.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      } catch (error) {
        return new Response(JSON.stringify({ message: error.message || 'Échec de la vérification MFA.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      }
    } catch (error) {
      console.warn('[MFA] Vérification de connexion indisponible :', error);
      return new Response(JSON.stringify({ message: 'Impossible de vérifier la double authentification. Réessaie.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
  };

  async function renderStatus() {
    const status = document.getElementById('mfaStatus');
    const button = document.getElementById('mfaToggleBtn');
    if (!status || !button) return;
    try {
      const session = await freshSession();
      const factor = await activeTotp(session.access_token);
      status.textContent = factor ? 'La double authentification est activée sur ce compte.' : 'La double authentification est désactivée sur ce compte.';
      button.textContent = factor ? 'Désactiver la double authentification' : 'Activer la double authentification';
      button.dataset.factorId = factor ? factor.id : '';
      button.disabled = false;
    } catch (error) {
      status.textContent = error.message || 'État de sécurité indisponible.';
      button.disabled = true;
    }
  }
  async function toggleMfa() {
    const button = document.getElementById('mfaToggleBtn');
    const status = document.getElementById('mfaStatus');
    button.disabled = true;
    try {
      const session = await freshSession();
      const current = await activeTotp(session.access_token);
      if (current) {
        if (!window.confirm('Désactiver la double authentification pour ce compte ?')) return;
        await completeChallenge(session.access_token, current.id, 'Confirme la désactivation avec ton code d’authentification.');
        const updated = await freshSession();
        await request('factors/' + encodeURIComponent(current.id), updated.access_token, 'DELETE');
        status.textContent = 'Double authentification désactivée.';
      } else {
        // Nettoie uniquement les facteurs TOTP non vérifiés laissés par une activation interrompue.
        // Les facteurs vérifiés ne sont jamais supprimés ici.
        const existingFactors = await listUserFactors(session.access_token);
        const abandoned = existingFactors.filter(f => f.factor_type === 'totp' && f.status !== 'verified' && f.id);
        for (const factor of abandoned) {
          await request('factors/' + encodeURIComponent(factor.id), session.access_token, 'DELETE');
        }
        const created = await request('factors', session.access_token, 'POST', {
          factor_type: 'totp',
          friendly_name: 'Planning Conciergerie'
        });
        const totp = created.totp || {};
        if (!created.id) throw new Error('Supabase n’a pas retourné l’identifiant du facteur MFA.');
        const panel = document.getElementById('mfaEnrollment');
        const image = document.getElementById('mfaQr');
        const fallback = document.getElementById('mfaQrFallback');
        const secret = document.getElementById('mfaSecret');
        const qr = String(totp.qr_code || '').trim();
        secret.textContent = totp.secret || 'Clé secrète non retournée par Supabase.';
        image.hidden = false;
        fallback.hidden = true;
        image.onerror = () => {
          image.hidden = true;
          fallback.hidden = false;
          fallback.textContent = 'Le QR code n’a pas pu être affiché. Utilise la clé secrète ci-dessous dans ton application d’authentification.';
        };
        if (qr.startsWith('data:image/')) {
          image.src = qr;
        } else if (qr.startsWith('<svg') || qr.includes('<svg')) {
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr);
        } else if (qr) {
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr);
        } else {
          image.hidden = true;
          fallback.hidden = false;
          fallback.textContent = 'Supabase n’a pas fourni le QR code. Utilise la clé secrète ci-dessous pour configurer ton application.';
        }
        panel.hidden = false;
        document.getElementById('mfaCodeInput').value = '';
        status.textContent = 'Scanne le QR code ou saisis la clé secrète dans ton application. Le code à 6 chiffres sera demandé ensuite.';
        // Laisse le navigateur afficher le QR avant de poursuivre la préparation du challenge.
        await new Promise(resolve => requestAnimationFrame(resolve));
        const challenge = await request('factors/' + encodeURIComponent(created.id) + '/challenge', session.access_token, 'POST', {});
        pendingEnrollment = { id: created.id, challengeId: challenge.id, token: session.access_token };
        status.textContent = 'QR code prêt. Saisis maintenant le code à 6 chiffres généré par ton application.';
      }
    } catch (error) {
      status.textContent = error.message || 'Opération MFA impossible.';
    } finally {
      button.disabled = false;
      // Ne pas écraser le message d'erreur ni l'état d'inscription lorsque le QR est affiché.
      const enrollment = document.getElementById('mfaEnrollment');
      if (!enrollment || enrollment.hidden) await renderStatus();
    }
  }
  async function verifyEnrollment() {
    if (!pendingEnrollment) return;
    const input = document.getElementById('mfaCodeInput');
    const verifyButton = document.getElementById('mfaVerifyBtn');
    const status = document.getElementById('mfaStatus');
    const code = input.value.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) { status.textContent = 'Saisis les 6 chiffres affichés dans ton application.'; return; }
    verifyButton.disabled = true;
    try {
      const verified = await request('factors/' + encodeURIComponent(pendingEnrollment.id) + '/verify', pendingEnrollment.token, 'POST', {
        challenge_id: pendingEnrollment.challengeId,
        code
      });
      if (!verified.access_token) throw new Error('La vérification n’a pas abouti. Vérifie le code et réessaie.');
      saveAuthSession(verified);
      pendingEnrollment = null;
      document.getElementById('mfaEnrollment').hidden = true;
      status.textContent = 'Double authentification activée. Elle sera demandée à tes prochaines connexions.';
      await renderStatus();
    } catch (error) {
      status.textContent = error.message || 'Code incorrect. Réessaie avec le code actuellement affiché.';
    } finally {
      verifyButton.disabled = false;
    }
  }
  async function cancelEnrollment() {
    if (!pendingEnrollment) return;
    try {
      await request('factors/' + encodeURIComponent(pendingEnrollment.id), pendingEnrollment.token, 'DELETE');
    } catch (error) {
      console.warn('[MFA] Impossible de supprimer le facteur non vérifié :', error);
    }
    pendingEnrollment = null;
    document.getElementById('mfaEnrollment').hidden = true;
    document.getElementById('mfaStatus').textContent = 'Activation annulée. La double authentification reste désactivée.';
    await renderStatus();
  }
  function installPanel() {
    const anchor = document.getElementById('syncTestHint');
    const modal = document.getElementById('syncBackdrop');
    if (!anchor || !modal || document.getElementById('mfaSettingsPanel')) return;
    const panel = document.createElement('section');
    panel.id = 'mfaSettingsPanel';
    panel.style.cssText = 'margin-top:22px;padding:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);';
    panel.innerHTML = '<h3 style="margin:0 0 6px;font-size:15px">🔐 Sécurité du compte</h3><p style="margin:0 0 10px;font-size:12px;color:var(--ink-soft)">Ajoute une deuxième vérification à la connexion avec Google Authenticator, Microsoft Authenticator ou une application compatible.</p><div id="mfaStatus" role="status" style="font-size:12px;margin-bottom:10px">Chargement…</div><button type="button" class="btn" id="mfaToggleBtn" style="width:100%" disabled>Gérer la double authentification</button><div id="mfaEnrollment" hidden style="margin-top:14px;text-align:center"><img id="mfaQr" alt="QR code de configuration MFA" style="display:block;width:190px;height:190px;max-width:100%;margin:0 auto 10px;background:#fff;padding:8px;border-radius:8px"><p id="mfaQrFallback" hidden role="status" style="font-size:12px;line-height:1.5;color:var(--ink-soft);margin:8px 0"></p><p style="font-size:12px;margin:6px 0">Si tu ne peux pas scanner le QR code, saisis cette clé dans ton application :</p><code id="mfaSecret" style="display:block;overflow-wrap:anywhere;padding:8px;background:var(--surface);border-radius:6px"></code><input id="mfaCodeInput" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="Code à 6 chiffres" style="box-sizing:border-box;width:100%;margin-top:12px;padding:11px;border:1px solid var(--line);border-radius:8px;text-align:center;font-size:18px;letter-spacing:4px"><div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="btn primary" id="mfaVerifyBtn" style="flex:1">Valider le code</button><button type="button" class="btn" id="mfaCancelBtn">Annuler</button></div></div>';
    anchor.insertAdjacentElement('beforebegin', panel);
    document.getElementById('mfaToggleBtn').addEventListener('click', toggleMfa);
    document.getElementById('mfaVerifyBtn').addEventListener('click', verifyEnrollment);
    document.getElementById('mfaCancelBtn').addEventListener('click', cancelEnrollment);
    const observer = new MutationObserver(() => {
      if (!modal.hidden && modal.style.display !== 'none') renderStatus();
    });
    observer.observe(modal, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    renderStatus();
  }
  function bootMfa() {
    installPanel();
    enforceStoredSessionMfa();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootMfa, { once: true });
  else bootMfa();
  window.addEventListener('storage', event => { if (event.key === SESSION_KEY) renderStatus(); });
})();