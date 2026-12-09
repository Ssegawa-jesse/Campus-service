/* Jessix WiFi customer portal.
 *
 * Opened by the MikroTik hotspot (see mikrotik/login.html) with:
 *   ?site=<site code>&mac=<device MAC>&login=<router login URL>&dst=<page the user wanted>&error=<router error>
 * After a payment or voucher, the portal logs the customer in on the router by
 * POSTing username/password to the router's login URL.
 */
(function () {
  'use strict';

  var API = (window.JESSIX_CONFIG && window.JESSIX_CONFIG.apiBase) || '/api';
  var params = new URLSearchParams(window.location.search);
  var ctx = {
    site: params.get('site') || (window.JESSIX_CONFIG && window.JESSIX_CONFIG.defaultSite) || '',
    mac: params.get('mac') || '',
    login: safeUrl(params.get('login')),
    dst: safeUrl(params.get('dst')) || '',
  };
  var state = { packages: [], selected: null, pollTimer: null, reference: null, access: null };

  var $ = function (id) { return document.getElementById(id); };

  function safeUrl(value) {
    if (!value) return null;
    try {
      var u = new URL(value, window.location.href);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
    } catch (e) {
      return null;
    }
  }

  function money(n) {
    return 'UGX ' + Number(n).toLocaleString('en-US');
  }

  function show(el, visible) {
    el.hidden = !visible;
  }

  function api(path, options) {
    options = options || {};
    return fetch(API + path, {
      method: options.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: options.body ? JSON.stringify(options.body) : undefined,
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
        return data;
      });
    }, function () {
      throw new Error('No connection to Jessix WiFi. Please try again.');
    });
  }

  function cleanCode(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  // ---------------------------------------------------------------- tabs
  function switchTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) {
      var active = t.dataset.tab === name;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    ['buy', 'voucher', 'code'].forEach(function (n) { show($('tab-' + n), n === name); });
    show($('success'), false);
  }

  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { switchTab(t.dataset.tab); });
  });

  // ---------------------------------------------------------------- packages
  function loadPackages() {
    var q = ctx.site ? '?site=' + encodeURIComponent(ctx.site) : '';
    api('/portal/packages' + q)
      .then(function (data) {
        if (data.site) $('site-name').textContent = data.site.name + (data.site.location ? ' · ' + data.site.location : '');
        show($('test-banner'), !!data.test_mode);
        state.packages = data.packages;
        renderPackages();
      })
      .catch(function (err) {
        $('packages').innerHTML = '';
        var p = document.createElement('p');
        p.className = 'form-error';
        p.textContent = err.message;
        $('packages').appendChild(p);
      });
  }

  function renderPackages() {
    var box = $('packages');
    box.innerHTML = '';
    if (!state.packages.length) {
      box.innerHTML = '<p class="muted">No packages available right now.</p>';
      return;
    }
    state.packages.forEach(function (pkg) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'package';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = pkg.name;
      var price = document.createElement('span');
      price.className = 'price';
      price.textContent = money(pkg.price);
      var desc = document.createElement('span');
      desc.className = 'desc';
      desc.textContent = pkg.duration + (pkg.devices > 1 ? ' · ' + pkg.devices + ' devices' : '') +
        (pkg.description ? ' · ' + pkg.description : '');
      b.appendChild(name);
      b.appendChild(price);
      b.appendChild(desc);
      b.addEventListener('click', function () { selectPackage(pkg); });
      box.appendChild(b);
    });
  }

  function selectPackage(pkg) {
    state.selected = pkg;
    $('sel-name').textContent = pkg.name + ' (' + pkg.duration + ')';
    $('sel-price').textContent = money(pkg.price);
    $('pay-error').textContent = '';
    show($('step-packages'), false);
    show($('pay-form'), true);
    $('phone').focus();
  }

  $('change-pkg').addEventListener('click', function () {
    show($('pay-form'), false);
    show($('step-packages'), true);
  });

  // Pick the network automatically from the number
  $('phone').addEventListener('input', function () {
    var d = this.value.replace(/\D/g, '');
    var local = d.indexOf('256') === 0 ? d.slice(3) : d.replace(/^0/, '');
    var prefix = local.slice(0, 2);
    var net = ['76', '77', '78', '79'].indexOf(prefix) >= 0 ? 'MTN' : ['70', '74', '75'].indexOf(prefix) >= 0 ? 'AIRTEL' : null;
    if (net) document.querySelector('input[name="network"][value="' + net + '"]').checked = true;
  });

  // ---------------------------------------------------------------- mobile money
  $('pay-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var phone = $('phone').value.trim();
    var network = (document.querySelector('input[name="network"]:checked') || {}).value;
    if (!/^\+?[\d\s]{9,15}$/.test(phone)) {
      $('pay-error').textContent = 'Enter your MTN or Airtel number, e.g. 0772 123 456';
      return;
    }
    if (!network) {
      $('pay-error').textContent = 'Choose MTN or Airtel';
      return;
    }
    $('pay-btn').disabled = true;
    $('pay-error').textContent = '';
    api('/portal/pay', {
      method: 'POST',
      body: { phone: phone, network: network, package_id: state.selected.id, site: ctx.site || null, mac: ctx.mac || null },
    })
      .then(function (data) {
        state.reference = data.reference;
        if (data.redirect) {
          window.location.href = data.redirect;
          return;
        }
        $('waiting-msg').textContent = data.message || 'Enter your Mobile Money PIN to approve the payment.';
        $('waiting-ref').textContent = data.reference;
        show($('pay-form'), false);
        show($('waiting'), true);
        startPolling();
      })
      .catch(function (err) {
        $('pay-error').textContent = err.message;
      })
      .then(function () {
        $('pay-btn').disabled = false;
      });
  });

  function startPolling() {
    var started = Date.now();
    stopPolling();
    state.pollTimer = setInterval(function () {
      if (Date.now() - started > 5 * 60 * 1000) {
        stopPolling();
        payFailed('We did not receive the payment confirmation. If money left your account, contact support with reference ' + state.reference + '.');
        return;
      }
      api('/portal/pay/' + encodeURIComponent(state.reference))
        .then(function (data) {
          if (data.status === 'success') {
            stopPolling();
            showSuccess(data.access);
          } else if (data.status === 'failed') {
            stopPolling();
            payFailed(data.message || 'The payment was not completed.');
          }
        })
        .catch(function () { /* keep trying */ });
    }, 3000);
  }

  function stopPolling() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    state.pollTimer = null;
  }

  function payFailed(message) {
    show($('waiting'), false);
    show($('pay-form'), true);
    $('pay-error').textContent = message;
  }

  $('cancel-wait').addEventListener('click', function () {
    stopPolling();
    show($('waiting'), false);
    show($('pay-form'), true);
  });

  // ---------------------------------------------------------------- voucher
  $('voucher-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = cleanCode($('voucher-code').value);
    if (code.length < 4) {
      $('voucher-error').textContent = 'Enter the code printed on your voucher';
      return;
    }
    $('voucher-error').textContent = '';
    api('/portal/voucher', { method: 'POST', body: { code: code, site: ctx.site || null, mac: ctx.mac || null } })
      .then(function (data) { showSuccess(data.access); })
      .catch(function (err) { $('voucher-error').textContent = err.message; });
  });

  // ---------------------------------------------------------------- existing code
  $('code-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = cleanCode($('access-code').value);
    if (code.length < 4) {
      $('code-error').textContent = 'Enter your access code';
      return;
    }
    if (!ctx.login) {
      $('code-error').textContent = 'Connect to a Jessix WiFi hotspot first, then open this page again.';
      return;
    }
    routerLogin(code, code);
  });

  $('check-btn').addEventListener('click', function () {
    var code = cleanCode($('access-code').value);
    if (code.length < 4) {
      $('code-error').textContent = 'Enter your access code';
      return;
    }
    $('code-error').textContent = '';
    api('/portal/check', { method: 'POST', body: { code: code } })
      .then(function (data) {
        var box = $('code-status');
        box.innerHTML = '';
        var strong = document.createElement('strong');
        var p = document.createElement('p');
        p.className = 'muted small';
        if (data.status === 'active') {
          strong.textContent = timeLeft(data.remaining_seconds) + ' left';
          p.textContent = data.package + ' · expires ' + new Date(data.expires_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
        } else if (data.status === 'unused') {
          strong.textContent = 'Voucher not used yet';
          p.textContent = data.message;
        } else {
          strong.textContent = data.status === 'disabled' ? 'This code has been disabled' : 'This code has expired';
          p.textContent = 'Buy a new package to keep browsing.';
        }
        box.appendChild(strong);
        box.appendChild(p);
        show(box, true);
      })
      .catch(function (err) { $('code-error').textContent = err.message; });
  });

  function timeLeft(seconds) {
    var d = Math.floor(seconds / 86400);
    var h = Math.floor((seconds % 86400) / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    if (d) return d + 'd ' + h + 'h';
    if (h) return h + 'h ' + m + 'm';
    return m + ' min';
  }

  // ---------------------------------------------------------------- success + router login
  function showSuccess(access) {
    state.access = access;
    ['buy', 'voucher', 'code'].forEach(function (n) { show($('tab-' + n), false); });
    show($('waiting'), false);
    $('success-code').textContent = access.code;
    $('success-detail').textContent = (access.package || '') + ' · valid until ' + new Date(access.expires_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
    show($('success'), true);
    if (ctx.login) {
      $('connect-btn').textContent = 'Connect now';
      // Log in automatically after a short pause so the customer can note the code
      setTimeout(function () { routerLogin(access.username, access.password); }, 2500);
    } else {
      $('connect-btn').textContent = 'Done';
      $('success-note').textContent = 'Connect to a Jessix WiFi hotspot and enter this code under "I have a code".';
    }
  }

  $('connect-btn').addEventListener('click', function () {
    if (ctx.login && state.access) routerLogin(state.access.username, state.access.password);
    else window.location.reload();
  });

  function routerLogin(username, password) {
    var f = $('router-login');
    f.action = ctx.login;
    f.username.value = username;
    f.password.value = password;
    f.dst.value = ctx.dst;
    f.submit();
  }

  // ---------------------------------------------------------------- start
  var routerError = params.get('error');
  if (routerError) {
    $('router-error').textContent = routerError;
    show($('router-error'), true);
    switchTab('code');
  }
  $('year').textContent = new Date().getFullYear();
  loadPackages();
})();
