document.querySelectorAll('a[data-package]').forEach(function (link) {
  link.addEventListener('click', function () {
    var sel = document.getElementById('cf-package');
    if (sel) sel.value = link.getAttribute('data-package');
  });
});

var form = document.getElementById('contact-form');
var statusEl = document.getElementById('cf-status');
var submitBtn = document.getElementById('cf-submit');

function showStatus(kind, text) {
  statusEl.textContent = text;
  statusEl.className = 'form-status show ' + kind;
}

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  var name = document.getElementById('cf-name').value.trim();
  var email = document.getElementById('cf-email').value.trim();
  var pkg = document.getElementById('cf-package').value;
  var message = document.getElementById('cf-message').value.trim();
  var company = document.getElementById('cf-company').value; // honeypot

  if (!name || !email || !message) {
    showStatus('err', 'Fill in your name, email, and what’s breaking.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending…';

  try {
    var res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, email: email, package: pkg, message: message, company: company }),
    });

    if (res.ok) {
      showStatus('ok', 'Sent — we’ll reply within a business day.');
      form.reset();
    } else if (res.status === 429) {
      var retryAfter = res.headers.get('Retry-After');
      var wait = retryAfter ? Math.ceil(Number(retryAfter) / 60) : null;
      showStatus('err', wait
        ? 'Too many requests — try again in about ' + wait + ' minute' + (wait === 1 ? '' : 's') + '.'
        : 'Too many requests — try again shortly.');
    } else {
      var data = await res.json().catch(function () { return {}; });
      showStatus('err', data.error || 'Something went wrong. Try again in a moment.');
    }
  } catch (err) {
    showStatus('err', 'Network error — check your connection and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send inquiry';
  }
});
