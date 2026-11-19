/* #2249 static-host form handler for #web-form (data-kind deletion|contact).
   Default: opens a pre-filled mailto: to hello@odderonphi.com (no backend needed).
   Switch USE_ENDPOINT to true once the web-contact-form Supabase function is deployed; it then posts there
   and falls back to the mailto: if the call fails.
   #2252 (Nathan 19 Nov, Daniel's review of #2249): the honeypot field is named kk_leave_blank (no autofill knows it); a filled
   honeypot no longer returns silently but shows the mailto fallback and skips the POST; ?test=1 is honoured only on LAN hosts. */
(function () {
  var CONFIG = {
    USE_ENDPOINT: false,
    ENDPOINT: 'https://duusxlcxlmsfniifuawv.supabase.co/functions/v1/web-contact-form',
    TO: 'hello@odderonphi.com'
  };
  var HP = 'kk_leave_blank';
  var F = document.getElementById('web-form'); if (!F) return;
  function onLan() {
    var h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || /^192\.168\.\d+\.\d+$/.test(h) || /^10\.\d+\.\d+\.\d+$/.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(h) || /\.local$/.test(h);
  }
  var IS_TEST = onLan() && new URLSearchParams(location.search).get('test') === '1';
  var kind = F.getAttribute('data-kind'), subj = F.getAttribute('data-subject');
  var msg = document.getElementById('web-form-msg'), fb = document.getElementById('web-form-fallback');
  var LABELS = {
    email: (kind === 'contact' ? 'Email' : 'Contact email'), phone: 'Mobile number linked to the knokkeroo account', request_type: 'Request type',
    explanation: 'Explanation', confirm: 'Legal confirmation', name: 'Name', reason: 'Reason for contacting us', message: 'Message'
  };

  function collect() {
    var d = {};
    Array.prototype.forEach.call(F.elements, function (el) {
      if (!el.name || el.name === HP) return;
      d[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
    });
    return d;
  }
  function bodyText(d) {
    var lines = Object.keys(d).map(function (k) {
      var v = d[k] === true ? 'I confirm the statement (ticked)' : d[k];
      return (LABELS[k] || k) + ': ' + v;
    });
    return lines.join('\n');
  }
  function mailtoUrl(d) {
    return 'mailto:' + CONFIG.TO + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(bodyText(d));
  }
  function showMailto(d) {
    var url = mailtoUrl(d);
    fb.style.display = 'block';
    fb.textContent = '';
    var p = document.createElement('div');
    p.textContent = F.getAttribute('data-thanks') + ' Your email app should open with the details filled in; press Send there. ' +
      'If nothing opens (no mail app on this device), send the text below to ' + CONFIG.TO + ' with the subject "' + subj + '".';
    var a = document.createElement('a'); a.id = 'web-form-mailto'; a.href = url; a.textContent = 'Open the email again';
    var ta = document.createElement('textarea'); ta.id = 'web-form-copy'; ta.readOnly = true; ta.value = bodyText(d); ta.rows = 8;
    ta.style.width = '100%'; ta.style.marginTop = '.8em';
    fb.appendChild(p); fb.appendChild(a); fb.appendChild(ta);
    window.location.href = url;
  }

  F.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!F.checkValidity()) { F.reportValidity(); return; }
    var d = collect();
    var hp = F.elements[HP];
    // honeypot filled (bot or rare autofill): never drop a real request silently; offer the mailto and skip the POST
    if (!CONFIG.USE_ENDPOINT || (hp && hp.value)) { showMailto(d); return; }
    var btn = F.querySelector('button'); btn.disabled = true; msg.textContent = 'Sending...';
    var payload = JSON.parse(JSON.stringify(d)); payload.kind = kind; payload.website = '';
    payload.test = IS_TEST;
    var ctl = new AbortController(); var t = setTimeout(function () { ctl.abort(); }, 20000);
    fetch(CONFIG.ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        clearTimeout(t);
        if (x.r.ok && x.j.ok) { msg.textContent = 'Thank you. Your request has been sent to ' + CONFIG.TO + '.'; F.reset(); return; }
        throw new Error('fn');
      })
      .catch(function () { msg.textContent = 'We could not send this automatically.'; btn.disabled = false; showMailto(d); });
  });
})();
