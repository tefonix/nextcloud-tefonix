/* Tefonix Phone – Telefon (SIP.js SessionManager) für Nextcloud
 *
 * Es meldet sich immer nur EIN Telefon an (Web Locks). Weitere Tabs/Fenster
 * werden zur Fernbedienung und steuern das Telefon über einen BroadcastChannel.
 */
import { Web } from 'sip.js'
import { CHANNEL, LOCK, apiUrl as api, normalizeNumber, formatDuration, label, openPhoneWindow } from './common.js'

const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(window.location.search)
const isPopup = params.get('popup') === '1'
const bc = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null

const state = {
	mode: 'init', // 'phone' | 'remote'
	cfg: null,
	sm: null,
	registered: false,
	status: 'Verbinde …',
	statusKind: '',
	calls: [],
	remote: null,
	remoteAt: 0,
	statusSetByUs: false,
	releaseLock: null,
	activeId: null,
}
let seq = 0
const nameCache = new Map()

/* ================= Hilfsfunktionen ================= */

async function request(method, path, body) {
	const res = await fetch(api(path), {
		method,
		headers: { requesttoken: OC.requestToken, ...(body ? { 'Content-Type': 'application/json' } : {}) },
		body: body ? JSON.stringify(body) : undefined,
	})
	if (!res.ok) throw new Error('HTTP ' + res.status)
	return res.json()
}

function setStatus(text, kind = '') {
	state.status = text
	state.statusKind = kind
	render()
	broadcast()
}

function setInfo(text) {
	$('tefonix-call-info').textContent = text || ''
}

async function lookupName(number) {
	const key = normalizeNumber(number)
	if (!key || key.length < 5) return null
	if (nameCache.has(key)) return nameCache.get(key)
	try {
		const res = await fetch(api('/contacts/lookup') + '?number=' + encodeURIComponent(key), { headers: { requesttoken: OC.requestToken } })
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
		const n = new Notification(title, { body, icon: OC.imagePath('tefonix', 'app-dark'), tag: 'tefonix' })
		n.onclick = () => { window.focus(); n.close() }
	} catch (e) { /* ignorieren */ }
}

/* ================= Audiogeräte ================= */

const DEV_KEY = 'tefonix-devices'
function loadDevices() {
	try { return JSON.parse(window.localStorage.getItem(DEV_KEY)) || {} } catch (e) { return {} }
}
function saveDevices(d) {
	try { window.localStorage.setItem(DEV_KEY, JSON.stringify(d)) } catch (e) { /* ignorieren */ }
}
const devices = loadDevices()

function micConstraints() {
	return { audio: devices.mic ? { deviceId: { ideal: devices.mic } } : true, video: false }
}

async function applySink(el, id) {
	if (el && typeof el.setSinkId === 'function') {
		try { await el.setSinkId(id || '') } catch (e) { /* Gerät nicht verfügbar */ }
	}
}

function fillDeviceSelectsFrom(list) {
	const fill = (id, kind, key) => {
		const sel = $(id)
		sel.replaceChildren()
		const def = document.createElement('option')
		def.value = ''
		def.textContent = 'Standard'
		sel.append(def)
		let n = 0
		list.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default').forEach((d) => {
			const o = document.createElement('option')
			o.value = d.deviceId
			o.textContent = d.label || (kind === 'audioinput' ? 'Mikrofon ' : 'Ausgabe ') + (++n)
			sel.append(o)
		})
		sel.value = devices[key] || ''
		if (sel.value !== (devices[key] || '')) sel.value = ''
		sel.onchange = () => {
			devices[key] = sel.value
			saveDevices(devices)
			if (key === 'speaker') state.calls.forEach((c) => applySink(c.audio, devices.speaker))
			if (key === 'ringer' && ringEl) applySink(ringEl, devices.ringer)
		}
	}
	fill('tefonix-dev-mic', 'audioinput', 'mic')
	fill('tefonix-dev-speaker', 'audiooutput', 'speaker')
	fill('tefonix-dev-ringer', 'audiooutput', 'ringer')
	const canSink = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype
	const hasOut = list.some((d) => d.kind === 'audiooutput')
	$('tefonix-dev-speaker').disabled = !canSink
	$('tefonix-dev-ringer').disabled = !canSink
	const hint = $('tefonix-dev-hint')
	if (hint) {
		const noLabels = list.some((d) => d.kind === 'audioinput' && !d.label)
		hint.textContent = !canSink
			? 'Ihr Browser erlaubt keine Wahl des Ausgabegeräts – es wird das Standardgerät des Systems verwendet.'
			: noLabels
				? 'Gerätenamen erscheinen, sobald der Browser den Mikrofonzugriff erlaubt hat.'
				: !hasOut ? 'Der Browser meldet keine Ausgabegeräte – es wird das Standardgerät verwendet.' : ''
		hint.hidden = !hint.textContent
	}
}

