/* Tefonix Phone – WebRTC-Softphone für Nextcloud (SIP.js) */
import { Web } from 'sip.js'

const $ = (id) => document.getElementById(id)
const api = (path) => OC.generateUrl('/apps/tefonix/api' + path)

const state = {
	cfg: null,
	user: null,
	inCall: false,
	ringing: false,
	muted: false,
	current: null, // laufender Anruf für die Anrufliste
	timer: null,
}

const nameCache = new Map()

/* ---------- Hilfsfunktionen ---------- */

async function request(method, path, body) {
	const res = await fetch(api(path), {
		method,
		headers: {
			requesttoken: OC.requestToken,
			...(body ? { 'Content-Type': 'application/json' } : {}),
		},
		body: body ? JSON.stringify(body) : undefined,
	})
	if (!res.ok) throw new Error('HTTP ' + res.status)
	return res.json()
}

function setStatus(text, kind = '') {
	const el = $('tefonix-status')
	el.textContent = text
	el.className = 'tefonix-status ' + kind
}

function setCallInfo(text) {
	$('tefonix-call-info').textContent = text || ''
}

function updateButtons() {
	$('tefonix-call').hidden = state.inCall || state.ringing
	$('tefonix-answer').hidden = !state.ringing
	$('tefonix-hangup').hidden = !(state.inCall || state.ringing)
	$('tefonix-mute').hidden = !state.inCall
	$('tefonix-mute').textContent = state.muted ? 'Ton an' : 'Stumm'
}

