// =========================================================================
// ONLINE P2P (WebRTC DataChannel UDP-like + Reliable Control/Chat)
// - Link z ID gry (?room=XXXXXX)
// - Pierwsze 2 osoby grają (P1 Host + P2 Gość), reszta to Widzowie/Wyborcy
// - Opuszczanie walki i wchodzenie na wolne miejsce P2 + Czat na żywo
// - Dual DataChannel: fast (reliable:false / UDP-like) + ctrl (reliable:true)
// - Automatyczny fallback BroadcastChannel dla lokalnych testów (?local=1)
// =========================================================================
(function () {
    'use strict';

    const PEERJS_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    const ICE_CONFIG = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun.cloudflare.com:3478' }
        ]
    };

    const RANDOM_NICKS = [
        'Radykalny_Prawicowiec', 'Wyborca_4.9%', 'Drabiniarz', 'Odi_Petarda', 'Gipsiarz',
        'Fan_Nieuczesanej', 'Hermiona_Fan', 'Kuc_z_YouTube', 'Paróweczki_TV',
        'Wolny_Rynek', 'Konfederata', 'Rurkowiec', 'Tarcza_Logiki',
        'Ajsem_Tibiti', 'Fajajajaj', 'Próg_4.9%', 'Mikrofon_DC',
        'Cylinder_Korwina', 'Wspólne_Foto', 'Nienoalejakto', 'Piesek_Odi'
    ];

    function randomRoomId() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let out = '';
        for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
        return out;
    }

    function randomNick(exclude = '') {
        const pool = RANDOM_NICKS.filter((n) => n !== exclude);
        const list = pool.length ? pool : RANDOM_NICKS;
        return list[Math.floor(Math.random() * list.length)];
    }

    function esc(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function isMobileDevice() {
        return Boolean(
            (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
            || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
        );
    }

    async function copyTextToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {}
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return ok;
        } catch {
            return false;
        }
    }

    function loadPeerJS() {
        if (window.Peer) return Promise.resolve(window.Peer);
        return new Promise((resolve, reject) => {
            const sc = document.createElement('script');
            sc.src = PEERJS_CDN;
            sc.async = true;
            sc.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS not loaded')));
            sc.onerror = () => reject(new Error('Nie udało się załadować PeerJS z CDN'));
            document.head.appendChild(sc);
        });
    }

    // ---------------------------------------------------------------------
    // SERIALIZACJA / DESERIALIZACJA STANU ŚWIATA
    // ---------------------------------------------------------------------
    function packWizard(w) {
        if (!w) return null;
        return {
            ct: w.charType,
            x: Math.round(w.x * 10) / 10,
            y: Math.round(w.y * 10) / 10,
            vx: Math.round(w.vx),
            vy: Math.round(w.vy),
            f: w.facing,
            g: w.onGround ? 1 : 0,
            hp: w.hp,
            hf: Math.round(w.hitFlash * 100) / 100,
            ca: Math.round(w.castAnim * 100) / 100,
            sp: w.speech,
            st: Math.round(w.stunTimer * 100) / 100,
            tu: Math.round(w.tumbleTimer * 100) / 100,
            ch: w.charging ? 1 : 0,
            chg: Math.round(w.chargeTime * 100) / 100,
            ajH: w.ajsemHits || 0,
            shE: Math.round(w.shieldEnergy * 100) / 100,
            shA: w.shieldActive ? 1 : 0,
            shD: w.shieldDepleted ? 1 : 0,
            shArg: w.shieldArgText,
            cast: Math.round(w.castTimer * 100) / 100,
            pCast: w.patchedCast ? 1 : 0,
            wCast: w.isWalkingInCast ? 1 : 0,
            cvA: Math.round(w.caneVaultAnim * 100) / 100,
            acW: Math.round(w.airCaneWindup * 100) / 100,
            cbT: Math.round(w.castBrokenDownTimer * 100) / 100,
            cpA: Math.round(w.castPatchAnim * 100) / 100,
            cr: w.crouching ? 1 : 0,
            emo: w.emotionHits || 0,
            conf: Math.round(w.confusedTimer * 100) / 100,
            ppA: Math.round(w.proszepanaActiveTimer * 100) / 100,
            ppCd: Math.round(w.proszepanaCd * 10) / 10,
            fA: Math.round(w.fajajajAnim * 100) / 100,
            dCd: Math.round(w.dashCd * 10) / 10,
            foCd: Math.round(w.fotoCd * 10) / 10,
            onL: w.onLadder ? 1 : 0,
            fS: w.fajajajStaff ? {
                x: Math.round(w.fajajajStaff.x),
                y: Math.round(w.fajajajStaff.y),
                r: Math.round((w.fajajajStaff.rot || 0) * 100) / 100,
                f: w.fajajajStaff.facing,
                s: w.fajajajStaff.state
            } : null,
            dS: w.droppedStaff ? {
                x: Math.round(w.droppedStaff.x),
                y: Math.round(w.droppedStaff.y),
                r: Math.round((w.droppedStaff.rot || 0) * 100) / 100,
                og: w.droppedStaff.onGround ? 1 : 0
            } : null,
            mA: Math.round((w.meleeAnim || 0) * 100) / 100,
            hat: w.hatDropped ? {
                x: Math.round(w.hatDropped.x),
                y: Math.round(w.hatDropped.y),
                r: Math.round((w.hatDropped.rot || 0) * 100) / 100,
                og: w.hatDropped.onGround ? 1 : 0
            } : null,
            hHp: w.heldHeadphones ? 1 : 0,
            rHp: w.raisingHeadphones ? 1 : 0,
            mHp: w.headphonesMissing ? 1 : 0,
            eC: Math.round((w.earsCoverTimer || 0) * 100) / 100,
            pE: Math.round((w.pointEarTimer || 0) * 100) / 100,
            lA: Math.round((w.laughAnim || 0) * 100) / 100
        };
    }

    function applyWizardSnap(w, s, lerpFactor) {
        if (!w || !s) return;
        const dist = Math.hypot(s.x - w.x, s.y - w.y);
        if (dist > 140) {
            w.x = s.x;
            w.y = s.y;
        } else {
            w.x += (s.x - w.x) * lerpFactor;
            w.y += (s.y - w.y) * lerpFactor;
        }
        w.vx = s.vx;
        w.vy = s.vy;
        w.facing = s.f;
        w.onGround = Boolean(s.g);
        w.hp = s.hp;
        w.hitFlash = s.hf;
        w.castAnim = s.ca;
        w.speech = s.sp;
        w.speechTimer = s.sp ? 1.0 : 0;
        w.stunTimer = s.st;
        w.tumbleTimer = s.tu;
        w.charging = Boolean(s.ch);
        w.chargeTime = s.chg;
        w.ajsemHits = s.ajH;
        w.shieldEnergy = s.shE;
        w.shieldActive = Boolean(s.shA);
        w.shieldDepleted = Boolean(s.shD);
        w.shieldArgText = s.shArg;
        w.castTimer = s.cast;
        w.patchedCast = Boolean(s.pCast);
        w.isWalkingInCast = Boolean(s.wCast);
        w.caneVaultAnim = s.cvA;
        w.airCaneWindup = s.acW;
        w.castBrokenDownTimer = s.cbT;
        w.castPatchAnim = s.cpA;
        w.crouching = Boolean(s.cr);
        w.emotionHits = s.emo;
        w.confusedTimer = s.conf;
        w.proszepanaActiveTimer = s.ppA;
        w.proszepanaCd = s.ppCd;
        w.fajajajAnim = s.fA;
        w.dashCd = s.dCd;
        w.fotoCd = s.foCd;
        w.fajajajStaff = s.fS ? { x: s.fS.x, y: s.fS.y, rot: s.fS.r, facing: s.fS.f, state: s.fS.s } : null;
        w.droppedStaff = s.dS ? { x: s.dS.x, y: s.dS.y, rot: s.dS.r, onGround: Boolean(s.dS.og), caught: false } : null;
        w.meleeAnim = s.mA || 0;
        w.hatDropped = s.hat ? { x: s.hat.x, y: s.hat.y, rot: s.hat.r, onGround: Boolean(s.hat.og) } : null;
        w.heldHeadphones = Boolean(s.hHp);
        w.raisingHeadphones = Boolean(s.rHp);
        w.headphonesMissing = Boolean(s.mHp);
        w.earsCoverTimer = s.eC || 0;
        w.pointEarTimer = s.pE || 0;
        w.laughAnim = s.lA || 0;
    }

    function packWorldSnapshot(seq) {
        return {
            t: 'snap',
            seq,
            gs: gameState,
            el: Math.round(matchElapsed * 10) / 10,
            m: currentMode ? currentMode.id : '2p',
            sh: Math.round(screenShake * 10) / 10,
            fl: Math.round(cameraFlash * 100) / 100,
            p1: packWizard(p1),
            p2: packWizard(p2),
            pr: projectiles.map((p) => ({
                x: Math.round(p.x),
                y: Math.round(p.y),
                r: p.radius,
                c: p.color,
                co: p.core,
                l: p.label,
                st: p.stage,
                fj: p.isFajajaj ? 1 : 0,
                ufj: p.isUnstableFajajaj ? 1 : 0,
                tr: p.trail.slice(-6).map((pt) => [Math.round(pt.x), Math.round(pt.y)])
            })),
            ld: ladders.map((l) => ({
                ow: l.owner === p1 ? 1 : 2,
                x: Math.round(l.x),
                ty: Math.round(l.topY),
                h: Math.round(l.height),
                s: l.state,
                ab: l.abandoned ? 1 : 0,
                wa: Math.round(l.wobbleAmp * 100) / 100,
                wp: Math.round(l.wobblePhase * 100) / 100,
                fa: Math.round(l.fallAngle * 100) / 100,
                so: Math.round(l.splitOffset),
                ma: Math.round(l.magicAlpha * 100) / 100
            })),
            sw: shockwaves.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), r: Math.round(s.r), mr: s.maxR, c: s.color, l: Math.round(s.life * 100) / 100, ml: s.maxLife })),
            ph: photoEvent ? { ph: photoEvent.phase, tm: Math.round(photoEvent.timer * 100) / 100 } : null,
            pb: polaroidBanner ? { tm: Math.round(polaroidBanner.timer * 10) / 10, tx: polaroidBanner.text } : null,
            dh: droppedHeadphones ? { x: Math.round(droppedHeadphones.x), y: Math.round(droppedHeadphones.y), r: Math.round((droppedHeadphones.rot || 0) * 100) / 100, og: droppedHeadphones.onGround ? 1 : 0 } : null
        };
    }

    // ---------------------------------------------------------------------
    // GŁÓWNY MODUŁ OnlineP2P
    // ---------------------------------------------------------------------
    const OnlineP2P = {
        active: false,
        roomId: null,
        transport: 'webrtc', // 'webrtc' | 'local'
        role: 'none',        // 'host' | 'p2' | 'spec' | 'none'
        nick: '',
        myPeerId: null,
        chatCollapsed: false,
        rttMs: null,

        // PeerJS / Local BroadcastChannel
        peer: null,
        bc: null,
        hostCtrlConn: null,
        hostFastConn: null,

        // Stan Hosta (lista gości: peerId -> { id, nick, role, ctrl, fast })
        guests: new Map(),
        hostInP1: true,               // Czy Host siedzi na slocie P1 (false = Host jest tylko widzem, np. pokaz Bot vs Bot!)
        botInP1: false,               // Czy Host posadził Bota na wolnym slocie P1
        p2GuestId: null,
        botInP2: false,               // Czy Host posadził Bota na wolnym slocie P2 (widzowie też widzą walkę!)
        localP2: false,               // Czy Host posadził gracza siedzącego obok na tej samej klawiaturze (P2 lokalnie: Strzałki + Num1–3)
        AFK_LIMIT_SEC: 25,            // Po 25s bezczynności P2 odblokowuje się u Hosta ręczny przycisk Wyrzuć (przenosi na Widza)
        p2IdleSec: 0,
        p2AfkKickUnlocked: false,
        swappedSlots: false,          // Czy Host i P2 zamienili się postaciami (P1 ↔ P2)
        pendingProposal: null,        // { kind: 'swap' | 'two_korwins', from: 'host' | 'p2', timer: number }
        pauseReq: null,               // { from: 'host' | 'p2', timer: number } (3s odliczanie zgody na pauzę!)
        resumeReady: { host: false, p2: false },
        matchReadyGate: { active: false, host: false, p2: false }, // Obustronne potwierdzenie startu meczu z 2. żywym graczem Online!

        // Stan Klienta/Widza
        roster: [],
        lastSnap: null,
        lastSnapSeq: -1,

        // Zdalne wejście P2 (na Hoście) + liczniki tapów (na Kliencie)
        remoteP2Input: { left: false, right: false, jump: false, down: false, atk1Held: false, atk1Taps: 0, atk2: false, atk2Taps: 0, def: false },
        _remoteLastSeq: -1,
        _remoteLastT1: 0,
        _remoteLastT2: 0,
        _localSeq: 0,
        _localCumT1: 0,
        _localCumT2: 0,
        _lastInputMask: -1,
        _inputSendAcc: 0,
        _snapSendAcc: 0,
        _specSendAcc: 0,
        _snapSeq: 0,
        _pingTimer: null,

        _uiBuilt: false,
        _booted: false,

        mountEarlyIfRoom() {
            try {
                this.nick = window.localStorage.getItem('kvn_online_nick') || randomNick();
            } catch {
                this.nick = randomNick();
            }
            this.buildUI();
            const params = new URLSearchParams(window.location.search);
            const roomParam = (params.get('room') || '').trim().toUpperCase();
            if (roomParam) {
                const bar = document.getElementById('onlineBar');
                if (bar) {
                    bar.classList.add('open');
                    const roomPill = document.getElementById('onlRoomPill');
                    if (roomPill) roomPill.textContent = `ID: ${roomParam}`;
                    this._setStatus('wait', `Łączenie z pokojem ${roomParam}...`);
                }
            }
        },

        init() {
            if (this._booted) return;
            this._booted = true;
            this.mountEarlyIfRoom();

            const params = new URLSearchParams(window.location.search);
            const roomParam = (params.get('room') || '').trim().toUpperCase();
            if (roomParam) {
                const useLocal = params.get('local') === '1';
                this.joinOrCreateRoom(roomParam, useLocal);
            }
        },

        isHost() {
            return this.active && this.role === 'host';
        },

        isRemoteControlled() {
            return this.active && (this.role === 'p2' || this.role === 'spec');
        },

        getRemoteP2Input() {
            const out = { ...this.remoteP2Input };
            this.remoteP2Input.atk1Taps = 0;
            this.remoteP2Input.atk2Taps = 0;
            return out;
        },

        // -----------------------------------------------------------------
        // TWORZENIE / DOŁĄCZANIE DO POKOJU (?room=ID)
        // -----------------------------------------------------------------
        _modalNavIds: ['onlModalNick', 'onlCreateBtn', 'onlJoinInput', 'onlJoinBtn', 'onlModalCancelBtn'],
        _modalNavIdx: 1,

        _setModalNavIdx(idx, focusEl = true) {
            const modal = document.getElementById('onlineModal');
            if (!modal) return;
            const len = this._modalNavIds.length;
            this._modalNavIdx = ((idx % len) + len) % len;
            this._modalNavIds.forEach((id, i) => {
                const el = document.getElementById(id);
                if (!el) return;
                const active = i === this._modalNavIdx;
                el.classList.toggle('onl-nav-active', active);
                if (active && focusEl) {
                    try { el.focus({ preventScroll: true }); } catch {}
                }
            });
        },

        isModalOpen() {
            const modal = document.getElementById('onlineModal');
            return Boolean(modal && modal.classList.contains('open'));
        },

        openModal() {
            const modal = document.getElementById('onlineModal');
            if (modal) {
                modal.classList.add('open');
                const nickInp = document.getElementById('onlModalNick');
                if (nickInp) {
                    let saved = '';
                    try { saved = (window.localStorage.getItem('kvn_online_nick') || '').trim(); } catch {}
                    const suggested = randomNick(saved || this.nick);
                    nickInp.placeholder = suggested;
                    nickInp.value = saved || '';
                }
                // Domyślnie zaznaczony przycisk „Utwórz pokój i wygeneruj link z ID” (focus w kolejnej klatce, żeby Enter z menu nie kliknął go od razu!)
                this._setModalNavIdx(1, false);
                requestAnimationFrame(() => {
                    if (this.isModalOpen()) this._setModalNavIdx(this._modalNavIdx, true);
                });
            }
        },

        openNickModal() {
            const m = document.getElementById('onlNickModal');
            if (!m) return;
            m.classList.add('open');
            const inp = document.getElementById('onlNickDialogInput');
            if (inp) {
                let saved = '';
                try { saved = (window.localStorage.getItem('kvn_online_nick') || '').trim(); } catch {}
                inp.placeholder = randomNick(saved || this.nick);
                inp.value = saved || '';
                requestAnimationFrame(() => { try { inp.focus(); inp.select(); } catch {} });
            }
        },

        closeNickModal() {
            const m = document.getElementById('onlNickModal');
            if (m) m.classList.remove('open');
        },

        closeModal() {
            const modal = document.getElementById('onlineModal');
            if (modal) modal.classList.remove('open');
        },

        async shareOrCopyRoomLink(showMobileShare = true) {
            const url = window.location.href;
            const copied = await copyTextToClipboard(url);
            const btn = document.getElementById('onlCopyLinkBtn');
            if (copied && btn) {
                btn.textContent = '✅ Skopiowano!';
                setTimeout(() => { btn.textContent = '📋 Kopiuj link'; }, 1800);
            }
            if (showMobileShare && isMobileDevice() && typeof navigator.share === 'function') {
                try {
                    await navigator.share({
                        title: 'Korwin vs Nieuczesana — Online P2P',
                        text: `Dołącz do pojedynku czarodziejów! Pokój ${this.roomId}`,
                        url
                    });
                } catch {}
            }
            return copied;
        },

        async joinOrCreateRoom(roomIdRaw, forceLocal = false, opts = {}) {
            const roomId = (roomIdRaw || randomRoomId()).replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 16) || randomRoomId();
            this.disconnect(false);

            this.active = true;
            this.roomId = roomId;
            this.isDevRoom = Boolean(opts.skipUrl);
            this._pendingDevPreset = opts.devPreset || null;
            this.transport = forceLocal ? 'local' : 'webrtc';
            // Ukryj menu główne PRZED zamknięciem modala, żeby nie mignęło podczas łączenia WebRTC!
            if (typeof menuOpenDuringMatch !== 'undefined') menuOpenDuringMatch = false;
            document.body.classList.remove('in-menu', 'menu-from-match', 'game-paused');
            const mBtn = document.getElementById('menuBtn');
            if (mBtn) mBtn.textContent = '📋 Menu';
            const menuOv = document.getElementById('menuOverlay');
            if (menuOv) menuOv.classList.add('hidden');
            const pauseOv = document.getElementById('pauseOverlay');
            if (pauseOv) pauseOv.classList.add('hidden');
            const goOv = document.getElementById('gameOverOverlay');
            if (goOv) goOv.classList.add('hidden');
            this.closeModal();

            // Zaktualizuj URL bez przeładowania strony (pomijamy dla pokojów testowych Dev, żeby nie zalegały w pasku adresu!)
            if (!opts.skipUrl) {
                try {
                    const u = new URL(window.location.href);
                    u.searchParams.set('room', roomId);
                    if (forceLocal) u.searchParams.set('local', '1');
                    window.history.replaceState({}, '', u.toString());
                } catch {}
            }

            this.showBar(true);

            // Przy tworzeniu pokoju: natychmiast skopiuj link do schowka, a na mobile otwórz natywny panel udostępniania!
            if (opts.autoShare) {
                this.shareOrCopyRoomLink(true).then((ok) => {
                    if (ok) this._appendSystemMsg('📋 Link do pokoju został automatycznie skopiowany do schowka!');
                });
            }

            this._setStatus('wait', `Łączenie z pokojem ${roomId}...`);
            this._appendSystemMsg(`Łączenie z pokojem ${roomId} (${forceLocal ? 'tryb lokalny' : 'bezpośrednie P2P'})...`);

            if (forceLocal) {
                this._startLocalTransport(roomId);
                return;
            }

            try {
                await loadPeerJS();
                this._startWebRTC(roomId);
            } catch (err) {
                this._appendSystemMsg(`Połączenie sieciowe P2P niedostępne (${err.message}) — przełączam na tryb lokalny.`);
                this.transport = 'local';
                this._startLocalTransport(roomId);
            }
        },

        // -----------------------------------------------------------------
        // TRANSPORT 1: PRAWDZIWE WebRTC P2P (PeerJS + STUN + UDP-like DataChannel)
        // -----------------------------------------------------------------
        _startWebRTC(roomId) {
            const hostPeerId = `kvn-room-${roomId}`;
            const tryHost = new window.Peer(hostPeerId, { config: ICE_CONFIG });

            tryHost.on('open', (id) => {
                // Udało się zarejestrować ID pokoju -> JESTEŚMY HOSTEM (P1)!
                this.peer = tryHost;
                this.myPeerId = id;
                this._becomeHost();

                this.peer.on('connection', (conn) => {
                    this._onHostIncomingConn(conn);
                });
            });

            tryHost.on('error', (err) => {
                if (err.type === 'unavailable-id') {
                    // Pokój już ma Hosta -> łączymy się jako GOŚĆ (P2 lub Wyborca)!
                    tryHost.destroy();
                    this._connectWebRTCGuest(hostPeerId);
                } else {
                    this._setStatus('err', `Błąd WebRTC: ${err.type || err.message}`);
                    this._appendSystemMsg(`Błąd połączenia P2P: ${err.type || err.message}`);
                }
            });
        },

        _connectWebRTCGuest(hostPeerId) {
            const guestPeer = new window.Peer(undefined, { config: ICE_CONFIG });
            this.peer = guestPeer;

            guestPeer.on('open', (myId) => {
                this.myPeerId = myId;
                this._setStatus('wait', 'Łączenie P2P z Hostem...');

                // Kanał niezawodny (czat, role, sterowanie)
                const ctrl = guestPeer.connect(hostPeerId, { label: 'ctrl', reliable: true, serialization: 'json' });
                // Kanał UDP-like (ordered:false, maxRetransmits:0 -> minimalny lag!)
                const fast = guestPeer.connect(hostPeerId, { label: 'fast', reliable: false, serialization: 'json' });

                this.hostCtrlConn = ctrl;
                this.hostFastConn = fast;

                ctrl.on('open', () => {
                    ctrl.send({ t: 'hello', nick: this.nick, peerId: myId });
                    this._startPingLoop();
                });
                ctrl.on('data', (msg) => this._onGuestCtrlMsg(msg));
                ctrl.on('close', () => this._onHostDisconnected());

                fast.on('data', (msg) => this._onGuestFastMsg(msg));
            });

            guestPeer.on('error', (err) => {
                this._setStatus('err', `Błąd P2P: ${err.type || err.message}`);
                this._appendSystemMsg(`Nie można połączyć z Hostem (${err.type || err.message}).`);
            });
        },

        _onHostIncomingConn(conn) {
            const pid = conn.peer;
            let entry = this.guests.get(pid);
            if (!entry) {
                entry = { id: pid, nick: 'Gość', role: 'spec', ctrl: null, fast: null };
                this.guests.set(pid, entry);
            }

            if (conn.label === 'fast') {
                entry.fast = conn;
                conn.on('data', (msg) => this._onHostFastMsg(pid, msg));
            } else {
                entry.ctrl = conn;
                conn.on('data', (msg) => this._onHostCtrlMsg(pid, msg));
                conn.on('close', () => this._onHostGuestLeft(pid));
            }
        },

        // -----------------------------------------------------------------
        // TRANSPORT 2: LOKALNY BroadcastChannel (testy wielokartowe / offline)
        // -----------------------------------------------------------------
        _startLocalTransport(roomId) {
            this.myPeerId = `loc-${Math.random().toString(36).slice(2, 9)}`;
            const bc = new BroadcastChannel(`kvn-local-room-${roomId}`);
            this.bc = bc;

            let hostFound = false;
            clearTimeout(this._probeTimeout);
            clearTimeout(this._probeRetryTimeout);
            this._probeTimeout = setTimeout(() => {
                if (!hostFound && this.active && this.role === 'none') {
                    this._becomeHost();
                    bc.postMessage({ t: 'host_announced', from: this.myPeerId });
                }
            }, 220);

            bc.onmessage = (ev) => {
                const pkt = ev.data;
                if (!pkt || pkt.from === this.myPeerId) return;
                if (pkt.to && pkt.to !== this.myPeerId) return;

                if (pkt.t === 'probe_host' && this.role === 'host') {
                    bc.postMessage({ t: 'host_here', from: this.myPeerId, to: pkt.from });
                    return;
                }
                if ((pkt.t === 'host_here' || pkt.t === 'host_announced') && !hostFound && this.role === 'none') {
                    hostFound = true;
                    clearTimeout(this._probeTimeout);
                    this._bcSend('ctrl', { t: 'hello', nick: this.nick, peerId: this.myPeerId });
                    this._startPingLoop();
                    return;
                }

                if (this.role === 'host') {
                    if (pkt.ch === 'fast') this._onHostFastMsg(pkt.from, pkt.msg);
                    else this._onHostCtrlMsg(pkt.from, pkt.msg);
                } else {
                    if (pkt.ch === 'fast') this._onGuestFastMsg(pkt.msg);
                    else this._onGuestCtrlMsg(pkt.msg);
                }
            };

            bc.postMessage({ t: 'probe_host', from: this.myPeerId });
            this._probeRetryTimeout = setTimeout(() => {
                if (!hostFound && this.active && this.role === 'none' && this.bc) {
                    bc.postMessage({ t: 'probe_host', from: this.myPeerId });
                }
            }, 90);
        },

        _bcSend(ch, msg, to = null) {
            if (!this.bc) return;
            this.bc.postMessage({ ch, msg, from: this.myPeerId, to });
        },

        _sendToGuest(entry, ch, msg) {
            if (this.transport === 'local') {
                this._bcSend(ch, msg, entry.id);
                return;
            }
            const conn = ch === 'fast' ? (entry.fast && entry.fast.open ? entry.fast : entry.ctrl) : entry.ctrl;
            if (conn && conn.open) {
                try { conn.send(msg); } catch {}
            }
        },

        _sendToHost(ch, msg) {
            if (this.transport === 'local') {
                this._bcSend(ch, msg);
                return;
            }
            const conn = ch === 'fast' ? (this.hostFastConn && this.hostFastConn.open ? this.hostFastConn : this.hostCtrlConn) : this.hostCtrlConn;
            if (conn && conn.open) {
                try { conn.send(msg); } catch {}
            }
        },

        // -----------------------------------------------------------------
        // LOGIKA HOSTA (P1 + przypisywanie P2 / Widzów + czat)
        // -----------------------------------------------------------------
        _becomeHost() {
            this.role = 'host';
            this.hostInP1 = true;
            this.botInP1 = false;
            this.p2GuestId = null;
            this.botInP2 = false;
            this.localP2 = false;
            this.p2IdleSec = 0;
            this.p2AfkKickUnlocked = false;
            this.swappedSlots = false;
            this.pendingProposal = null;
            this.pauseReq = null;
            this.resumeReady = { host: false, p2: false };
            this.guests.clear();
            this._setStatus('ok', `Host (P1) • Pokój ${this.roomId}`);
            this._appendSystemMsg(`Utworzono pokój ${this.roomId}! Jesteś P1 (Korwin). Wyślij link znajomemu — pierwsza osoba wejdzie jako P2, kolejne jako Widzowie/Wyborcy.`);

            // Uruchom arenę 2P (P1 = human1, P2 = zdalny input) — bez przedwczesnego powitania, dopóki nie zacznie się pojedynek!
            startModeByIndex(0, { keepOnline: true, silentIntro: true });
            this._applyPendingDevPreset();
            this._broadcastRoster();
            this._updateRoleUI();
            this._renderProposalBar();
        },

        _onHostCtrlMsg(pid, msg) {
            if (!msg || !msg.t) return;
            let entry = this.guests.get(pid);
            if (!entry) {
                entry = { id: pid, nick: msg.nick || 'Gość', role: 'spec', ctrl: null, fast: null };
                this.guests.set(pid, entry);
            }

            if (msg.t === 'hello') {
                entry.nick = String(msg.nick || 'Gość').slice(0, 22);
                if (!this.p2GuestId && !this.localP2) {
                    const hadBot = this.botInP2;
                    this.botInP2 = false;
                    this.p2GuestId = pid;
                    entry.role = 'p2';
                    this._remoteLastSeq = -1;
                    this._remoteLastT1 = 0;
                    this._remoteLastT2 = 0;
                    this._resetRemoteP2Input();
                    this._broadcastChat({ sys: true, text: hadBot
                        ? `⚡ ${entry.nick} wszedł/weszła jako Gracz 2 (Bot zszedł z areny)!`
                        : `⚡ ${entry.nick} dołączył(a) jako Gracz 2!` });
                } else {
                    entry.role = 'spec';
                    this._broadcastChat({ sys: true, text: `🗳️ ${entry.nick} dołączył(a) jako Widz / Wyborca.` });
                }
                this._sendToGuest(entry, 'ctrl', { t: 'welcome', role: entry.role, roomId: this.roomId, modeId: currentMode.id, swappedSlots: this.swappedSlots });
                this._broadcastRoster();
                this._updateRoleUI();
                if (entry.role === 'p2') {
                    this._startOnlineReadyGate();
                } else if (this.matchReadyGate.active) {
                    this._sendToGuest(entry, 'ctrl', { t: 'ready_gate', active: true, host: this.matchReadyGate.host, p2: this.matchReadyGate.p2, modeId: currentMode.id });
                }
            } else if (msg.t === 'leave_seat') {
                if (this.p2GuestId === pid) {
                    this.p2GuestId = null;
                    entry.role = 'spec';
                    this._resetRemoteP2Input();
                    this._clearOnlineReadyGate(false);
                    this._sendToGuest(entry, 'ctrl', { t: 'role', role: 'spec' });
                    this._broadcastChat({ sys: true, text: `👀 ${entry.nick} ustąpił(a) miejsca P2 i ogląda jako Widz.` });
                    this._broadcastRoster();
                    this._updateRoleUI();
                }
            } else if (msg.t === 'claim_p2') {
                if (!this.p2GuestId && !this.localP2) {
                    this.p2GuestId = pid;
                    entry.role = 'p2';
                    this._remoteLastSeq = -1;
                    this._remoteLastT1 = 0;
                    this._remoteLastT2 = 0;
                    this._resetRemoteP2Input();
                    this._sendToGuest(entry, 'ctrl', { t: 'role', role: 'p2' });
                    this._broadcastChat({ sys: true, text: this.botInP2
                        ? `⚡ ${entry.nick} usiadł(a) na slocie P2 (Bot nadal gra w zastępstwie — możesz go wyrzucić)!`
                        : `⚡ ${entry.nick} usiadł(a) na slocie P2!` });
                    this._broadcastRoster();
                    this._updateRoleUI();
                    if (this.hostInP1) this._startOnlineReadyGate();
                }
            } else if (msg.t === 'toggle_bot_p2') {
                if (this.p2GuestId === pid) {
                    this.botInP2 = !this.botInP2;
                    if (typeof aiState !== 'undefined') {
                        aiState[2] = createAIBrain();
                        aiState[2].decisionCd = 0.55;
                    }
                    const twoLivePlayers = Boolean(this.hostInP1 && this.p2GuestId);
                    if (twoLivePlayers && typeof restartCurrentMatch === 'function') {
                        restartCurrentMatch();
                    }
                    this._broadcastChat({ sys: true, text: this.botInP2
                        ? (twoLivePlayers ? `🤖 ${entry.nick} posadził(a) Bota w zastępstwie na P2 — start nowej gry!` : `🤖 ${entry.nick} posadził(a) Bota w zastępstwie na P2!`)
                        : (twoLivePlayers ? `🚫 ${entry.nick} wyrzucił(a) Bota ze slotu P2 — start nowej gry!` : `🚫 ${entry.nick} wyrzucił(a) Bota ze slotu P2.`) });
                    this._broadcastRoster();
                    this._updateRoleUI();
                }
            } else if (msg.t === 'leave_room') {
                this._onHostGuestLeft(pid);
            } else if (msg.t === 'nick') {
                const old = entry.nick;
                entry.nick = String(msg.nick || old).slice(0, 22);
                this._broadcastRoster();
            } else if (msg.t === 'chat') {
                const text = String(msg.text || '').trim().slice(0, 180);
                if (!text) return;
                this._broadcastChat({ nick: entry.nick, role: entry.role, text });
            } else if (msg.t === 'ping') {
                this._sendToGuest(entry, 'ctrl', { t: 'pong', ts: msg.ts });
            } else if (msg.t === 'proposal' && this.p2GuestId === pid) {
                this._onIncomingProposal('p2', msg.kind);
            } else if (msg.t === 'proposal_reply' && this.p2GuestId === pid) {
                this._onProposalReply('p2', msg.kind, Boolean(msg.accept));
            } else if (msg.t === 'pause_req' && this.p2GuestId === pid) {
                this._onIncomingPauseReq('p2');
            } else if (msg.t === 'resume_ready' && this.p2GuestId === pid) {
                this._onResumeReady('p2');
            } else if (msg.t === 'match_ready' && this.p2GuestId === pid) {
                this._onMatchReady('p2');
            }
        },

        _onHostFastMsg(pid, msg) {
            if (!msg || msg.t !== 'in' || pid !== this.p2GuestId) return;
            // Odrzucaj stare pakiety UDP poza kolejnością
            if (typeof msg.seq === 'number' && msg.seq <= this._remoteLastSeq) return;
            this._remoteLastSeq = msg.seq;

            const m = msg.mask || 0;
            this.remoteP2Input.left = Boolean(m & 1);
            this.remoteP2Input.right = Boolean(m & 2);
            this.remoteP2Input.jump = Boolean(m & 4);
            this.remoteP2Input.down = Boolean(m & 8);
            this.remoteP2Input.atk1Held = Boolean(m & 16);
            this.remoteP2Input.atk2 = Boolean(m & 32);
            this.remoteP2Input.def = Boolean(m & 64);

            // Kumulatywne tapy: nawet przy zgubionym pakiecie UDP żadne kliknięcie nie przepada!
            let hadTap = false;
            if (typeof msg.t1 === 'number' && msg.t1 > this._remoteLastT1) {
                this.remoteP2Input.atk1Taps += Math.min(5, msg.t1 - this._remoteLastT1);
                this._remoteLastT1 = msg.t1;
                hadTap = true;
            }
            if (typeof msg.t2 === 'number' && msg.t2 > this._remoteLastT2) {
                this.remoteP2Input.atk2Taps += Math.min(5, msg.t2 - this._remoteLastT2);
                this._remoteLastT2 = msg.t2;
                hadTap = true;
            }
            if (m !== 0 || hadTap) {
                this.p2IdleSec = 0;
                if (this.p2AfkKickUnlocked) {
                    this.p2AfkKickUnlocked = false;
                    this._renderRoster(false);
                }
            }
        },

        _onHostGuestLeft(pid) {
            const entry = this.guests.get(pid);
            if (!entry) return;
            this.guests.delete(pid);
            if (this.p2GuestId === pid) {
                this.p2GuestId = null;
                this.p2IdleSec = 0;
                this.p2AfkKickUnlocked = false;
                this._resetRemoteP2Input();
                this._clearOnlineReadyGate(false);
                this._broadcastChat({ sys: true, text: `🔌 ${entry.nick} (P2) opuścił(a) grę. Slot P2 jest wolny!` });
            } else {
                this._broadcastChat({ sys: true, text: `👋 ${entry.nick} opuścił(a) widownię.` });
            }
            this._broadcastRoster();
            this._updateRoleUI();
        },

        _resetRemoteP2Input() {
            this.remoteP2Input = { left: false, right: false, jump: false, down: false, atk1Held: false, atk1Taps: 0, atk2: false, atk2Taps: 0, def: false };
        },

        _broadcastRoster() {
            const list = [];
            if (this.hostInP1) {
                list.push({ id: this.myPeerId, nick: this.nick, role: 'p1', botSub: this.botInP1 });
            } else {
                if (this.botInP1) list.push({ id: '__online_bot_p1__', nick: '🤖 Bot', role: 'p1', botSub: true });
                list.push({ id: this.myPeerId, nick: this.nick, role: 'spec' });
            }
            if (!this.p2GuestId && this.botInP2) {
                list.push({ id: '__online_bot_p2__', nick: '🤖 Bot', role: 'p2', botSub: true });
            } else if (!this.p2GuestId && this.localP2) {
                list.push({ id: '__online_local_p2__', nick: '⌨️ z klaw. P1', role: 'p2', localP2: true });
            }
            for (const g of this.guests.values()) {
                list.push({ id: g.id, nick: g.nick, role: g.role, botSub: g.role === 'p2' ? this.botInP2 : false });
            }
            this.roster = list;
            const p2Free = !this.p2GuestId && !this.localP2;
            for (const g of this.guests.values()) {
                this._sendToGuest(g, 'ctrl', { t: 'roster', list, p2Free, botInP1: this.botInP1, botInP2: this.botInP2, localP2: this.localP2 });
            }
            this._renderRoster(p2Free);
        },

        _broadcastChat(entry) {
            this._appendChatMsg(entry);
            for (const g of this.guests.values()) {
                this._sendToGuest(g, 'ctrl', { t: 'chat', entry });
            }
        },

        // -----------------------------------------------------------------
        // LOGIKA GOŚCIA (P2 lub WIDZ/WYBORCA)
        // -----------------------------------------------------------------
        _onGuestCtrlMsg(msg) {
            if (!msg || !msg.t) return;
            if (msg.t === 'welcome') {
                this.role = msg.role;
                this.swappedSlots = Boolean(msg.swappedSlots);
                const modeIdx = msg.modeId === '2p_korwins' ? 4 : 0;
                startModeByIndex(modeIdx, { keepOnline: true, silentIntro: true });
                this._setStatus('ok', this.role === 'p2' ? `Gracz 2 • Pokój ${this.roomId}` : `Widz / Wyborca • Pokój ${this.roomId}`);
                this._appendSystemMsg(this.role === 'p2'
                    ? 'Połączono jako GRACZ 2! Sterujesz: Strzałki + Z, X, C.'
                    : 'Połączono jako WIDZ / WYBORCA! Oglądasz walkę na żywo i możesz pisać na czacie.');
                this._updateRoleUI();
                this._renderProposalBar();
                if (typeof renderControlsLegend === 'function') renderControlsLegend(currentMode);
            } else if (msg.t === 'role') {
                this.role = msg.role;
                this._setStatus('ok', this.role === 'p2' ? `Gracz 2 • Pokój ${this.roomId}` : `Widz / Wyborca • Pokój ${this.roomId}`);
                this._updateRoleUI();
            } else if (msg.t === 'roster') {
                this.roster = msg.list || [];
                this.botInP1 = Boolean(msg.botInP1);
                this.botInP2 = Boolean(msg.botInP2);
                this._renderRoster(Boolean(msg.p2Free));
                this._updateRoleUI(Boolean(msg.p2Free));
            } else if (msg.t === 'chat') {
                if (msg.entry) this._appendChatMsg(msg.entry);
            } else if (msg.t === 'pong') {
                this.rttMs = Math.max(1, Math.round(performance.now() - msg.ts));
                const pingEl = document.getElementById('onlPing');
                if (pingEl) pingEl.textContent = `⚡ ${this.rttMs} ms`;
            } else if (msg.t === 'proposal') {
                this.pendingProposal = { kind: msg.kind, from: 'host', timer: 10.0 };
                this._renderProposalBar();
            } else if (msg.t === 'proposal_clear') {
                this.pendingProposal = null;
                this._renderProposalBar();
            } else if (msg.t === 'apply_change') {
                this.pendingProposal = null;
                this.swappedSlots = Boolean(msg.swappedSlots);
                const modeIdx = msg.modeId === '2p_korwins' ? 4 : 0;
                if (msg.kind === 'swap' || currentMode.id !== msg.modeId) {
                    startModeByIndex(modeIdx, { keepOnline: true, silentIntro: true });
                }
                this._renderRoster(!this.p2GuestId && !this.localP2);
                this._updateRoleUI();
                this._renderProposalBar();
                if (typeof renderControlsLegend === 'function') renderControlsLegend(currentMode);
            } else if (msg.t === 'pause_req') {
                this.pauseReq = { from: msg.from || 'host', timer: 3.0 };
                this._renderProposalBar();
            } else if (msg.t === 'pause_req_clear') {
                this.pauseReq = null;
                this._renderProposalBar();
            } else if (msg.t === 'pause_state') {
                this.pauseReq = null;
                this.resumeReady = { host: Boolean(msg.readyHost), p2: Boolean(msg.readyP2) };
                this._applyOnlinePauseOverlay(Boolean(msg.paused));
                this._renderProposalBar();
            } else if (msg.t === 'ready_gate') {
                this.matchReadyGate = { active: Boolean(msg.active), host: Boolean(msg.host), p2: Boolean(msg.p2) };
                this._applyReadyGateOverlay();
                if (!msg.active && msg.startGreetings && typeof playMatchIntroGreetings === 'function') {
                    playMatchIntroGreetings();
                }
            }
        },

        _onGuestFastMsg(msg) {
            if (!msg || msg.t !== 'snap') return;
            if (typeof msg.seq === 'number' && msg.seq <= this.lastSnapSeq) return;
            this.lastSnapSeq = msg.seq;
            this.lastSnap = msg;
        },

        _onHostDisconnected() {
            if (!this.active) return;
            this._setStatus('err', 'Host rozłączył się');
            this._appendSystemMsg('Host opuścił pokój. Możesz kliknąć „Przejmij jako Host”, aby kontynuować pod tym samym linkiem.');
            const claimHostBtn = document.getElementById('onlClaimHostBtn');
            if (claimHostBtn) claimHostBtn.classList.remove('hidden');
        },

        _startPingLoop() {
            clearInterval(this._pingTimer);
            clearTimeout(this._probeTimeout);
            clearTimeout(this._probeRetryTimeout);
            this._pingTimer = setInterval(() => {
                if (!this.active || this.role === 'host') return;
                this._sendToHost('ctrl', { t: 'ping', ts: performance.now() });
            }, 2000);
        },

        // -----------------------------------------------------------------
        // PĘTLA SIECIOWA (wywoływana z updateWorld w index.html)
        // -----------------------------------------------------------------
        afterHostTick(dt) {
            if (!this.isHost() || this.guests.size === 0) return;

            this._snapSendAcc += dt;
            this._specSendAcc += dt;

            // P2 dostaje snapshoty ~60Hz (co 16ms) na kanale UDP-like (minimalny lag!)
            const sendP2 = this._snapSendAcc >= 0.016;
            // Widzowie dostają ~20Hz (co 50ms) — płynny obraz bez zapychania uploadu Hosta
            const sendSpec = this._specSendAcc >= 0.05;

            if (!sendP2 && !sendSpec) return;
            if (sendP2) this._snapSendAcc = 0;
            if (sendSpec) this._specSendAcc = 0;

            const snap = packWorldSnapshot(++this._snapSeq);
            for (const g of this.guests.values()) {
                if (g.role === 'p2' && sendP2) {
                    this._sendToGuest(g, 'fast', snap);
                } else if (g.role !== 'p2' && sendSpec) {
                    this._sendToGuest(g, 'fast', snap);
                }
            }
        },

        clientTick(dt) {
            if (!this.isRemoteControlled()) return;

            // 1) Jeśli jesteśmy P2, wysyłaj nasze klawisze (zarówno WASD+L;' jak i Strzałki+Num1-3) co 16ms przez UDP!
            if (this.role === 'p2') {
                const i1 = getHumanInput('human1');
                const i2 = getHumanInput('human2');
                const left = i1.left || i2.left;
                const right = i1.right || i2.right;
                const jump = i1.jump || i2.jump;
                const down = i1.down || i2.down;
                const atk1Held = i1.atk1Held || i2.atk1Held;
                const atk2 = i1.atk2 || i2.atk2;
                const def = i1.def || i2.def;
                const t1Add = (i1.atk1Taps || 0) + (i2.atk1Taps || 0);
                const t2Add = (i1.atk2Taps || 0) + (i2.atk2Taps || 0);

                this._localCumT1 += t1Add;
                this._localCumT2 += t2Add;

                const mask = (left ? 1 : 0) | (right ? 2 : 0) | (jump ? 4 : 0) | (down ? 8 : 0)
                    | (atk1Held ? 16 : 0) | (atk2 ? 32 : 0) | (def ? 64 : 0);

                this._inputSendAcc += dt;
                if (mask !== this._lastInputMask || t1Add > 0 || t2Add > 0 || this._inputSendAcc >= 0.033) {
                    this._lastInputMask = mask;
                    this._inputSendAcc = 0;
                    this._sendToHost('fast', {
                        t: 'in',
                        seq: ++this._localSeq,
                        mask,
                        t1: this._localCumT1,
                        t2: this._localCumT2
                    });
                }
            }

            // 2) Zastosuj ostatni snapshot Hosta z płynną interpolacją
            const s = this.lastSnap;
            if (!s || !p1 || !p2) return;

            if (s.m === '2p_korwins' && !p2.isKorwin) startModeByIndex(4, { keepOnline: true });
            else if (s.m !== '2p_korwins' && p2.isKorwin) startModeByIndex(0, { keepOnline: true });

            matchElapsed = s.el;
            screenShake = s.sh;
            cameraFlash = s.fl;

            const lerp = Math.min(1, dt * 28);
            applyWizardSnap(p1, s.p1, lerp);
            applyWizardSnap(p2, s.p2, lerp);
            p1.animTime += dt;
            p2.animTime += dt;

            // Drabiny
            ladders = (s.ld || []).map((l) => ({
                owner: l.ow === 1 ? p1 : p2,
                x: l.x,
                topY: l.ty,
                height: l.h,
                state: l.s,
                abandoned: Boolean(l.ab),
                wobbleAmp: l.wa,
                wobblePhase: l.wp,
                fallAngle: l.fa,
                splitOffset: l.so,
                magicAlpha: l.ma
            }));
            p1.onLadder = s.p1 && s.p1.onL ? (ladders.find((l) => l.owner === p1 && l.state === 'standing') || null) : null;
            p2.onLadder = s.p2 && s.p2.onL ? (ladders.find((l) => l.owner === p2 && l.state === 'standing') || null) : null;

            // Pociski
            projectiles = (s.pr || []).map((pr) => ({
                x: pr.x,
                y: pr.y,
                radius: pr.r,
                color: pr.c,
                core: pr.co,
                label: pr.l,
                stage: pr.st,
                isFajajaj: Boolean(pr.fj),
                isUnstableFajajaj: Boolean(pr.ufj),
                trail: (pr.tr || []).map(([tx, ty]) => ({ x: tx, y: ty }))
            }));

            // Fale uderzeniowe
            shockwaves = (s.sw || []).map((sw) => ({
                x: sw.x, y: sw.y, r: sw.r, maxR: sw.mr, color: sw.c, life: sw.l, maxLife: sw.ml
            }));

            // PhotoEvent & Polaroid
            photoEvent = s.ph ? { phase: s.ph.ph, timer: s.ph.tm, korwin: p1, nieu: p2 } : null;
            polaroidBanner = s.pb ? { timer: s.pb.tm, text: s.pb.tx } : null;
            droppedHeadphones = s.dh ? { x: s.dh.x, y: s.dh.y, rot: s.dh.r, onGround: Boolean(s.dh.og), pickupGrace: 0 } : null;

            // Koniec gry zsynchronizowany z Hostem
            if (s.gs === 'gameover' && gameState !== 'gameover') {
                endGame();
            } else if (s.gs === 'playing' && gameState === 'gameover') {
                document.getElementById('gameOverOverlay').classList.add('hidden');
                gameState = 'playing';
            }

            updateHUD();
        },

        // -----------------------------------------------------------------
        // AKCJE UŻYTKOWNIKA (CZAT, OPUSZCZANIE, PRZEJMOWANIE, KOPIOWANIE LINKU)
        // -----------------------------------------------------------------
        sendChat(text) {
            const clean = String(text || '').trim().slice(0, 180);
            if (!clean || !this.active) return;
            if (this.role === 'host') {
                this._broadcastChat({ nick: this.nick, role: 'p1', text: clean });
            } else {
                this._sendToHost('ctrl', { t: 'chat', text: clean });
            }
        },

        leaveSeat() {
            if (this.role === 'p2') {
                this._sendToHost('ctrl', { t: 'leave_seat' });
            }
        },

        claimP2Seat() {
            if (this.role === 'spec') {
                this._sendToHost('ctrl', { t: 'claim_p2' });
            }
        },

        disconnect(clearUrl = true) {
            if (this.active && this.role !== 'host') {
                this._sendToHost('ctrl', { t: 'leave_room' });
            }
            clearInterval(this._pingTimer);
            clearTimeout(this._probeTimeout);
            clearTimeout(this._probeRetryTimeout);
            if (this.bc) { this.bc.close(); this.bc = null; }
            if (this.peer) { try { this.peer.destroy(); } catch {} this.peer = null; }
            this.hostCtrlConn = null;
            this.hostFastConn = null;
            this.guests.clear();
            this.p2GuestId = null;
            this.botInP2 = false;
            this.localP2 = false;
            this.p2IdleSec = 0;
            this.p2AfkKickUnlocked = false;
            this.swappedSlots = false;
            this.pendingProposal = null;
            this.pauseReq = null;
            this.resumeReady = { host: false, p2: false };
            this.matchReadyGate = { active: false, host: false, p2: false };
            this._applyReadyGateOverlay();
            this.active = false;
            this.isDevRoom = false;
            this._pendingDevPreset = null;
            this.role = 'none';
            this.lastSnap = null;
            this.lastSnapSeq = -1;
            this.showBar(false);
            this._renderProposalBar();
            if (clearUrl) {
                try {
                    const u = new URL(window.location.href);
                    u.searchParams.delete('room');
                    u.searchParams.delete('local');
                    window.history.replaceState({}, '', u.toString());
                } catch {}
            }
        },

        // -----------------------------------------------------------------
        // UI POKOJU ONLINE I CZATU WYBORCÓW
        // -----------------------------------------------------------------
        buildUI() {
            if (this._uiBuilt) return;
            this._uiBuilt = true;
            // 1. Modal w arenie (Tworzenie / Dołączanie po ID)
            const arena = document.getElementById('arenaWrap');
            if (arena) {
                const readyOv = document.createElement('div');
                readyOv.id = 'onlReadyOverlay';
                readyOv.className = 'overlay-screen hidden';
                readyOv.innerHTML = `
                    <h2 class="title-gradient">⚔️ OBIE STRONY GOTOWE?</h2>
                    <p class="subtitle-text" id="onlReadySub">Obaj gracze muszą potwierdzić rozpoczęcie pojedynku Online.</p>
                    <div class="onl-row" id="onlReadyStatusRow" style="justify-content:center;gap:12px;margin-bottom:16px;">
                        <span class="onl-pill host" id="onlReadyHostPill">🎩 Host: ⏳ Czeka</span>
                        <span class="onl-pill p2" id="onlReadyP2Pill">⚡ Gracz 2: ⏳ Czeka</span>
                    </div>
                    <button class="action-btn" id="onlConfirmReadyBtn">▶ Gotowy! Rozpocznij walkę</button>
                `;
                arena.appendChild(readyOv);
                readyOv.querySelector('#onlConfirmReadyBtn').addEventListener('click', () => this.confirmMatchReady());
                const modal = document.createElement('div');
                modal.id = 'onlineModal';
                modal.innerHTML = `
                    <div class="onl-modal-card">
                        <h2>🌐 ONLINE P2P</h2>
                        <p class="onl-modal-sub">Pierwsze 2 osoby walczą, kolejne oglądają na żywo jako <b>Widzowie / Wyborcy</b> i piszą na czacie!</p>
                        <div class="onl-row" style="justify-content:center;">
                            <span style="color:#94a3b8;font-size:11px;font-weight:700;">Twój nick:</span>
                            <input id="onlModalNick" class="onl-input" type="text" maxlength="22" style="width:170px;">
                            <button id="onlModalRollNickBtn" class="onl-btn" type="button" title="Wylosuj zabawną propozycję nicka">🔁 Losuj</button>
                        </div>
                        <button id="onlCreateBtn" class="onl-btn primary" style="justify-content:center;padding:9px 14px;font-size:13px;">
                            ✨ Utwórz pokój i wygeneruj link z ID
                        </button>
                        <div class="onl-row" style="justify-content:center;">
                            <input id="onlJoinInput" class="onl-input" type="text" placeholder="Wpisz ID pokoju (np. A7K9M2)" maxlength="16" style="width:200px;text-transform:uppercase;">
                            <button id="onlJoinBtn" class="onl-btn gold">🔗 Dołącz</button>
                        </div>
                        <div class="onl-row" style="justify-content:center;">
                            <button id="onlModalCancelBtn" class="onl-btn">← Powrót</button>
                        </div>
                    </div>
                `;
                arena.appendChild(modal);

                modal.querySelector('#onlModalRollNickBtn').addEventListener('click', () => {
                    const inp = modal.querySelector('#onlModalNick');
                    const cur = inp ? (inp.value.trim() || inp.placeholder) : this.nick;
                    const next = randomNick(cur);
                    if (inp) {
                        inp.placeholder = next;
                        inp.value = next;
                    }
                    this._saveNick(next);
                });
                const pickModalNick = () => {
                    const inp = modal.querySelector('#onlModalNick');
                    if (!inp) return;
                    const typed = inp.value.trim();
                    if (typed) {
                        this._saveNick(typed);
                    } else if (inp.placeholder && inp.placeholder.trim()) {
                        this.nick = inp.placeholder.trim();
                    }
                };
                modal.querySelector('#onlCreateBtn').addEventListener('click', () => {
                    pickModalNick();
                    this.joinOrCreateRoom(randomRoomId(), false, { autoShare: true });
                });
                modal.querySelector('#onlJoinBtn').addEventListener('click', () => {
                    pickModalNick();
                    const id = modal.querySelector('#onlJoinInput').value.trim();
                    if (id) this.joinOrCreateRoom(id, false);
                });
                modal.querySelector('#onlModalCancelBtn').addEventListener('click', () => this.closeModal());

                // 1b. Dialog zmiany nicka (otwierany przyciskiem „✏️ Nick”)
                const nickModal = document.createElement('div');
                nickModal.id = 'onlNickModal';
                nickModal.className = 'onl-nick-modal';
                nickModal.innerHTML = `
                    <div class="onl-modal-card" style="max-width:360px;">
                        <h2 style="font-size:1.05rem;">✏️ Zmień swój nick</h2>
                        <div class="onl-row" style="justify-content:center;gap:6px;">
                            <input id="onlNickDialogInput" class="onl-input" type="text" maxlength="22" placeholder="Wpisz nowy nick..." style="flex:1;min-width:0;text-align:center;">
                            <button id="onlNickRollBtn" class="onl-btn" type="button" title="Wylosuj zabawną propozycję nicka">🔁 Losuj</button>
                        </div>
                        <div class="onl-row" style="justify-content:center;gap:8px;">
                            <button id="onlNickSaveBtn" class="onl-btn primary">✅ Zapisz</button>
                            <button id="onlNickCancelBtn" class="onl-btn">✕ Anuluj</button>
                        </div>
                    </div>
                `;
                arena.appendChild(nickModal);
                nickModal.querySelector('#onlNickRollBtn').addEventListener('click', () => {
                    const inp = nickModal.querySelector('#onlNickDialogInput');
                    if (inp) {
                        const next = randomNick(inp.value.trim() || inp.placeholder);
                        inp.placeholder = next;
                        inp.value = next;
                        inp.focus();
                    }
                });
                const applyNickFromDialog = () => {
                    const inp = nickModal.querySelector('#onlNickDialogInput');
                    if (inp) {
                        const val = inp.value.trim() || inp.placeholder.trim();
                        if (val) this._saveNick(val);
                    }
                    if (this.role === 'host') this._broadcastRoster();
                    else if (this.active) this._sendToHost('ctrl', { t: 'nick', nick: this.nick });
                    this.closeNickModal();
                };
                nickModal.querySelector('#onlNickSaveBtn').addEventListener('click', applyNickFromDialog);
                nickModal.querySelector('#onlNickCancelBtn').addEventListener('click', () => this.closeNickModal());
                nickModal.querySelector('#onlNickDialogInput').addEventListener('keydown', (e) => {
                    if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); applyNickFromDialog(); }
                    else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeNickModal(); }
                });

                // Synchronizacja zaznaczenia z fokusem / najechaniem myszą w modalu Online P2P
                this._modalNavIds.forEach((id, idx) => {
                    const el = modal.querySelector('#' + id);
                    if (!el) return;
                    el.addEventListener('focus', () => this._setModalNavIdx(idx, false));
                    el.addEventListener('mouseenter', () => {
                        if (el.tagName !== 'INPUT') this._setModalNavIdx(idx, false);
                    });
                });

                // Nawigacja strzałkami (↑/↓/←/→), Enter, Spacją i Esc w oknie modalnym Online P2P
                window.addEventListener('keydown', (e) => {
                    if (!this.isModalOpen()) return;
                    const activeEl = document.activeElement;
                    const inInput = Boolean(activeEl && activeEl.tagName === 'INPUT');
                    const code = e.code;

                    if (code === 'Escape') {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        this.closeModal();
                        return;
                    }
                    if (code === 'ArrowDown' || (!inInput && (code === 'ArrowRight' || code === 'KeyS'))) {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        this._setModalNavIdx(this._modalNavIdx + 1, true);
                        return;
                    }
                    if (code === 'ArrowUp' || (!inInput && (code === 'ArrowLeft' || code === 'KeyW'))) {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        this._setModalNavIdx(this._modalNavIdx - 1, true);
                        return;
                    }
                    if (code === 'Enter' || (!inInput && code === 'Space')) {
                        const curId = this._modalNavIds[this._modalNavIdx];
                        const curEl = document.getElementById(curId);
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        if (curId === 'onlJoinInput') {
                            const joinBtn = document.getElementById('onlJoinBtn');
                            if (joinBtn) joinBtn.click();
                        } else if (curId === 'onlModalNick') {
                            this._setModalNavIdx(1, true);
                        } else if (curEl && curEl.click) {
                            curEl.click();
                        }
                    }
                }, true);
            }

            // 2. Pasek pokoju + Czat pod areną (przed controlsPanel)
            const bar = document.createElement('div');
            bar.id = 'onlineBar';
            bar.innerHTML = `
                <div class="onl-top">
                    <div class="onl-row">
                        <span class="onl-pill" id="onlStatusPill"><span class="onl-dot wait" id="onlDot"></span> <span id="onlStatusText">Online</span></span>
                        <span class="onl-pill" id="onlRoomPill">ID: —</span>
                        <span class="onl-pill" id="onlPing">⚡ — ms</span>
                        <button class="onl-btn primary" id="onlCopyLinkBtn">📋 Kopiuj link</button>
                        <button class="onl-btn danger" id="onlLeaveRoomBtn" title="Opuść pokój Online i wróć do menu">🚪 Opuść</button>
                    </div>
                    <div class="onl-row">
                        <button class="onl-btn gold hidden" id="onlClaimP2Btn">⚔️ Wejdź jako P2</button>
                        <button class="onl-btn hidden" id="onlLeaveSeatBtn">🚪 Zejdź na widownię</button>
                        <button class="onl-btn gold hidden" id="onlClaimHostBtn">👑 Przejmij jako Host</button>
                        <button class="onl-btn hidden" id="onlSwapCharsBtn" title="Zaproponuj zamianę postaci między graczami (wymaga zgody obu stron, gdy jest 2. gracz)">🔄 Zamień postacie</button>
                        <button class="onl-btn hidden" id="onlTwoKorwinsBtn" title="Zaproponuj tryb Korwinów Dwóch / Korwin vs Nieuczesana (wymaga zgody obu stron, gdy jest 2. gracz)">🎩⚔️🎩 Korwinów dwóch</button>
                        <button class="onl-btn hidden" id="onlHostRestartBtn">🔄 Rewanż</button>
                        <button class="onl-btn" id="onlToggleChatBtn">💬 Czat ▾</button>
                    </div>
                </div>
                <div class="onl-proposal-bar hidden" id="onlProposalBar"></div>
                <div class="onl-chat-wrap" id="onlChatWrap">
                    <div class="onl-chat-main">
                        <div class="onl-chat-log" id="onlChatLog"></div>
                        <div class="onl-row onl-react-bar">
                            <div class="onl-row" style="gap:4px;">
                                <button class="onl-btn" data-react="👏" style="padding:2px 6px;" title="Brawa">👏</button>
                                <button class="onl-btn" data-react="🔥" style="padding:2px 6px;" title="Ogień">🔥</button>
                                <button class="onl-btn" data-react="😂" style="padding:2px 6px;" title="Śmiech">😂</button>
                                <button class="onl-btn" data-react="🪜 DRABINA!" style="padding:2px 6px;" title="Korwin: Drabina!">🪜</button>
                                <button class="onl-btn" data-react="📸 FOTO!" style="padding:2px 6px;" title="Wspólne Foto!">📸</button>
                                <button class="onl-btn" data-react="RURKOWCE!" style="padding:2px 6px;" title="Korwin: Rurkowce!">RURKOWCE!</button>
                            </div>
                            <div class="onl-row" style="gap:4px;margin-left:auto;">
                                <button class="onl-btn" data-react="🎧 SŁUCHAWKI!" style="padding:2px 6px;" title="Nieuczesana: Słuchawki!">🎧</button>
                                <button class="onl-btn" data-react="😤 FOCH!" style="padding:2px 6px;" title="Nieuczesana: Foch!">😤</button>
                                <button class="onl-btn" data-react="⚡ EMOCJE!" style="padding:2px 6px;" title="Nieuczesana: Wyrzut Emocji!">⚡</button>
                                <button class="onl-btn" data-react="NIENOALEJAKTO!" style="padding:2px 6px;" title="Nieuczesana: Nienoalejakto!">NIENOALEJAKTO!</button>
                                <button class="onl-btn" data-react="BREDNIA!" style="padding:2px 6px;" title="Nieuczesana: Lewacka brednia!">BREDNIA!</button>
                            </div>
                        </div>
                        <form class="onl-chat-form" id="onlChatForm">
                            <input class="onl-input" id="onlChatInput" type="text" maxlength="180" placeholder="Napisz na czacie wyborców...">
                            <button type="submit" class="onl-btn primary">Wyślij</button>
                        </form>
                    </div>
                    <div class="onl-roster" id="onlRoster">
                        <div class="onl-roster-title" style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                            <span>Obecni w pokoju (0)</span>
                            <button class="onl-btn" id="onlChangeNickBtn" style="padding:1px 6px;font-size:10px;" title="Zmień swój nick">✏️ Nick</button>
                        </div>
                    </div>
                </div>
            `;

            const shell = document.querySelector('.game-shell');
            const controls = document.getElementById('controlsPanel');
            if (shell && controls) shell.insertBefore(bar, controls);
            else if (shell) shell.appendChild(bar);

            bar.querySelector('#onlRoster').addEventListener('click', (e) => {
                if (e.target && e.target.closest && e.target.closest('#onlChangeNickBtn')) {
                    this.openNickModal();
                }
            });

            bar.querySelector('#onlCopyLinkBtn').addEventListener('click', () => {
                this.shareOrCopyRoomLink(true);
            });
            bar.querySelector('#onlLeaveRoomBtn').addEventListener('click', () => {
                this.disconnect(true);
                if (typeof openMenu === 'function') openMenu();
            });

            bar.querySelector('#onlStatusPill').addEventListener('click', async () => {
                const pill = bar.querySelector('#onlStatusPill');
                const copyText = pill && pill.dataset.copyErr;
                if (!copyText) return;
                let copied = false;
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(copyText);
                        copied = true;
                    }
                } catch {}
                if (!copied) {
                    try {
                        const ta = document.createElement('textarea');
                        ta.value = copyText;
                        ta.style.position = 'fixed';
                        ta.style.opacity = '0';
                        document.body.appendChild(ta);
                        ta.select();
                        document.execCommand('copy');
                        ta.remove();
                        copied = true;
                    } catch {}
                }
                if (copied) {
                    const txtEl = document.getElementById('onlStatusText');
                    const prev = txtEl ? txtEl.textContent : '';
                    if (txtEl) txtEl.textContent = '📋 Skopiowano błąd + powód!';
                    this._appendSystemMsg(`📋 Skopiowano do schowka: ${copyText}`);
                    setTimeout(() => {
                        if (txtEl && txtEl.textContent.includes('Skopiowano błąd + powód!')) txtEl.textContent = prev;
                    }, 1600);
                }
            });

            bar.querySelector('#onlClaimP2Btn').addEventListener('click', () => this.claimP2Seat());
            bar.querySelector('#onlLeaveSeatBtn').addEventListener('click', () => this.leaveSeat());
            bar.querySelector('#onlClaimHostBtn').addEventListener('click', () => {
                if (this.roomId) this.joinOrCreateRoom(this.roomId, this.transport === 'local');
            });
            bar.querySelector('#onlSwapCharsBtn').addEventListener('click', () => {
                this.requestChange('swap');
            });
            bar.querySelector('#onlTwoKorwinsBtn').addEventListener('click', () => {
                this.requestChange('two_korwins');
            });
            bar.querySelector('#onlHostRestartBtn').addEventListener('click', () => {
                if (this.isHost()) restartCurrentMatch();
            });
            bar.querySelector('#onlToggleChatBtn').addEventListener('click', () => {
                this.chatCollapsed = !this.chatCollapsed;
                bar.querySelector('#onlChatWrap').classList.toggle('collapsed', this.chatCollapsed);
                bar.querySelector('#onlToggleChatBtn').textContent = this.chatCollapsed ? '💬 Czat ▸' : '💬 Czat ▾';
            });

            bar.querySelectorAll('[data-react]').forEach((b) => {
                b.addEventListener('click', () => this.sendChat(b.dataset.react));
            });

            bar.querySelector('#onlChatForm').addEventListener('submit', (e) => {
                e.preventDefault();
                const inp = bar.querySelector('#onlChatInput');
                this.sendChat(inp.value);
                inp.value = '';
            });
        },

        _saveNick(val) {
            const clean = String(val || '').trim().slice(0, 22);
            if (!clean) return;
            this.nick = clean;
            try { window.localStorage.setItem('kvn_online_nick', clean); } catch {}
            const inp = document.getElementById('onlNickInput');
            if (inp) inp.value = clean;
        },

        showBar(visible) {
            const bar = document.getElementById('onlineBar');
            if (bar) bar.classList.toggle('open', visible);
            const roomPill = document.getElementById('onlRoomPill');
            if (roomPill && this.roomId) roomPill.textContent = `ID: ${this.roomId}`;
        },

        _explainP2PError(text) {
            const low = String(text || '').toLowerCase();
            if (low.includes('peer-unavailable')) {
                return 'Host tego pokoju jest offline, zamknął kartę albo pokój o tym ID jeszcze nie istnieje / wygasł. Upewnij się, że link jest aktualny lub utwórz nowy pokój.';
            }
            if (low.includes('unavailable-id')) {
                return 'ID tego pokoju jest już zajęte przez aktywnego Hosta (lub poprzednia sesja jeszcze nie wygasła na serwerze sygnalizacyjnym).';
            }
            if (low.includes('network') || low.includes('socket-error') || low.includes('socket-closed')) {
                return 'Brak połączenia z serwerem sygnalizacyjnym PeerJS (problem sieci, firewall lub chwilowa awaria serwera).';
            }
            if (low.includes('server-error')) {
                return 'Serwer sygnalizacyjny PeerJS zwrócił błąd — spróbuj ponownie za chwilę.';
            }
            if (low.includes('browser-incompatible')) {
                return 'Przeglądarka nie obsługuje WebRTC DataChannel lub WebRTC jest zablokowane w ustawieniach.';
            }
            if (low.includes('rozłączył')) {
                return 'Host zamknął grę lub stracił połączenie — możesz kliknąć „Przejmij jako Host”, aby grać dalej pod tym samym linkiem.';
            }
            return 'Nie udało się nawiązać bezpośredniego połączenia P2P (możliwa blokada NAT/firewall lub chwilowy błąd WebRTC).';
        },

        _setStatus(kind, text) {
            const dot = document.getElementById('onlDot');
            const txt = document.getElementById('onlStatusText');
            const pill = document.getElementById('onlStatusPill');
            if (dot) dot.className = `onl-dot ${kind}`;
            if (txt) txt.textContent = text;
            if (pill) {
                pill.classList.remove('host', 'p2', 'spec');
                if (this.role === 'host') pill.classList.add('host');
                else if (this.role === 'p2') pill.classList.add('p2');
                else if (this.role === 'spec') pill.classList.add('spec');
                if (kind === 'err') {
                    const reason = this._explainP2PError(text);
                    pill.dataset.copyErr = `${text}\nPowód: ${reason}`;
                    pill.style.cursor = 'pointer';
                    pill.setAttribute('data-dev-tip', `${text}\n\n• Powód: ${reason}\n• Kliknij, aby skopiować błąd i powód do schowka.`);
                } else {
                    delete pill.dataset.copyErr;
                    pill.style.cursor = '';
                    pill.removeAttribute('data-dev-tip');
                }
            }
        },

        // -----------------------------------------------------------------
        // PROPOZYCJE ZAMIANY POSTACI / KORWINÓW DWÓCH + PROŚBA O PAUZĘ (3s)
        // -----------------------------------------------------------------
        isActive() {
            return Boolean(this.active);
        },

        _hasOpponent() {
            if (this.role === 'host') return Boolean(this.p2GuestId);
            if (this.role === 'p2') return true;
            return false;
        },

        _mySide() {
            return this.role === 'host' ? 'host' : (this.role === 'p2' ? 'p2' : null);
        },

        _sendToP2(msg) {
            if (!this.p2GuestId) return;
            const g = this.guests.get(this.p2GuestId);
            if (g) this._sendToGuest(g, 'ctrl', msg);
        },

        _broadcastCtrl(msg) {
            for (const g of this.guests.values()) {
                this._sendToGuest(g, 'ctrl', msg);
            }
        },

        _proposalLabel(kind) {
            if (kind === 'swap') return '🔄 Zamiana postaci (P1 ↔ P2)';
            return currentMode.id === '2p_korwins'
                ? '🎩 Powrót do: Korwin vs Nieuczesana'
                : '🎩⚔️🎩 Tryb: Korwinów dwóch';
        },

        _isMenuOpen() {
            return document.body.classList.contains('in-menu');
        },

        syncMenuLock() {
            const locked = this._isMenuOpen();
            const matchIds = [
                'onlSwapCharsBtn', 'onlTwoKorwinsBtn', 'onlHostRestartBtn',
                'onlSeatBotP1Btn', 'onlKickBotP1Btn',
                'onlSeatBotP2Btn', 'onlKickBotP2Btn',
                'onlSeatLocalP2Btn', 'onlKickLocalP2Btn',
                'onlKickAfkP2Btn'
            ];
            matchIds.forEach((id) => {
                const el = document.getElementById(id);
                if (!el) return;
                if (locked) {
                    if (!el.dataset.origTip) {
                        el.dataset.origTip = el.getAttribute('data-dev-tip') || el.getAttribute('title') || '';
                    }
                    el.disabled = true;
                    el.style.opacity = '0.45';
                    el.style.cursor = 'not-allowed';
                    el.setAttribute('data-dev-tip', 'Wróć do gry, aby zmienić ustawienia meczu');
                    el.removeAttribute('title');
                } else {
                    el.disabled = false;
                    el.style.opacity = '';
                    el.style.cursor = '';
                    if (el.dataset.origTip) {
                        el.setAttribute('data-dev-tip', el.dataset.origTip);
                    }
                }
            });
        },

        requestChange(kind) {
            if (this._isMenuOpen()) return;
            const side = this._mySide();
            if (!side) return;
            // Jeśli brak 2. gracza (solo w pokoju na Hoście) -> natychmiast bez zgody!
            if (this.role === 'host' && !this.p2GuestId) {
                this._applyHostChange(kind);
                return;
            }
            // Jeśli druga strona już zaproponowała tę samą zmianę -> traktuj klik jako zgodę!
            if (this.pendingProposal && this.pendingProposal.kind === kind && this.pendingProposal.from !== side) {
                this.respondProposal(true);
                return;
            }
            this.pendingProposal = { kind, from: side, timer: 10.0 };
            if (this.role === 'host') {
                this._sendToP2({ t: 'proposal', kind });
            } else {
                this._sendToHost('ctrl', { t: 'proposal', kind });
            }
            this._renderProposalBar();
        },

        _onIncomingProposal(fromSide, kind) {
            if (this.pendingProposal && this.pendingProposal.kind === kind && this.pendingProposal.from !== fromSide) {
                this._applyHostChange(kind);
                return;
            }
            this.pendingProposal = { kind, from: fromSide, timer: 10.0 };
            this._renderProposalBar();
        },

        respondProposal(accept) {
            const prop = this.pendingProposal;
            const side = this._mySide();
            if (!prop || !side) return;
            if (this.role === 'host') {
                this._onProposalReply('host', prop.kind, accept);
            } else {
                this._sendToHost('ctrl', { t: 'proposal_reply', kind: prop.kind, accept: Boolean(accept) });
                this.pendingProposal = null;
                this._renderProposalBar();
            }
        },

        _onProposalReply(fromSide, kind, accept) {
            if (!this.pendingProposal || this.pendingProposal.kind !== kind) return;
            this.pendingProposal = null;
            if (accept) {
                this._applyHostChange(kind);
            } else {
                this._broadcastCtrl({ t: 'proposal_clear' });
                this._broadcastChat({ sys: true, text: `✖ Propozycja (${this._proposalLabel(kind)}) została odrzucona / anulowana.` });
                this._renderProposalBar();
            }
        },

        _applyHostChange(kind) {
            this.pendingProposal = null;
            if (kind === 'swap') {
                this.swappedSlots = !this.swappedSlots;
                startMatch(currentMode, { keepOnline: true, silentIntro: true });
                this._broadcastChat({ sys: true, text: this.swappedSlots
                    ? '🔄 Zamieniono postacie stronami! Lewa (P1): ⚡ Nieuczesana ↔ Prawa (P2): 🎩 Arcymag Korwin.'
                    : '🔄 Przywrócono standardowe strony! Lewa (P1): 🎩 Arcymag Korwin ↔ Prawa (P2): ⚡ Nieuczesana.' });
            } else if (kind === 'two_korwins') {
                const nextIdx = currentMode.id === '2p_korwins' ? 0 : 4;
                startModeByIndex(nextIdx, { keepOnline: true });
                this._broadcastChat({ sys: true, text: nextIdx === 4
                    ? '🎩⚔️🎩 Zmieniono tryb na: Korwinów dwóch!'
                    : '⚔️ Zmieniono tryb na: Korwin vs Nieuczesana!' });
            }
            this._broadcastCtrl({ t: 'apply_change', kind, swappedSlots: this.swappedSlots, modeId: currentMode.id });
            this._broadcastRoster();
            this._updateRoleUI();
            this._renderProposalBar();
            if (typeof renderControlsLegend === 'function') renderControlsLegend(currentMode);
        },

        // -----------------------------------------------------------------
        // POTWIERDZENIE STARTU MECZU PRZEZ OBU GRACZY ONLINE (READY GATE)
        // -----------------------------------------------------------------
        _startOnlineReadyGate() {
            const modeIdx = currentMode.id === '2p_korwins' ? 4 : 0;
            startModeByIndex(modeIdx, { keepOnline: true, silentIntro: true });
            this.matchReadyGate = { active: true, host: false, p2: false };
            this._applyReadyGateOverlay();
            this._broadcastCtrl({ t: 'ready_gate', active: true, host: false, p2: false, modeId: currentMode.id });
            this._broadcastChat({ sys: true, text: '⚔️ Obaj gracze na arenie! Kliknijcie „Gotowy! Rozpocznij walkę”, aby zacząć pojedynek.' });
        },

        confirmMatchReady() {
            if (!this.matchReadyGate.active) return;
            const side = this._mySide();
            if (!side) return;
            if (this.role === 'host') {
                this._onMatchReady('host');
            } else {
                this.matchReadyGate.p2 = true;
                this._sendToHost('ctrl', { t: 'match_ready' });
                this._applyReadyGateOverlay();
            }
        },

        _onMatchReady(side) {
            if (!this.matchReadyGate.active) return;
            this.matchReadyGate[side] = true;
            if (this.matchReadyGate.host && this.matchReadyGate.p2) {
                this._clearOnlineReadyGate(true);
            } else {
                this._applyReadyGateOverlay();
                this._broadcastCtrl({ t: 'ready_gate', active: true, host: this.matchReadyGate.host, p2: this.matchReadyGate.p2, modeId: currentMode.id });
            }
        },

        _clearOnlineReadyGate(playGreetings) {
            const wasActive = this.matchReadyGate.active;
            this.matchReadyGate = { active: false, host: false, p2: false };
            this._applyReadyGateOverlay();
            if (wasActive) {
                this._broadcastCtrl({ t: 'ready_gate', active: false, host: true, p2: true, startGreetings: Boolean(playGreetings) });
                if (playGreetings && typeof playMatchIntroGreetings === 'function') {
                    playMatchIntroGreetings();
                }
            }
        },

        _applyReadyGateOverlay() {
            const ov = document.getElementById('onlReadyOverlay');
            if (!ov) return;
            if (!this.matchReadyGate.active) {
                ov.classList.add('hidden');
                if (gameState === 'paused' && document.getElementById('pauseOverlay')?.classList.contains('hidden') && !menuOpenDuringMatch) {
                    gameState = 'playing';
                }
                return;
            }
            gameState = 'paused';
            ov.classList.remove('hidden');
            const hPill = document.getElementById('onlReadyHostPill');
            const pPill = document.getElementById('onlReadyP2Pill');
            const btn = document.getElementById('onlConfirmReadyBtn');
            const sub = document.getElementById('onlReadySub');
            if (hPill) hPill.textContent = `🎩 Host: ${this.matchReadyGate.host ? '✅ Gotowy' : '⏳ Czeka'}`;
            if (pPill) pPill.textContent = `⚡ Gracz 2: ${this.matchReadyGate.p2 ? '✅ Gotowy' : '⏳ Czeka'}`;
            const side = this._mySide();
            if (btn) {
                if (!side) {
                    btn.classList.add('hidden');
                    if (sub) sub.textContent = '👀 Oczekiwanie aż obaj gracze potwierdzą rozpoczęcie walki...';
                } else {
                    btn.classList.remove('hidden');
                    const meReady = Boolean(this.matchReadyGate[side]);
                    btn.disabled = meReady;
                    btn.textContent = meReady ? '⏳ Czekam na drugiego gracza...' : '▶ Gotowy! Rozpocznij walkę';
                    if (sub) {
                        sub.textContent = meReady
                            ? 'Potwierdziłeś gotowość — walka zacznie się, gdy drugi gracz kliknie Gotowy!'
                            : 'Obaj gracze muszą kliknąć Gotowy, aby wspólnie rozpocząć pojedynek!';
                    }
                }
            }
        },

        handlePauseToggle() {
            const side = this._mySide();
            if (!side) return;
            // Jeśli brak 2. gracza -> normalna lokalna pauza
            if (this.role === 'host' && !this.p2GuestId) {
                if (gameState === 'playing') {
                    gameState = 'paused';
                    document.body.classList.add('game-paused');
                    document.getElementById('pauseOverlay').classList.remove('hidden');
                    if (typeof initPauseNav === 'function') initPauseNav();
                } else if (gameState === 'paused') {
                    gameState = 'playing';
                    document.body.classList.remove('game-paused');
                    document.getElementById('pauseOverlay').classList.add('hidden');
                    if (typeof clearKbNavHighlight === 'function') clearKbNavHighlight();
                }
                if (typeof syncPauseBtnLabel === 'function') syncPauseBtnLabel();
                return;
            }
            if (gameState === 'playing') {
                if (this.pauseReq && this.pauseReq.from !== side) {
                    // Druga strona nacisnęła Pauzę w oknie 3s -> PAUZA!
                    if (this.role === 'host') {
                        this._enterOnlinePause();
                    } else {
                        this._sendToHost('ctrl', { t: 'pause_req' });
                    }
                } else if (!this.pauseReq) {
                    // Wyślij prośbę o pauzę (3s odliczanie)
                    this.pauseReq = { from: side, timer: 3.0 };
                    if (this.role === 'host') {
                        this._sendToP2({ t: 'pause_req', from: 'host' });
                    } else {
                        this._sendToHost('ctrl', { t: 'pause_req' });
                    }
                    this._renderProposalBar();
                }
            } else if (gameState === 'paused') {
                // Wznowienie wymaga zgody OBU graczy!
                if (this.role === 'host') {
                    this._onResumeReady('host');
                } else {
                    this.resumeReady.p2 = true;
                    this._sendToHost('ctrl', { t: 'resume_ready' });
                    this._applyOnlinePauseOverlay(true);
                }
            }
        },

        _onIncomingPauseReq(fromSide) {
            if (gameState !== 'playing') return;
            if (this.pauseReq && this.pauseReq.from !== fromSide) {
                this._enterOnlinePause();
            } else {
                this.pauseReq = { from: fromSide, timer: 3.0 };
                this._renderProposalBar();
            }
        },

        _enterOnlinePause() {
            this.pauseReq = null;
            this.resumeReady = { host: false, p2: false };
            this._applyOnlinePauseOverlay(true);
            this._broadcastCtrl({ t: 'pause_state', paused: true, readyHost: false, readyP2: false });
            this._broadcastChat({ sys: true, text: '⏸ Obaj gracze zgodzili się na pauzę. Wznowienie wymaga potwierdzenia obu stron.' });
            this._renderProposalBar();
        },

        _onResumeReady(side) {
            if (gameState !== 'paused') return;
            this.resumeReady[side] = true;
            if (this.resumeReady.host && this.resumeReady.p2) {
                this.resumeReady = { host: false, p2: false };
                this._applyOnlinePauseOverlay(false);
                this._broadcastCtrl({ t: 'pause_state', paused: false, readyHost: false, readyP2: false });
                this._broadcastChat({ sys: true, text: '▶ Obaj gracze gotowi — wznowiono pojedynek!' });
            } else {
                this._applyOnlinePauseOverlay(true);
                this._broadcastCtrl({ t: 'pause_state', paused: true, readyHost: this.resumeReady.host, readyP2: this.resumeReady.p2 });
            }
        },

        _applyOnlinePauseOverlay(paused) {
            const ov = document.getElementById('pauseOverlay');
            const sub = ov ? ov.querySelector('.subtitle-text') : null;
            if (paused) {
                gameState = 'paused';
                document.body.classList.add('game-paused');
                if (ov) ov.classList.remove('hidden');
                if (typeof initPauseNav === 'function') initPauseNav();
                if (sub) {
                    const side = this._mySide();
                    const meReady = side ? this.resumeReady[side] : false;
                    const otherReady = side ? this.resumeReady[side === 'host' ? 'p2' : 'host'] : false;
                    if (meReady && !otherReady) {
                        sub.textContent = '⏳ Jesteś gotowy — czekam na potwierdzenie wznowienia przez drugiego gracza...';
                    } else if (!meReady && otherReady) {
                        sub.textContent = '▶ Drugi gracz chce wznowić! Naciśnij Wznów (Esc / Spacja), aby kontynuować.';
                    } else {
                        sub.textContent = '⏸ Pauza Online — aby wrócić do walki, obaj gracze muszą kliknąć Wznów (Esc / Spacja).';
                    }
                }
            } else {
                gameState = 'playing';
                document.body.classList.remove('game-paused');
                if (ov) ov.classList.add('hidden');
                if (sub) sub.textContent = 'Debata chwilowo wstrzymana. Wróć na arenę lub powtórz pojedynek!';
            }
            if (typeof syncPauseBtnLabel === 'function') syncPauseBtnLabel();
        },

        tickProposalsAndPause(dt) {
            if (!this.active) return;
            let changed = false;
            if (this.pauseReq) {
                this.pauseReq.timer -= dt;
                if (this.pauseReq.timer <= 0) {
                    this.pauseReq = null;
                    if (this.role === 'host') this._sendToP2({ t: 'pause_req_clear' });
                }
                changed = true;
            }
            if (this.pendingProposal) {
                this.pendingProposal.timer -= dt;
                if (this.pendingProposal.timer <= 0) {
                    this.pendingProposal = null;
                    if (this.role === 'host') this._broadcastCtrl({ t: 'proposal_clear' });
                }
                changed = true;
            }
            if (changed) this._renderProposalBar();

            // Licznik bezczynności P2 (AFK): tyka tylko w aktywnej walce lub czekaniu P2 na Ready Gate (nie w Pauzie ani Menu!)
            if (this.isHost() && this.p2GuestId && !this.botInP2 && !this._isMenuOpen()) {
                const counting = (gameState === 'playing') || (this.matchReadyGate.active && !this.matchReadyGate.p2);
                if (counting) {
                    this.p2IdleSec += dt;
                    if (!this.p2AfkKickUnlocked && this.p2IdleSec >= this.AFK_LIMIT_SEC) {
                        this.p2AfkKickUnlocked = true;
                        this._renderRoster(false);
                    }
                }
            } else if (this.p2IdleSec > 0 || this.p2AfkKickUnlocked) {
                this.p2IdleSec = 0;
                if (this.p2AfkKickUnlocked) {
                    this.p2AfkKickUnlocked = false;
                    this._renderRoster(!this.p2GuestId && !this.localP2);
                }
            }
        },

        kickAfkP2() {
            if (!this.isHost() || !this.p2GuestId || !this.p2AfkKickUnlocked || this._isMenuOpen()) return;
            const pid = this.p2GuestId;
            const entry = this.guests.get(pid);
            this.p2GuestId = null;
            this.p2IdleSec = 0;
            this.p2AfkKickUnlocked = false;
            this._resetRemoteP2Input();
            this._clearOnlineReadyGate(false);
            if (entry) {
                entry.role = 'spec';
                this._sendToGuest(entry, 'ctrl', { t: 'role', role: 'spec' });
                this._broadcastChat({ sys: true, text: `⏳ Host zwolnił slot P2 (brak aktywności gracza ${entry.nick} przez ${this.AFK_LIMIT_SEC}s) — przeniesiono na widownię.` });
            }
            this._broadcastRoster();
            this._updateRoleUI();
        },

        _renderProposalBar() {
            const box = document.getElementById('onlProposalBar');
            if (!box) return;
            const side = this._mySide();
            if (!this.active || (!this.pauseReq && !this.pendingProposal)) {
                box.classList.add('hidden');
                box.innerHTML = '';
                return;
            }
            box.classList.remove('hidden');
            if (this.pauseReq) {
                const sec = Math.max(0, this.pauseReq.timer).toFixed(1);
                if (this.pauseReq.from === side) {
                    box.innerHTML = `<span>⏳ Prośba o pauzę (${sec}s) — czekam aż drugi gracz naciśnie Esc / Pauza...</span>`;
                } else {
                    box.innerHTML = `
                        <span>⏸ Drugi gracz prosi o pauzę (${sec}s)!</span>
                        <button class="onl-btn gold" id="onlAcceptPauseBtn">⏸ Zgoda na pauzę (Esc)</button>
                    `;
                    const btn = box.querySelector('#onlAcceptPauseBtn');
                    if (btn) btn.addEventListener('click', () => this.handlePauseToggle());
                }
                return;
            }
            const prop = this.pendingProposal;
            const lbl = this._proposalLabel(prop.kind);
            if (prop.from === side) {
                box.innerHTML = `
                    <span>⏳ Propozycja: <b>${lbl}</b> — czekam na zgodę drugiego gracza...</span>
                    <button class="onl-btn danger" id="onlCancelPropBtn">✖ Anuluj</button>
                `;
                const btn = box.querySelector('#onlCancelPropBtn');
                if (btn) btn.addEventListener('click', () => this.respondProposal(false));
            } else {
                box.innerHTML = `
                    <span>🤝 Drugi gracz proponuje: <b>${lbl}</b></span>
                    <button class="onl-btn gold" id="onlAcceptPropBtn">✅ Zgoda</button>
                    <button class="onl-btn danger" id="onlRejectPropBtn">✖ Odrzuć</button>
                `;
                const acc = box.querySelector('#onlAcceptPropBtn');
                const rej = box.querySelector('#onlRejectPropBtn');
                if (acc) acc.addEventListener('click', () => this.respondProposal(true));
                if (rej) rej.addEventListener('click', () => this.respondProposal(false));
            }
        },

        stepDownHostP1() {
            if (!this.isHost() || !this.hostInP1) return;
            this.hostInP1 = false;
            this._setStatus('ok', `Host (Widz) • Pokój ${this.roomId}`);
            this._broadcastChat({ sys: true, text: `👀 ${this.nick} ustąpił(a) miejsca P1 i ogląda jako Widz!` });
            this._broadcastRoster();
            this._updateRoleUI();
        },

        reclaimHostP1() {
            if (!this.isHost() || this.hostInP1) return;
            // Usiądź na P1 — jeśli Bot już grał na P1, nadal gra w zastępstwie dopóki go nie wyrzucisz!
            this.hostInP1 = true;
            this._setStatus('ok', `Host (P1) • Pokój ${this.roomId}`);
            this._broadcastChat({ sys: true, text: this.botInP1
                ? `🎩 ${this.nick} usiadł(a) na slocie P1 (Bot nadal gra w zastępstwie — możesz go wyrzucić)!`
                : `🎩 ${this.nick} usiadł(a) na slocie P1!` });
            this._broadcastRoster();
            this._updateRoleUI();
        },

        toggleBotInP1() {
            if (!this.isHost() || this._isMenuOpen()) return;
            this.botInP1 = !this.botInP1;
            if (typeof aiState !== 'undefined') {
                aiState[1] = createAIBrain();
                aiState[1].decisionCd = 0.55;
            }
            const twoLivePlayers = Boolean(this.hostInP1 && this.p2GuestId);
            if (twoLivePlayers && typeof restartCurrentMatch === 'function') {
                restartCurrentMatch();
            }
            this._broadcastChat({ sys: true, text: this.botInP1
                ? (twoLivePlayers ? '🤖 Posadzono Bota w zastępstwie na P1 — start nowej gry!' : (this.hostInP1 ? '🤖 Posadzono Bota w zastępstwie na slocie P1!' : '🤖 Host posadził Bota na slocie P1!'))
                : (twoLivePlayers ? '🚫 Wyrzucono Bota ze slotu P1 — start nowej gry!' : '🚫 Wyrzucono Bota ze slotu P1.') });
            this._broadcastRoster();
            this._updateRoleUI();
        },

        toggleBotInP2() {
            if (this._isMenuOpen()) return;
            if (this.role === 'p2') {
                this._sendToHost('ctrl', { t: 'toggle_bot_p2' });
                return;
            }
            if (!this.isHost() || this.p2GuestId) return;
            this.botInP2 = !this.botInP2;
            if (this.botInP2) this.localP2 = false;
            if (typeof aiState !== 'undefined') {
                aiState[1] = createAIBrain();
                aiState[2] = createAIBrain();
                aiState[1].decisionCd = 0.55;
                aiState[2].decisionCd = 0.55;
            }
            this._broadcastChat({ sys: true, text: this.botInP2
                ? '🤖 Host posadził Bota na slocie P2!'
                : '🚫 Host wyrzucił Bota ze slotu P2.' });
            this._broadcastRoster();
            this._updateRoleUI();
            if (typeof renderControlsLegend === 'function') renderControlsLegend(currentMode);
        },

        toggleLocalP2() {
            if (!this.isHost() || this.p2GuestId || this._isMenuOpen()) return;
            this.localP2 = !this.localP2;
            if (this.localP2) this.botInP2 = false;
            this._setStatus('ok', this.localP2
                ? `Host (2 Graczy • 1 Kl.) • Pokój ${this.roomId}`
                : (this.hostInP1 ? `Host (P1) • Pokój ${this.roomId}` : `Host (Widz) • Pokój ${this.roomId}`));
            this._broadcastChat({ sys: true, text: this.localP2
                ? '⌨️ Posadzono gracza obok na P2 (1 klawiatura: P1 WASD+L/;/' + "'" + ' • P2 Strzałki+Num1–3)!'
                : '🚫 Gracz obok zszedł ze slotu P2 (powrót do 1 gracza na klawiaturze).' });
            this._broadcastRoster();
            this._updateRoleUI();
            if (typeof renderControlsLegend === 'function') renderControlsLegend(currentMode);
        },

        async startDevOnlinePreset(preset) {
            await this.joinOrCreateRoom(randomRoomId(), false, { autoShare: false, devPreset: preset });
        },

        _applyPendingDevPreset() {
            const preset = this._pendingDevPreset;
            if (!preset || !this.isHost()) return;
            this._pendingDevPreset = null;
            if (preset === 'p1_vs_bot') {
                this.hostInP1 = true;
                this.botInP1 = false;
                this.botInP2 = true;
            } else if (preset === 'bot_vs_bot') {
                this.hostInP1 = false;
                this.botInP1 = true;
                this.botInP2 = true;
                this._setStatus('ok', `Host (Widz • Bot vs Bot) • Pokój ${this.roomId}`);
            } else if (preset === 'two_korwins') {
                this.hostInP1 = true;
                this.botInP1 = false;
                this.botInP2 = false;
                startModeByIndex(4, { keepOnline: true, silentIntro: true });
            }
            this._broadcastRoster();
            this._updateRoleUI();
        },

        _updateRoleUI(p2FreeOverride) {
            const p2Free = typeof p2FreeOverride === 'boolean' ? p2FreeOverride : !this.p2GuestId;
            const claimBtn = document.getElementById('onlClaimP2Btn');
            const leaveSeatBtn = document.getElementById('onlLeaveSeatBtn');
            const claimHostBtn = document.getElementById('onlClaimHostBtn');
            const swapBtn = document.getElementById('onlSwapCharsBtn');
            const twoKBtn = document.getElementById('onlTwoKorwinsBtn');
            const restBtn = document.getElementById('onlHostRestartBtn');
            const isPlayer = this.role === 'host' || this.role === 'p2';

            if (claimBtn) claimBtn.classList.toggle('hidden', !(this.role === 'spec' && p2Free));
            if (leaveSeatBtn) leaveSeatBtn.classList.toggle('hidden', this.role !== 'p2');
            if (claimHostBtn) claimHostBtn.classList.add('hidden');
            if (swapBtn) swapBtn.classList.toggle('hidden', !isPlayer);
            if (twoKBtn) {
                twoKBtn.classList.toggle('hidden', !isPlayer);
                twoKBtn.textContent = currentMode.id === '2p_korwins' ? '⚔️ Korwin vs Nieuczesana' : '🎩⚔️🎩 Korwinów dwóch';
            }
            if (restBtn) restBtn.classList.toggle('hidden', this.role !== 'host');
            this.syncMenuLock();
        },

        _renderRoster(p2Free) {
            const box = document.getElementById('onlRoster');
            if (!box) return;
            const p1Entry = this.roster.find((r) => r.role === 'p1') || null;
            const p2Entry = this.roster.find((r) => r.role === 'p2') || null;
            const specs = this.roster.filter((r) => r.role === 'spec');
            const isHost = this.role === 'host';
            const miniStyle = 'padding:1px 6px;font-size:10px;line-height:1.25;';

            // Wiersz P1: spójna kolejność przycisków: [🤖 Bot / Wyrzuć] po lewej, [Ustąp / Usiądź] zawsze po prawej!
            let p1Tip = 'Slot P1 (Arcymag Korwin) — wolny';
            let p1Label = `<span style="color:#4ade80;font-weight:700;white-space:nowrap;" data-dev-tip="${esc(p1Tip)}">Slot wolny</span>`;
            let p1Btns = '';
            if (p1Entry) {
                const isMe = p1Entry.id === this.myPeerId;
                const isPureBot = p1Entry.id === '__online_bot_p1__';
                const hasBot = Boolean(p1Entry.botSub || isPureBot);
                p1Tip = isPureBot
                    ? 'Bot AI — Gracz P1 (Arcymag Korwin)'
                    : `${p1Entry.nick}${isMe ? ' (Ty)' : ''} — Gracz P1 (Arcymag Korwin)${hasBot ? ' • aktywne zastępstwo Bota' : ''}`;
                p1Label = isPureBot
                    ? `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-dev-tip="${esc(p1Tip)}">🤖 Bot</span>`
                    : `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-dev-tip="${esc(p1Tip)}">${esc(p1Entry.nick)}${isMe ? ' (Ty)' : ''}${hasBot ? ' + 🤖' : ''}</span>`;
                if (isMe && isHost) {
                    p1Btns = hasBot
                        ? `<button class="onl-btn danger" id="onlKickBotP1Btn" style="${miniStyle}" title="Wyrzuć Bota i przejmij sterowanie P1">Wyrzuć</button><button class="onl-btn" id="onlStepDownP1Btn" style="${miniStyle}" title="Ustąp miejsca P1 (zostaniesz Widzem, Bot gra dalej)">Ustąp</button>`
                        : `<button class="onl-btn" id="onlSeatBotP1Btn" style="${miniStyle}" title="Posadź Bota w zastępstwie na P1 (nadal jesteś graczem P1)">🤖 Bot</button><button class="onl-btn" id="onlStepDownP1Btn" style="${miniStyle}" title="Ustąp miejsca P1 i oglądaj jako Widz">Ustąp</button>`;
                } else if (isPureBot && isHost) {
                    p1Btns = `<button class="onl-btn danger" id="onlKickBotP1Btn" style="${miniStyle}" title="Wyrzuć Bota ze slotu P1">Wyrzuć</button><button class="onl-btn gold" id="onlClaimP1Btn" style="${miniStyle}" title="Usiądź na slocie P1 jako gracz (Bot gra dalej, póki go nie wyrzucisz)">Usiądź</button>`;
                }
            } else if (isHost) {
                p1Btns = `<button class="onl-btn" id="onlSeatBotP1Btn" style="${miniStyle}" title="Posadź Bota na slocie P1">🤖 Bot</button><button class="onl-btn gold" id="onlClaimP1Btn" style="${miniStyle}" title="Usiądź na slocie P1">Usiądź</button>`;
            }

            // Wiersz P2: spójna kolejność przycisków: [🤖 Bot / Wyrzuć] po lewej, [⌨️ 1 kl. / Ustąp / Usiądź] po prawej!
            const localP2Tip = "Drugi gracz na mojej klawiaturze (P1: WASD + L ; ' • P2: Strzałki + Num1–3)";
            let p2Tip = 'Slot P2 (Nieuczesana / Korwin II) — wolny';
            let p2Label = `<span style="color:#4ade80;font-weight:700;white-space:nowrap;" data-dev-tip="${esc(p2Tip)}">Slot wolny</span>`;
            let p2Btns = '';
            if (p2Entry) {
                const isMe = p2Entry.id === this.myPeerId;
                const isPureBot = p2Entry.id === '__online_bot_p2__' || p2Entry.id === '__online_bot__';
                const isLocalP2 = p2Entry.id === '__online_local_p2__';
                const hasBot = Boolean(p2Entry.botSub || isPureBot);
                p2Tip = isPureBot
                    ? 'Bot AI — Gracz P2'
                    : (isLocalP2
                        ? "Drugi gracz na mojej klawiaturze (P1: WASD + L ; ' • P2: Strzałki + Num1–3)"
                        : `${p2Entry.nick}${isMe ? ' (Ty)' : ''}${hasBot ? ' • aktywne zastępstwo Bota' : ''} — Gracz P2`);
                p2Label = isPureBot
                    ? `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-dev-tip="${esc(p2Tip)}">🤖 Bot</span>`
                    : (isLocalP2
                        ? `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f9a8d4;" data-dev-tip="${esc(p2Tip)}">⌨️ z klaw. P1</span>`
                        : `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" data-dev-tip="${esc(p2Tip)}">${esc(p2Entry.nick)}${isMe ? ' (Ty)' : ''}${hasBot ? ' + 🤖' : ''}</span>`);
                if (isMe) {
                    p2Btns = hasBot
                        ? `<button class="onl-btn danger" id="onlKickBotP2Btn" style="${miniStyle}" title="Wyrzuć Bota i przejmij sterowanie P2">Wyrzuć</button><button class="onl-btn" id="onlStepDownP2Btn" style="${miniStyle}" title="Ustąp miejsca P2 (zostaniesz Widzem, Bot gra dalej)">Ustąp</button>`
                        : `<button class="onl-btn" id="onlSeatBotP2Btn" style="${miniStyle}" title="Posadź Bota w zastępstwie na P2 (nadal jesteś graczem P2)">🤖 Bot</button><button class="onl-btn" id="onlStepDownP2Btn" style="${miniStyle}" title="Ustąp miejsca P2 i oglądaj jako Widz">Ustąp</button>`;
                } else if (isLocalP2) {
                    if (isHost) p2Btns += `<button class="onl-btn danger" id="onlKickLocalP2Btn" style="${miniStyle}" title="Zwolnij slot P2 (powrót do 1 gracza na klawiaturze)">Wyrzuć</button>`;
                } else if (isPureBot) {
                    if (isHost) p2Btns += `<button class="onl-btn danger" id="onlKickBotP2Btn" style="${miniStyle}" title="Wyrzuć Bota ze slotu P2">Wyrzuć</button><button class="onl-btn" id="onlSeatLocalP2Btn" style="${miniStyle}" title="${esc(localP2Tip)}">⌨️ moja klaw.</button>`;
                    if (this.role === 'spec') p2Btns += `<button class="onl-btn gold" id="onlClaimP2InlineBtn" style="${miniStyle}" title="Usiądź na slocie P2 jako gracz (Bot gra dalej, póki go nie wyrzucisz)">Usiądź</button>`;
                } else if (isHost && this.p2AfkKickUnlocked && p2Entry.id === this.p2GuestId) {
                    p2Btns += `<button class="onl-btn danger" id="onlKickAfkP2Btn" style="${miniStyle}" title="Gracz P2 jest nieaktywny od ${this.AFK_LIMIT_SEC}s — przenieś go na Widza i zwolnij slot P2">Wyrzuć</button>`;
                }
            } else {
                if (isHost) p2Btns += `<button class="onl-btn" id="onlSeatBotP2Btn" style="${miniStyle}" title="Posadź Bota na slocie P2">🤖 Bot</button><button class="onl-btn" id="onlSeatLocalP2Btn" style="${miniStyle}" title="${esc(localP2Tip)}">⌨️ moja klaw.</button>`;
                if (this.role === 'spec') p2Btns += `<button class="onl-btn gold" id="onlClaimP2InlineBtn" style="${miniStyle}" title="Usiądź na slocie P2">Usiądź</button>`;
            }

            const renderSpec = (r) => {
                const sTip = `${r.nick}${r.id === this.myPeerId ? ' (Ty)' : ''} — Widz / Wyborca (ogląda pojedynek i pisze na czacie)`;
                return `
                    <div class="onl-roster-item" data-dev-tip="${esc(sTip)}">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r.nick)}${r.id === this.myPeerId ? ' (Ty)' : ''}</span>
                        <span style="font-weight:800;font-size:10px;color:#fde047;flex-shrink:0;">🗳️ Widz</span>
                    </div>
                `;
            };

            const p1IsNieu = Boolean(this.swappedSlots && (!currentMode || currentMode.id !== '2p_korwins'));
            box.innerHTML = `
                <div class="onl-roster-title" style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                    <span>Obecni (${this.roster.length}) • Widzowie: ${specs.length}</span>
                    <button class="onl-btn" id="onlChangeNickBtn" style="padding:1px 6px;font-size:10px;" title="Zmień swój nick">✏️ Nick</button>
                </div>
                <div class="onl-roster-item" style="gap:4px;">
                    <span style="font-weight:800;font-size:10px;color:${p1IsNieu ? '#f472b6' : '#38bdf8'};flex-shrink:0;" data-dev-tip="Slot Gracza 1 (${p1IsNieu ? 'Nieuczesana' : 'Arcymag Korwin'})">${p1IsNieu ? '⚡' : '🎩'} P1</span>
                    <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;" data-dev-tip="${esc(p1Tip)}">${p1Label}</div>
                    <div style="display:flex;gap:3px;flex-shrink:0;">${p1Btns}</div>
                </div>
                <div class="onl-roster-item" style="gap:4px;">
                    <span style="font-weight:800;font-size:10px;color:${p1IsNieu ? '#38bdf8' : '#f472b6'};flex-shrink:0;" data-dev-tip="Slot Gracza 2 (${p1IsNieu ? 'Arcymag Korwin' : 'Nieuczesana lub Korwin II'})">${p1IsNieu ? '🎩' : '⚡'} P2</span>
                    <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;" data-dev-tip="${esc(p2Tip)}">${p2Label}</div>
                    <div style="display:flex;gap:3px;flex-shrink:0;">${p2Btns}</div>
                </div>
                ${specs.map(renderSpec).join('')}
            `;
            const bind = (id, fn) => { const el = box.querySelector('#' + id); if (el) el.addEventListener('click', fn); };
            bind('onlStepDownP1Btn', () => this.stepDownHostP1());
            bind('onlClaimP1Btn', () => this.reclaimHostP1());
            bind('onlSeatBotP1Btn', () => this.toggleBotInP1());
            bind('onlKickBotP1Btn', () => this.toggleBotInP1());
            bind('onlSeatBotP2Btn', () => this.toggleBotInP2());
            bind('onlKickBotP2Btn', () => this.toggleBotInP2());
            bind('onlSeatLocalP2Btn', () => this.toggleLocalP2());
            bind('onlKickLocalP2Btn', () => this.toggleLocalP2());
            bind('onlKickAfkP2Btn', () => this.kickAfkP2());
            bind('onlStepDownP2Btn', () => this._sendToHost('ctrl', { t: 'leave_seat' }));
            bind('onlClaimP2InlineBtn', () => this._sendToHost('ctrl', { t: 'claim_p2' }));
            this.syncMenuLock();
        },

        _appendSystemMsg(text) {
            this._appendChatMsg({ sys: true, text });
        },

        _appendChatMsg(entry) {
            const log = document.getElementById('onlChatLog');
            if (!log) return;
            const div = document.createElement('div');
            if (entry.sys) {
                div.className = 'onl-msg sys';
                div.textContent = entry.text;
            } else {
                const icon = entry.role === 'p1' ? '🎩' : (entry.role === 'p2' ? '⚡' : '🗳️');
                div.className = 'onl-msg';
                div.innerHTML = `<span class="onl-msg-role ${esc(entry.role || 'spec')}">${icon} ${esc(entry.nick)}:</span> ${esc(entry.text)}`;
            }
            log.appendChild(div);
            while (log.children.length > 80) log.removeChild(log.firstChild);
            log.scrollTop = log.scrollHeight;
        }
    };

    window.OnlineP2P = OnlineP2P;
    // Montuj pasek Online i Czat od razu przed zniknięciem ekranu ładowania (#bootSplash) -> ZERO opóźnienia i ZERO layout shift przy ?room=...
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => OnlineP2P.mountEarlyIfRoom(), { once: true });
    } else {
        OnlineP2P.mountEarlyIfRoom();
    }
    if (document.readyState === 'complete') {
        OnlineP2P.init();
    } else {
        window.addEventListener('load', () => OnlineP2P.init(), { once: true });
    }
})();