async function listDevices() {
	try { return await navigator.mediaDevices.enumerateDevices() } catch (e) { return [] }
}

async function fillDeviceSelects() {
	// Sofort mit dem füllen, was der Browser schon verrät
	fillDeviceSelectsFrom(await listDevices())
	const needsPermission = (await listDevices()).some((d) => d.kind === 'audioinput' && !d.label)
	if (!needsPermission) return
	try {
		// Gerätenamen gibt es erst nach einer Mikrofon-Freigabe
		const s = await navigator.mediaDevices.getUserMedia({ audio: true })
		s.getTracks().forEach((t) => t.stop())
		fillDeviceSelectsFrom(await listDevices())
	} catch (e) { /* ohne Freigabe nur Standardgeräte */ }
}

if (navigator.mediaDevices?.addEventListener) {
	navigator.mediaDevices.addEventListener('devicechange', () => {
		if (!$('tefonix-devices').hidden) listDevices().then(fillDeviceSelectsFrom)
	})
}

/* ================= Klingelton (selbst erzeugt) ================= */

let ringCtx = null
let ringGain = null
let ringEl = null
let ringTimer = null
let ringMode = null

function ensureRing() {
	if (ringCtx) return
	const AC = window.AudioContext || window.webkitAudioContext
	ringCtx = new AC()
	const dest = ringCtx.createMediaStreamDestination()
	ringGain = ringCtx.createGain()
	ringGain.gain.value = 0.3
	ringGain.connect(dest)
	ringEl = new Audio()
	ringEl.autoplay = true
	ringEl.srcObject = dest.stream
	$('tefonix-audio').append(ringEl)
	applySink(ringEl, devices.ringer)
}

function tone(freqs, start, dur) {
	freqs.forEach((f) => {
		const o = ringCtx.createOscillator()
		const g = ringCtx.createGain()
		o.frequency.value = f
		g.gain.setValueAtTime(0, start)
		g.gain.linearRampToValueAtTime(0.5, start + 0.02)
		g.gain.setValueAtTime(0.5, start + dur - 0.03)
		g.gain.linearRampToValueAtTime(0, start + dur)
		o.connect(g).connect(ringGain)
		o.start(start)
		o.stop(start + dur + 0.05)
	})
}

function ringBurst(waiting) {
	const t = ringCtx.currentTime + 0.05
	if (waiting) {
		// Anklopfton: zwei kurze leise Töne
		tone([440], t, 0.15)
		tone([440], t + 0.35, 0.15)
	} else {
		tone([440, 480], t, 0.4)
		tone([440, 480], t + 0.6, 0.4)
	}
}

function startRing(waiting) {
	ensureRing()
	ringCtx.resume().catch(() => {})
	ringEl.play().catch(() => {})
	if (ringTimer && ringMode === waiting) return
	stopRing()
	ringMode = waiting
	ringBurst(waiting)
	ringTimer = setInterval(() => ringBurst(waiting), waiting ? 5000 : 3000)
}

function stopRing() {
	if (ringTimer) clearInterval(ringTimer)
	ringTimer = null
	ringMode = null
}

function updateRing() {
	if (!state.calls.some((c) => c.ringing)) {
		stopRing()
		return
	}
	startRing(state.calls.some((c) => c.answeredAt))
}

/* ================= Nextcloud-Status ================= */

const ocsBase = () => OC.getRootPath() + '/ocs/v2.php/apps/user_status/api/v1/'

async function ocs(method, path, body) {
	try {
		const r = await fetch(ocsBase() + path, {
			method,
			headers: {
				'OCS-APIRequest': 'true',
				Accept: 'application/json',
				requesttoken: OC.requestToken,
				...(body ? { 'Content-Type': 'application/json' } : {}),
			},
			body: body ? JSON.stringify(body) : undefined,
		})
		if (!r.ok) return null
		const j = await r.json()
		return j?.ocs?.data ?? {}
	} catch (e) {
		return null
	}
}

async function isDnd() {
	const d = await ocs('GET', 'user_status')
	return d?.status === 'dnd'
}

