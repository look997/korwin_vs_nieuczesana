// =========================================================================
// TRYB DEVELOPERSKI — POJEDYNEK CZARODZIEJÓW 2D: KORWIN vs NIEUCZESANA
// Zero zmian w mechanikach gry: działa wyłącznie jako warstwa inspekcji,
// wywoływania stanów/kombinacji/sekwencji i opcjonalnego zamrażania timerów.
// =========================================================================
(function () {
    'use strict';

    // ---------------------------------------------------------------------
    // POMOCNIKI DOSTĘPU DO POSTACI I ARENY
    // ---------------------------------------------------------------------
    function ensurePlaying(preferModeIdx) {
        if (gameState !== 'playing' || !p1 || !p2) {
            const idx = typeof preferModeIdx === 'number' ? preferModeIdx : selectedMenuIndex;
            startModeByIndex(idx);
        }
    }

    function getFightersFor(targetMode, preferredChar) {
        ensurePlaying();
        if (targetMode === 'both') return [p1, p2];
        let w = targetMode === 'p2' ? p2 : p1;
        // Inteligentne dopasowanie: jeśli kliknięto stan Korwina a cel to Nieuczesana, przekieruj na Korwina
        if (preferredChar === 'korwin' && !w.isKorwin) {
            if (p1.isKorwin) w = p1;
            else if (p2.isKorwin) w = p2;
        } else if (preferredChar === 'nieu' && w.isKorwin) {
            if (!p2.isKorwin) w = p2;
            else if (!p1.isKorwin) w = p1;
        }
        return [w];
    }

    function getFoeOf(w) {
        return w === p1 ? p2 : p1;
    }

    function resetWizardStates(w) {
        w.vx = 0;
        w.vy = 0;
        w.y = GROUND_Y;
        w.onGround = true;
        w.hitFlash = 0;
        w.invulnTimer = 0;
        w.castAnim = 0;
        w.stunTimer = 0;
        w.tumbleTimer = 0;
        w.ajsemHits = 0;
        w.charging = false;
        w.chargeTime = 0;
        w.mashWindow = 0;
        w.atk1HeldTime = 0;
        w.atk1WasHeld = false;
        w.atk2WasHeld = false;
        w.proszePanaTriggeredOnHold = false;
        w.proszepanaCd = 0;
        w.proszepanaActiveTimer = 0;
        w.fajajajCd = 0;
        w.fajajajAnim = 0;
        w.fajajajStaff = null;
        w.fajajajQueued = 0;
        w.fajajajReleaseTimer = 0;
        w.shieldEnergy = w.shieldMaxEnergy;
        w.shieldActive = false;
        w.shieldDepleted = false;
        w.shieldRechargeTimer = 0;
        w.onLadder = null;
        w.ladderCooldown = 0;
        w.ladderFreeHop = false;
        w.castTimer = 0;
        w.patchedCast = false;
        w.isWalkingInCast = false;
        w.caneVaultAnim = 0;
        w.airCaneWindup = 0;
        w.droppedStaff = null;
        w.castBrokenDownTimer = 0;
        w.castPatchAnim = 0;
        w.castWarnCd = 0;
        w.crouching = false;
        w.dashCd = 0;
        w.dashTimer = 0;
        w.burstQueued = 0;
        w.burstGapTimer = 0;
        w.burstReleaseTimer = 0;
        w.burstFiringRemaining = 0;
        w.emotionHits = 0;
        w.fotoTriggeredOnHold = false;
        w.fotoCd = 0;
        w.confusedTimer = 0;
        w.confusedCastCd = 0;
        ladders = ladders.filter((l) => l.owner !== w);
        if (photoEvent && (photoEvent.korwin === w || photoEvent.nieu === w)) {
            photoEvent = null;
        }
    }

    function ensureKorwinAndNieu() {
        ensurePlaying();
        let korwin = p1.isKorwin ? p1 : (p2.isKorwin ? p2 : null);
        let nieu = !p2.isKorwin ? p2 : (!p1.isKorwin ? p1 : null);
        if (!korwin || !nieu) {
            startModeByIndex(0); // 2P: Korwin vs Nieuczesana
            korwin = p1;
            nieu = p2;
        }
        return { korwin, nieu };
    }

    function placeOnLadder(w) {
        w.castTimer = 0;
        w.castBrokenDownTimer = 0;
        w.tumbleTimer = 0;
        w.y = GROUND_Y - 145;
        w.onGround = false;
        w.conjureLadderInAir(false);
    }

    // ---------------------------------------------------------------------
    // KATALOG WSZYSTKICH STANÓW POSTACI
    // ---------------------------------------------------------------------
    const STATE_CATALOG = [
        // --- KORWIN: DRABINA I GIPS ---
        {
            id: 'k_on_ladder',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🪜 Na drabinie',
            desc: 'Wyczarowuje aluminiową drabinę i ustawia Korwina na jej szczycie',
            apply(w) {
                if (!w.isKorwin) return;
                placeOnLadder(w);
            }
        },
        {
            id: 'k_ladder_abandoned',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🪜 Opuszczona drabina',
            desc: 'Stawia opuszczoną drabinę obok Korwina (do zebrania przejściem)',
            apply(w) {
                if (!w.isKorwin) return;
                ladders = ladders.filter((l) => l.owner !== w);
                const lx = Math.max(90, Math.min(WORLD_W - 90, w.x + w.facing * 85));
                ladders.push({
                    owner: w,
                    x: lx,
                    topY: GROUND_Y - 145,
                    height: 145,
                    state: 'standing',
                    abandoned: true,
                    wobbleAmp: 0,
                    wobblePhase: 0,
                    fallAngle: 0,
                    fallDir: 1,
                    breakTimer: 0,
                    splitOffset: 0,
                    magicAlpha: 0.9
                });
                w.onLadder = null;
                w.y = GROUND_Y;
                w.onGround = true;
            }
        },
        {
            id: 'k_ladder_wobble',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🪜 Drabina chwiejąca (1 spell)',
            desc: 'Stawia Korwina na drabinie (jeśli nie stoi) i chwieje nią jak po 1 spellu',
            apply(w) {
                if (!w.isKorwin) return;
                if (!w.onLadder) placeOnLadder(w);
                wobbleLadder(w.onLadder);
            }
        },
        {
            id: 'k_ladder_broken',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🪜 Złamana bez wywrotki (2 spele)',
            desc: 'Łamie drabinę na pół bez wywrotki i bez gipsu',
            apply(w) {
                if (!w.isKorwin) return;
                if (!w.onLadder) placeOnLadder(w);
                toppleLadder(w.onLadder, -w.facing, false, 'broken', getFoeOf(w));
            }
        },
        {
            id: 'k_ladder_fall_cast',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '💥 Wywrotka z drabiny → Gips',
            desc: 'Przewraca drabinę z Korwinem (koziołek + -35 HP + gips 8.5s)',
            apply(w) {
                if (!w.isKorwin) return;
                if (!w.onLadder) placeOnLadder(w);
                toppleLadder(w.onLadder, -w.facing, true, 'broken', getFoeOf(w));
            }
        },
        {
            id: 'k_cast_fresh',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦴 Stopa w gipsie (świeży)',
            desc: 'Nakłada świeży gips (8.5s), bez wywrotki',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = 8.5;
                w.patchedCast = false;
                w.castBrokenDownTimer = 0;
                w.onLadder = null;
                addFloatingText(w.x, w.y - 100, '🦴 STOPA W GIPSIE (8.5s)', '#f87171', 13);
            }
        },
        {
            id: 'k_cast_walk',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦯 Chodzenie w gipsie',
            desc: 'Gips + stan podpierania się laską w ruchu (blokuje zaklęcia)',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 8.5);
                w.y = GROUND_Y;
                w.onGround = true;
                w.onLadder = null;
                w.vx = w.facing * 180;
                w.isWalkingInCast = true;
                addFloatingText(w.x, w.y - 100, '🦯 PODPIERA SIĘ LASKĄ', '#fca5a5', 12);
            }
        },
        {
            id: 'k_cast_vault',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦯 Wybicie o laskę (skok)',
            desc: 'Skok w gipsie z animacją wybicia o laskę',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 8.5);
                w.y = GROUND_Y;
                w.onGround = false;
                w.onLadder = null;
                w.vy = -685;
                w.caneVaultAnim = 0.36;
                sound.playCaneVault();
                jumpRings.push({ x: w.x + w.facing * 18, y: GROUND_Y, r: 14, life: 0.28, maxLife: 0.28 });
                addFloatingText(w.x, w.y - 98, '🦯 WYBICIE O LASKĘ!', '#7dd3fc', 12);
            }
        },
        {
            id: 'k_cast_air',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦴 W locie w gipsie',
            desc: 'Korwin w powietrzu z nogą w gipsie (gotowy na powietrzne FAJAJAJJ)',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 8.5);
                w.onLadder = null;
                w.onGround = false;
                w.y = GROUND_Y - 150;
                w.vy = -120;
            }
        },
        {
            id: 'k_air_fajajaj_windup',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '⚡ Zamach laską w locie',
            desc: 'Animacja machania laską w jednej ręce przed niestabilnym FAJAJAJJ!!',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 8.5);
                w.onLadder = null;
                w.onGround = false;
                w.y = GROUND_Y - 155;
                w.vy = -80;
                w.droppedStaff = null;
                w.airCaneWindup = 0.25;
                w.say('FA-JA-JAJJ?! OOO LASKA!!', 1.1);
                sound.playFajajaj();
            }
        },
        {
            id: 'k_air_fajajaj_fire',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '⚡ Niestabilne FAJAJAJJ + laska',
            desc: 'Wystrzeliwuje niestabilne FAJAJAJJ?! i upuszcza laskę w locie',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 8.5);
                w.onLadder = null;
                w.onGround = false;
                w.y = GROUND_Y - 165;
                w.vy = -60;
                w.fireUnstableAirFajajaj();
            }
        },
        {
            id: 'k_dropped_staff_air',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦯 Upuszczona laska (w locie)',
            desc: 'Laska spada obok Korwina w powietrzu — wciśnij S/↓ aby chwycić',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 8.5);
                w.onLadder = null;
                w.onGround = false;
                w.y = GROUND_Y - 165;
                w.vy = -90;
                w.droppedStaff = {
                    x: w.x + w.facing * 32,
                    y: w.y - 55,
                    vx: w.facing * 45,
                    vy: -120,
                    rot: -0.3 * w.facing,
                    vrot: w.facing * 12,
                    caught: false,
                    onGround: false
                };
            }
        },
        {
            id: 'k_dropped_staff_ground',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦯 Upuszczona laska (na ziemi)',
            desc: 'Laska leży na ziemi, Korwin bez laski',
            apply(w) {
                if (!w.isKorwin) return;
                w.droppedStaff = {
                    x: Math.max(50, Math.min(WORLD_W - 50, w.x + w.facing * 55)),
                    y: GROUND_Y - 6,
                    vx: 0,
                    vy: 0,
                    rot: -0.14 * w.facing,
                    vrot: 0,
                    caught: false,
                    onGround: true
                };
            }
        },
        {
            id: 'k_cast_broken',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '💥 Rozbity gips (leżenie)',
            desc: 'Stan leżenia po rozbiciu gipsu — klikaj L/Num1 aby skleić',
            apply(w) {
                if (!w.isKorwin) return;
                w.castTimer = Math.max(w.castTimer, 6.0);
                w.castBrokenDownTimer = w.castBrokenMaxTimer;
                w.y = GROUND_Y;
                w.vy = 0;
                w.onGround = true;
                w.onLadder = null;
                w.say('O NIE!! GIPS SIĘ ROZBIŁ!!', 1.85);
                sound.playCastShatter();
                spawnParticles(w.x + w.facing * 10, GROUND_Y - 10, '#f8fafc', 20, 200, 180);
            }
        },
        {
            id: 'k_cast_patched',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🩹 Połatany gips',
            desc: 'Gips po sklejeniu (z pęknięciami, szarą taśmą i plastrem)',
            apply(w) {
                if (!w.isKorwin) return;
                w.castBrokenDownTimer = 0;
                w.droppedStaff = null;
                w.patchedCast = true;
                w.castTimer = 5.2;
                w.y = GROUND_Y;
                w.onGround = true;
                w.say('Posklejany! Na połatany gips!', 1.35);
                addFloatingText(w.x, w.y - 98, '🩹 POŁATANY GIPS!', '#fde047', 14);
            }
        },

        // --- KORWIN: ZAKLĘCIA I TARCZA ---
        {
            id: 'k_ajsem_ready',
            group: 'korwin_magic',
            char: 'korwin',
            label: '⚡ AJSEM 3/3 (odblokowane)',
            desc: 'Nabija 3/3 trafień dla AJSEM → TIBITI → OOOOO!! na klawiszu ;',
            apply(w) {
                if (!w.isKorwin) return;
                w.ajsemHits = 3;
                sound.playHeal();
                addFloatingText(w.x, w.y - 106, '⚡ AJSEM TIBITI OOOOO GOTOWE (3/3)!', '#fde047', 14);
            }
        },
        {
            id: 'k_charge_ajsem',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🔵 Ładowanie AJSEM (0)',
            desc: 'Ustawia 3/3 i ładowanie na etap 0 (AJSEM!)',
            apply(w) {
                if (!w.isKorwin) return;
                w.ajsemHits = 3;
                w.shieldActive = false;
                w.charging = true;
                w.chargeTime = 0.35;
                w.mashWindow = 1.2;
            }
        },
        {
            id: 'k_charge_tibiti',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🟣 Ładowanie TIBITI (1)',
            desc: 'Ustawia 3/3 i ładowanie na etap 1 (TIBITI!!)',
            apply(w) {
                if (!w.isKorwin) return;
                w.ajsemHits = 3;
                w.shieldActive = false;
                w.charging = true;
                w.chargeTime = 0.95;
                w.mashWindow = 1.2;
            }
        },
        {
            id: 'k_charge_ooooo',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🟡 Ładowanie OOOOO!! (2)',
            desc: 'Ustawia 3/3 i pełne ładowanie na etap 2 (OOOOO!!)',
            apply(w) {
                if (!w.isKorwin) return;
                w.ajsemHits = 3;
                w.shieldActive = false;
                w.charging = true;
                w.chargeTime = 1.55;
                w.mashWindow = 1.2;
            }
        },
        {
            id: 'k_fire_charged',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🔥 Wystrzel AJSEM/OOOOO',
            desc: 'Wypuszcza aktualnie naładowane zaklęcie (jeśli 0 → OOOOO!!)',
            apply(w) {
                if (!w.isKorwin) return;
                w.ajsemHits = 3;
                if (!w.charging || w.chargeTime <= 0) {
                    w.charging = true;
                    w.chargeTime = 1.55;
                }
                w.fireKorwinCharged();
            }
        },
        {
            id: 'k_fajajaj_1',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🟠 FAJ! (stopień 1 — L ×1)',
            desc: 'Lekkie falujące FAJ! (28 dmg, clash 3, CD 0.45s)',
            apply(w) {
                if (!w.isKorwin) return;
                w.fajajajCd = 0;
                w.fireFajajaj(1);
            }
        },
        {
            id: 'k_fajajaj_2',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🟠 FAJAJ!! (stopień 2 — L ×2)',
            desc: 'Średnie falujące FAJAJ!! (50 dmg, clash 6, CD 0.85s)',
            apply(w) {
                if (!w.isKorwin) return;
                w.fajajajCd = 0;
                w.fireFajajaj(2);
            }
        },
        {
            id: 'k_fajajaj',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🟠 FAJAJAJJ!! (stopień 3 — L ×3)',
            desc: 'Pełne falujące FAJAJAJJ!! (74 dmg, clash 10, CD 1.35s)',
            apply(w) {
                if (!w.isKorwin) return;
                w.fajajajCd = 0;
                w.fireFajajaj(3);
            }
        },
        {
            id: 'k_prosze_pana',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🎩 PROSZĘ PANA / PANI!',
            desc: 'Rzuca gotowe Proszę Pana/Pani (≤265px rozbraja, >265px nie doleci)',
            apply(w) {
                if (!w.isKorwin) return;
                w.proszepanaCd = 0;
                w.castProszePana(getFoeOf(w));
            }
        },
        {
            id: 'k_prosze_pana_depleted',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🗣️ Proszę Pana (wyczerpane — niewyraźnie)',
            desc: 'Puszcza Proszę Pana na cooldownie — pełna animacja fali i baniek, ale mówi niewyraźnie i nie działa',
            apply(w) {
                if (!w.isKorwin) return;
                w.proszepanaCd = Math.max(w.proszepanaCd, 8.0);
                w.castProszePana(getFoeOf(w));
            }
        },
        {
            id: 'k_prosze_pana_window',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🎩 Okno kontry „Proszę Pana”',
            desc: 'Ustawia proszepanaActiveTimer = 1.9s (Nieuczesana może skontrować Foto)',
            apply(w) {
                if (!w.isKorwin) return;
                w.proszepanaActiveTimer = 1.9;
                w.say(w.getGenderFlipPhrase(getFoeOf(w)), 1.5);
            }
        },
        {
            id: 'k_shield_on',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🛡️ Tarcza Logiki (100%)',
            desc: 'Aktywuje tarczę na 100% z losowym argumentem logicznym',
            apply(w) {
                if (!w.isKorwin) return;
                w.shieldEnergy = w.shieldMaxEnergy;
                w.shieldDepleted = false;
                w.shieldActive = true;
                w.shieldArgText = KORWIN_LOGICAL_ARGUMENTS[Math.floor(Math.random() * KORWIN_LOGICAL_ARGUMENTS.length)];
                w.shieldArgTimer = 0.85;
                w.say('LOGIKA I ARGUMENTY CHROŃCIE!', 1.2);
            }
        },
        {
            id: 'k_shield_low',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🛡️ Tarcza (1/4 energii)',
            desc: 'Ustawia energię tarczy na 25% (1 z 4 etapów)',
            apply(w) {
                if (!w.isKorwin) return;
                w.shieldEnergy = w.shieldStageEnergy;
                w.shieldDepleted = false;
                w.shieldActive = true;
            }
        },
        {
            id: 'k_shield_depleted',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🛡️ Tarcza wyczerpana (0/4)',
            desc: 'Zeruje tarczę i uruchamia skokową odbudowę w 4 etapach',
            apply(w) {
                if (!w.isKorwin) return;
                w.shieldEnergy = 0;
                w.shieldActive = false;
                w.shieldDepleted = true;
                w.shieldRechargeTimer = 0;
                addFloatingText(w.x, w.y - 104, '🛡️ TARCZA WYCZERPANA!', '#fb7185', 13);
            }
        },

        // --- NIEUCZESANA ---
        {
            id: 'n_crouch',
            group: 'nieu',
            char: 'nieu',
            label: '⬇️ Pochylenie (Crouch)',
            desc: 'Pochylenie Nieuczesanej (unik wysokiego AJSEM)',
            apply(w) {
                if (w.isKorwin) return;
                w.y = GROUND_Y;
                w.onGround = true;
                w.crouching = true;
            }
        },
        {
            id: 'n_dash',
            group: 'nieu',
            char: 'nieu',
            label: '💨 Szybki Unik (Dash)',
            desc: 'Szybki odskok w tył z chwilową nietykalnością',
            apply(w) {
                if (w.isKorwin) return;
                w.dashCd = 1.25;
                w.dashTimer = 0.22;
                w.invulnTimer = 0.16;
                w.crouching = false;
                w.vx = -w.facing * 660;
                if (w.onGround) w.vy = -165;
                w.onGround = false;
                sound.playDash();
                spawnParticles(w.x, w.y - 36, '#f472b6', 12, 160, 120);
            }
        },
        {
            id: 'n_fast_jump',
            group: 'nieu',
            char: 'nieu',
            label: '⚡ Szybki Skok (Super-skok)',
            desc: 'Wyraźnie wyższy skok w górę (↑+Num3)',
            apply(w) {
                if (w.isKorwin) return;
                w.y = GROUND_Y;
                w.vy = -850;
                w.onGround = false;
                w.crouching = false;
                w.dashTimer = 0.22;
                w.invulnTimer = 0.16;
                sound.playFastJump();
                jumpRings.push({ x: w.x, y: GROUND_Y, r: 16, life: 0.28, maxLife: 0.28 });
                addFloatingText(w.x, w.y - 96, '⚡ SZYBKI SKOK!', '#f472b6', 12);
            }
        },
        {
            id: 'n_burst_1',
            group: 'nieu',
            char: 'nieu',
            label: '✨ Porcja 1 spell (_)',
            desc: 'Wypuszcza pojedynczy spell (połowa odstępu 0.36s, chwieje drabiną)',
            apply(w) {
                if (w.isKorwin) return;
                w.burstCounter++;
                w.fireNieuSingleSpell(0, 1, w.burstCounter, false);
            }
        },
        {
            id: 'n_burst_2',
            group: 'nieu',
            char: 'nieu',
            label: '✨ Porcja 2 spele (_ -)',
            desc: 'Wypuszcza porcję 2 speli (łamie drabinę bez wywrotki)',
            apply(w) {
                if (w.isKorwin) return;
                w.burstCounter++;
                w.burstFiringTotal = 2;
                w.burstFiringRemaining = 2;
                w.burstFiringIndex = 0;
                w.burstFiringSubTimer = 0;
            }
        },
        {
            id: 'n_burst_3',
            group: 'nieu',
            char: 'nieu',
            label: '✨ Porcja 3 spele (_ - ^)',
            desc: 'Wypuszcza pełną porcję 3 speli (przewraca drabinę → gips)',
            apply(w) {
                if (w.isKorwin) return;
                w.burstCounter++;
                w.burstFiringTotal = 3;
                w.burstFiringRemaining = 3;
                w.burstFiringIndex = 0;
                w.burstFiringSubTimer = 0;
            }
        },
        {
            id: 'n_emotion_ready',
            group: 'nieu',
            char: 'nieu',
            label: '💜 Wyrzut Emocji 3/3 (gotowy)',
            desc: 'Nabija 3/3 trafień i włącza fioletową aurę gotowości',
            apply(w) {
                if (w.isKorwin) return;
                w.emotionHits = 3;
                sound.playHeal();
                addFloatingText(w.x, w.y - 106, '⚡ WYRZUT EMOCJI GOTOWY (3/3)!', '#d8b4fe', 14);
            }
        },
        {
            id: 'n_emotion_fire',
            group: 'nieu',
            char: 'nieu',
            label: '⚡ Odpal Wyrzut Emocji!!',
            desc: 'Wypuszcza wachlarz 5 emocjonalnych pocisków',
            apply(w) {
                if (w.isKorwin) return;
                w.emotionHits = 3;
                w.fireWyrzutEmocji();
            }
        },

        // --- WSPÓLNE / INTERAKCJE / FOTO ---
        {
            id: 's_confused',
            group: 'shared',
            char: 'any',
            label: '❓ Dezorientacja (yyy...?)',
            desc: 'Nakłada dezorientację po Proszę Pana/Pani (1.9s)',
            apply(w) {
                w.confusedTimer = 1.9;
                w.burstQueued = 0;
                w.burstFiringRemaining = 0;
                w.charging = false;
                w.chargeTime = 0;
                w.say(w.gender === 'female' ? 'yyy... proszę pana?!' : 'yyy... proszę pani?!', 1.5);
                spawnBubbles(w.x, w.y - 50, 8);
            }
        },
        {
            id: 's_stun',
            group: 'shared',
            char: 'any',
            label: '👑 Oszołomienie (Stun — koronki)',
            desc: 'Nakłada oszołomienie z krążącymi małymi koronkami (2.35s)',
            apply(w) {
                w.stunTimer = 2.35;
                w.charging = false;
                w.shieldActive = false;
                addFloatingText(w.x, w.y - 104, '💫 OSZOŁOMIONY!', '#f472b6', 14);
            }
        },
        {
            id: 's_tumble',
            group: 'shared',
            char: 'any',
            label: '🌀 Koziołek (Tumble)',
            desc: 'Rzuca postacią w koziołku (0.72s)',
            apply(w) {
                w.tumbleTimer = 0.72;
                w.onLadder = null;
                w.vx = -w.facing * 220;
                w.vy = -210;
                w.onGround = false;
            }
        },
        {
            id: 's_photo_request',
            group: 'shared',
            char: 'any',
            label: '📸 Foto: faza REQUEST',
            desc: 'Rozpoczyna prośbę o zdjęcie (okno kontry Korwina skokiem)',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                korwin.x = mid - 55;
                nieu.x = mid + 55;
                korwin.y = GROUND_Y;
                nieu.y = GROUND_Y;
                nieu.fotoCd = 0;
                startPhotoRequest(nieu, korwin, false);
            }
        },
        {
            id: 's_photo_counter',
            group: 'shared',
            char: 'any',
            label: '📸 Kontra Foto (na Proszę Pana)',
            desc: 'Wywołuje prośbę o zdjęcie jako kontrę na Proszę Pana!',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                korwin.proszepanaActiveTimer = 1.9;
                nieu.fotoCd = 0;
                startPhotoRequest(nieu, korwin, true);
            }
        },
        {
            id: 's_photo_pose',
            group: 'shared',
            char: 'any',
            label: '📸 Foto: faza POSE (Polaroid)',
            desc: 'Przechodzi od razu do pozowania (serduszko, flesz, Polaroid, okno bredni)',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                korwin.x = mid - 28;
                nieu.x = mid + 28;
                korwin.y = GROUND_Y;
                nieu.y = GROUND_Y;
                nieu.fotoCd = 0;
                startPhotoRequest(nieu, korwin, false);
                photoEvent.phase = 'pose';
                photoEvent.timer = 1.05;
                cameraFlash = 0.85;
                sound.playCameraShutter();
                polaroidBanner = { timer: 2.8, text: '📸 Korwin & Nieuczesana' };
            }
        },
        {
            id: 's_photo_brednia',
            group: 'shared',
            char: 'any',
            label: '💬 Foto → Lewacka Brednia',
            desc: 'Wykonuje atak lewacką brednią (-55 HP + 2.35s stun)',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                photoEvent = null;
                const brednia = NIEU_BREDNIE[Math.floor(Math.random() * NIEU_BREDNIE.length)];
                nieu.say(brednia, 2.0);
                korwin.say('CO?! BZDURA!! ARGH!!', 1.7);
                korwin.takeDamage(55, (korwin.x < nieu.x ? -1 : 1) * 210, true);
                korwin.stunTimer = 2.35;
                if (nieu.emotionHits < 3) nieu.emotionHits = Math.min(3, nieu.emotionHits + 1);
                addFloatingText(korwin.x, korwin.y - 108, '💫 OSZOŁOMIONY BREDNIĄ!', '#f472b6', 15);
            }
        },
        {
            id: 's_photo_nice',
            group: 'shared',
            char: 'any',
            label: '❤️ Foto → Miłe Foto (Heal)',
            desc: 'Efekt miłego zdjęcia: +85 HP, zdejmuje gips, odzyskuje drabinę i 100% tarczy',
            apply() {
                const { korwin } = ensureKorwinAndNieu();
                photoEvent = null;
                korwin.hp = Math.min(MAX_HP, korwin.hp + 85);
                korwin.castTimer = 0;
                korwin.patchedCast = false;
                korwin.castBrokenDownTimer = 0;
                korwin.droppedStaff = null;
                korwin.airCaneWindup = 0;
                ladders = ladders.filter((l) => !(l.owner === korwin && l.state === 'standing'));
                korwin.shieldEnergy = korwin.shieldMaxEnergy;
                korwin.shieldDepleted = false;
                korwin.shieldRechargeTimer = 0;
                korwin.say('Dziękuję! Świetne zdjęcie! +85 HP!', 1.6);
                sound.playHeal();
                spawnParticles(korwin.x, korwin.y - 50, '#4ade80', 22, 180, 160);
                addFloatingText(korwin.x, korwin.y - 108, '❤️ +85 HP • 🪜 DRABINA • 🛡️ 100%!', '#4ade80', 14);
            }
        },
        {
            id: 's_photo_ladder_counter',
            group: 'shared',
            char: 'korwin',
            label: '🪜 Kontra na Foto („Nie ma dowodu...”)',
            desc: 'Katapultuje Korwina na drabinę z okrzykiem kontry na foto',
            apply(w) {
                if (!w.isKorwin) return;
                photoEvent = null;
                w.castTimer = 0;
                w.y = GROUND_Y - 145;
                w.conjureLadderInAir(true);
                w.say('NIE MA DOWODU, ŻE FEMINISTKI SĄ KOBIETAMI!!', 2.1);
                sound.playCounterYell();
                addFloatingText(w.x, w.y - 108, '🪜 KONTRA NA DRABINĘ!', '#fde047', 15);
                spawnParticles(w.x, w.y, '#fde047', 22, 200, 180);
            }
        },
        {
            id: 's_close_range',
            group: 'shared',
            char: 'any',
            label: '📏 Zbliż postacie (110px)',
            desc: 'Ustawia obie postacie na środku w zasięgu Foto (<= 130px)',
            apply() {
                ensurePlaying();
                const mid = WORLD_W * 0.5;
                p1.x = mid - 55;
                p2.x = mid + 55;
                p1.y = GROUND_Y;
                p2.y = GROUND_Y;
                p1.onGround = true;
                p2.onGround = true;
            }
        },
        {
            id: 's_mid_range',
            group: 'shared',
            char: 'any',
            label: '📏 Dystans Proszę Pana (220px)',
            desc: 'Ustawia obie postacie w zasięgu Proszę Pana (<= 265px)',
            apply() {
                ensurePlaying();
                const mid = WORLD_W * 0.5;
                p1.x = mid - 110;
                p2.x = mid + 110;
                p1.y = GROUND_Y;
                p2.y = GROUND_Y;
                p1.onGround = true;
                p2.onGround = true;
            }
        },
        {
            id: 's_clean',
            group: 'shared',
            char: 'any',
            label: '🧹 Czysty stan (Reset)',
            desc: 'Zeruje wszystkie statusy, timery, drabinę i laski dla wybranego celu',
            apply(w) {
                resetWizardStates(w);
            }
        }
    ];

    const STATE_MAP = Object.fromEntries(STATE_CATALOG.map((s) => [s.id, s]));

    // ---------------------------------------------------------------------
    // GOTOWE PRESETY KOMBINACJI STANÓW
    // ---------------------------------------------------------------------
    const COMBO_PRESETS = [
        {
            name: 'Gips + W locie + Upuszczona laska',
            ids: ['k_cast_fresh', 'k_dropped_staff_air']
        },
        {
            name: 'Gips + Chodzenie + Tarcza 100%',
            ids: ['k_cast_walk', 'k_shield_on']
        },
        {
            name: 'Na drabinie + Ładowanie OOOOO!!',
            ids: ['k_on_ladder', 'k_charge_ooooo']
        },
        {
            name: 'Połatany gips + Dezorientacja',
            ids: ['k_cast_patched', 's_confused']
        },
        {
            name: 'Proszę Pana (220px) + Emocje 3/3',
            ids: ['s_mid_range', 'k_prosze_pana_window', 'n_emotion_ready']
        },
        {
            name: 'Gips + Foto POSE (test leczenia)',
            ids: ['k_cast_fresh', 's_photo_pose']
        }
    ];

    // ---------------------------------------------------------------------
    // GOTOWE SEKWENCJE SCENARIUSZY
    // ---------------------------------------------------------------------
    const PRESET_SEQUENCES = [
        {
            id: 'seq_ladder_cast_full',
            name: '🪜 Pełny cykl drabiny, gipsu i laski',
            steps: [
                { stateId: 's_clean', delayMs: 0, target: 'both' },
                { stateId: 'k_on_ladder', delayMs: 250, target: 'p1' },
                { stateId: 'k_ladder_wobble', delayMs: 900, target: 'p1' },
                { stateId: 'k_ladder_fall_cast', delayMs: 1100, target: 'p1' },
                { stateId: 'k_cast_vault', delayMs: 1400, target: 'p1' },
                { stateId: 'k_air_fajajaj_fire', delayMs: 550, target: 'p1' },
                { stateId: 'k_cast_broken', delayMs: 1300, target: 'p1' },
                { stateId: 'k_cast_patched', delayMs: 1500, target: 'p1' }
            ]
        },
        {
            id: 'seq_prosze_foto_brednia',
            name: '📸 Proszę Pana → Kontra Foto → Brednia',
            steps: [
                { stateId: 's_clean', delayMs: 0, target: 'both' },
                { stateId: 's_mid_range', delayMs: 100, target: 'both' },
                { stateId: 'k_prosze_pana', delayMs: 300, target: 'p1' },
                { stateId: 's_photo_counter', delayMs: 900, target: 'p2' },
                { stateId: 's_photo_pose', delayMs: 900, target: 'p2' },
                { stateId: 's_photo_brednia', delayMs: 1100, target: 'p2' }
            ]
        },
        {
            id: 'seq_foto_counter_ladder',
            name: '🪜 Prośba o Foto → Kontra „Nie ma dowodu...”',
            steps: [
                { stateId: 's_clean', delayMs: 0, target: 'both' },
                { stateId: 's_photo_request', delayMs: 200, target: 'p2' },
                { stateId: 's_photo_ladder_counter', delayMs: 900, target: 'p1' }
            ]
        },
        {
            id: 'seq_foto_heal_cast',
            name: '❤️ Gips + Wyczerpana tarcza → Miłe Foto (Heal)',
            steps: [
                { stateId: 's_clean', delayMs: 0, target: 'both' },
                { stateId: 'k_cast_fresh', delayMs: 150, target: 'p1' },
                { stateId: 'k_shield_depleted', delayMs: 200, target: 'p1' },
                { stateId: 's_photo_pose', delayMs: 900, target: 'p2' },
                { stateId: 's_photo_nice', delayMs: 1200, target: 'p2' }
            ]
        },
        {
            id: 'seq_clash_ooooo_vs_burst',
            name: '⚡ Starcie: OOOOO!! vs Wyrzut Emocji',
            steps: [
                { stateId: 's_clean', delayMs: 0, target: 'both' },
                { stateId: 'k_charge_ooooo', delayMs: 150, target: 'p1' },
                { stateId: 'n_emotion_ready', delayMs: 150, target: 'p2' },
                { stateId: 'k_fire_charged', delayMs: 500, target: 'p1' },
                { stateId: 'n_emotion_fire', delayMs: 100, target: 'p2' }
            ]
        }
    ];

    // ---------------------------------------------------------------------
    // KATALOG WSZYSTKICH TEKSTÓW GRY
    // ---------------------------------------------------------------------
    function buildTextsCatalog() {
        return [
            {
                category: '⚖️ Argumenty logiczne Korwina (Tarcza)',
                char: 'korwin',
                items: KORWIN_LOGICAL_ARGUMENTS.map((t) => ({ text: t, meta: 'KORWIN_LOGICAL_ARGUMENTS (tarcza)' }))
            },
            {
                category: '⚡ Szybkie słowa Nieuczesanej (Porcje _-^)',
                char: 'nieu',
                items: NIEU_FAST_WORDS.map((t) => ({ text: t, meta: 'NIEU_FAST_WORDS (słowotok)' }))
            },
            {
                category: '💬 Lewackie brednie (Atak podczas Foto)',
                char: 'nieu',
                items: NIEU_BREDNIE.map((t) => ({ text: t, meta: 'NIEU_BREDNIE (pose + atak)' }))
            },
            {
                category: '🪄 Nazwy zaklęć i etykiety pocisków',
                char: 'any',
                items: [
                    { text: 'AJSEM!', meta: 'Korwin etap 0 (55 dmg, clash 6)' },
                    { text: 'TIBITI!!', meta: 'Korwin etap 1 (135 dmg, clash 14)' },
                    { text: 'OOOOO!!', meta: 'Korwin etap 2 (240 dmg, clash 35)' },
                    { text: 'FAJAJAJJ!!', meta: 'Korwin falujące (68 dmg, clash 8)' },
                    { text: 'FAJAJAJJ?! ⚡', meta: 'Korwin niestabilne w gipsie (76 dmg, clash 9)' },
                    { text: 'yyy...?', meta: 'Zdezorientowany pocisk (Korwin 18 / Nieu 8)' },
                    { text: 'NIEEEE!! / BOŻE!! / SERIO?! / EMOCJE!! / AAAAA!!', meta: 'Wyrzut Emocji (5 pocisków × 24 dmg)' }
                ]
            },
            {
                category: '🎩 Kwestie mówione Korwina (say)',
                char: 'korwin',
                items: [
                    { text: 'Zaczynajmy debatę!', meta: 'Start meczu (P1)' },
                    { text: 'To jest absolutna bzdura!', meta: 'Start meczu (Korwin II)' },
                    { text: 'PROSZĘ PANA!!', meta: 'Przeciwko kobiecie' },
                    { text: 'PROSZĘ PANI!!', meta: 'Przeciwko mężczyźnie (Korwin vs Korwin)' },
                    { text: 'LOGIKA I ARGUMENTY CHROŃCIE!', meta: 'Aktywacja tarczy' },
                    { text: 'AŁA!! NOGA W GIPSIE!!', meta: 'Wywrotka z drabiny' },
                    { text: 'Uff, zeskoczyłem!', meta: 'Złamana drabina (2 spele)' },
                    { text: 'FA-JA-JAJJ?! OOO LASKA!!', meta: 'Powietrzne FAJAJAJJ w gipsie' },
                    { text: 'Złapałem laskę!', meta: 'Chwycenie laski w locie (S/↓)' },
                    { text: 'O NIE!! GIPS SIĘ ROZBIŁ!!', meta: 'Lądowanie w gipsie bez laski' },
                    { text: 'Posklejany! Na połatany gips!', meta: 'Wstanie z połatanym gipsem' },
                    { text: 'yyy... jak to proszę pani?!', meta: 'Zdezorientowany Korwin (strzał)' },
                    { text: 'yyy... proszę pani?!', meta: 'Trafiony Proszę Pani!' },
                    { text: 'Ooh, z przyjemnością! ❤️', meta: 'Reakcja na prośbę o foto' },
                    { text: 'NIE MA DOWODU, ŻE FEMINISTKI SĄ KOBIETAMI!!', meta: 'Kontra na foto (skok na drabinę)' },
                    { text: 'CO?! BZDURA!! ARGH!!', meta: 'Trafiony lewacką brednią' },
                    { text: 'Dziękuję! Świetne zdjęcie! +85 HP!', meta: 'Miłe foto (bez bredni)' }
                ]
            },
            {
                category: '🎧 Kwestie mówione Nieuczesanej (say)',
                char: 'nieu',
                items: [
                    { text: 'Okej, lecimy z tym! ⚡', meta: 'Start meczu' },
                    { text: 'WYRZUT EMOCJI!! ⚡', meta: 'Odpalenie Wyrzutu Emocji' },
                    { text: 'yyy... proszę pana?!', meta: 'Trafiona Proszę Pana!' },
                    { text: 'Panie Januszu, wspólne foto? 🥺📸', meta: 'Prośba o foto (z bliska)' },
                    { text: 'A najpierw wspólne zdjęcie? 🥺📸', meta: 'Kontra foto na Proszę Pana!' },
                    { text: 'Ups, popchnęłam drabinę! 😜', meta: 'Wbiegnięcie w drabinę Korwina' }
                ]
            },
            {
                category: '✨ Napisy unoszące się i komunikaty (Floating Text)',
                char: 'any',
                items: [
                    { text: '🪜 ALUMINIOWA DRABINA!', meta: 'Wyczarowanie drabiny' },
                    { text: '🪜 CHWIEJE SIĘ!', meta: '1 spell w drabinę' },
                    { text: '🪜 DRABINA ZŁAMANA (BEZ WYWROTKI!)', meta: '2 spele w drabinę' },
                    { text: '🦴 STOPA W GIPSIE (8.5s)!', meta: '3 spele / popchnięcie drabiny' },
                    { text: '✅ GIPS ZDJĘTY! DRABINA GOTOWA', meta: 'Koniec czasu gipsu' },
                    { text: '🪜 ZEBRANO DRABINĘ!', meta: 'Przejście obok opuszczonej drabiny' },
                    { text: '🦯 WYBICIE O LASKĘ!', meta: 'Skok w gipsie' },
                    { text: '🦯 PODPIERA SIĘ LASKĄ — STAŃ!', meta: 'Próba czaru podczas chodzenia w gipsie' },
                    { text: '🦴 W LOCIE W GIPSIE TYLKO ; FAJAJAJJ!', meta: 'Próba AJSEM w locie w gipsie' },
                    { text: '🦯 CHWYCONA LASKA!', meta: 'Złapanie laski w locie' },
                    { text: '💥 GIPS ROZBITY! KLIKAJ L — SKLEJ!', meta: 'Lądowanie bez laski w gipsie' },
                    { text: '✨ SKLEJANIE GIPSU!', meta: 'Przyspieszanie wstawania' },
                    { text: '🩹 WSTAŁ! POŁATANY GIPS!', meta: 'Wstanie po sklejeniu' },
                    { text: '🛡️ TARCZA WYCZERPANA!', meta: 'Energia tarczy = 0' },
                    { text: '🫧 ROZBROJENIE! (PROSZĘ PANA!!)', meta: 'Trafienie falą Proszę Pana' },
                    { text: '💨 OTARCIE (45%)!', meta: 'Wysokie AJSEM o stojącą Nieuczesaną' },
                    { text: '⚡ SZYBKI SKOK!', meta: 'Super-skok Nieuczesanej' },
                    { text: '⚡ WYRZUT EMOCJI GOTOWY (3/3)!', meta: 'Po 3 trafieniach w Korwina' },
                    { text: '📸 KONTRA PROŚBĄ O FOTO!', meta: 'Foto jako kontra na Proszę Pana' },
                    { text: '🪜 KONTRA NA DRABINĘ!', meta: 'Skok Korwina na prośbę o foto' },
                    { text: '💫 OSZOŁOMIONY BREDNIĄ!', meta: 'Atak podczas pozowania' },
                    { text: '❤️ +85 HP • 🪜 DRABINA • 🛡️ 100%!', meta: 'Miłe foto bez bredni' }
                ]
            },
            {
                category: '🏆 Ekran zwycięstwa i tryby menu',
                char: 'any',
                items: [
                    { text: '„AJSEM TIBITI OOOOO!! Logika i aluminiowa drabina zwyciężyły!”', meta: 'Wygrana Korwina (P1)' },
                    { text: '„PROSZĘ PANI!! Zniszczyłem argumenty rywala!”', meta: 'Wygrana Korwina II (P2)' },
                    { text: '„Nienoalejakto wygrałam!! Dzięki za wspólne foto i emocje! ⚡📸”', meta: 'Wygrana Nieuczesanej' },
                    ...MENU_MODES.map((m, i) => ({ text: `${i + 1}. ${m.label}`, meta: `MENU_MODES[${i}] (${m.id})` }))
                ]
            }
        ];
    }

    // ---------------------------------------------------------------------
    // ANALIZATOR DOSTĘPNYCH AKCJI PRZY DANYM STANIE POSTACI
    // (1:1 z warunkami w updateKorwin / updateNieu / Wizard.update!)
    // ---------------------------------------------------------------------
    function evaluateActions(w, foe) {
        if (!w) return [];
        const rows = [];
        const add = (action, key, status, note) => rows.push({ action, key, status, note });

        // Globalne blokady nadrzędne z Wizard.update()
        if (w.tumbleTimer > 0) {
            add('Wszystkie akcje', '—', 'blk', `tumbleTimer = ${w.tumbleTimer.toFixed(2)}s (koziołek z drabiny)`);
            return rows;
        }
        if (w.castBrokenDownTimer > 0) {
            add('Ruch / Skok / Tarcza / Zaklęcia', '—', 'blk', `Leży z rozbitym gipsem (${w.castBrokenDownTimer.toFixed(2)}s)`);
            add('Sklejanie gipsu (przyspieszenie)', `${w.getKeyLabel('atk1')} / ${w.getKeyLabel('atk2')}`, 'mod', '-0.52s per kliknięcie → wstaje w połatanym gipsie');
            return rows;
        }
        if (w.stunTimer > 0) {
            add('Wszystkie akcje', '—', 'blk', `stunTimer = ${w.stunTimer.toFixed(2)}s (oszołomienie po bredni)`);
            return rows;
        }
        if (photoEvent) {
            if (photoEvent.phase === 'request') {
                if (photoEvent.korwin === w) {
                    if (w.castTimer <= 0) {
                        add('Kontra na Drabinę („Nie ma dowodu...”)', w.getKeyLabel('jump'), 'mod', `Okno kontry: ${photoEvent.timer.toFixed(2)}s`);
                    } else {
                        add('Kontra na Drabinę', w.getKeyLabel('jump'), 'blk', 'Zablokowana przez gips (castTimer > 0)');
                    }
                    add('Pozostałe akcje', '—', 'blk', 'Zamrożenie podczas photoEvent (faza request)');
                } else {
                    add('Czekanie na fazę POSE', '—', 'blk', `Faza request (${photoEvent.timer.toFixed(2)}s)`);
                }
            } else {
                if (photoEvent.nieu === w) {
                    add('Atak Lewacką Brednią (-55 HP + stun)', w.getKeyLabel('atk1'), 'mod', `Okno ataku: ${photoEvent.timer.toFixed(2)}s (brak kliku = Miłe Foto!)`);
                } else {
                    add('Pozowanie do Polaroida ❤️', '—', 'blk', `Faza pose (${photoEvent.timer.toFixed(2)}s)`);
                }
            }
            return rows;
        }

        if (w.isKorwin) {
            const inCast = w.castTimer > 0;
            const walkingInCast = inCast && w.onGround && !w.onLadder && (w.isWalkingInCast || Math.abs(w.vx) > 35);
            const airborneInCast = inCast && !w.onGround && !w.onLadder;
            const hasStandingLadder = ladders.some((l) => l.state === 'standing' && l.owner === w);

            // Ruch
            if (w.onLadder) {
                add('Zejście z drabiny w bok', 'A / D (← / →)', 'mod', 'Zeskakuje w bok, zostawiając opuszczoną drabinę');
            } else if (w.shieldActive) {
                add('Ruch poziomy', 'A / D', 'mod', `Prędkość ×0.45 (${Math.round((inCast ? 205 : 295) * 0.45)} px/s) przez tarczę`);
            } else if (inCast) {
                add('Chodzenie (o lasce)', 'A / D', 'mod', 'Wolniejsze (205 px/s) — w marszu blokuje zaklęcia!');
            } else {
                add('Ruch poziomy', 'A / D', 'ok', 'Normalna prędkość (295 px/s)');
            }

            // Skok
            if (w.onLadder) {
                add('Wybicie z drabiny', w.getKeyLabel('jump'), 'mod', 'Mocny skok (vy=-760), zostawia drabinę');
            } else if (!w.onGround) {
                add('Skok', w.getKeyLabel('jump'), 'blk', 'Postać w powietrzu');
            } else if (inCast) {
                add('Wybicie o laskę', w.getKeyLabel('jump'), 'mod', 'vy=-685, przerywa ładowanie AJSEM i FAJAJAJJ');
            } else {
                add('Skok', w.getKeyLabel('jump'), 'ok', 'Normalny skok (vy=-670)');
            }

            // Drabina / Łapanie laski
            if (!w.onGround && !w.onLadder && w.droppedStaff && !w.droppedStaff.caught) {
                add('Chwycenie laski w locie', w.getKeyLabel('down'), 'mod', 'Ratuje przed rozbiciem gipsu przy lądowaniu!');
            } else if (w.onLadder) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', 'Już stoi na drabinie (S nie zdejmuje z drabiny)');
            } else if (w.onGround) {
                add('Wyczarowanie drabiny', `${w.getKeyLabel('jump')}+${w.getKeyLabel('down')}`, 'blk', 'Wymaga bycia w locie (y < GROUND_Y - 35)');
            } else if (inCast) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', 'Zablokowane: stopa w gipsie (castTimer > 0)');
            } else if (hasStandingLadder) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', 'Najpierw zbierz stojącą drabinę');
            } else if (w.ladderCooldown > 0) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', `Cooldown drabiny (${w.ladderCooldown.toFixed(2)}s)`);
            } else {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'ok', 'Stawia aluminiową drabinę pod Korwinem');
            }

            // FAJAJAJJ!! (L / Num1 — 3 stopnie siły)
            if (w.shieldActive) {
                add('FAJAJAJJ!! (1–3 stopnie)', `${w.getKeyLabel('atk1')} (klikaj)`, 'blk', 'Tarcza aktywna');
            } else if (walkingInCast) {
                add('FAJAJAJJ!!', w.getKeyLabel('atk1'), 'blk', 'Podpiera się laską w marszu — stań!');
            } else if (airborneInCast) {
                if (w.droppedStaff) {
                    add('Powietrzne FAJAJAJJ?!', w.getKeyLabel('atk1'), 'blk', 'Laska już wypadła z ręki');
                } else if (w.fajajajCd > 0) {
                    add('Powietrzne FAJAJAJJ?!', w.getKeyLabel('atk1'), 'blk', `Cooldown: ${w.fajajajCd.toFixed(2)}s`);
                } else {
                    add('Powietrzne FAJAJAJJ?! ⚡', w.getKeyLabel('atk1'), 'mod', 'Niestabilne (76 dmg) + UPUSZCZA LASKĘ!');
                }
            } else if (w.confusedTimer > 0) {
                add('Atak 1 (zdezorientowany)', w.getKeyLabel('atk1'), 'mod', 'Strzela wolnym „yyy...?” (18 dmg, CD 0.62s)');
            } else if (w.fajajajCd > 0) {
                add('FAJAJAJJ!! (1–3 stopnie)', w.getKeyLabel('atk1'), 'blk', `Cooldown: ${w.fajajajCd.toFixed(2)}s`);
            } else {
                add('FAJAJAJJ!! (1–3 stopnie)', `${w.getKeyLabel('atk1')} (1–3×)`, 'ok', `FAJ! (28) / FAJAJ!! (50) / FAJAJAJJ!! (74)`);
            }

            // PROSZĘ PANA / PANI (L trzymaj — PUSZCZANE ZAWSZE, na CD niewyraźnie!)
            const phrase = w.getGenderFlipPhrase(foe);
            const dist = foe ? Math.round(Math.hypot(foe.x - w.x, (foe.y - 45) - (w.y - 50))) : 999;
            if (w.proszepanaCd > 0) {
                add(phrase, `${w.getKeyLabel('atk1')} (trzymaj)`, 'mod', `Wyczerpane (CD ${w.proszepanaCd.toFixed(1)}s): pełna animacja, ale niewyraźne — nie działa!`);
            } else if (dist <= PROSZE_PANA_RANGE) {
                add(phrase, `${w.getKeyLabel('atk1')} (trzymaj)`, 'ok', `W zasięgu! (${dist}px ≤ ${PROSZE_PANA_RANGE}px)`);
            } else {
                add(phrase, `${w.getKeyLabel('atk1')} (trzymaj)`, 'mod', `Puszczane zawsze, ale za daleko (${dist}px > ${PROSZE_PANA_RANGE}px — nie doleci)`);
            }

            // AJSEM -> TIBITI -> OOOOO!! (; / Num2 — odblokowane po 3 trafieniach!)
            if (w.shieldActive) {
                add('AJSEM → TIBITI → OOOOO!!', w.getKeyLabel('atk2'), 'blk', 'Tarcza aktywna');
            } else if (walkingInCast || airborneInCast) {
                add('AJSEM → TIBITI → OOOOO!!', w.getKeyLabel('atk2'), 'blk', walkingInCast ? 'Podpiera się laską w marszu' : 'Niedostępne w locie w gipsie');
            } else if (w.confusedTimer > 0) {
                add('Atak 2 (zdezorientowany)', w.getKeyLabel('atk2'), 'mod', 'Strzela wolnym „yyy...?”');
            } else if (w.ajsemHits < 3 && !w.charging) {
                add('AJSEM! (małe) / TIBITI-OOOOO', `${w.getKeyLabel('atk2')} (klikaj)`, 'mod', `Małe AJSEM! dostępne; TIBITI/OOOOO po 3 trafieniach (${w.ajsemHits}/3)`);
            } else if (w.fajajajAnim > 0 || w.airCaneWindup > 0) {
                add('AJSEM → TIBITI → OOOOO!!', w.getKeyLabel('atk2'), 'blk', 'Trwa animacja FAJAJAJJ');
            } else {
                add('AJSEM → TIBITI → OOOOO!!', `${w.getKeyLabel('atk2')} (klikaj)`, 'ok', w.charging ? `Ładuje: ${Math.round((w.chargeTime / w.maxCharge) * 100)}%` : 'PEŁNA MOC GOTOWA (3/3)!');
            }

            // Tarcza Logiki
            if (w.charging || w.fajajajAnim > 0 || w.airCaneWindup > 0) {
                add('Tarcza Logiki', w.getKeyLabel('def'), 'blk', 'Trwa ładowanie lub animacja FAJAJAJJ');
            } else if (w.shieldDepleted || w.shieldEnergy <= 0.04) {
                add('Tarcza Logiki', w.getKeyLabel('def'), 'blk', `Wyczerpana — ładowanie etapu (${w.shieldRechargeTimer.toFixed(1)}/${w.shieldStageDuration}s)`);
            } else {
                const pct = Math.round((w.shieldEnergy / w.shieldMaxEnergy) * 100);
                add('Tarcza Logiki', w.getKeyLabel('def'), 'ok', `${w.shieldActive ? 'AKTYWNA' : 'Gotowa'} (${pct}%)`);
            }
        } else {
            // NIEUCZESANA
            add('Ruch poziomy', '← / →', w.crouching ? 'mod' : 'ok', w.crouching ? 'Pochylona: 120 px/s' : 'Normalny: 325 px/s');
            add('Pochylenie (Crouch)', w.getKeyLabel('down'), w.onGround && w.dashTimer <= 0 ? 'ok' : 'blk', w.onGround ? 'Obniża hitbox do 44px (unik wysokiego AJSEM)' : 'Tylko na ziemi');
            add('Zwykły skok', w.getKeyLabel('jump'), w.onGround ? 'ok' : 'blk', w.onGround ? 'vy=-670' : 'W powietrzu');

            if (w.dashCd > 0) {
                add('Unik / Szybki Skok', w.getKeyLabel('def'), 'blk', `Cooldown: ${w.dashCd.toFixed(2)}s`);
            } else {
                add('Unik / Szybki Skok', `${w.getKeyLabel('def')} / ${w.getKeyLabel('jump')}+${w.getKeyLabel('def')}`, 'ok', 'Gotowy (invuln 0.16s, super-skok vy=-850)');
            }

            if (w.confusedTimer > 0) {
                add('Słowotok _-^ (zdezorientowana)', w.getKeyLabel('atk1'), 'mod', 'Strzela wolnym „yyy...?” (8 dmg, CD 0.62s)');
            } else {
                add('Słowotok w porcjach _-^', `${w.getKeyLabel('atk1')} (klikaj)`, 'ok', `Kolejka: ${w.burstQueued}/3, odstęp: ${w.burstGapTimer.toFixed(2)}s`);
            }

            if (w.confusedTimer > 0) {
                add('Wyrzut Emocji', w.getKeyLabel('atk2'), 'blk', 'Dezorientacja (confusedTimer > 0)');
            } else if (w.emotionHits < 3) {
                add('Wyrzut Emocji', w.getKeyLabel('atk2'), 'blk', `Wymaga 3 trafień (obecnie ${w.emotionHits}/3)`);
            } else {
                add('Wyrzut Emocji!!', w.getKeyLabel('atk2'), 'ok', 'GOTOWY (3/3) — 5 pocisków × 24 dmg');
            }

            // Prośba o Foto
            const dist = foe ? Math.round(Math.hypot(foe.x - w.x, (foe.y - 45) - (w.y - 45))) : 999;
            const canCounter = foe && foe.isKorwin && foe.proszepanaActiveTimer > 0 && dist <= PROSZE_PANA_RANGE + 15;
            const canClose = foe && foe.isKorwin && dist <= CLOSE_FOTO_RANGE && foe.castBrokenDownTimer <= 0 && foe.tumbleTimer <= 0;
            if (w.fotoCd > 0) {
                add('Prośba o Foto 📸', `${w.getKeyLabel('atk1')} (trzymaj 0.30s)`, 'blk', `Cooldown: ${w.fotoCd.toFixed(1)}s`);
            } else if (canCounter) {
                add('Kontra Foto na Proszę Pana! 📸', `${w.getKeyLabel('atk1')} (trzymaj)`, 'mod', `AKTYWNE OKNO KONTRY (${dist}px ≤ ${PROSZE_PANA_RANGE + 15}px)!`);
            } else if (canClose) {
                add('Prośba o Foto (z bliska) 📸', `${w.getKeyLabel('atk1')} (trzymaj)`, 'ok', `W zasięgu! (${dist}px ≤ ${CLOSE_FOTO_RANGE}px)`);
            } else {
                add('Prośba o Foto 📸', `${w.getKeyLabel('atk1')} (trzymaj)`, 'blk', `Za daleko (${dist}px > ${CLOSE_FOTO_RANGE}px) i brak aktywnego Proszę Pana`);
            }
        }

        return rows;
    }

    // ---------------------------------------------------------------------
    // GŁÓWNY OBIEKT DevMode
    // ---------------------------------------------------------------------
    const DEFAULT_COLLAPSED = {
        texts: true,
        mechanics: true,
        freeze_cfg: true,
        history: false,
        korwin_ladder: false,
        korwin_magic: false,
        nieu: false,
        shared: false,
        live_actions: false,
        live_inspector: false,
        sequences: false
    };

    const DevMode = {
        active: false,
        targetMode: 'p1',        // 'p1' | 'p2' | 'both'
        resetBeforeApply: false,
        actionsViewTarget: 'p1', // 'p1' | 'p2'

        // Widoczność paneli gry i zwijanie 3 skrzydeł + podpaneli (zapamiętywane!)
        hideHud: false,
        hideControls: false,
        dockCollapsed: { left: false, right: false, bottom: false },
        sectionCollapsed: { ...DEFAULT_COLLAPSED },

        // Hot Reload
        hotReloadEnabled: true,
        hotReloadStatus: 'off', // 'off' | 'sse' | 'poll' | 'file'
        _hrEventSource: null,
        _hrPollTimer: null,
        _hrLastHeaders: {},

        // Czas i przełączniki "bez limitu czasowego"
        simPaused: false,
        stepFrames: 0,
        timeScale: 1.0,
        freezeTimers: false,
        freezeFlags: {
            cast: true,
            castBroken: true,
            confused: true,
            stun: true,
            tumble: true,
            photo: true,
            shield: true,
            proszepanaActive: true,
            anims: false,
            ui: true
        },
        noCooldowns: false,
        godMode: false,
        freezeAI: false,
        showOverlay: false,

        // Kombinator i powtarzanie
        selectedStates: new Set(),
        lastAction: null,
        history: [],

        // Sekwencje
        customSequence: [
            { stateId: 'k_on_ladder', delayMs: 0, target: 'p1' },
            { stateId: 'k_ladder_wobble', delayMs: 900, target: 'p1' },
            { stateId: 'k_ladder_fall_cast', delayMs: 1100, target: 'p1' }
        ],
        seqRunner: {
            running: false,
            loop: false,
            steps: [],
            name: '',
            index: -1,
            nextAt: 0
        },

        // Globalna szukajka wszystkiego + filtr tekstów
        globalSearch: '',
        textSearch: '',
        textCategory: 'all',

        // Snapshot przed aktualizacją klatki
        _snap: null,
        _uiRefreshAcc: 0,

        // -----------------------------------------------------------------
        // PERSISTENCE (localStorage + cookie fallback)
        // -----------------------------------------------------------------
        _readStore(key, fallback = null) {
            try {
                const v = window.localStorage.getItem(key);
                if (v !== null) return v;
            } catch (e) {}
            const m = document.cookie.match(new RegExp('(?:^|; )' + key + '=([^;]*)'));
            return m ? decodeURIComponent(m[1]) : fallback;
        },

        _writeStore(key, val) {
            try {
                window.localStorage.setItem(key, String(val));
            } catch (e) {}
            try {
                document.cookie = `${key}=${encodeURIComponent(String(val))}; path=/; max-age=31536000; SameSite=Lax`;
            } catch (e) {}
        },

        _readJsonStore(key, fallback) {
            const raw = this._readStore(key, null);
            if (!raw) return fallback;
            try {
                return { ...fallback, ...JSON.parse(raw) };
            } catch (e) {
                return fallback;
            }
        },

        _saveCollapsedState() {
            this._writeStore('kvn_dev_docks', JSON.stringify(this.dockCollapsed));
            this._writeStore('kvn_dev_sections', JSON.stringify(this.sectionCollapsed));
        },

        hasUrlDevParam() {
            const params = new URLSearchParams(window.location.search);
            if (!params.has('dev')) return false;
            const val = (params.get('dev') || '').toLowerCase();
            return val !== '0' && val !== 'false';
        },

        // -----------------------------------------------------------------
        // INICJALIZACJA I OTWIERANIE / ZAMYKANIE
        // -----------------------------------------------------------------
        init() {
            const urlHasDev = this.hasUrlDevParam();
            const storedActive = this._readStore('kvn_dev_active', '0') === '1';
            this.hideHud = this._readStore('kvn_dev_hide_hud', '0') === '1';
            this.hideControls = this._readStore('kvn_dev_hide_controls', '0') === '1';
            this.hotReloadEnabled = this._readStore('kvn_dev_hot_reload', '1') !== '0';
            this.dockCollapsed = this._readJsonStore('kvn_dev_docks', { left: false, right: false, bottom: false });
            this.sectionCollapsed = this._readJsonStore('kvn_dev_sections', { ...DEFAULT_COLLAPSED });

            if (urlHasDev) {
                document.body.classList.add('dev-param-enabled');
                const devBtn = document.getElementById('devModeBtn');
                if (devBtn) {
                    devBtn.addEventListener('click', () => this.toggle());
                }
            }

            if (storedActive) {
                this.open();
                this._restoreHotReloadSnapshot();
            }
        },

        _ensureDOM() {
            if (!document.getElementById('devLeft')) {
                this.buildDOM();
            }
        },

        _applyLayoutClasses() {
            document.body.classList.toggle('dev-hide-hud', this.active && this.hideHud);
            document.body.classList.toggle('dev-hide-controls', this.active && this.hideControls);
            document.body.classList.toggle('dev-left-collapsed', this.active && this.dockCollapsed.left);
            document.body.classList.toggle('dev-right-collapsed', this.active && this.dockCollapsed.right);
            document.body.classList.toggle('dev-bottom-collapsed', this.active && this.dockCollapsed.bottom);
            requestAnimationFrame(() => { if (typeof resizeCanvas === 'function') resizeCanvas(); });
        },

        toggle() {
            if (!this.active && !this.hasUrlDevParam() && this._readStore('kvn_dev_active', '0') !== '1') return;
            if (this.active) this.close();
            else this.open();
        },

        open() {
            this._ensureDOM();
            this.active = true;
            this._writeStore('kvn_dev_active', '1');
            document.body.classList.add('dev-mode-open');
            const btn = document.getElementById('devModeBtn');
            if (btn) btn.classList.add('dev-active');
            this._applyLayoutClasses();
            this.renderAll();
            this.syncHotReload();
        },

        close() {
            this.active = false;
            this._writeStore('kvn_dev_active', '0');
            this.stopSequence();
            this.stopHotReload();
            document.body.classList.remove(
                'dev-mode-open',
                'dev-hide-hud',
                'dev-hide-controls',
                'dev-left-collapsed',
                'dev-right-collapsed',
                'dev-bottom-collapsed'
            );
            const btn = document.getElementById('devModeBtn');
            if (btn) btn.classList.remove('dev-active');
            requestAnimationFrame(() => { if (typeof resizeCanvas === 'function') resizeCanvas(); });
        },

        toggleDock(side) {
            this.dockCollapsed[side] = !this.dockCollapsed[side];
            this._saveCollapsedState();
            this._applyLayoutClasses();
            this._updateToolbarButtons();
        },

        toggleSection(secId) {
            this.sectionCollapsed[secId] = !this.sectionCollapsed[secId];
            this._saveCollapsedState();
            const el = document.querySelector(`.dev-section[data-sec="${secId}"]`);
            if (el) {
                const collapsed = Boolean(this.sectionCollapsed[secId]);
                el.classList.toggle('collapsed', collapsed);
                const chev = el.querySelector('.dev-chevron');
                if (chev) chev.textContent = collapsed ? '▸' : '▾';
            }
        },

        handleKeydown(e) {
            if (!this.active) return false;
            if (e.code === 'F4' && !e.repeat) {
                e.preventDefault();
                this.repeatLast();
                return true;
            }
            return false;
        },

        // -----------------------------------------------------------------
        // HOT RELOAD (SSE z dev-server.mjs + fallback HEAD polling + CSS hot-swap)
        // -----------------------------------------------------------------
        syncHotReload() {
            this.stopHotReload();
            if (!this.active || !this.hotReloadEnabled) {
                this.hotReloadStatus = 'off';
                this._updateHotReloadBadge();
                return;
            }
            if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
                this.hotReloadStatus = 'file';
                this._updateHotReloadBadge();
                return;
            }

            // Próba SSE (/__dev_events z dev-server.mjs)
            if (typeof window.EventSource === 'function') {
                let connected = false;
                const es = new EventSource('/__dev_events');
                this._hrEventSource = es;

                es.onmessage = (ev) => {
                    try {
                        const msg = JSON.parse(ev.data);
                        if (msg.type === 'connected') {
                            connected = true;
                            this.hotReloadStatus = 'sse';
                            this._updateHotReloadBadge();
                        } else if (msg.type === 'css') {
                            this._hotSwapCSS(msg.file);
                        } else if (msg.type === 'reload') {
                            this._triggerHotReload();
                        }
                    } catch (e) {}
                };

                es.onerror = () => {
                    if (!connected) {
                        es.close();
                        this._hrEventSource = null;
                        this._startHeadPolling();
                    }
                };
            } else {
                this._startHeadPolling();
            }
        },

        _startHeadPolling() {
            if (!this.active || !this.hotReloadEnabled) return;
            this.hotReloadStatus = 'poll';
            this._updateHotReloadBadge();

            const files = ['index.html', 'dev-mode.js', 'dev-mode.css'];
            this._hrLastHeaders = {};

            const checkOnce = async () => {
                if (!this.active || !this.hotReloadEnabled) return;
                for (const f of files) {
                    try {
                        const res = await fetch(`${f}?_hr=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
                        if (!res.ok) continue;
                        const sig = `${res.headers.get('last-modified') || ''}|${res.headers.get('etag') || ''}|${res.headers.get('content-length') || ''}`;
                        if (this._hrLastHeaders[f] && this._hrLastHeaders[f] !== sig) {
                            this._hrLastHeaders[f] = sig;
                            if (f.endsWith('.css')) this._hotSwapCSS(f);
                            else this._triggerHotReload();
                            return;
                        }
                        this._hrLastHeaders[f] = sig;
                    } catch (e) {}
                }
            };

            checkOnce();
            this._hrPollTimer = setInterval(checkOnce, 1000);
        },

        stopHotReload() {
            if (this._hrEventSource) {
                this._hrEventSource.close();
                this._hrEventSource = null;
            }
            if (this._hrPollTimer) {
                clearInterval(this._hrPollTimer);
                this._hrPollTimer = null;
            }
        },

        _hotSwapCSS(file) {
            const links = document.querySelectorAll('link[rel="stylesheet"]');
            links.forEach((lnk) => {
                const href = lnk.getAttribute('href') || '';
                if (!file || href.split('?')[0].endsWith(file)) {
                    const base = href.split('?')[0];
                    lnk.setAttribute('href', `${base}?v=${Date.now()}`);
                }
            });
            if (p1 && gameState === 'playing') {
                addFloatingText(WORLD_W * 0.5, 48, `🔥 CSS Hot-Swap (${file || 'css'})`, '#4ade80', 13);
            }
        },

        _triggerHotReload() {
            try {
                const snap = {
                    wasPlaying: gameState === 'playing',
                    modeIndex: selectedMenuIndex,
                    freezeTimers: this.freezeTimers,
                    noCooldowns: this.noCooldowns,
                    godMode: this.godMode,
                    freezeAI: this.freezeAI,
                    showOverlay: this.showOverlay,
                    timeScale: this.timeScale,
                    targetMode: this.targetMode,
                    actionsViewTarget: this.actionsViewTarget
                };
                window.sessionStorage.setItem('kvn_dev_hr_snap', JSON.stringify(snap));
            } catch (e) {}
            window.location.reload();
        },

        _restoreHotReloadSnapshot() {
            try {
                const raw = window.sessionStorage.getItem('kvn_dev_hr_snap');
                if (!raw) return;
                window.sessionStorage.removeItem('kvn_dev_hr_snap');
                const snap = JSON.parse(raw);
                this.freezeTimers = Boolean(snap.freezeTimers);
                this.noCooldowns = Boolean(snap.noCooldowns);
                this.godMode = Boolean(snap.godMode);
                this.freezeAI = Boolean(snap.freezeAI);
                this.showOverlay = Boolean(snap.showOverlay);
                this.timeScale = Number(snap.timeScale) || 1.0;
                this.targetMode = snap.targetMode || 'p1';
                this.actionsViewTarget = snap.actionsViewTarget || 'p1';
                if (snap.wasPlaying) {
                    setTimeout(() => {
                        startModeByIndex(typeof snap.modeIndex === 'number' ? snap.modeIndex : 0);
                        addFloatingText(WORLD_W * 0.5, 52, '🔥 Hot Reload — stan dev przywrócony!', '#4ade80', 14);
                        this._updateToolbarButtons();
                    }, 30);
                } else {
                    this._updateToolbarButtons();
                }
            } catch (e) {}
        },

        _updateHotReloadBadge() {
            const btn = document.getElementById('devHotReloadBtn');
            if (!btn) return;
            const st = this.hotReloadStatus;
            const dotCls = st === 'sse' ? 'sse' : (st === 'poll' ? 'poll' : 'off');
            const txt = st === 'sse'
                ? 'Hot Reload (SSE)'
                : (st === 'poll' ? 'Hot Reload (HTTP)' : (st === 'file' ? 'Hot Reload (file://)' : 'Hot Reload: OFF'));
            btn.innerHTML = `<span class="dev-hr-dot ${dotCls}"></span> ${txt}`;
            btn.classList.toggle('active', this.hotReloadEnabled && (st === 'sse' || st === 'poll'));
            btn.title = st === 'file'
                ? 'Na file:// Hot Reload nie działa — uruchom: node dev-server.mjs'
                : 'Automatyczne odświeżanie przy zmianie plików (CSS na żywo, HTML/JS z zachowaniem stanu dev)';
        },

        // -----------------------------------------------------------------
        // HOOKI SILNIKA GRY
        // -----------------------------------------------------------------
        transformDt(dt) {
            if (this.simPaused) {
                if (this.stepFrames > 0) {
                    this.stepFrames--;
                    return 1 / 60;
                }
                return 0;
            }
            return dt * this.timeScale;
        },

        shouldFreezeAI() {
            return this.active && this.freezeAI;
        },

        _snapshotWizard(w) {
            if (!w) return null;
            return {
                hp: w.hp,
                castTimer: w.castTimer,
                castBrokenDownTimer: w.castBrokenDownTimer,
                confusedTimer: w.confusedTimer,
                stunTimer: w.stunTimer,
                tumbleTimer: w.tumbleTimer,
                proszepanaActiveTimer: w.proszepanaActiveTimer,
                shieldEnergy: w.shieldEnergy,
                fajajajAnim: w.fajajajAnim,
                airCaneWindup: w.airCaneWindup,
                caneVaultAnim: w.caneVaultAnim,
                dashTimer: w.dashTimer,
                invulnTimer: w.invulnTimer,
                speechTimer: w.speechTimer,
                speech: w.speech
            };
        },

        beforeWorldUpdate() {
            this._snap = {
                p1: this._snapshotWizard(p1),
                p2: this._snapshotWizard(p2),
                photoTimer: photoEvent ? photoEvent.timer : 0,
                photoPhase: photoEvent ? photoEvent.phase : null,
                polaroidTimer: polaroidBanner ? polaroidBanner.timer : 0,
                polaroidText: polaroidBanner ? polaroidBanner.text : null
            };
        },

        _applyWizardOverrides(w, pre) {
            if (!w || !pre) return;
            if (this.godMode && w.hp < pre.hp) {
                w.hp = pre.hp;
            }
            if (this.noCooldowns) {
                w.proszepanaCd = 0;
                w.fajajajCd = 0;
                w.dashCd = 0;
                w.fotoCd = 0;
                w.ladderCooldown = 0;
                w.confusedCastCd = 0;
                w.castWarnCd = 0;
            }
            if (this.freezeTimers) {
                const f = this.freezeFlags;
                if (f.cast && pre.castTimer > 0 && w.castTimer < pre.castTimer) w.castTimer = pre.castTimer;
                if (f.castBroken && pre.castBrokenDownTimer > 0 && w.castBrokenDownTimer < pre.castBrokenDownTimer) w.castBrokenDownTimer = pre.castBrokenDownTimer;
                if (f.confused && pre.confusedTimer > 0 && w.confusedTimer < pre.confusedTimer) w.confusedTimer = pre.confusedTimer;
                if (f.stun && pre.stunTimer > 0 && w.stunTimer < pre.stunTimer) w.stunTimer = pre.stunTimer;
                if (f.tumble && pre.tumbleTimer > 0 && w.tumbleTimer < pre.tumbleTimer) w.tumbleTimer = pre.tumbleTimer;
                if (f.proszepanaActive && pre.proszepanaActiveTimer > 0 && w.proszepanaActiveTimer < pre.proszepanaActiveTimer) w.proszepanaActiveTimer = pre.proszepanaActiveTimer;
                if (f.shield) {
                    w.shieldEnergy = w.shieldMaxEnergy;
                    w.shieldDepleted = false;
                }
                if (f.anims) {
                    if (pre.fajajajAnim > 0 && w.fajajajAnim < pre.fajajajAnim) w.fajajajAnim = pre.fajajajAnim;
                    if (pre.airCaneWindup > 0 && w.airCaneWindup < pre.airCaneWindup) w.airCaneWindup = pre.airCaneWindup;
                    if (pre.caneVaultAnim > 0 && w.caneVaultAnim < pre.caneVaultAnim) w.caneVaultAnim = pre.caneVaultAnim;
                    if (pre.dashTimer > 0 && w.dashTimer < pre.dashTimer) w.dashTimer = pre.dashTimer;
                    if (pre.invulnTimer > 0 && w.invulnTimer < pre.invulnTimer) w.invulnTimer = pre.invulnTimer;
                }
                if (f.ui && pre.speech && pre.speechTimer > 0) {
                    w.speech = pre.speech;
                    w.speechTimer = Math.max(w.speechTimer, pre.speechTimer);
                }
            }
        },

        afterWorldUpdate() {
            if (!this._snap) return;
            this._applyWizardOverrides(p1, this._snap.p1);
            this._applyWizardOverrides(p2, this._snap.p2);

            if (this.freezeTimers) {
                if (this.freezeFlags.photo && photoEvent && this._snap.photoPhase === photoEvent.phase && photoEvent.timer < this._snap.photoTimer) {
                    photoEvent.timer = this._snap.photoTimer;
                }
                if (this.freezeFlags.ui && this._snap.polaroidText && !polaroidBanner) {
                    polaroidBanner = { timer: 2.8, text: this._snap.polaroidText };
                } else if (this.freezeFlags.ui && polaroidBanner && polaroidBanner.timer < this._snap.polaroidTimer) {
                    polaroidBanner.timer = this._snap.polaroidTimer;
                }
            }
        },

        onFrame() {
            if (this.seqRunner.running) {
                if (performance.now() >= this.seqRunner.nextAt) {
                    this._advanceSequenceStep();
                }
            }

            this._uiRefreshAcc++;
            if (this._uiRefreshAcc >= 7) {
                this._uiRefreshAcc = 0;
                this._updateLiveBar();
                if (!this.dockCollapsed.right) {
                    this._refreshLiveRight();
                }
            }
        },

        renderOverlay(ctx) {
            if (!this.showOverlay || !p1 || !p2) return;
            ctx.save();
            [p1, p2].forEach((w) => {
                const top = w.crouching ? w.y - 44 : w.y - 84;
                ctx.strokeStyle = w === p1 ? '#38bdf8' : '#f472b6';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([4, 3]);
                ctx.strokeRect(w.x - 24, top, 48, w.y - top);
                ctx.setLineDash([]);

                if (w.isKorwin) {
                    ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.arc(w.x, w.y - 50, PROSZE_PANA_RANGE, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.strokeStyle = 'rgba(244, 114, 182, 0.35)';
                    ctx.beginPath();
                    ctx.arc(w.x, w.y - 45, CLOSE_FOTO_RANGE, 0, Math.PI * 2);
                    ctx.stroke();
                }

                const tags = [];
                if (w.castTimer > 0) tags.push(`cast:${w.castTimer.toFixed(1)}s`);
                if (w.castBrokenDownTimer > 0) tags.push(`broken:${w.castBrokenDownTimer.toFixed(1)}s`);
                if (w.confusedTimer > 0) tags.push(`conf:${w.confusedTimer.toFixed(1)}s`);
                if (w.stunTimer > 0) tags.push(`stun:${w.stunTimer.toFixed(1)}s`);
                if (w.tumbleTimer > 0) tags.push(`tumb:${w.tumbleTimer.toFixed(1)}s`);
                if (w.proszepanaActiveTimer > 0) tags.push(`ppAct:${w.proszepanaActiveTimer.toFixed(1)}s`);
                if (tags.length > 0) {
                    ctx.font = '700 10px ui-monospace, monospace';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = '#fde047';
                    ctx.fillText(tags.join(' | '), w.x, top - 8);
                }
            });

            const dist = Math.round(Math.hypot(p2.x - p1.x, (p2.y - 45) - (p1.y - 45)));
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y - 45);
            ctx.lineTo(p2.x, p2.y - 45);
            ctx.stroke();
            ctx.font = '800 11px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fde047';
            ctx.fillText(`d=${dist}px`, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5 - 52);
            ctx.restore();
        },

        // -----------------------------------------------------------------
        // WYWOŁYWANIE STANÓW, KOMBINACJI, POWTARZANIE I SEKWENCJE
        // -----------------------------------------------------------------
        invokeState(stateId, customTarget, record = true) {
            const st = STATE_MAP[stateId];
            if (!st) return;
            const tgt = customTarget || this.targetMode;
            const fighters = getFightersFor(tgt, st.char);

            if (this.resetBeforeApply && stateId !== 's_clean') {
                fighters.forEach((f) => resetWizardStates(f));
            }
            if (st.char === 'any' && (stateId.startsWith('s_photo_') || stateId.endsWith('_range'))) {
                st.apply(fighters[0], getFoeOf(fighters[0]));
            } else {
                fighters.forEach((f) => st.apply(f, getFoeOf(f)));
            }

            if (record) {
                this._recordAction({
                    type: 'state',
                    label: `${st.label} [${tgt.toUpperCase()}]`,
                    payload: { stateId, target: tgt }
                });
            }
            updateHUD();
            this._updateLiveBar();
            this._refreshLiveRight();
        },

        applyCombination(stateIds, labelOverride, record = true) {
            const ids = Array.from(stateIds);
            if (ids.length === 0) return;
            const tgt = this.targetMode;
            ensurePlaying();

            if (this.resetBeforeApply) {
                if (tgt === 'both') { resetWizardStates(p1); resetWizardStates(p2); }
                else resetWizardStates(tgt === 'p2' ? p2 : p1);
            }

            const prevReset = this.resetBeforeApply;
            this.resetBeforeApply = false;
            ids.forEach((id) => this.invokeState(id, tgt, false));
            this.resetBeforeApply = prevReset;

            const label = labelOverride || ids.map((id) => (STATE_MAP[id] ? STATE_MAP[id].label : id)).join(' + ');
            if (record) {
                this._recordAction({
                    type: 'combo',
                    label: `Kombinacja: ${label}`,
                    payload: { ids, label, target: tgt }
                });
            }
            updateHUD();
            this._updateLiveBar();
            this._refreshLiveRight();
        },

        _recordAction(entry) {
            this.lastAction = entry;
            this.history.unshift({ ...entry, time: new Date().toLocaleTimeString('pl-PL', { hour12: false }) });
            if (this.history.length > 12) this.history.pop();
            this._updateRepeatBar();
            this.renderHistoryList();
        },

        repeatLast() {
            if (!this.lastAction) return;
            this.replayAction(this.lastAction, false);
        },

        replayAction(entry, record = false) {
            if (!entry) return;
            if (entry.type === 'state') {
                this.invokeState(entry.payload.stateId, entry.payload.target, record);
            } else if (entry.type === 'combo') {
                const prevTarget = this.targetMode;
                this.targetMode = entry.payload.target || prevTarget;
                this.applyCombination(entry.payload.ids, entry.payload.label, record);
                this.targetMode = prevTarget;
            } else if (entry.type === 'sequence') {
                this.playSequence(entry.payload.steps, entry.payload.name, entry.payload.loop, false);
            }
        },

        playSequence(steps, name = 'Własna sekwencja', loop = false, record = true) {
            if (!steps || steps.length === 0) return;
            ensurePlaying();
            this.seqRunner = {
                running: true,
                loop: Boolean(loop),
                steps: steps.map((s) => ({ ...s })),
                name,
                index: -1,
                nextAt: performance.now()
            };
            if (record) {
                this._recordAction({
                    type: 'sequence',
                    label: `Sekwencja: ${name}`,
                    payload: { steps: steps.map((s) => ({ ...s })), name, loop: Boolean(loop) }
                });
            }
            this._advanceSequenceStep();
        },

        _advanceSequenceStep() {
            const sr = this.seqRunner;
            if (!sr.running) return;
            sr.index++;
            if (sr.index >= sr.steps.length) {
                if (sr.loop) {
                    sr.index = 0;
                } else {
                    sr.running = false;
                    this.renderSequencesContent();
                    return;
                }
            }
            const step = sr.steps[sr.index];
            this.invokeState(step.stateId, step.target || this.targetMode, false);

            const nextStep = sr.steps[sr.index + 1];
            const waitMs = nextStep ? Math.max(50, Number(nextStep.delayMs) || 600) : (sr.loop ? 1200 : 150);
            sr.nextAt = performance.now() + waitMs;
            this.renderSequencesContent();
        },

        stepSequenceManual() {
            if (this.customSequence.length === 0) return;
            ensurePlaying();
            if (!this.seqRunner.running) {
                this.seqRunner = {
                    running: false,
                    loop: false,
                    steps: this.customSequence.map((s) => ({ ...s })),
                    name: 'Krok ręczny',
                    index: (this.seqRunner.index + 1) % this.customSequence.length,
                    nextAt: Infinity
                };
            } else {
                this.seqRunner.running = false;
                this.seqRunner.index = (this.seqRunner.index + 1) % this.seqRunner.steps.length;
            }
            const step = this.seqRunner.steps[this.seqRunner.index];
            if (step) this.invokeState(step.stateId, step.target || this.targetMode, false);
            this.renderSequencesContent();
        },

        stopSequence() {
            this.seqRunner.running = false;
            this.renderSequencesContent();
        },

        advancePhotoPhase() {
            if (!photoEvent) return;
            if (photoEvent.phase === 'request') {
                photoEvent.phase = 'pose';
                photoEvent.timer = 1.05;
                cameraFlash = 0.85;
                sound.playCameraShutter();
                polaroidBanner = { timer: 2.8, text: '📸 Korwin & Nieuczesana' };
            } else {
                this.invokeState('s_photo_nice', 'both', false);
            }
            this._updateLiveBar();
        },

        // -----------------------------------------------------------------
        // BUDOWANIE 3 PANELI: #devLeft, #devRight, #devBottom
        // -----------------------------------------------------------------
        _sectionHtml(id, title, colorCls, innerHtml) {
            const collapsed = Boolean(this.sectionCollapsed[id]);
            return `
                <section class="dev-section ${collapsed ? 'collapsed' : ''}" data-sec="${id}">
                    <button type="button" class="dev-section-head ${colorCls || ''}" data-sec-toggle="${id}">
                        <span>${title}</span>
                        <span class="dev-chevron">${collapsed ? '▸' : '▾'}</span>
                    </button>
                    <div class="dev-section-body" id="devSec_${id}">${innerHtml}</div>
                </section>
            `;
        },

        _bindSectionToggles(root) {
            root.querySelectorAll('[data-sec-toggle]').forEach((btn) => {
                btn.addEventListener('click', () => this.toggleSection(btn.dataset.secToggle));
            });
        },

        buildDOM() {
            // 1. LEWY PANEL: Stany, Kombinacje, Powtarzanie i Historia
            const left = document.createElement('aside');
            left.id = 'devLeft';
            left.className = 'dev-dock';
            left.innerHTML = `
                <div class="dev-dock-header">
                    <span class="dev-dock-title">🎛️ STANY & KOMBINACJE</span>
                    <button class="dev-btn xs" id="devCollapseLeftBtn" title="Zwiń/rozwiń lewy panel">◀</button>
                </div>
                <div class="dev-dock-subbar" id="devLeftSubbar"></div>
                <div class="dev-dock-body" id="devLeftBody"></div>
            `;

            // 2. PRAWY PANEL: Live Akcje, Live Inspektor, Teksty, Mechaniki
            const right = document.createElement('aside');
            right.id = 'devRight';
            right.className = 'dev-dock';
            right.innerHTML = `
                <div class="dev-dock-header">
                    <button class="dev-btn xs" id="devCollapseRightBtn" title="Zwiń/rozwiń prawy panel">▶</button>
                    <span class="dev-dock-title">⚡ INSPEKTOR, TEKSTY & MECHANIKI</span>
                </div>
                <div class="dev-dock-body" id="devRightBody"></div>
            `;

            // 3. DOLNY PANEL: Sterowanie, Czas, Limity, Hot Reload & Sekwencje
            const bottom = document.createElement('section');
            bottom.id = 'devBottom';
            bottom.className = 'dev-dock';
            bottom.innerHTML = `
                <div class="dev-dock-header">
                    <div class="dev-row">
                        <span class="dev-dock-title">🛠️ DEV</span>
                        <div class="dev-group">
                            <span class="dev-group-lbl">Arena</span>
                            <button class="dev-btn xs" data-act="mode-kn" title="Start 2P: Korwin vs Nieuczesana">⚔️ K vs N</button>
                            <button class="dev-btn xs" data-act="mode-kk" title="Start 2P: Korwin vs Korwin">🎩 K vs K</button>
                            <button class="dev-btn xs" data-act="restart" title="Restart meczu">🔄</button>
                        </div>
                        <div class="dev-group">
                            <span class="dev-group-lbl">Widok gry</span>
                            <button class="dev-btn xs" id="devToggleHudBtn" title="Pokaż / ukryj cały górny panel HUD">📊 HUD</button>
                            <button class="dev-btn xs" id="devToggleCtrlBtn" title="Pokaż / ukryj cały panel klawiszy sterowania">⌨️ Klawisze</button>
                            <button class="dev-btn xs" id="devOverlayBtn" title="Rysuje hitboxy, zasięgi 265px/130px i timery">📐 Hitboxy</button>
                        </div>
                        <div class="dev-group">
                            <span class="dev-group-lbl">Czas</span>
                            <button class="dev-btn xs" id="devPauseSimBtn">⏸</button>
                            <button class="dev-btn xs" id="devStepBtn">⏭+1</button>
                            <button class="dev-btn xs" data-speed="0.25">0.25x</button>
                            <button class="dev-btn xs" data-speed="0.5">0.5x</button>
                            <button class="dev-btn xs active" data-speed="1">1x</button>
                        </div>
                        <div class="dev-group">
                            <span class="dev-group-lbl">Limity</span>
                            <button class="dev-btn xs" id="devFreezeBtn" title="Zamraża timery stanów — brak limitu czasowego!">⏱️ Bez limitu</button>
                            <button class="dev-btn xs" id="devNoCdBtn" title="Zeruje cooldowny">⚡ 0s CD</button>
                            <button class="dev-btn xs" id="devGodBtn" title="HP nie spada">🛡️ God</button>
                            <button class="dev-btn xs" id="devFreezeAiBtn" title="Zatrzymuje AI">🤖 Stop AI</button>
                        </div>
                        <button class="dev-btn xs" id="devHotReloadBtn"></button>
                        <div class="dev-search-wrap" title="Szukaj we wszystkich panelach: stany, akcje, teksty, mechaniki, sekwencje">
                            <span>🔍</span>
                            <input id="devGlobalSearch" type="text" placeholder="Szukaj wszystkiego (stany, mechaniki, teksty)...">
                            <span class="dev-search-count" id="devGlobalSearchCount"></span>
                            <button class="dev-btn xs" id="devGlobalSearchClear" style="display:none;padding:0 4px;" title="Wyczyść szukanie">✕</button>
                        </div>
                    </div>
                    <div class="dev-row">
                        <button class="dev-btn xs warn hidden" id="devPhotoStepBtn">📸 Następna faza Foto</button>
                        <button class="dev-btn xs" id="devCollapseBottomBtn" title="Zwiń/rozwiń dolny panel">▼</button>
                        <button class="dev-btn xs danger" data-act="close" title="Wyłącz tryb dev (F2)">✕</button>
                    </div>
                </div>
                <div class="dev-dock-body" id="devBottomBody"></div>
            `;

            const shell = document.querySelector('.game-shell');
            document.body.insertBefore(left, shell);
            document.body.appendChild(right);
            (shell || document.body).appendChild(bottom);

            // Podpięcie przycisków paska narzędziowego i zwijania skrzydeł
            left.querySelector('#devCollapseLeftBtn').addEventListener('click', () => this.toggleDock('left'));
            right.querySelector('#devCollapseRightBtn').addEventListener('click', () => this.toggleDock('right'));
            bottom.querySelector('#devCollapseBottomBtn').addEventListener('click', () => this.toggleDock('bottom'));

            bottom.querySelector('[data-act="mode-kn"]').addEventListener('click', () => startModeByIndex(0));
            bottom.querySelector('[data-act="mode-kk"]').addEventListener('click', () => startModeByIndex(4));
            bottom.querySelector('[data-act="restart"]').addEventListener('click', () => { ensurePlaying(); restartCurrentMatch(); });
            bottom.querySelector('[data-act="close"]').addEventListener('click', () => this.close());

            bottom.querySelector('#devToggleHudBtn').addEventListener('click', () => {
                this.hideHud = !this.hideHud;
                this._writeStore('kvn_dev_hide_hud', this.hideHud ? '1' : '0');
                this._applyLayoutClasses();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devToggleCtrlBtn').addEventListener('click', () => {
                this.hideControls = !this.hideControls;
                this._writeStore('kvn_dev_hide_controls', this.hideControls ? '1' : '0');
                this._applyLayoutClasses();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devOverlayBtn').addEventListener('click', () => {
                this.showOverlay = !this.showOverlay;
                this._updateToolbarButtons();
            });

            bottom.querySelector('#devPauseSimBtn').addEventListener('click', () => {
                this.simPaused = !this.simPaused;
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devStepBtn').addEventListener('click', () => {
                this.simPaused = true;
                this.stepFrames++;
                this._updateToolbarButtons();
            });
            bottom.querySelectorAll('[data-speed]').forEach((b) => {
                b.addEventListener('click', () => {
                    this.timeScale = parseFloat(b.dataset.speed);
                    this.simPaused = false;
                    this._updateToolbarButtons();
                });
            });

            bottom.querySelector('#devFreezeBtn').addEventListener('click', () => {
                this.freezeTimers = !this.freezeTimers;
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devNoCdBtn').addEventListener('click', () => {
                this.noCooldowns = !this.noCooldowns;
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devGodBtn').addEventListener('click', () => {
                this.godMode = !this.godMode;
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devFreezeAiBtn').addEventListener('click', () => {
                this.freezeAI = !this.freezeAI;
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devHotReloadBtn').addEventListener('click', () => {
                this.hotReloadEnabled = !this.hotReloadEnabled;
                this._writeStore('kvn_dev_hot_reload', this.hotReloadEnabled ? '1' : '0');
                this.syncHotReload();
            });
            bottom.querySelector('#devPhotoStepBtn').addEventListener('click', () => this.advancePhotoPhase());

            const gSearch = bottom.querySelector('#devGlobalSearch');
            const gClear = bottom.querySelector('#devGlobalSearchClear');
            gSearch.addEventListener('input', (e) => {
                this.globalSearch = e.target.value;
                gClear.style.display = this.globalSearch ? 'inline-flex' : 'none';
                this.applyGlobalSearch();
            });
            gClear.addEventListener('click', () => {
                this.globalSearch = '';
                gSearch.value = '';
                gClear.style.display = 'none';
                this.applyGlobalSearch();
                gSearch.focus();
            });
        },

        applyGlobalSearch() {
            const q = this.globalSearch.trim().toLowerCase();
            const countEl = document.getElementById('devGlobalSearchCount');

            // Synchronizuj filtr tekstów z globalną szukajką (jeśli pole tekstów nie ma osobnego zapytania)
            this._renderTextsList();

            const roots = [
                document.getElementById('devLeftBody'),
                document.getElementById('devRightBody'),
                document.getElementById('devBottomBody')
            ].filter(Boolean);

            if (!q) {
                roots.forEach((root) => {
                    root.querySelectorAll('.dev-search-hidden').forEach((el) => el.classList.remove('dev-search-hidden'));
                    root.querySelectorAll('.dev-section').forEach((sec) => {
                        const secId = sec.dataset.sec;
                        const collapsed = Boolean(this.sectionCollapsed[secId]);
                        sec.classList.toggle('collapsed', collapsed);
                        const chev = sec.querySelector('.dev-chevron');
                        if (chev) chev.textContent = collapsed ? '▸' : '▾';
                    });
                });
                if (countEl) countEl.textContent = '';
                return;
            }

            let totalMatches = 0;
            const itemSelector = '.dev-state-item, .dev-list-row, .dev-text-row, tbody tr, .dev-kv, .dev-check, [data-preset], .dev-mech-note';

            roots.forEach((root) => {
                root.querySelectorAll('.dev-section').forEach((sec) => {
                    const secId = sec.dataset.sec;
                    const items = sec.querySelectorAll(itemSelector);
                    let secMatches = 0;

                    items.forEach((it) => {
                        // Nie ukrywaj wierszy będących kontenerami innych dopasowanych elementów
                        const hay = ((it.textContent || '') + ' ' + (it.getAttribute('title') || '')).toLowerCase();
                        const hit = hay.includes(q);
                        it.classList.toggle('dev-search-hidden', !hit);
                        if (hit) secMatches++;
                    });

                    // Sprawdź też nagłówek sekcji
                    const headTxt = (sec.querySelector('.dev-section-head')?.textContent || '').toLowerCase();
                    if (secMatches === 0 && headTxt.includes(q)) {
                        items.forEach((it) => it.classList.remove('dev-search-hidden'));
                        secMatches = Math.max(1, items.length);
                    }

                    sec.classList.toggle('dev-search-hidden', secMatches === 0);
                    if (secMatches > 0) {
                        sec.classList.remove('collapsed');
                        const chev = sec.querySelector('.dev-chevron');
                        if (chev) chev.textContent = '▾';
                        totalMatches += secMatches;
                    } else if (secId) {
                        const collapsed = Boolean(this.sectionCollapsed[secId]);
                        sec.classList.toggle('collapsed', collapsed);
                    }
                });
            });

            if (countEl) countEl.textContent = `${totalMatches}`;
        },

        _updateToolbarButtons() {
            const bottom = document.getElementById('devBottom');
            if (!bottom) return;
            const pauseBtn = bottom.querySelector('#devPauseSimBtn');
            pauseBtn.textContent = this.simPaused ? '▶' : '⏸';
            pauseBtn.classList.toggle('active-gold', this.simPaused);

            bottom.querySelectorAll('[data-speed]').forEach((b) => {
                b.classList.toggle('active', !this.simPaused && parseFloat(b.dataset.speed) === this.timeScale);
            });
            bottom.querySelector('#devFreezeBtn').classList.toggle('active-gold', this.freezeTimers);
            bottom.querySelector('#devNoCdBtn').classList.toggle('active', this.noCooldowns);
            bottom.querySelector('#devGodBtn').classList.toggle('active', this.godMode);
            bottom.querySelector('#devFreezeAiBtn').classList.toggle('active', this.freezeAI);
            bottom.querySelector('#devOverlayBtn').classList.toggle('active', this.showOverlay);

            const hudBtn = bottom.querySelector('#devToggleHudBtn');
            const ctrlBtn = bottom.querySelector('#devToggleCtrlBtn');
            hudBtn.classList.toggle('active', !this.hideHud);
            hudBtn.textContent = this.hideHud ? '📊 HUD: OFF' : '📊 HUD: ON';
            ctrlBtn.classList.toggle('active', !this.hideControls);
            ctrlBtn.textContent = this.hideControls ? '⌨️ Klaw.: OFF' : '⌨️ Klaw.: ON';

            const lBtn = document.getElementById('devCollapseLeftBtn');
            const rBtn = document.getElementById('devCollapseRightBtn');
            const bBtn = document.getElementById('devCollapseBottomBtn');
            if (lBtn) lBtn.textContent = this.dockCollapsed.left ? '▶' : '◀';
            if (rBtn) rBtn.textContent = this.dockCollapsed.right ? '◀' : '▶';
            if (bBtn) bBtn.textContent = this.dockCollapsed.bottom ? '▲' : '▼';

            this._updateHotReloadBadge();
        },

        _updateLiveBar() {
            const photoBtn = document.getElementById('devPhotoStepBtn');
            if (photoBtn) {
                photoBtn.classList.toggle('hidden', !photoEvent);
                if (photoEvent) {
                    photoBtn.textContent = photoEvent.phase === 'request' ? '📸 → POSE' : '❤️ → Miłe Foto';
                }
            }
        },

        _updateRepeatBar() {
            const lbl = document.getElementById('devRepeatLabel');
            const btn = document.getElementById('devRepeatBtn');
            if (!lbl || !btn) return;
            if (!this.lastAction) {
                lbl.innerHTML = 'Ostatnie: <i>brak</i>';
                btn.disabled = true;
            } else {
                lbl.innerHTML = `Ostatnie: <b>${this._esc(this.lastAction.label)}</b>`;
                btn.disabled = false;
            }
        },

        renderAll() {
            this._updateToolbarButtons();
            this._updateLiveBar();
            this.renderLeftPanel();
            this.renderRightPanel();
            this.renderBottomPanel();
        },

        // -----------------------------------------------------------------
        // RENDER LEWEGO PANELU (Stany, Kombinacje, Powtarzanie, Historia)
        // -----------------------------------------------------------------
        renderLeftPanel() {
            const sub = document.getElementById('devLeftSubbar');
            const body = document.getElementById('devLeftBody');
            if (!sub || !body) return;
            const comboCount = this.selectedStates.size;

            sub.innerHTML = `
                <div class="dev-row-between">
                    <div class="dev-row">
                        <span style="color:#94a3b8;font-weight:700;">Cel:</span>
                        <button class="dev-btn xs ${this.targetMode === 'p1' ? 'active' : ''}" data-tgt="p1">P1</button>
                        <button class="dev-btn xs ${this.targetMode === 'p2' ? 'active' : ''}" data-tgt="p2">P2</button>
                        <button class="dev-btn xs ${this.targetMode === 'both' ? 'active' : ''}" data-tgt="both">Oba</button>
                    </div>
                    <div class="dev-row">
                        <label class="dev-check" title="Resetuj postać przed stanem">
                            <input type="checkbox" id="devResetBeforeChk" ${this.resetBeforeApply ? 'checked' : ''}> Reset
                        </label>
                        <button class="dev-btn xs danger" id="devCleanBothBtn" title="Czysty stan obu postaci">🧹</button>
                    </div>
                </div>
                <div class="dev-row-between">
                    <div id="devRepeatLabel" style="font-size:10.5px;color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;"></div>
                    <button class="dev-btn xs primary" id="devRepeatBtn" title="Powtórz ostatnie (F4)">🔁 F4</button>
                </div>
                <div class="dev-row-between">
                    <span style="color:#fde047;font-weight:800;font-size:10.5px;">Kombo (${comboCount})</span>
                    <div class="dev-row">
                        <button class="dev-btn xs primary" id="devApplyComboBtn" ${comboCount === 0 ? 'disabled' : ''}>▶ Zastosuj</button>
                        <button class="dev-btn xs" id="devAddComboSeqBtn" ${comboCount === 0 ? 'disabled' : ''}>+Sekw.</button>
                        <button class="dev-btn xs" id="devClearComboBtn" ${comboCount === 0 ? 'disabled' : ''}>✕</button>
                    </div>
                </div>
            `;

            const groups = [
                { key: 'korwin_ladder', title: '🎩 Korwin — Drabina, Gips i Laska', cls: '' },
                { key: 'korwin_magic', title: '🪄 Korwin — Zaklęcia i Tarcza', cls: '' },
                { key: 'nieu', title: '⚡ Nieuczesana — Ruch i Zaklęcia', cls: 'pink' },
                { key: 'shared', title: '📸 Wspólne, Interakcje i Foto', cls: 'gold' }
            ];

            const presetsHtml = `<div class="dev-row">${COMBO_PRESETS.map((p, i) => `<button class="dev-btn xs" data-preset="${i}">${this._esc(p.name)}</button>`).join('')}</div>`;

            body.innerHTML =
                this._sectionHtml('presets', '🧩 Presety kombinacji', 'gold', presetsHtml) +
                groups.map((g) => {
                    const items = STATE_CATALOG.filter((s) => s.group === g.key);
                    const html = `<div class="dev-state-list">${items.map((st) => {
                        const checked = this.selectedStates.has(st.id);
                        return `
                            <div class="dev-state-item ${checked ? 'checked' : ''}" title="${this._esc(st.desc)}">
                                <input type="checkbox" data-chk="${st.id}" ${checked ? 'checked' : ''}>
                                <button class="dev-state-trigger" data-run="${st.id}">${this._esc(st.label)}</button>
                            </div>
                        `;
                    }).join('')}</div>`;
                    return this._sectionHtml(g.key, g.title, g.cls, html);
                }).join('') +
                this._sectionHtml('history', '🕒 Historia wywołań', 'gold', `<div class="dev-list" id="devHistoryList"></div>`);

            this._bindSectionToggles(body);
            this._updateRepeatBar();

            sub.querySelectorAll('[data-tgt]').forEach((b) => {
                b.addEventListener('click', () => { this.targetMode = b.dataset.tgt; this.renderLeftPanel(); });
            });
            sub.querySelector('#devResetBeforeChk').addEventListener('change', (e) => { this.resetBeforeApply = e.target.checked; });
            sub.querySelector('#devCleanBothBtn').addEventListener('click', () => this.invokeState('s_clean', 'both', true));
            sub.querySelector('#devRepeatBtn').addEventListener('click', () => this.repeatLast());
            sub.querySelector('#devApplyComboBtn').addEventListener('click', () => this.applyCombination(this.selectedStates));
            sub.querySelector('#devAddComboSeqBtn').addEventListener('click', () => {
                this.selectedStates.forEach((id) => this.customSequence.push({ stateId: id, delayMs: 600, target: this.targetMode }));
                if (this.dockCollapsed.bottom) this.toggleDock('bottom');
                if (this.sectionCollapsed.sequences) this.toggleSection('sequences');
                this.renderSequencesContent();
            });
            sub.querySelector('#devClearComboBtn').addEventListener('click', () => { this.selectedStates.clear(); this.renderLeftPanel(); });

            body.querySelectorAll('[data-preset]').forEach((b) => {
                b.addEventListener('click', () => {
                    const pr = COMBO_PRESETS[Number(b.dataset.preset)];
                    this.selectedStates = new Set(pr.ids);
                    this.applyCombination(pr.ids, pr.name, true);
                    this.renderLeftPanel();
                });
            });
            body.querySelectorAll('[data-chk]').forEach((chk) => {
                chk.addEventListener('change', () => {
                    if (chk.checked) this.selectedStates.add(chk.dataset.chk);
                    else this.selectedStates.delete(chk.dataset.chk);
                    this.renderLeftPanel();
                });
            });
            body.querySelectorAll('[data-run]').forEach((btn) => {
                btn.addEventListener('click', () => this.invokeState(btn.dataset.run, this.targetMode, true));
            });

            this.renderHistoryList();
        },

        renderHistoryList() {
            const box = document.getElementById('devHistoryList');
            if (!box) return;
            if (this.history.length === 0) {
                box.innerHTML = '<div style="color:#64748b;font-size:10.5px;">Brak historii — kliknij stan powyżej.</div>';
                return;
            }
            box.innerHTML = this.history.map((h, i) => `
                <div class="dev-list-row">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">
                        <span style="color:#64748b;font-family:monospace;">${h.time}</span> ${this._esc(h.label)}
                    </span>
                    <button class="dev-btn xs success" data-hplay="${i}">▶</button>
                </div>
            `).join('');
            box.querySelectorAll('[data-hplay]').forEach((b) => {
                b.addEventListener('click', () => this.replayAction(this.history[Number(b.dataset.hplay)], false));
            });
        },

        // -----------------------------------------------------------------
        // RENDER PRAWEGO PANELU (Live Akcje, Live Inspektor, Teksty, Mechaniki)
        // -----------------------------------------------------------------
        renderRightPanel() {
            const body = document.getElementById('devRightBody');
            if (!body) return;

            body.innerHTML =
                this._sectionHtml('live_inspector', '🔍 Live Inspektor Stanu', '', `
                    <div class="dev-row-between">
                        <div class="dev-row">
                            <button class="dev-btn xs ${this.actionsViewTarget === 'p1' ? 'active' : ''}" data-av="p1">P1</button>
                            <button class="dev-btn xs ${this.actionsViewTarget === 'p2' ? 'active' : ''}" data-av="p2">P2</button>
                        </div>
                        <span id="devLiveMeta" style="color:#94a3b8;font-size:10px;"></span>
                    </div>
                    <div id="devLiveInspectorContent"></div>
                `) +
                this._sectionHtml('live_actions', '⚡ Dostępne akcje (Live)', 'gold', `<div id="devLiveActionsContent"></div>`) +
                this._sectionHtml('texts', '📝 Katalog Tekstów', 'pink', `
                    <div class="dev-row">
                        <input class="dev-input" id="devTextSearch" type="text" placeholder="Szukaj tekstu..." value="${this._esc(this.textSearch)}" style="flex:1;min-width:0;">
                    </div>
                    <div id="devTextsList" class="dev-list"></div>
                `) +
                this._sectionHtml('mechanics', '⚙️ Mechaniki & Stałe', '', this._mechanicsHtml());

            this._bindSectionToggles(body);

            body.querySelectorAll('[data-av]').forEach((b) => {
                b.addEventListener('click', () => {
                    this.actionsViewTarget = b.dataset.av;
                    body.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('active', x === b));
                    this._refreshLiveRight();
                });
            });

            const searchInp = body.querySelector('#devTextSearch');
            searchInp.addEventListener('input', (e) => {
                this.textSearch = e.target.value;
                this._renderTextsList();
            });

            this._refreshLiveRight();
            this._renderTextsList();
        },

        _refreshLiveRight() {
            const inspBox = document.getElementById('devLiveInspectorContent');
            const actBox = document.getElementById('devLiveActionsContent');
            const metaEl = document.getElementById('devLiveMeta');
            if (!inspBox || !actBox) return;

            const w = this.actionsViewTarget === 'p2' ? p2 : p1;
            const foe = w ? getFoeOf(w) : null;

            if (metaEl) {
                metaEl.textContent = photoEvent
                    ? `📸 ${photoEvent.phase} (${photoEvent.timer.toFixed(1)}s)`
                    : `drab:${ladders.length} | poc:${projectiles.length}`;
            }

            if (!this.sectionCollapsed.live_inspector && w) {
                const kv = [
                    ['HP', `${w.hp}/${MAX_HP}`, w.hp < 300],
                    ['Pos (x,y)', `${Math.round(w.x)}, ${Math.round(w.y)}`, false],
                    ['onGround', w.onGround ? 'TAK' : 'LOT', !w.onGround],
                    ['castTimer', w.castTimer > 0 ? `${w.castTimer.toFixed(1)}s${w.patchedCast ? '🩹' : ''}` : '0', w.castTimer > 0],
                    ['castBroken', w.castBrokenDownTimer > 0 ? `${w.castBrokenDownTimer.toFixed(1)}s` : '0', w.castBrokenDownTimer > 0],
                    ['onLadder', w.onLadder ? w.onLadder.state : 'NIE', Boolean(w.onLadder)],
                    ['droppedStaff', w.droppedStaff ? (w.droppedStaff.onGround ? 'ziemia' : 'w locie!') : 'brak', Boolean(w.droppedStaff)],
                    ['charging', w.charging ? `${Math.round((w.chargeTime / w.maxCharge) * 100)}%` : 'NIE', w.charging],
                    ['shield', w.isKorwin ? `${Math.round((w.shieldEnergy / w.shieldMaxEnergy) * 100)}% ${w.shieldActive ? 'ON' : ''}` : '—', w.shieldActive],
                    ['confused', w.confusedTimer > 0 ? `${w.confusedTimer.toFixed(1)}s` : '0', w.confusedTimer > 0],
                    ['stun/tumble', `${w.stunTimer.toFixed(1)} / ${w.tumbleTimer.toFixed(1)}`, w.stunTimer > 0 || w.tumbleTimer > 0],
                    ['emo / ajsem', !w.isKorwin ? `${w.emotionHits}/3 ${w.crouching ? '⬇️' : ''}` : `ajsem:${w.ajsemHits}/3 pp:${w.proszepanaActiveTimer.toFixed(1)}`, (!w.isKorwin && (w.emotionHits >= 3 || w.crouching)) || (w.isKorwin && (w.ajsemHits >= 3 || w.proszepanaActiveTimer > 0))]
                ];
                inspBox.innerHTML = `<div class="dev-kv-grid">${kv.map(([k, v, hot]) => `<div class="dev-kv ${hot ? 'hot' : ''}"><span>${k}</span>${v}</div>`).join('')}</div>`;
            }

            if (!this.sectionCollapsed.live_actions) {
                const actions = evaluateActions(w, foe);
                const badgeLabel = { ok: '✅ OK', mod: '⚠️ ZM.', blk: '🚫 BLK' };
                actBox.innerHTML = `
                    <table class="dev-action-table">
                        <thead><tr><th>Akcja</th><th>Stan</th><th>Powód / Efekt</th></tr></thead>
                        <tbody>
                            ${actions.map((a) => `
                                <tr>
                                    <td style="font-weight:700;color:#f8fafc;">${this._esc(a.action)}</td>
                                    <td><span class="dev-badge ${a.status}">${badgeLabel[a.status]}</span></td>
                                    <td style="color:#cbd5e1;">${this._esc(a.note)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
            }
            if (this.globalSearch.trim()) this._filterContainerByQuery(inspBox, this.globalSearch.trim().toLowerCase());
            if (this.globalSearch.trim()) this._filterContainerByQuery(actBox, this.globalSearch.trim().toLowerCase());
        },

        _filterContainerByQuery(container, q) {
            if (!container) return;
            container.querySelectorAll('tbody tr, .dev-kv').forEach((el) => {
                const hit = (el.textContent || '').toLowerCase().includes(q);
                el.classList.toggle('dev-search-hidden', !hit);
            });
        },

        _renderTextsList() {
            const box = document.getElementById('devTextsList');
            if (!box) return;
            const catalog = buildTextsCatalog();
            const q = (this.textSearch.trim() || this.globalSearch.trim()).toLowerCase();

            const html = catalog.map((cat) => {
                const items = cat.items.filter((it) => !q || it.text.toLowerCase().includes(q) || it.meta.toLowerCase().includes(q));
                if (items.length === 0) return '';
                return `
                    <div style="font-weight:800;font-size:10px;color:#fde047;margin-top:4px;">${this._esc(cat.category)} (${items.length})</div>
                    ${items.map((it) => `
                        <div class="dev-text-row">
                            <div style="flex:1;min-width:0;">
                                <div class="dev-text-quote">${this._esc(it.text)}</div>
                                <div class="dev-text-meta">${this._esc(it.meta)}</div>
                            </div>
                            <div class="dev-row" style="flex-shrink:0;">
                                <button class="dev-btn xs" data-say="${this._esc(it.text)}" data-schar="${cat.char}" title="Dymek">💬</button>
                                <button class="dev-btn xs" data-flt="${this._esc(it.text)}" data-schar="${cat.char}" title="Napis">✨</button>
                            </div>
                        </div>
                    `).join('')}
                `;
            }).join('');

            box.innerHTML = html || '<div style="color:#64748b;">Brak wyników.</div>';
            box.querySelectorAll('[data-say]').forEach((b) => {
                b.addEventListener('click', () => {
                    const [w] = getFightersFor(this.targetMode, b.dataset.schar);
                    w.say(b.dataset.say, 2.5);
                });
            });
            box.querySelectorAll('[data-flt]').forEach((b) => {
                b.addEventListener('click', () => {
                    const [w] = getFightersFor(this.targetMode, b.dataset.schar);
                    addFloatingText(w.x, w.y - 104, b.dataset.flt, '#fde047', 13);
                });
            });
        },

        _mechanicsHtml() {
            return `
                <div class="dev-kv-grid">
                    <div class="dev-kv"><span>Świat</span>${WORLD_W}×${WORLD_H}</div>
                    <div class="dev-kv"><span>GROUND / G</span>${GROUND_Y} / ${GRAVITY}</div>
                    <div class="dev-kv"><span>PROSZE_PANA</span>≤${PROSZE_PANA_RANGE}px</div>
                    <div class="dev-kv"><span>CLOSE_FOTO</span>≤${CLOSE_FOTO_RANGE}px</div>
                </div>
                <table class="dev-action-table" style="margin-top:4px;">
                    <thead><tr><th>Zaklęcie</th><th>DMG</th><th>Clash</th><th>Uwagi</th></tr></thead>
                    <tbody>
                        <tr><td><b>FAJ / FAJAJ / FAJAJAJJ (L)</b></td><td>28/50/74</td><td>3/6/10</td><td>3 stopnie (1–3× L), CD 0.45/0.85/1.35s</td></tr>
                        <tr><td><b>AJSEM / TIBITI / OOOOO (;)</b></td><td>55/135/240</td><td>6/14/35</td><td>Małe AJSEM! zawsze; TIBITI/OOOOO po 3 trafieniach</td></tr>
                        <tr><td><b>Air FAJAJAJJ?! (gips+lot)</b></td><td>76</td><td>9</td><td>Niestabilne, upuszcza laskę</td></tr>
                        <tr><td><b>Słowotok _-^</b></td><td>11–16</td><td>1</td><td>1 spell = 0.36s vs 0.72s</td></tr>
                        <tr><td><b>Wyrzut Emocji</b></td><td>5×24</td><td>3</td><td>Po 3 trafieniach</td></tr>
                    </tbody>
                </table>
                <div class="dev-mech-note" style="font-size:10px;color:#cbd5e1;line-height:1.4;margin-top:4px;">
                    <b>Czasy:</b> Gips 8.5s / Połatany 5.2s • Rozbity 2.9s (-0.52s/klik) • Tarcza 2.6s (4×1.3s) • Proszę Pana CD 14s (okno 1.9s) • Foto CD 7.5s (req 0.78s → pose 1.05s) • Stun (koronki) 2.35s • Tumble 0.72s • Unik CD 1.25s.
                </div>
            `;
        },

        // -----------------------------------------------------------------
        // RENDER DOLNEGO PANELU (Sekwencje + Konfiguracja zamrażania timerów)
        // -----------------------------------------------------------------
        renderBottomPanel() {
            const body = document.getElementById('devBottomBody');
            if (!body) return;

            const freezeLabels = [
                ['cast', 'Gips / Połatany'],
                ['castBroken', 'Leżenie (rozbity)'],
                ['confused', 'Dezorientacja'],
                ['stun', 'Oszołomienie'],
                ['tumble', 'Koziołek'],
                ['photo', 'Fazy Foto'],
                ['shield', 'Tarcza 100%'],
                ['proszepanaActive', 'Okno Proszę Pana'],
                ['anims', 'Krótkie animacje'],
                ['ui', 'Dymki & Polaroid']
            ];

            const freezeHtml = `
                <div class="dev-freeze-grid">
                    ${freezeLabels.map(([k, lbl]) => `
                        <label class="dev-check">
                            <input type="checkbox" data-fk="${k}" ${this.freezeFlags[k] ? 'checked' : ''}>
                            <span>${lbl}</span>
                        </label>
                    `).join('')}
                </div>
            `;

            body.innerHTML =
                this._sectionHtml('sequences', '🎬 Sekwencje (gotowe scenariusze + kreator)', 'gold', `<div id="devSequencesContent"></div>`) +
                this._sectionHtml('freeze_cfg', '⏱️ Konfiguracja zamrażania timerów (dla trybu „Bez limitu”)', '', freezeHtml);

            this._bindSectionToggles(body);

            body.querySelectorAll('input[data-fk]').forEach((inp) => {
                inp.addEventListener('change', () => { this.freezeFlags[inp.dataset.fk] = inp.checked; });
            });

            this.renderSequencesContent();
        },

        renderSequencesContent() {
            const box = document.getElementById('devSequencesContent');
            if (!box) return;
            const sr = this.seqRunner;

            box.innerHTML = `
                <div class="dev-bottom-grid">
                    <div class="dev-list">
                        <div style="font-weight:800;font-size:10.5px;color:#94a3b8;">Gotowe scenariusze</div>
                        ${PRESET_SEQUENCES.map((seq, i) => `
                            <div class="dev-list-row">
                                <span style="flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${this._esc(seq.name)}</span>
                                <div class="dev-row" style="flex-shrink:0;">
                                    <button class="dev-btn xs primary" data-pseq="${i}">▶</button>
                                    <button class="dev-btn xs" data-pseq-loop="${i}" title="Pętla">♾️</button>
                                    <button class="dev-btn xs" data-pseq-load="${i}" title="Edytuj">✏️</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>

                    <div class="dev-list">
                        <div class="dev-row-between">
                            <span style="font-weight:800;font-size:10.5px;color:#7dd3fc;">Kreator (${this.customSequence.length}) ${sr.running ? `• krok ${sr.index + 1}/${sr.steps.length}` : ''}</span>
                            <div class="dev-row">
                                <button class="dev-btn xs primary" id="devSeqPlayBtn">▶ Start</button>
                                <button class="dev-btn xs ${sr.running && sr.loop ? 'active-gold' : ''}" id="devSeqLoopBtn">♾️</button>
                                <button class="dev-btn xs" id="devSeqStepBtn">⏭ Krok</button>
                                <button class="dev-btn xs danger" id="devSeqStopBtn" ${sr.running ? '' : 'disabled'}>⏹</button>
                                <button class="dev-btn xs" id="devSeqClearBtn" title="Wyczyść">🗑️</button>
                            </div>
                        </div>
                        <div class="dev-row">
                            <select class="dev-select" id="devSeqAddState" style="flex:1;min-width:0;">
                                ${STATE_CATALOG.map((s) => `<option value="${s.id}">${this._esc(s.label)}</option>`).join('')}
                            </select>
                            <select class="dev-select" id="devSeqAddTarget" style="width:60px;">
                                <option value="p1">P1</option>
                                <option value="p2">P2</option>
                                <option value="both">Oba</option>
                            </select>
                            <input class="dev-input" id="devSeqAddDelay" type="number" min="0" step="100" value="800" style="width:60px;" title="Opóźnienie (ms)">
                            <button class="dev-btn xs success" id="devSeqAddBtn">+</button>
                        </div>
                        <div class="dev-list">
                            ${this.customSequence.map((st, idx) => {
                                const info = STATE_MAP[st.stateId];
                                const isRunningThis = sr.index === idx && sr.steps.length === this.customSequence.length;
                                return `
                                    <div class="dev-list-row ${isRunningThis ? 'running' : ''}">
                                        <span style="color:#94a3b8;font-family:monospace;">${idx + 1}.</span>
                                        <span style="flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${info ? this._esc(info.label) : st.stateId}</span>
                                        <span style="color:#fde047;font-family:monospace;font-size:10px;">+${st.delayMs}ms</span>
                                        <button class="dev-btn xs" data-srun="${idx}">▶</button>
                                        <button class="dev-btn xs" data-sdel="${idx}">✕</button>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                </div>
            `;

            box.querySelectorAll('[data-pseq]').forEach((b) => {
                b.addEventListener('click', () => {
                    const seq = PRESET_SEQUENCES[Number(b.dataset.pseq)];
                    this.playSequence(seq.steps, seq.name, false, true);
                });
            });
            box.querySelectorAll('[data-pseq-loop]').forEach((b) => {
                b.addEventListener('click', () => {
                    const seq = PRESET_SEQUENCES[Number(b.dataset.pseqLoop)];
                    this.playSequence(seq.steps, seq.name, true, true);
                });
            });
            box.querySelectorAll('[data-pseq-load]').forEach((b) => {
                b.addEventListener('click', () => {
                    const seq = PRESET_SEQUENCES[Number(b.dataset.pseqLoad)];
                    this.customSequence = seq.steps.map((s) => ({ ...s }));
                    this.renderSequencesContent();
                });
            });

            box.querySelector('#devSeqPlayBtn').addEventListener('click', () => this.playSequence(this.customSequence, 'Własna sekwencja', false, true));
            box.querySelector('#devSeqLoopBtn').addEventListener('click', () => this.playSequence(this.customSequence, 'Własna sekwencja (pętla)', true, true));
            box.querySelector('#devSeqStepBtn').addEventListener('click', () => this.stepSequenceManual());
            box.querySelector('#devSeqStopBtn').addEventListener('click', () => this.stopSequence());
            box.querySelector('#devSeqClearBtn').addEventListener('click', () => { this.stopSequence(); this.customSequence = []; this.renderSequencesContent(); });
            box.querySelector('#devSeqAddBtn').addEventListener('click', () => {
                const stateId = box.querySelector('#devSeqAddState').value;
                const target = box.querySelector('#devSeqAddTarget').value;
                const delayMs = Math.max(0, parseInt(box.querySelector('#devSeqAddDelay').value, 10) || 0);
                this.customSequence.push({ stateId, delayMs, target });
                this.renderSequencesContent();
            });
            box.querySelectorAll('[data-srun]').forEach((b) => {
                b.addEventListener('click', () => {
                    const st = this.customSequence[Number(b.dataset.srun)];
                    if (st) this.invokeState(st.stateId, st.target, true);
                });
            });
            box.querySelectorAll('[data-sdel]').forEach((b) => {
                b.addEventListener('click', () => {
                    this.customSequence.splice(Number(b.dataset.sdel), 1);
                    this.renderSequencesContent();
                });
            });
        },

        _esc(s) {
            return String(s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }
    };

    window.DevMode = DevMode;
    window.addEventListener('DOMContentLoaded', () => DevMode.init());
})();
