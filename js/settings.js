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

		// ---- Admin: SIP-Zugangsdaten je Benutzer ----
		var userTable = document.getElementById('tefonix-users')
		if (userTable) {
			var tbody = userTable.querySelector('tbody')
			var searchInput = document.getElementById('tefonix-user-search')
			var searchTimer = null

			var request = function (method, path, data) {
				return fetch(OC.generateUrl('/apps/tefonix' + path), {
					method: method,
					headers: { 'Content-Type': 'application/json', requesttoken: OC.requestToken },
					body: data ? JSON.stringify(data) : undefined,
				}).then(function (r) {
					return r.json().then(function (j) { return { ok: r.ok, body: j } })
				})
			}

			var el = function (tag, props, children) {
				var e = document.createElement(tag)
				Object.keys(props || {}).forEach(function (k) { e[k] = props[k] })
				;(children || []).forEach(function (c) { e.append(c) })
				return e
			}

			var renderRow = function (u) {
				var tr = el('tr')
				var userCell = el('td', {}, [el('div', { textContent: u.displayName }), el('div', { className: 'tefonix-uid', textContent: u.uid })])
				var sipInput = el('input', { type: 'text', value: u.sipUser, placeholder: 'z. B. 1001', autocomplete: 'off' })
				var pwInput = el('input', { type: 'password', placeholder: u.hasPassword ? '•••••••• (gespeichert)' : 'Passwort', autocomplete: 'new-password' })
				var msg = el('span', { className: 'tefonix-row-msg' })
				var saveBtn = el('button', { textContent: 'Speichern', className: 'primary' })
				var removeBtn = el('button', { textContent: 'Entfernen', hidden: !u.sipUser })

				saveBtn.addEventListener('click', function () {
					msg.textContent = 'Speichere …'
					request('POST', '/api/admin/users', { uid: u.uid, sipUser: sipInput.value, sipPassword: pwInput.value }).then(function (res) {
						if (!res.ok) { msg.textContent = res.body.message || 'Fehler'; return }
						pwInput.value = ''
						pwInput.placeholder = '•••••••• (gespeichert)'
						removeBtn.hidden = false
						msg.textContent = 'Gespeichert'
					}).catch(function () { msg.textContent = 'Fehler' })
				})
				removeBtn.addEventListener('click', function () {
					if (!window.confirm('SIP-Zugangsdaten von ' + u.displayName + ' entfernen?')) return
					request('POST', '/api/admin/users', { uid: u.uid, remove: true }).then(function (res) {
						if (!res.ok) { msg.textContent = res.body.message || 'Fehler'; return }
						sipInput.value = ''
						pwInput.value = ''
						pwInput.placeholder = 'Passwort'
						removeBtn.hidden = true
						msg.textContent = 'Entfernt'
					})
				})

				tr.append(userCell, el('td', {}, [sipInput]), el('td', {}, [pwInput]), el('td', {}, [saveBtn, removeBtn, msg]))
				return tr
			}

			var loadUsers = function () {
				var term = searchInput.value || ''
				fetch(OC.generateUrl('/apps/tefonix/api/admin/users') + '?search=' + encodeURIComponent(term), {
					headers: { requesttoken: OC.requestToken },
				}).then(function (r) { return r.json() }).then(function (users) {
					tbody.replaceChildren()
					if (!users.length) {
						tbody.append(el('tr', {}, [el('td', { colSpan: 4, textContent: 'Keine Benutzer gefunden.' })]))
						return
					}
					users.forEach(function (u) { tbody.append(renderRow(u)) })
				})
			}

			searchInput.addEventListener('input', function () {
				clearTimeout(searchTimer)
				searchTimer = setTimeout(loadUsers, 300)
			})
			loadUsers()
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