/** Setzt „Im Gespräch“, aber nur wenn der Benutzer keine eigene Statusmeldung hat. */
async function setInCallStatus(on) {
	if (on) {
		if (state.statusSetByUs) return
		const d = await ocs('GET', 'user_status')
		if (d && !d.message && !d.messageId) {
			const r = await ocs('PUT', 'user_status/message/predefined', { messageId: 'call', clearAt: null })
			if (r !== null) state.statusSetByUs = true
		}
	} else if (state.statusSetByUs) {
		state.statusSetByUs = false
		const d = await ocs('GET', 'user_status')
		if (d?.messageId === 'call') await ocs('DELETE', 'user_status/message')
	}
}

/* ================= Gespräche ================= */

const byId = (id) => state.calls.find((c) => c.id === id)
const findCall = (session) => state.calls.find((c) => c.session === session)
const activeCall = () => state.calls.find((c) => c.answeredAt && !c.held)

function getCall(session) {
	let c = findCall(session)
	if (!c) {
		const audio = new Audio()
		audio.autoplay = true
		$('tefonix-audio').append(audio)
		applySink(audio, devices.speaker)
		c = {
			id: 'c' + (++seq),
			session,
			direction: 'out',
			number: session.remoteIdentity?.uri?.user || '',
			name: null,
			started: Date.now(),
			answeredAt: null,
			held: false,
			ringing: false,
			audio,
		}
		state.calls.push(c)
	}
	return c
}