/** Rufnummer bereinigen: nur +, Ziffern, * und # behalten. */
function normalizeNumber(raw) {
	let n = String(raw || '').trim()
	if (n.toLowerCase().startsWith('tel:')) n = n.slice(4)
	try { n = decodeURIComponent(n) } catch (e) { /* bleibt */ }
	n = n.replace(/[^0-9+*#]/g, '')
	if (n.startsWith('00')) n = '+' + n.slice(2)
	return n
}

function formatDuration(sec) {
	const m = Math.floor(sec / 60)
	const s = sec % 60
	return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')
}

function label(current) {
	return current.name ? `${current.name} (${current.number})` : current.number
}

async function lookupName(number) {
	const key = normalizeNumber(number)
	if (!key || key.length < 5) return null
	if (nameCache.has(key)) return nameCache.get(key)
	try {
		const res = await fetch(api('/contacts/lookup') + '?number=' + encodeURIComponent(key), {
			headers: { requesttoken: OC.requestToken },
		})
		const data = await res.json()
		nameCache.set(key, data.name || null)
		return data.name || null
	} catch (e) {
		return null
	}
}

function notify(title, body) {
	if (!('Notification' in window) || Notification.permission !== 'granted') return
	try {
		new Notification(title, { body, icon: OC.imagePath('tefonix', 'app-dark') })
	} catch (e) { /* ignorieren */ }
}

/* ---------- Gesprächsverlauf ---------- */

function startTimer() {
	stopTimer()
	state.timer = setInterval(() => {
		const c = state.current
		if (!c || !c.answeredAt) return
		const sec = Math.floor((Date.now() - c.answeredAt) / 1000)
		setCallInfo(`Im Gespräch mit ${label(c)} – ${formatDuration(sec)}`)
	}, 1000)
}

function stopTimer() {
	if (state.timer) clearInterval(state.timer)
	state.timer = null
}

async function finishCall(statusOverride) {
	const c = state.current
	state.current = null
	stopTimer()
	if (!c || !c.number) return

	let status = statusOverride
	if (!status) {
		if (c.answeredAt) status = 'answered'
		else if (c.direction === 'in') status = c.rejected ? 'rejected' : 'missed'
		else status = c.cancelled ? 'cancelled' : 'failed'
	}
	const duration = c.answeredAt ? Math.round((Date.now() - c.answeredAt) / 1000) : 0

	if (status === 'missed') notify('Verpasster Anruf', label(c))

	try {
		await request('POST', '/calls', {
			direction: c.direction,
			number: c.number,
			name: c.name || '',
			started: Math.floor(c.started / 1000),
			duration,
			status,
		})
	} catch (e) { /* Anrufliste ist nicht kritisch */ }
	loadHistory()
}

/* ---------- Anrufliste ---------- */

const STATUS_TEXT = {
	answered: '',
	missed: 'verpasst',
	rejected: 'abgelehnt',
	failed: 'nicht erreicht',
	cancelled: 'abgebrochen',
}

function historyItem(entry) {
	const li = document.createElement('li')
	li.title = 'Zurückrufen: ' + entry.number

	const dir = document.createElement('span')
	dir.className = 'tefonix-dir ' + entry.status
	dir.textContent = entry.direction === 'in' ? '↙' : '↗'
	dir.title = entry.direction === 'in' ? 'Eingehend' : 'Ausgehend'

	const main = document.createElement('div')
	main.className = 'tefonix-main'
	const who = document.createElement('span')
	who.textContent = entry.name || entry.number
	const sub = document.createElement('span')
	sub.className = 'tefonix-sub'
	const when = new Date(entry.started * 1000).toLocaleString('de-DE', {
		day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
	})
	const parts = [entry.name ? entry.number : null, when,
		entry.status === 'answered' ? formatDuration(entry.duration) : STATUS_TEXT[entry.status]]
	sub.textContent = parts.filter(Boolean).join(' · ')
	main.append(who, sub)

	li.append(dir, main)
	li.addEventListener('click', () => {
		if (state.inCall || state.ringing) return
		$('tefonix-number').value = entry.number
		$('tefonix-number').focus()
	})
	li.addEventListener('dblclick', () => {
		if (!state.inCall && !state.ringing) call(entry.number, entry.name)
	})
	return li
}

async function loadHistory() {
	const list = $('tefonix-history-list')
	try {
		const calls = await request('GET', '/calls')
		list.replaceChildren()
		if (!calls.length) {
			const li = document.createElement('li')
			li.className = 'tefonix-history-empty'
			li.textContent = 'Noch keine Anrufe.'
			list.append(li)
			return
		}
		calls.forEach((c) => list.append(historyItem(c)))
	} catch (e) {
		list.replaceChildren()
	}
}

/* ---------- Kontaktsuche im Wählfeld ---------- */

let searchTimer = null
let searchResults = []
let searchIndex = -1

function hideSearch() {
	$('tefonix-search').hidden = true
	searchResults = []
	searchIndex = -1
}

function pickResult(r) {
	$('tefonix-number').value = r.number
	$('tefonix-number').dataset.name = r.name || ''
	hideSearch()
}

function renderSearch() {
	const ul = $('tefonix-search')
	ul.replaceChildren()
	if (!searchResults.length) {
		ul.hidden = true
		return
	}
	searchResults.forEach((r, i) => {
		const li = document.createElement('li')
		if (i === searchIndex) li.className = 'active'
		const n = document.createElement('span')
		n.textContent = r.name || r.number
		const s = document.createElement('span')
		s.className = 'tefonix-sub'
		s.textContent = r.number
		li.append(n, s)
		li.addEventListener('mousedown', (e) => {
			e.preventDefault()
			pickResult(r)
		})
		ul.append(li)
	})
	ul.hidden = false
}

function onNumberInput() {
	const value = $('tefonix-number').value.trim()
	$('tefonix-number').dataset.name = ''
	clearTimeout(searchTimer)
	// Suche nur, wenn Buchstaben eingegeben wurden
	if (value.length < 2 || !/[a-zäöüß]/i.test(value)) {
		hideSearch()
		return
	}
	searchTimer = setTimeout(async () => {
		try {
			const res = await fetch(api('/contacts/search') + '?term=' + encodeURIComponent(value), {
				headers: { requesttoken: OC.requestToken },
			})
			searchResults = await res.json()
			searchIndex = searchResults.length ? 0 : -1
			renderSearch()
		} catch (e) {
			hideSearch()
		}
	}, 250)
}

/* ---------- SIP ---------- */

async function loadConfig() {
	return request('GET', '/config')
}

async function connect() {
	const cfg = state.cfg
	if (!cfg.wssUrl || !cfg.sipDomain) {
		setStatus('Der Administrator hat noch keinen SIP-Server eingetragen.', 'error')
		return false
	}
	if (!cfg.sipUser || !cfg.sipPassword) {
		setStatus('Bitte SIP-Zugangsdaten unter Persönliche Einstellungen → Tefonix Phone eintragen.', 'error')
		showSetupHint(cfg)
		return false
	}

	const user = new Web.SimpleUser(cfg.wssUrl, {
		aor: `sip:${cfg.sipUser}@${cfg.sipDomain}`,
		media: {
			constraints: { audio: true, video: false },
			remote: { audio: $('tefonix-remote-audio') },
		},
		userAgentOptions: {
			authorizationUsername: cfg.sipUser,
			authorizationPassword: cfg.sipPassword,
			displayName: cfg.displayName,
		},
		delegate: {
			onServerConnect: () => setStatus('Verbunden, registriere …'),
			onServerDisconnect: () => {
				setStatus('Verbindung zum SIP-Server getrennt', 'error')
				setTimeout(reconnect, 5000)
			},
			onRegistered: () => setStatus('Bereit', 'ok'),
			onUnregistered: () => setStatus('Nicht registriert', 'error'),
			onCallReceived: async () => {
				const identity = user.session?.remoteIdentity
				const number = identity?.uri?.user || 'Unbekannt'
				state.current = {
					direction: 'in',
					number,
					name: identity?.displayName && identity.displayName !== number ? identity.displayName : null,
					started: Date.now(),
				}
				state.ringing = true
				setCallInfo('Eingehender Anruf: ' + label(state.current))
				updateButtons()
				const name = await lookupName(number)
				if (name && state.current && state.current.number === number) {
					state.current.name = name
					if (state.ringing) setCallInfo('Eingehender Anruf: ' + label(state.current))
				}
				notify('Eingehender Anruf', label(state.current || { number, name }))
			},
			onCallAnswered: () => {
				state.ringing = false
				state.inCall = true
				if (state.current) state.current.answeredAt = Date.now()
				setCallInfo('Im Gespräch mit ' + (state.current ? label(state.current) : ''))
				startTimer()
				updateButtons()
			},
			onCallHangup: () => {
				state.ringing = false
				state.inCall = false
				state.muted = false
				setCallInfo('Gespräch beendet')
				updateButtons()
				finishCall()
			},
		},
	})

	state.user = user
	await user.connect()
	await user.register()
	return true
}

function showSetupHint(cfg) {
	const info = $('tefonix-call-info')
	info.replaceChildren()
	const settings = document.createElement('a')
	settings.href = OC.generateUrl('/settings/user/tefonix')
	settings.textContent = 'Zugangsdaten eintragen'
	settings.style.textDecoration = 'underline'
	info.append(settings)
	if (cfg.provider !== 'custom' && cfg.orderUrl) {
		const order = document.createElement('a')
		order.href = cfg.orderUrl
		order.target = '_blank'
		order.rel = 'noopener noreferrer'
		order.textContent = 'Konto bei Tefonix bestellen'
		order.style.textDecoration = 'underline'
		info.append(document.createTextNode(' · '), order)
	}
}

async function reconnect() {
	if (!state.user || state.user.isConnected()) return
	try {
		await state.user.connect()
		await state.user.register()
	} catch (e) {
		setTimeout(reconnect, 10000)
	}
}

async function call(rawNumber, knownName) {
	const n = normalizeNumber(rawNumber)
	if (!n || !state.user) return
	hideSearch()
	$('tefonix-number').value = n
	state.current = { direction: 'out', number: n, name: knownName || null, started: Date.now() }
	setCallInfo('Rufe ' + label(state.current) + ' an …')
	state.inCall = true
	updateButtons()
	if (!knownName) {
		lookupName(n).then((name) => {
			if (name && state.current && state.current.number === n) {
				state.current.name = name
				if (!state.current.answeredAt) setCallInfo('Rufe ' + label(state.current) + ' an …')
			}
		})
	}
	try {
		await state.user.call(`sip:${n}@${state.cfg.sipDomain}`)
	} catch (e) {
		state.inCall = false
		setCallInfo('Anruf fehlgeschlagen: ' + e.message)
		updateButtons()
		finishCall('failed')
	}
}

/* ---------- Oberfläche ---------- */

function bindUi() {
	document.querySelectorAll('.tefonix-key').forEach((btn) => {
		btn.addEventListener('click', () => {
			const key = btn.dataset.key
			if (state.inCall && state.user) {
				state.user.sendDTMF(key).catch(() => {})
			} else {
				$('tefonix-number').value += key
				onNumberInput()
			}
		})
	})

	const input = $('tefonix-number')
	input.addEventListener('input', onNumberInput)
	input.addEventListener('blur', () => setTimeout(hideSearch, 150))
	input.addEventListener('keydown', (e) => {
		const open = !$('tefonix-search').hidden && searchResults.length
		if (open && e.key === 'ArrowDown') {
			searchIndex = (searchIndex + 1) % searchResults.length
			renderSearch()
			e.preventDefault()
		} else if (open && e.key === 'ArrowUp') {
			searchIndex = (searchIndex - 1 + searchResults.length) % searchResults.length
			renderSearch()
			e.preventDefault()
		} else if (e.key === 'Escape') {
			hideSearch()
		} else if (e.key === 'Enter') {
			if (open && searchIndex >= 0) {
				pickResult(searchResults[searchIndex])
			} else if (!state.inCall && !state.ringing) {
				call(input.value, input.dataset.name)
			}
			e.preventDefault()
		}
	})

	$('tefonix-call').addEventListener('click', () => call(input.value, input.dataset.name))
	$('tefonix-answer').addEventListener('click', () => state.user.answer())
	$('tefonix-hangup').addEventListener('click', () => {
		if (state.ringing) {
			if (state.current) state.current.rejected = true
			state.user.decline()
		} else {
			if (state.current && !state.current.answeredAt) state.current.cancelled = true
			state.user.hangup()
		}
	})
	$('tefonix-mute').addEventListener('click', () => {
		state.muted ? state.user.unmute() : state.user.mute()
		state.muted = !state.muted
		updateButtons()
	})

	$('tefonix-history-clear').addEventListener('click', async () => {
		if (!window.confirm('Anrufliste wirklich leeren?')) return
		try {
			await request('DELETE', '/calls')
		} catch (e) { /* ignorieren */ }
		loadHistory()
	})

	// Klick-zum-Anrufen: tel:-Links auf diese App leiten
	$('tefonix-tel-handler').addEventListener('click', () => {
		try {
			navigator.registerProtocolHandler(
				'tel',
				window.location.origin + OC.generateUrl('/apps/tefonix/') + '?number=%s',
			)
			setCallInfo('tel:-Links werden jetzt mit Tefonix Phone geöffnet (Browser-Bestätigung beachten).')
		} catch (e) {
			setCallInfo('Ihr Browser unterstützt das nicht.')
		}
	})
}

async function init() {
	bindUi()
	updateButtons()
	loadHistory()
	if ('Notification' in window && Notification.permission === 'default') {
		Notification.requestPermission()
	}
	try {
		state.cfg = await loadConfig()
		const ok = await connect()
		const params = new URLSearchParams(window.location.search)
		const pending = params.get('number')
		if (pending) {
			$('tefonix-number').value = normalizeNumber(pending)
			// „Anrufen“ aus dem Kontaktmenü wählt direkt
			if (ok && params.get('call') === '1') {
				window.history.replaceState(null, '', window.location.pathname)
				call(pending)
			}
		}
	} catch (e) {
		setStatus('Fehler: ' + e.message, 'error')
	}
}

window.addEventListener('beforeunload', () => {
	state.user?.unregister().catch(() => {})
})

document.addEventListener('DOMContentLoaded', init)
