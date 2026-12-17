/* Tefonix Phone – Einstellungsseiten (Admin + persönlich), ohne Build-Schritt */
(function () {
	'use strict'

	function post(path, data, msgEl) {
		msgEl.textContent = 'Speichere …'
		fetch(OC.generateUrl('/apps/tefonix' + path), {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				requesttoken: OC.requestToken,
			},
			body: JSON.stringify(data),
		})
			.then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j } }) })
			.then(function (res) {
				msgEl.textContent = res.ok ? 'Gespeichert' : (res.body.message || 'Fehler beim Speichern')
			})
			.catch(function () { msgEl.textContent = 'Fehler beim Speichern' })
	}

	document.addEventListener('DOMContentLoaded', function () {
		var adminBtn = document.getElementById('tefonix-admin-save')
		if (adminBtn) {
			var provider = function () {
				var checked = document.querySelector('input[name="tefonix-provider"]:checked')
				return checked ? checked.value : 'tefonix'
			}
			document.querySelectorAll('input[name="tefonix-provider"]').forEach(function (radio) {
				radio.addEventListener('change', function () {
					document.getElementById('tefonix-custom-fields').hidden = provider() !== 'custom'
				})
			})
			adminBtn.addEventListener('click', function () {
				post('/api/admin', {
					provider: provider(),
					wssUrl: document.getElementById('tefonix-wss-url').value,
					sipDomain: document.getElementById('tefonix-sip-domain').value,
				}, document.getElementById('tefonix-admin-msg'))
			})
		}

		var personalBtn = document.getElementById('tefonix-personal-save')
		if (personalBtn) {
			personalBtn.addEventListener('click', function () {
				var pw = document.getElementById('tefonix-sip-password')
				post('/api/personal', {
					sipUser: document.getElementById('tefonix-sip-user').value,
					sipPassword: pw.value,
				}, document.getElementById('tefonix-personal-msg'))
				pw.value = ''
			})
		}
	})
})()