async function finishCall(c, statusOverride) {
	if (!c.number) return
	let status = statusOverride
	if (!status) {
		if (c.dnd) status = 'missed'
		else if (c.answeredAt) status = 'answered'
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
	bc?.postMessage({ type: 'history' })
}

/* ================= Konferenz (Mischung im Browser) ================= */

const conf = { ctx: null, nodes: [], micGain: null }

function audioSender(c) {
	const pc = c.session?.sessionDescriptionHandler?.peerConnection
	if (!pc) return null
	return pc.getSenders().find((s) => s.track && s.track.kind === 'audio') ||
		pc.getTransceivers?.().find((t) => t.receiver?.track?.kind === 'audio')?.sender || null
}

function disconnectMix() {
	conf.nodes.forEach((n) => { try { n.disconnect() } catch (e) { /* ignorieren */ } })
	conf.nodes = []
	if (conf.micGain) { try { conf.micGain.disconnect() } catch (e) { /* ignorieren */ } }
	conf.micGain = null
}

/** Baut die Mischung neu: Jeder Teilnehmer hört das eigene Mikrofon und alle anderen Teilnehmer. */
async function buildMix() {
	disconnectMix()
	const members = state.calls.filter((c) => c.answeredAt)
	if (!conf.ctx) {
		const AC = window.AudioContext || window.webkitAudioContext
		conf.ctx = new AC()
	}
	const ctx = conf.ctx
	await ctx.resume().catch(() => {})
	members.forEach((c) => {
		c.sender = audioSender(c)
		if (!c.origTrack && c.sender?.track) c.origTrack = c.sender.track
		if (c.origTrack) c.origTrack.enabled = true
	})
	conf.micGain = ctx.createGain()
	conf.micGain.gain.value = state.confMuted ? 0 : 1
	const mic = members.find((c) => c.origTrack && c.origTrack.readyState === 'live')?.origTrack
	if (mic) {
		const src = ctx.createMediaStreamSource(new MediaStream([mic]))
		src.connect(conf.micGain)
		conf.nodes.push(src)
	}
	const remotes = new Map()
	members.forEach((c) => {
		const rs = c.session?.sessionDescriptionHandler?.remoteMediaStream
		if (rs && rs.getAudioTracks().length) {
			const n = ctx.createMediaStreamSource(rs)
			remotes.set(c, n)
			conf.nodes.push(n)
		}
	})
	for (const c of members) {
		const dest = ctx.createMediaStreamDestination()
		conf.nodes.push(dest)
		conf.micGain.connect(dest)
		remotes.forEach((n, other) => { if (other !== c) n.connect(dest) })
		if (c.sender) await c.sender.replaceTrack(dest.stream.getAudioTracks()[0]).catch(() => {})
	}
}

async function startConference() {
	const members = state.calls.filter((c) => c.answeredAt)
	if (members.length < 2) return
	state.confMuted = false
	for (const c of members) {
		if (state.sm.isMuted(c.session)) state.sm.unmute(c.session)
		if (c.held) await state.sm.unhold(c.session).catch(() => {})
	}
	state.conference = true
	state.consult = false
	await buildMix()
	setInfo('Konferenz mit ' + (members.length + 1) + ' Teilnehmern')
	render()
	broadcast()
}

/** Beendet die Konferenz; holdAll hält danach alle Gespräche. */
async function endConference(holdAll) {
	if (!state.conference) return
	state.conference = false
	disconnectMix()
	for (const c of state.calls) {
		if (c.sender && c.origTrack && c.origTrack.readyState === 'live') {
			await c.sender.replaceTrack(c.origTrack).catch(() => {})
		}
		c.sender = null
		c.origTrack = null
	}
	if (holdAll) {
		for (const c of state.calls.filter((x) => x.answeredAt && !x.held)) {
			await state.sm.hold(c.session).catch(() => {})
		}
	}
	setInfo('')
	render()
	broadcast()
}

async function holdForNewCall() {
	if (state.conference) {
		await endConference(true)
		return
	}
	const act = activeCall()
	if (act) await state.sm.hold(act.session).catch(() => {})
}

async function call(raw, knownName) {
	const n = normalizeNumber(raw)
	if (!n || !state.sm) return
	hideSearch()
	$('tefonix-number').value = ''
	$('tefonix-number').dataset.name = ''
	await holdForNewCall()
	try {
		const inviter = await state.sm.call(`sip:${n}@${state.cfg.sipDomain}`, {
			sessionDescriptionHandlerOptions: { constraints: micConstraints() },
		})
		const c = getCall(inviter)
		c.direction = 'out'
		c.number = n
		if (knownName) c.name = knownName
		if (!c.name) {
			lookupName(n).then((name) => {
				if (name) { c.name = name; render(); broadcast() }
			})
		}
		render()
		broadcast()
	} catch (e) {
		setInfo('Anruf fehlgeschlagen: ' + e.message)
		if (!state.calls.some((c) => c.number === n)) {
			finishCall({ direction: 'out', number: n, name: knownName, started: Date.now(), answeredAt: null }, 'failed')
		}
	}
}

/** Aktionen am lokalen Telefon (auch per Fernbedienung ausgelöst). */
const actions = {
	dial: (id, arg) => {
		if (!arg?.number) return
		if (arg.call === false) {
			$('tefonix-number').value = normalizeNumber(arg.number)
			window.focus()
			return
		}
		call(arg.number, arg.name)
	},
	answer: async (id) => {
		const c = byId(id)
		if (!c) return
		await holdForNewCall()
		await state.sm.answer(c.session, { sessionDescriptionHandlerOptions: { constraints: micConstraints() } })
			.catch((e) => setInfo('Annehmen fehlgeschlagen: ' + e.message))
	},
	decline: (id) => {
		const c = byId(id)
		if (!c) return
		c.rejected = true
		state.sm.decline(c.session).catch(() => {})
	},
	hangup: (id) => {
		const c = byId(id)
		if (!c) return
		if (!c.answeredAt) c.cancelled = true
		state.sm.hangup(c.session).catch(() => {})
	},
	hold: async (id) => {
		const c = byId(id)
		if (!c || !c.answeredAt || state.conference) return
		if (c.held) {
			const act = activeCall()
			if (act && act !== c) await state.sm.hold(act.session).catch(() => {})
			await state.sm.unhold(c.session).catch(() => {})
		} else {
			await state.sm.hold(c.session).catch(() => {})
		}
	},
	dtmf: (id, key) => {
		const c = byId(id) || activeCall()
		if (c) state.sm.sendDTMF(c.session, key).catch(() => {})
	},
	conference: () => {
		if (state.conference) endConference(true)
		else startConference()
	},
	mute: () => {
		if (state.conference) {
			state.confMuted = !state.confMuted
			if (conf.micGain) conf.micGain.gain.value = state.confMuted ? 0 : 1
			render()
			broadcast()
			return
		}
		const c = activeCall()
		if (!c) return
		if (state.sm.isMuted(c.session)) state.sm.unmute(c.session)
		else state.sm.mute(c.session)
		render()
		broadcast()
	},
	transfer: async (id, number) => {
		const c = byId(id) || activeCall()
		const n = normalizeNumber(number)
		if (!c || !n) return
		try {
			await state.sm.transfer(c.session, `sip:${n}@${state.cfg.sipDomain}`)
			setInfo('Weitergeleitet an ' + n)
		} catch (e) {
			setInfo('Weiterleiten fehlgeschlagen: ' + e.message)
		}
	},
	connect: async () => {
		const held = state.calls.find((c) => c.answeredAt && c.held)
		const act = activeCall()
		if (!held || !act) return
		try {
			await state.sm.transfer(held.session, act.session)
			setInfo('Gespräche verbunden')
		} catch (e) {
			setInfo('Verbinden fehlgeschlagen: ' + e.message)
		}
	},
}

/** Führt eine Aktion lokal aus oder schickt sie an das Telefon-Fenster. */
function dispatch(action, id, arg) {
	if (state.mode === 'phone') {
		actions[action]?.(id, arg)
	} else if (bc) {
		bc.postMessage(action === 'dial' ? { type: 'dial', ...arg } : { type: 'cmd', action, id, arg })
	}
}

/* ================= Darstellung ================= */

function dto() {
	const act = activeCall()
	return {
		type: 'state',
		status: state.status,
		statusKind: state.statusKind,
		registered: state.registered,
		muted: state.conference ? !!state.confMuted : !!(act && state.sm?.isMuted(act.session)),
		conference: !!state.conference,
		calls: state.calls.filter((c) => !c.dnd).map((c) => ({
			id: c.id,
			direction: c.direction,
			number: c.number,
			name: c.name,
			ringing: c.ringing,
			answeredAt: c.answeredAt,
			held: c.held,
		})),
	}
}

function broadcast() {
	if (state.mode === 'phone') bc?.postMessage(dto())
}

function button(text, cls, onClick) {
	const b = document.createElement('button')
	b.type = 'button'
	b.textContent = text
	b.className = 'tefonix-btn-small ' + (cls || '')
	b.addEventListener('click', onClick)
	return b
}

function callItem(c, inConference) {
	const li = document.createElement('li')
	li.className = 'tefonix-callrow' + (c.ringing ? ' ringing' : '') + (c.held ? ' held' : '')
	const main = document.createElement('div')
	main.className = 'tefonix-main'
	const who = document.createElement('span')
	who.textContent = c.name || c.number || 'Unbekannt'
	const sub = document.createElement('span')
	sub.className = 'tefonix-sub'
	const prefix = c.name ? c.number + ' · ' : ''
	if (c.ringing) {
		sub.textContent = prefix + 'Eingehender Anruf'
	} else if (!c.answeredAt) {
		sub.textContent = prefix + 'Wählt …'
	} else {
		const t = document.createElement('span')
		t.className = 'tefonix-timer'
		t.dataset.start = c.answeredAt
		t.textContent = formatDuration(Math.floor((Date.now() - c.answeredAt) / 1000))
		sub.append(prefix + (inConference ? 'Konferenz · ' : c.held ? 'Gehalten · ' : ''), t)
	}
	main.append(who, sub)

	const btns = document.createElement('div')
	btns.className = 'tefonix-callbtns'
	if (c.ringing) {
		btns.append(
			button('Annehmen', 'call', () => dispatch('answer', c.id)),
			button('Ablehnen', 'hangup', () => dispatch('decline', c.id)),
		)
	} else {
		if (c.answeredAt && !inConference) btns.append(button(c.held ? 'Fortsetzen' : 'Halten', '', () => dispatch('hold', c.id)))
		btns.append(button('Auflegen', 'hangup', () => dispatch('hangup', c.id)))
	}
	li.append(main, btns)
	return li
}

function render() {
	let d
	if (state.mode === 'remote') {
		d = state.remote && Date.now() - state.remoteAt < 6000
			? state.remote
			: { status: 'Telefon-Fenster nicht erreichbar', statusKind: 'error', calls: [], muted: false }
	} else {
		d = dto()
	}
	const st = $('tefonix-status')
	st.textContent = d.status
	st.className = 'tefonix-status ' + (d.statusKind || '')

	const ul = $('tefonix-calls')
	ul.replaceChildren()
	d.calls.forEach((c) => ul.append(callItem(c, d.conference && c.answeredAt)))

	const answered = d.calls.filter((c) => c.answeredAt)
	const inConf = !!d.conference
	const active = inConf ? answered[0] : answered.find((c) => !c.held)
	if (!active) state.consult = false
	const consult = !!active && state.consult
	const dialing = !active || consult
	$('tefonix-incall').hidden = !answered.length || consult
	$('tefonix-mute').hidden = !active
	$('tefonix-mute').textContent = d.muted ? 'Ton an' : 'Stumm'
	$('tefonix-consult').hidden = !active
	$('tefonix-conf').hidden = answered.length < 2
	$('tefonix-conf').textContent = inConf ? 'Konferenz beenden' : 'Konferenz'
	$('tefonix-conf').classList.toggle('active', inConf)
	$('tefonix-consult-title').hidden = !consult
	$('tefonix-number-wrap').hidden = !dialing
	$('tefonix-number-wrap').classList.toggle('tefonix-consult-mode', consult)
	$('tefonix-number').placeholder = consult ? 'Rufnummer oder Name für die Rückfrage' : 'Nummer oder Name'
	$('tefonix-dial-actions').hidden = !dialing
	$('tefonix-call').textContent = consult ? 'Rückfrage starten' : 'Anrufen'
	$('tefonix-consult-cancel').hidden = !consult
	$('tefonix-keypad-hint').hidden = !(active && !consult)
	state.activeId = active?.id || null
	state.anyAnswered = !!active
}

setInterval(() => {
	document.querySelectorAll('.tefonix-timer[data-start]').forEach((t) => {
		t.textContent = formatDuration(Math.floor((Date.now() - Number(t.dataset.start)) / 1000))
	})
	if (state.mode === 'remote') render()
}, 1000)

/* ================= Anrufliste ================= */

const STATUS_TEXT = { answered: '', missed: 'verpasst', rejected: 'abgelehnt', failed: 'nicht erreicht', cancelled: 'abgebrochen' }

function historyItem(entry) {
	const li = document.createElement('li')
	li.title = 'Klick: Nummer übernehmen · Doppelklick: zurückrufen'
	const dir = document.createElement('span')
	dir.className = 'tefonix-dir ' + entry.status
	dir.textContent = entry.direction === 'in' ? '↙' : '↗'
	const main = document.createElement('div')
	main.className = 'tefonix-main'
	const who = document.createElement('span')
	who.textContent = entry.name || entry.number
	const sub = document.createElement('span')
	sub.className = 'tefonix-sub'
	const when = new Date(entry.started * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
	sub.textContent = [entry.name ? entry.number : null, when, entry.status === 'answered' ? formatDuration(entry.duration) : STATUS_TEXT[entry.status]].filter(Boolean).join(' · ')
	main.append(who, sub)
	li.append(dir, main)
	li.addEventListener('click', () => {
		// Während eines Gesprächs: Eintrag als Ziel für die Rückfrage übernehmen
		if (state.anyAnswered) state.consult = true
		$('tefonix-number').value = entry.number
		$('tefonix-number').dataset.name = entry.name || ''
		showTab('dial')
		setInfo('')
		render()
		$('tefonix-number').focus()
	})
	li.addEventListener('dblclick', () => dispatch('dial', null, { number: entry.number, name: entry.name }))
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

/* ================= Kontaktsuche ================= */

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
	if (!searchResults.length) { ul.hidden = true; return }
	searchResults.forEach((r, i) => {
		const li = document.createElement('li')
		if (i === searchIndex) li.className = 'active'
		const n = document.createElement('span')
		n.textContent = r.name || r.number
		const s = document.createElement('span')
		s.className = 'tefonix-sub'
		s.textContent = r.number
		li.append(n, s)
		li.addEventListener('mousedown', (e) => { e.preventDefault(); pickResult(r) })
		ul.append(li)
	})
	ul.hidden = false
}

function onNumberInput() {
	const value = $('tefonix-number').value.trim()
	$('tefonix-number').dataset.name = ''
	clearTimeout(searchTimer)
	if (value.length < 2 || !/[a-zäöüß]/i.test(value)) { hideSearch(); return }
	searchTimer = setTimeout(async () => {
		try {
			const res = await fetch(api('/contacts/search') + '?term=' + encodeURIComponent(value), { headers: { requesttoken: OC.requestToken } })
			searchResults = await res.json()
			searchIndex = searchResults.length ? 0 : -1
			renderSearch()
		} catch (e) { hideSearch() }
	}, 250)
}

/* ================= Bedienung ================= */

function showTab(tab) {
	const app = $('tefonix-app')
	if (!app.classList.contains('tefonix-popup')) return
	app.classList.toggle('tab-dial', tab === 'dial')
	app.classList.toggle('tab-history', tab === 'history')
	document.querySelectorAll('.tefonix-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab))
}

function bindUi() {
	const input = $('tefonix-number')

	document.querySelectorAll('.tefonix-key').forEach((btn) => {
		btn.addEventListener('click', () => {
			const key = btn.dataset.key
			if (state.activeId && !state.consult) {
				dispatch('dtmf', state.activeId, key)
			} else {
				input.value += key
				onNumberInput()
			}
		})
	})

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
			if (state.consult && !input.value) $('tefonix-consult-cancel').click()
		} else if (e.key === 'Enter') {
			if (open && searchIndex >= 0) pickResult(searchResults[searchIndex])
			else $('tefonix-call').click()
			e.preventDefault()
		}
	})

	$('tefonix-call').addEventListener('click', () => {
		const number = input.value.trim()
		if (!number) {
			setInfo(state.consult ? 'Bitte die Rufnummer für die Rückfrage eingeben.' : 'Bitte eine Rufnummer eingeben.')
			input.focus()
			return
		}
		state.consult = false
		dispatch('dial', null, { number, name: input.dataset.name })
		render()
	})
	document.querySelectorAll('.tefonix-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)))
	$('tefonix-conf').addEventListener('click', () => dispatch('conference'))
	$('tefonix-consult').addEventListener('click', () => {
		showTab('dial')
		state.consult = true
		input.value = ''
		setInfo('')
		render()
		input.focus()
	})
	$('tefonix-consult-cancel').addEventListener('click', () => {
		state.consult = false
		input.value = ''
		hideSearch()
		setInfo('')
		render()
	})
	$('tefonix-mute').addEventListener('click', () => dispatch('mute'))

	$('tefonix-history-clear').addEventListener('click', async () => {
		if (!window.confirm('Anrufliste wirklich leeren?')) return
		try { await request('DELETE', '/calls') } catch (e) { /* ignorieren */ }
		loadHistory()
		bc?.postMessage({ type: 'history' })
	})

	$('tefonix-devices-toggle').addEventListener('click', () => {
		const box = $('tefonix-devices')
		box.hidden = !box.hidden
		if (!box.hidden) fillDeviceSelects()
	})
	$('tefonix-ring-test').addEventListener('click', () => {
		ensureRing()
		ringCtx.resume().catch(() => {})
		ringEl.play().catch(() => {})
		ringBurst(false)
	})

	$('tefonix-open-window')?.addEventListener('click', async () => {
		if (state.calls.length) {
			window.alert('Bitte erst das laufende Gespräch beenden.')
			return
		}
		openPhoneWindow()
		if (state.mode === 'phone') await handOver()
	})

	$('tefonix-tel-handler').addEventListener('click', () => {
		try {
			navigator.registerProtocolHandler('tel', window.location.origin + OC.generateUrl('/apps/tefonix/') + '?popup=1&call=1&number=%s')
			setInfo('tel:-Links werden jetzt mit Tefonix Phone geöffnet (Browser-Bestätigung beachten).')
		} catch (e) {
			setInfo('Ihr Browser unterstützt das nicht.')
		}
	})

	// Klingelton ist erst nach einer Benutzeraktion erlaubt (Autoplay-Regeln der Browser)
	const unlock = () => {
		ensureRing()
		ringCtx.resume().catch(() => {})
		const info = $('tefonix-call-info')
		if (info.dataset.hint) {
			delete info.dataset.hint
			setInfo('')
		}
	}
	document.addEventListener('pointerdown', unlock, { once: true })
	document.addEventListener('keydown', unlock, { once: true })
}

/* ================= Telefon / Fernbedienung ================= */

function showSetupHint(cfg) {
	const info = $('tefonix-call-info')
	info.replaceChildren()
	const settings = document.createElement('a')
	settings.href = OC.generateUrl('/settings/user/tefonix')
	if (isPopup) settings.target = '_blank'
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

function onChannelMessage(e) {
	const m = e.data || {}
	if (m.type === 'history') {
		loadHistory()
		return
	}
	if (state.mode === 'phone') {
		if (m.type === 'hello') broadcast()
		else if (m.type === 'dial') actions.dial(null, m)
		else if (m.type === 'cmd') actions[m.action]?.(m.id, m.arg)
	} else if (state.mode === 'remote' && m.type === 'state') {
		state.remote = m
		state.remoteAt = Date.now()
		render()
	}
}

function cleanUrl() {
	window.history.replaceState(null, '', window.location.pathname + (isPopup ? '?popup=1' : ''))
}

async function startPhone(number, autoCall) {
	state.mode = 'phone'
	$('tefonix-remote').hidden = true
	setStatus('Verbinde …')
	try {
		state.cfg = await request('GET', '/config')
	} catch (e) {
		setStatus('Fehler: ' + e.message, 'error')
		return
	}
	const cfg = state.cfg
	if (!cfg.wssUrl || !cfg.sipDomain) {
		setStatus('Der Administrator hat noch keinen SIP-Server eingetragen.', 'error')
		return
	}
	if (!cfg.sipUser || !cfg.sipPassword) {
		setStatus('Bitte SIP-Zugangsdaten unter Persönliche Einstellungen → Tefonix Phone eintragen.', 'error')
		showSetupHint(cfg)
		return
	}

	const sm = new Web.SessionManager(cfg.wssUrl, {
		aor: `sip:${cfg.sipUser}@${cfg.sipDomain}`,
		maxSimultaneousSessions: 3,
		reconnectionAttempts: 1000,
		reconnectionDelay: 5,
		registrationRetry: true,
		registrationRetryInterval: 10,
		media: {
			constraints: { audio: true, video: false },
			remote: (session) => ({ audio: getCall(session).audio }),
		},
		userAgentOptions: {
			authorizationUsername: cfg.sipUser,
			authorizationPassword: cfg.sipPassword,
			displayName: cfg.displayName,
			logLevel: 'warn',
		},
		delegate: {
			onServerConnect: () => setStatus('Verbunden, registriere …'),
			onServerDisconnect: () => {
				state.registered = false
				setStatus('Verbindung getrennt – verbinde neu …', 'error')
			},
			onRegistered: () => {
				state.registered = true
				setStatus('Bereit', 'ok')
			},
			onUnregistered: () => {
				state.registered = false
				setStatus('Nicht registriert', 'error')
			},
			onCallCreated: (session) => {
				getCall(session)
				render()
				broadcast()
			},
			onCallReceived: async (session) => {
				const c = getCall(session)
				const id = session.remoteIdentity
				c.direction = 'in'
				c.number = id?.uri?.user || 'Unbekannt'
				c.name = id?.displayName && id.displayName !== c.number ? id.displayName : null
				if (await isDnd()) {
					c.dnd = true
					sm.decline(session).catch(() => {})
					return
				}
				c.ringing = true
				updateRing()
				render()
				broadcast()
				const name = await lookupName(c.number)
				if (name) c.name = name
				if (c.ringing) notify('Eingehender Anruf', label(c))
				render()
				broadcast()
			},
			onCallAnswered: (session) => {
				const c = getCall(session)
				c.ringing = false
				c.answeredAt = c.answeredAt || Date.now()
				updateRing()
				setInCallStatus(true)
				setInfo('')
				render()
				broadcast()
			},
			onCallHold: (session, held) => {
				const c = findCall(session)
				if (c) {
					c.held = held
					render()
					broadcast()
				}
			},
			onCallHangup: (session) => {
				const c = findCall(session)
				if (!c) return
				state.calls = state.calls.filter((x) => x !== c)
				c.audio?.remove()
				if (state.conference) {
					if (state.calls.filter((x) => x.answeredAt).length < 2) endConference(false)
					else buildMix()
				}
				finishCall(c)
				updateRing()
				if (!state.calls.length) {
					setInCallStatus(false)
					setInfo('Gespräch beendet')
				}
				render()
				broadcast()
			},
		},
	})
	state.sm = sm

	try {
		await sm.connect()
		await sm.register()
	} catch (e) {
		setStatus('Verbindung fehlgeschlagen: ' + e.message, 'error')
	}

	if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
		$('tefonix-call-info').dataset.hint = '1'
		setInfo('Einmal ins Fenster klicken, damit der Klingelton funktioniert.')
	}

	if (!state.heartbeat) state.heartbeat = setInterval(broadcast, 2000)
	broadcast()

	if (number) {
		cleanUrl()
		actions.dial(null, { number, call: autoCall })
	}
}

function startRemote(number, autoCall) {
	state.mode = 'remote'
	$('tefonix-remote').hidden = false
	render()
	bc?.postMessage({ type: 'hello' })
	if (number) {
		cleanUrl()
		bc?.postMessage({ type: 'dial', number, call: autoCall })
	}
	// Wird das Telefon-Fenster geschlossen, übernimmt diese Seite automatisch
	navigator.locks.request(LOCK, () => {
		startPhone()
		return new Promise((resolve) => { state.releaseLock = resolve })
	})
}

/** Gibt die Rolle als Telefon an ein anderes Fenster ab. */
async function handOver() {
	try {
		await state.sm?.unregister()
		await state.sm?.disconnect()
	} catch (e) { /* ignorieren */ }
	state.sm = null
	state.registered = false
	const release = state.releaseLock
	state.releaseLock = null
	state.mode = 'remote'
	release?.()
	setTimeout(() => startRemote(), 300)
}

function init() {
	bindUi()
	render()
	loadHistory()
	bc?.addEventListener('message', onChannelMessage)
	if ('Notification' in window && Notification.permission === 'default') {
		Notification.requestPermission()
	}
	const number = params.get('number')
	const autoCall = params.get('call') === '1'

	if (navigator.locks && bc) {
		navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
			if (!lock) {
				startRemote(number, autoCall)
				return undefined
			}
			startPhone(number, autoCall)
			return new Promise((resolve) => { state.releaseLock = resolve })
		})
	} else {
		startPhone(number, autoCall)
	}
}

window.addEventListener('beforeunload', () => {
	if (state.mode === 'phone') state.sm?.unregister().catch(() => {})
})

document.addEventListener('DOMContentLoaded', init)
