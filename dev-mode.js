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
            DevMode._internalModeSwitch = true;
            try {
                startModeByIndex(idx);
            } finally {
                DevMode._internalModeSwitch = false;
            }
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
        w.shieldHoldTimer = 0;
        w.shieldRechargeTimer = 0;
        w.onLadder = null;
        w.ladderCooldown = 0;
        w.ladderFreeHop = false;
        w.castTimer = 0;
        w.patchedCast = false;
        w.berkowiczCast = false;
        w.castMagicPatched = false;
        w.isWalkingInCast = false;
        w.caneVaultAnim = 0;
        w.airCaneWindup = 0;
        w.droppedStaff = null;
        w.castBrokenDownTimer = 0;
        w.castBrokenIdleTimer = 0;
        w.castPatchAnim = 0;
        w.castWarnCd = 0;
        w.meleeAnim = 0;
        w.meleeCd = 0;
        w.hatDropped = null;
        w.shieldPushCd = 0;
        w.knockbackTimer = 0;
        w.heldHeadphones = false;
        w.raisingHeadphones = false;
        w.raiseHeadphonesHoldTimer = 0;
        w.staffHpHop = null;
        w.headphonesMissing = false;
        w.wobbleAirTimer = 0;
        w.scoopAnim = 0;
        w.laughAnim = 0;
        w.laughCd = 0;
        w.earsCoverTimer = 0;
        w.pointEarTimer = 0;
        w.backfallTimer = 0;
        w.backfallImpactDone = false;
        w.backfallGetupTimer = 0;
        w.rollSpringTimer = 0;
        w.dashTripCd = 0;
        w.finishHimTimer = 0;
        w.deadPose = false;
        w.pettingOdiTimer = 0;
        if (typeof finisherEvent !== 'undefined') finisherEvent = null;
        droppedHeadphones = null;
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
            id: 'k_finisher_odi',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🎆 Finiszer: Petardowy piesek Odi!',
            desc: 'Korwin rzuca petardy w Nieuczesaną → gęsty siwy i czarny dym → wpada piesek Odi (pisk i szczekanie) → dym opada, Odi skacze do Korwina, Korwin go głaszcze, Nieuczesana leży z krzyżykami zamiast oczu',
            apply(w) {
                if (!w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || foe.isKorwin) return;
                finisherEvent = null;
                foe.deadPose = false;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                startOdiFinisher(w, foe);
            }
        },
        {
            id: 'k_finish_him_dizzy',
            group: 'korwin_magic',
            char: 'korwin',
            label: '💫 Finish Him! (Korwin chwieje się + korony)',
            desc: 'Ustawia Korwina na 1 HP tuż przed końcem — nie może sterować, chwieje się, wokół głowy kręcą się złote korony (gotowy na Finiszer Nieuczesanej)',
            apply(w) {
                if (!w.isKorwin) return;
                finisherEvent = null;
                w.deadPose = false;
                w.avadaDeadEyes = false;
                w.avadaFallTimer = 0;
                w.hp = 1;
                w.finishHimTimer = 4.6;
                w.devFinishPreview = true;
                w.vx = 0;
                w.y = GROUND_Y;
                w.onGround = true;
                w.say('O rany... kręci mi się w głowie...', 2.0);
            }
        },
        {
            id: 'n_finisher_avada',
            group: 'nieu',
            char: 'nieu',
            label: '🪄 Avada Kedavra (z kapeluszem)',
            desc: 'Finiszer Hermiony (1/8): z kapeluszem, bez gipsu, bez drabiny — bez teleportacji postaci',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                ladders = [];
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                foe.hatDropped = null;
                foe.droppedStaff = null;
                foe.castTimer = 0;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_cast',
            group: 'nieu',
            char: 'nieu',
            label: '🪄💥 Avada Kedavra (z gipsem)',
            desc: 'Finiszer Hermiony (2/8): z gipsem (wybucha!) i kapeluszem, bez drabiny',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                ladders = [];
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                foe.hatDropped = null;
                foe.droppedStaff = null;
                if (foe.castTimer <= 0) foe.castTimer = 10;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_ladder',
            group: 'nieu',
            char: 'nieu',
            label: '🪄🪜 Avada Kedavra (z drabiną)',
            desc: 'Finiszer Hermiony (3/8): z drabiną między nimi (przewraca się / leci na Korwina!), z kapeluszem, bez gipsu',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                foe.hatDropped = null;
                foe.droppedStaff = null;
                foe.castTimer = 0;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                const minX = Math.min(w.x, foe.x), maxX = Math.max(w.x, foe.x);
                if (!ladders.some((l) => l.state === 'standing' && l.x > minX + 18 && l.x < maxX - 18)) {
                    ladders = [{ owner: foe, x: (w.x + foe.x) * 0.5, topY: GROUND_Y - 145, height: 145, state: 'standing', abandoned: true, wobbleAmp: 0, wobblePhase: 0, fallAngle: 0, fallDir: 1, breakTimer: 0, splitOffset: 0, magicAlpha: 1 }];
                }
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_cast_ladder',
            group: 'nieu',
            char: 'nieu',
            label: '🪄💥🪜 Avada Kedavra (z gipsem + drabiną)',
            desc: 'Finiszer Hermiony (4/8): z gipsem (wybucha!), kapeluszem i drabiną między nimi',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                foe.hatDropped = null;
                foe.droppedStaff = null;
                if (foe.castTimer <= 0) foe.castTimer = 10;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                const minX = Math.min(w.x, foe.x), maxX = Math.max(w.x, foe.x);
                if (!ladders.some((l) => l.state === 'standing' && l.x > minX + 18 && l.x < maxX - 18)) {
                    ladders = [{ owner: foe, x: (w.x + foe.x) * 0.5, topY: GROUND_Y - 145, height: 145, state: 'standing', abandoned: true, wobbleAmp: 0, wobblePhase: 0, fallAngle: 0, fallDir: 1, breakTimer: 0, splitOffset: 0, magicAlpha: 1 }];
                }
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_nohat',
            group: 'nieu',
            char: 'nieu',
            label: '🪄🎩❌ Avada Kedavra (bez kapelusza)',
            desc: 'Finiszer Hermiony (5/8): bez kapelusza (strącony wcześniej), bez gipsu, bez drabiny',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                ladders = [];
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                if (!foe.hatDropped) foe.hatDropped = { x: Math.max(60, foe.x - 85), y: GROUND_Y - 8, vx: 0, vy: 0, rot: -1.1, vrot: 0, onGround: true };
                foe.droppedStaff = null;
                foe.castTimer = 0;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_cast_nohat',
            group: 'nieu',
            char: 'nieu',
            label: '🪄💥🎩❌ Avada Kedavra (z gipsem, bez kapelusza)',
            desc: 'Finiszer Hermiony (6/8): z gipsem (wybucha!) i bez kapelusza, bez drabiny',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                ladders = [];
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                if (!foe.hatDropped) foe.hatDropped = { x: Math.max(60, foe.x - 85), y: GROUND_Y - 8, vx: 0, vy: 0, rot: -1.1, vrot: 0, onGround: true };
                foe.droppedStaff = null;
                if (foe.castTimer <= 0) foe.castTimer = 10;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_ladder_nohat',
            group: 'nieu',
            char: 'nieu',
            label: '🪄🪜🎩❌ Avada Kedavra (z drabiną, bez kapelusza)',
            desc: 'Finiszer Hermiony (7/8): z drabiną między nimi, bez kapelusza i bez gipsu',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                if (!foe.hatDropped) foe.hatDropped = { x: Math.max(60, foe.x - 85), y: GROUND_Y - 8, vx: 0, vy: 0, rot: -1.1, vrot: 0, onGround: true };
                foe.droppedStaff = null;
                foe.castTimer = 0;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                const minX = Math.min(w.x, foe.x), maxX = Math.max(w.x, foe.x);
                if (!ladders.some((l) => l.state === 'standing' && l.x > minX + 18 && l.x < maxX - 18)) {
                    ladders = [{ owner: foe, x: (w.x + foe.x) * 0.5, topY: GROUND_Y - 145, height: 145, state: 'standing', abandoned: true, wobbleAmp: 0, wobblePhase: 0, fallAngle: 0, fallDir: 1, breakTimer: 0, splitOffset: 0, magicAlpha: 1 }];
                }
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finisher_avada_cast_ladder_nohat',
            group: 'nieu',
            char: 'nieu',
            label: '🪄💥🪜🎩❌ Avada Kedavra (gips + drabina, bez kapelusza)',
            desc: 'Finiszer Hermiony (8/8): z gipsem (wybucha!), drabiną między nimi i bez kapelusza',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                finisherEvent = null;
                foe.deadPose = false;
                foe.avadaDeadEyes = false;
                foe.avadaFallTimer = 0;
                if (!foe.hatDropped) foe.hatDropped = { x: Math.max(60, foe.x - 85), y: GROUND_Y - 8, vx: 0, vy: 0, rot: -1.1, vrot: 0, onGround: true };
                foe.droppedStaff = null;
                if (foe.castTimer <= 0) foe.castTimer = 10;
                foe.hp = 1;
                foe.finishHimTimer = 4.6;
                const minX = Math.min(w.x, foe.x), maxX = Math.max(w.x, foe.x);
                if (!ladders.some((l) => l.state === 'standing' && l.x > minX + 18 && l.x < maxX - 18)) {
                    ladders = [{ owner: foe, x: (w.x + foe.x) * 0.5, topY: GROUND_Y - 145, height: 145, state: 'standing', abandoned: true, wobbleAmp: 0, wobblePhase: 0, fallAngle: 0, fallDir: 1, breakTimer: 0, splitOffset: 0, magicAlpha: 1 }];
                }
                startAvadaFinisher(w, foe);
            }
        },
        {
            id: 'n_finish_him_dizzy',
            group: 'nieu',
            char: 'nieu',
            label: '💫 Finish Her! (chwieje się + grzebienie)',
            desc: 'Ustawia Nieuczesaną na 1 HP tuż przed końcem — nie może sterować, chwieje się, wokół głowy kręcą się grzebienie (gotowa na Finiszer Korwina)',
            apply(w) {
                if (w.isKorwin) return;
                finisherEvent = null;
                w.deadPose = false;
                w.hp = 1;
                w.finishHimTimer = 4.6;
                w.devFinishPreview = true;
                w.vx = 0;
                w.y = GROUND_Y;
                w.onGround = true;
                w.say('Ojoj... kręci mi się w głowie...', 2.0);
            }
        },
        {
            id: 'k_backfall_roll',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🌀 Upadek na plecy (↓ / S = wybicie laską)',
            desc: 'Stan fizycznego przewracania się na plecy po poziomym przeskoku Nieuczesanej — wciśnij ↓ lub S by odbić laską i wstać z wyskokiem',
            apply(w) {
                if (!w.isKorwin) return;
                w.onLadder = null;
                w.y = GROUND_Y;
                w.onGround = true;
                w.backfallTimer = 0.85;
                w.backfallImpactDone = false;
                w.backfallDir = -w.facing;
                w.vx = w.backfallDir * 245;
                w.say('Ojej! Zakręciło mi się!', 1.1);
            }
        },
        {
            id: 'k_backfall_vault',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🦯 Wybicie na lasce (przy upadku na plecy)',
            desc: 'Fizyczny fikołek po ziemi + wbicie laski w podłoże i sprężyste wybicie w górę z upadku na plecy (↓ / S)',
            apply(w) {
                if (!w.isKorwin) return;
                w.onLadder = null;
                w.droppedStaff = null;
                w.fajajajStaff = null;
                w.y = GROUND_Y;
                w.onGround = true;
                w.backfallDir = -w.facing;
                w.triggerBackfallCaneVault();
            }
        },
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
                w.berkowiczCast = false;
                w.castTimer = 5.2;
                w.y = GROUND_Y;
                w.onGround = true;
                w.say('Posklejany! Na połatany gips!', 1.35);
                addFloatingText(w.x, w.y - 98, '🩹 POŁATANY GIPS!', '#fde047', 14);
            }
        },
        {
            id: 'k_berkowicz_run',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🏃 Berkowicz nakłada gips (wypada patelnia)',
            desc: 'Korwin nie łata gipsu magią → poseł Konrad Berkowicz wbiega od strony Korwina, owija nogę (wypełnia pasek!), a przy ucieczce wypada mu patelnia spod marynarki',
            apply(w) {
                if (!w.isKorwin) return;
                if (typeof droppedPan !== 'undefined') droppedPan = null;
                w.onLadder = null;
                w.y = GROUND_Y;
                w.vy = 0;
                w.onGround = true;
                w.castTimer = 5.2;
                w.patchedCast = false;
                w.berkowiczCast = false;
                w.castMagicPatched = false;
                w._aiWaitForBerkowicz = true;
                w.castBrokenDownTimer = w.castBrokenMaxTimer;
                w.castBrokenIdleTimer = 2.3;
                w.droppedStaff = { x: w.x + w.facing * 52, y: GROUND_Y - 6, vx: 0, vy: 0, angle: 0.2, spin: 0, onGround: true, caught: false };
                if (typeof spawnBerkowiczHelper === 'function') spawnBerkowiczHelper(w);
                w.say('Panie Konradzie, ratunku!', 1.4);
            }
        },
        {
            id: 'k_berkowicz_run_repeat',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🍳 Berkowicz powtórny (zbiera patelnię)',
            desc: 'Podkłada losowo patelnię na planszy po stronie Korwina → Berkowicz przybiega ponownie robić gips, NIE wypada mu druga patelnia, tylko podnosi leżącą i zmyka!',
            apply(w) {
                if (!w.isKorwin) return;
                w.onLadder = null;
                w.y = GROUND_Y;
                w.vy = 0;
                w.onGround = true;
                w.castTimer = 5.2;
                w.patchedCast = false;
                w.berkowiczCast = false;
                w.castMagicPatched = false;
                w._aiWaitForBerkowicz = true;
                w.castBrokenDownTimer = w.castBrokenMaxTimer;
                w.castBrokenIdleTimer = 2.3;
                w.droppedStaff = { x: w.x + w.facing * 52, y: GROUND_Y - 6, vx: 0, vy: 0, angle: 0.2, spin: 0, onGround: true, caught: false };
                // Podkłada patelnię w losowym miejscu po stronie Korwina
                const panX = w.slot === 1
                    ? Math.round(95 + Math.random() * 260)
                    : Math.round(WORLD_W - 95 - Math.random() * 260);
                droppedPan = {
                    x: panX,
                    y: GROUND_Y - 4,
                    vx: 0,
                    vy: 0,
                    rot: 0,
                    vrot: 0,
                    onGround: true
                };
                if (typeof spawnBerkowiczHelper === 'function') spawnBerkowiczHelper(w);
                w.say('Panie Konradzie, jeszcze raz gips!', 1.4);
            }
        },
        {
            id: 'k_cast_berkowicz',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🩹 Gips od Berkowicza (nieidealny)',
            desc: 'Nieidealny (ale działający!) gips od posła Berkowicza: bułowaty, z taśmą, wystającym palcem i powiewającym końcem bandaża',
            apply(w) {
                if (!w.isKorwin) return;
                w.castBrokenDownTimer = 0;
                w.droppedStaff = null;
                w.patchedCast = false;
                w.berkowiczCast = true;
                w.castTimer = 6.5;
                w.y = GROUND_Y;
                w.onGround = true;
                w.say('Krzywo, panie Konradzie, ale działa!', 1.55);
                addFloatingText(w.x, w.y - 98, '🩹 GIPS OD BERKOWICZA! (NIEIDEALNY, ALE DZIAŁA)', '#fde047', 13.5);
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
            label: '🟠 FAJAJAJAJ!! (stopień 3 — L ×3)',
            desc: 'Pełne falujące FAJAJAJAJ!! (74 dmg, clash 10, CD 1.35s)',
            apply(w) {
                if (!w.isKorwin) return;
                w.fajajajCd = 0;
                w.fireFajajaj(3);
            }
        },
        {
            id: 'k_steal_headphones',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🎧 Zabierz słuchawki na laskę',
            desc: 'Zbliża i zabiera słuchawki Nieuczesanej na czubek laski (trzymaj S by podnieść wysoko!)',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                korwin.x = mid - 40; nieu.x = mid + 40;
                korwin.y = GROUND_Y; nieu.y = GROUND_Y;
                korwin.meleeCd = 0;
                droppedHeadphones = null;
                nieu.headphonesMissing = false;
                korwin.stealHeadphones(nieu);
            }
        },
        {
            id: 'k_raise_headphones',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🎧 Laska ze słuchawkami w górę',
            desc: 'Stawia Korwina ze słuchawkami na lasce podniesionej wysoko nad głowę',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                droppedHeadphones = null;
                korwin.heldHeadphones = true;
                korwin.raisingHeadphones = true;
                korwin.raiseHeadphonesHoldTimer = 2.0;
                nieu.headphonesMissing = true;
            }
        },
        {
            id: 's_headphones_ground',
            group: 'shared',
            char: 'any',
            label: '🎧 Słuchawki na ziemi',
            desc: 'Kładzie słuchawki na ziemi — Nieuczesana może odebrać, Korwin podnieść laską',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                korwin.heldHeadphones = false;
                korwin.raisingHeadphones = false;
                nieu.headphonesMissing = true;
                droppedHeadphones = {
                    owner: nieu,
                    x: WORLD_W * 0.5,
                    y: GROUND_Y - 10,
                    vx: 0, vy: 0, rot: 0, vrot: 0,
                    onGround: true,
                    pickupGrace: 0
                };
            }
        },
        {
            id: 'k_shield_push',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🛡️ Odepchnięcie tarczą (z bliska)',
            desc: 'Zbliża rywala w zasięg tarczy (70px) i aktywuje dynamiczne odepchnięcie',
            apply(w) {
                if (!w.isKorwin) return;
                const foe = getFoeOf(w);
                if (foe) {
                    const mid = WORLD_W * 0.5;
                    w.x = mid - 35; foe.x = mid + 35;
                    w.y = GROUND_Y; foe.y = GROUND_Y;
                    w.shieldEnergy = w.shieldMaxEnergy;
                    w.shieldDepleted = false;
                    w.shieldPushCd = 0;
                    w.update(0.02, { left:false, right:false, jump:false, down:false, atk1Held:false, atk1Taps:0, atk2:false, atk2Taps:0, def:true }, foe);
                }
            }
        },
        {
            id: 'k_melee_spank',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🦯 Pac laską w pupę (z bliska)',
            desc: 'Zbliża na 80px i uderza laską (-28 HP, -1 punkt Wyrzutu Emocji)',
            apply(w) {
                if (!w.isKorwin) return;
                const foe = getFoeOf(w);
                if (foe) {
                    const mid = WORLD_W * 0.5;
                    w.x = mid - 40;
                    foe.x = mid + 40;
                    w.y = GROUND_Y;
                    foe.y = GROUND_Y;
                    w.meleeCd = 0;
                    w.performKorwinCloseSpank(foe);
                }
            }
        },
        {
            id: 'k_no_hat',
            group: 'korwin_ladder',
            char: 'korwin',
            label: '🎩 Bez kapelusza (cylinder na ziemi)',
            desc: 'Kładzie cylinder obok Korwina — traci Proszę Pana i drabinę aż przejdzie po niego',
            apply(w) {
                if (!w.isKorwin) return;
                w.hatDropped = {
                    x: Math.max(60, Math.min(WORLD_W - 60, w.x - w.facing * 95)),
                    y: GROUND_Y - 12,
                    vx: 0,
                    vy: 0,
                    rot: 0,
                    vrot: 0,
                    onGround: true
                };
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
            label: '🛡️ Tarcza Logiki i Argumentów (użycie 100%)',
            desc: 'Aktywuje i podtrzymuje tarczę na 100% przez 2.2s (argument pojawia się dopiero przy odbiciu ciosu)',
            apply(w) {
                if (!w.isKorwin) return;
                w.shieldEnergy = w.shieldMaxEnergy;
                w.shieldDepleted = false;
                w.shieldActive = true;
                w.shieldHoldTimer = 2.2;
                w.say('LOGIKA I ARGUMENTY CHROŃCIE!', 1.2);
            }
        },
        {
            id: 'k_shield_block',
            group: 'korwin_magic',
            char: 'korwin',
            label: '⚖️ Tarcza + blok ataku (argument przy zwarciu)',
            desc: 'Stawia tarczę Korwina i wysyła w nią zaklęcie rywala — w punkcie zwarcia wyskakuje logiczny argument odbijający atak!',
            apply(w, foe) {
                if (!w.isKorwin) return;
                w.shieldEnergy = w.shieldMaxEnergy;
                w.shieldDepleted = false;
                w.shieldActive = true;
                w.shieldHoldTimer = 2.2;
                if (foe) {
                    foe.x = Math.max(80, Math.min(WORLD_W - 80, w.x + w.facing * 200));
                    foe.facing = -w.facing;
                    if (typeof foe.fireSingleNieuBolt === 'function' && !foe.isKorwin) {
                        foe.fireSingleNieuBolt(0, 1, ++foe.burstCounter);
                    } else {
                        w.takeDamage(28, -w.facing * 40, false);
                    }
                } else {
                    w.takeDamage(28, -w.facing * 40, false);
                }
            }
        },
        {
            id: 'k_shield_low',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🛡️ Tarcza (1/4 energii)',
            desc: 'Ustawia energię tarczy na 25% (1 z 4 etapów) i podtrzymuje ją przez 2s',
            apply(w) {
                if (!w.isKorwin) return;
                w.shieldEnergy = w.shieldStageEnergy;
                w.shieldDepleted = false;
                w.shieldActive = true;
                w.shieldHoldTimer = 2.0;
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
            id: 'n_crazy_laugh_left',
            group: 'nieu',
            char: 'nieu',
            label: '🤪 Śmiech (lewe ucho → odskok!)',
            desc: 'Ustawia Korwina twarzą w lewo (odsłonięte lewe ucho) — łapie się za uszy i odskakuje',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                nieu.x = mid - 40; korwin.x = mid + 40;
                korwin.facing = -1; nieu.facing = 1;
                korwin.y = GROUND_Y; nieu.y = GROUND_Y;
                nieu.laughCd = 0;
                nieu.performCrazyLaugh(korwin);
            }
        },
        {
            id: 'n_crazy_laugh_right',
            group: 'nieu',
            char: 'nieu',
            label: '👂 Śmiech (prawe ucho → nie słyszy!)',
            desc: 'Ustawia Korwina twarzą w prawo (odsłonięte prawe głuche ucho) — wskazuje palcem na ucho i nie słyszy',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                korwin.x = mid - 40; nieu.x = mid + 40;
                korwin.facing = 1; nieu.facing = -1;
                korwin.y = GROUND_Y; nieu.y = GROUND_Y;
                nieu.laughCd = 0;
                nieu.performCrazyLaugh(korwin);
            }
        },
        {
            id: 'n_steal_hat',
            group: 'nieu',
            char: 'nieu',
            label: '🎩 Zabierz kapelusz (z bliska)',
            desc: 'Zbliża na 80px i strąca cylinder Korwinowi (-24 HP, -1 AJSEM, blokuje Proszę Pana i drabinę)',
            apply(w) {
                if (w.isKorwin) return;
                const foe = getFoeOf(w);
                if (foe) {
                    const mid = WORLD_W * 0.5;
                    foe.x = mid - 40;
                    w.x = mid + 40;
                    w.y = GROUND_Y;
                    foe.y = GROUND_Y;
                    w.meleeCd = 0;
                    w.performNieuHatSteal(foe);
                }
            }
        },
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
            id: 'n_reclaim_headphones_ground',
            group: 'nieu',
            char: 'nieu',
            label: '🎧 Odzysk słuchawek: z ziemi',
            desc: 'Słuchawki leżą na ziemi — Nieuczesana podbiega po nie i odzyskuje je przechodząc przez nie',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                korwin.heldHeadphones = false;
                korwin.raisingHeadphones = false;
                korwin.raiseHeadphonesHoldTimer = 0;
                korwin.x = 240;
                nieu.x = 528;
                nieu.facing = -1;
                nieu.y = GROUND_Y;
                nieu.onGround = true;
                nieu.headphonesMissing = true;
                droppedHeadphones = { owner: nieu, x: 486, y: GROUND_Y - 10, vx: 0, vy: 0, rot: 0, vrot: 0, onGround: true, pickupGrace: 0 };
                nieu.vx = -360;
                nieu.dashTimer = 0.16;
                nieu.say('Moje słuchawki na ziemi! Biorę!', 1.2);
            }
        },
        {
            id: 'n_reclaim_headphones_low_staff',
            group: 'nieu',
            char: 'nieu',
            label: '🎧 Odzysk słuchawek: z opuszczonej laski',
            desc: 'Korwin trzyma słuchawki na lasce na normalnej wysokości (bez unoszenia) — Nieuczesana sięga je z bliska',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                droppedHeadphones = null;
                korwin.x = 450;
                korwin.y = GROUND_Y;
                korwin.onGround = true;
                korwin.facing = 1;
                korwin.heldHeadphones = true;
                korwin.raisingHeadphones = false;
                korwin.raiseHeadphonesHoldTimer = 0;
                korwin.meleeCd = 0;
                nieu.x = 492;
                nieu.y = GROUND_Y;
                nieu.onGround = true;
                nieu.facing = -1;
                nieu.headphonesMissing = true;
                nieu.say('Oddawaj słuchawki z tej laski! 🎧', 1.2);
            }
        },
        {
            id: 'n_reclaim_headphones_fast_jump',
            group: 'nieu',
            char: 'nieu',
            label: '🎧 Odzysk słuchawek: szybki skok (laska w górze w locie!)',
            desc: 'Korwin skacze z wystawioną wysoko w górę laską ze słuchawkami — Nieuczesana odpala szybki skok w górę (↑+Num3), dogania czubek laski i ściąga je w powietrzu!',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                droppedHeadphones = null;
                korwin.x = 460;
                korwin.y = GROUND_Y - 30;
                korwin.vx = 0;
                korwin.vy = -420;
                korwin.onGround = false;
                korwin.facing = 1;
                korwin.heldHeadphones = true;
                korwin.raisingHeadphones = true;
                korwin.raiseHeadphonesHoldTimer = 1.5;
                korwin.meleeCd = 0;
                korwin.say('Skaczę z laską w górze! Nie sięgniesz!', 1.2);

                nieu.x = 478;
                nieu.y = GROUND_Y;
                nieu.vx = -25;
                nieu.vy = -900;
                nieu.onGround = false;
                nieu.crouching = false;
                nieu.facing = -1;
                nieu.headphonesMissing = true;
                nieu.invulnTimer = 0.25;
                jumpRings.push({ x: nieu.x, y: GROUND_Y, r: 16, life: 0.28, maxLife: 0.28 });
                sound.playFastJump();
                nieu.say('SZYBKI SKOK!! ŁAPIĘ SŁUCHAWKI! ⬆️🎧', 1.3);
                addFloatingText(nieu.x, nieu.y - 96, '⬆️ SZYBKI SKOK PO SŁUCHAWKI!', '#f472b6', 13);
            }
        },
        {
            id: 'n_reclaim_headphones_hit_drop',
            group: 'nieu',
            char: 'nieu',
            label: '🎧 Odzysk słuchawek: trafienie Korwina w locie → spadają',
            desc: 'Korwin skacze z laską w górze, a Nieuczesana trafia go w locie — Korwin chwieje się, zaczyna spadać i upuszcza słuchawki na ziemię!',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                droppedHeadphones = null;
                korwin.x = 420;
                korwin.y = GROUND_Y - 78;
                korwin.vx = 0;
                korwin.vy = -340;
                korwin.onGround = false;
                korwin.facing = 1;
                korwin.heldHeadphones = true;
                korwin.raisingHeadphones = true;
                korwin.raiseHeadphonesHoldTimer = 1.5;
                korwin.shieldActive = false;

                nieu.x = 585;
                nieu.y = GROUND_Y - 72;
                nieu.vy = -120;
                nieu.onGround = false;
                nieu.facing = -1;
                nieu.headphonesMissing = true;
                projectiles.push({
                    owner: nieu,
                    isKorwin: false,
                    x: nieu.x - 28,
                    y: korwin.y - 44,
                    baseY: korwin.y - 44,
                    vx: -540,
                    vy: 0,
                    radius: 12,
                    dmg: 14,
                    clashHP: 2,
                    maxClashHP: 2,
                    color: '#f472b6',
                    core: '#fdf2f8',
                    label: '_-^',
                    stage: 0,
                    knock: -35,
                    fromHigh: false,
                    isFajajaj: false,
                    isUnstableFajajaj: false,
                    isEmotionBurst: false,
                    burstSize: 1,
                    burstId: ++nieu.burstCounter,
                    trail: [{ x: nieu.x - 28, y: korwin.y - 44 }],
                    life: 1.8
                });
                nieu.say('Trafię go w locie to upuści słuchawki! ⚡', 1.3);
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
            id: 'n_electoral_threshold',
            group: 'nieu',
            char: 'nieu',
            label: '📉 Próg Wyborczy 5% → 4.9% (prowokacja)',
            desc: 'Nieuczesana zadaje kontrowersyjne pytanie (trzymaj Z / Num1 z dystansu), Korwin śmiało odpowiada i sam idzie do przodu prosto na 5% próg, potyka się na twarz i wyświetla się 4.9%!',
            apply(w) {
                if (w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe || !foe.isKorwin) return;
                electoralThreshold = null;
                foe.faceplantTimer = 0;
                foe.thresholdWalkTimer = 0;
                foe.onLadder = null;
                foe.y = GROUND_Y;
                foe.onGround = true;
                w.thresholdCd = 0;
                castElectoralThreshold(w, foe);
            }
        },
        {
            id: 'k_shield_wall_launch',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🛡️💥 Wybicie tarczą ze ściany (ratunek w locie!)',
            desc: 'Ustawia rywala pod prawą ścianą i uderza tarczą Korwina -> wyrzut w powietrze (twardy upadek -32 HP, chyba że Nieuczesana użyje szybkiego ruchu C/Num3 albo Korwin przywoła drabinę ↑+↓)',
            apply(w) {
                if (!w.isKorwin) return;
                const foe = w === p1 ? p2 : p1;
                if (!foe) return;
                foe.x = WORLD_W - 68;
                foe.y = GROUND_Y;
                foe.onGround = true;
                foe.onLadder = null;
                foe.wallLaunchTimer = 0;
                w.x = WORLD_W - 135;
                w.y = GROUND_Y;
                w.onGround = true;
                w.facing = 1;
                w.shieldEnergy = w.shieldMaxEnergy;
                w.shieldDepleted = false;
                w.shieldPushCd = 0;
                w.shieldActive = true;
                w.shieldHoldTimer = 0.25;
            }
        },
        {
            id: 'k_new_party',
            group: 'korwin_magic',
            char: 'korwin',
            label: '🏛️ Załóż nową partię (wstanie z 4.9%)',
            desc: 'Korwin błyskawicznie zrywa się z twarzy po potknięciu o próg 4.9%, zakładając nową partię!',
            apply(w) {
                if (!w.isKorwin) return;
                w.foundNewParty();
            }
        },
        {
            id: 'n_foch_1',
            group: 'nieu',
            char: 'nieu',
            label: '😤 FOCH! (pozioma fala półłuk + ręce na piersi)',
            desc: 'Poziom 1 ataku emocji (X / Num2): pozioma fala półłuk, założone ręce na piersi i obrażony obrót głowy; ponowny klik w oknie 2s odpala mocniejsze „Hmph!!” z większym wywinięciem głowy',
            apply(w) {
                if (w.isKorwin) return;
                w.fireNieuFoch(1);
            }
        },
        {
            id: 'n_foch_2',
            group: 'nieu',
            char: 'nieu',
            label: '💢 WIELKI FOCH!! (poziom 2 — placeholder)',
            desc: 'Poziom 2 stopniowanego ataku emocji (podwójny klik X / Num2): silniejsza podwójna fala półłuk',
            apply(w) {
                if (w.isKorwin) return;
                w.fireNieuFoch(2);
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
            id: 's_photo_korwin_counter',
            group: 'shared',
            char: 'korwin',
            label: '🎩 Foto → „Zawsze się trochę...”',
            desc: 'W fazie POSE Korwin klika L/Num1 i mówi „Zawsze się trochę...” — odbiera Nieuczesanej 45 HP, udaremnia jej brednię i wraca na drabinę',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                korwin.x = mid - 28;
                nieu.x = mid + 28;
                korwin.y = GROUND_Y;
                nieu.y = GROUND_Y;
                photoEvent = null;
                korwin.say('Zawsze się trochę...', 1.8);
                nieu.say('CO?! PRZERWAŁ MI BREDNIĘ!! 😤', 1.5);
                nieu.takeDamage(45, (nieu.x < korwin.x ? -1 : 1) * 230, true);
                nieu.stunTimer = 1.1;
                sound.playCounterYell();
                addFloatingText(nieu.x, nieu.y - 108, '🎩 „ZAWSZE SIĘ TROCHĘ...” — BREDNIA UDAREMNIONA!', '#fde047', 14);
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
            id: 's_photo_refuse',
            group: 'shared',
            char: 'any',
            label: '💸 Odmowa Foto („Time is money!”)',
            desc: 'Nieuczesana prosi o drugie foto na cooldownie — Korwin odpowiada „Time is money!” i odmawia',
            apply() {
                const { korwin, nieu } = ensureKorwinAndNieu();
                const mid = WORLD_W * 0.5;
                korwin.x = mid - 50;
                nieu.x = mid + 50;
                korwin.y = GROUND_Y;
                nieu.y = GROUND_Y;
                nieu.fotoCd = Math.max(nieu.fotoCd, 6.0);
                nieu.say('Jeszcze jedno foto? 🥺📸', 1.1);
                korwin.castAnim = 0.24;
                korwin.say('Time is money!', 1.5);
                sound.tone(320, 210, 0.12, 'triangle', 0.09);
                addFloatingText(korwin.x, korwin.y - 104, `💸 TIME IS MONEY! (${nieu.fotoCd.toFixed(1)}s)`, '#fde047', 13);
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
                if (typeof berkowiczHelper !== 'undefined') berkowiczHelper = null;
                if (typeof droppedPan !== 'undefined') droppedPan = null;
            }
        },

        // ---------------- HUD GÓRNY — STANY I AKCJE ----------------
        {
            id: 'hud_hp_low',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '❤️ Krytyczne HP + paski (P1/P2)',
            desc: 'Ustawia niskie HP obu postaci (18 HP / 12 HP) i częściowe paski ładowania w górnym HUD',
            apply() {
                if (!p1 || !p2) return;
                p1.hp = 18;
                p2.hp = 12;
                p1.ajsemHits = 2;
                p1.fajajajQueued = 2;
                p2.emotionHits = 2;
                p2.fochLevel = 1;
            }
        },
        {
            id: 'hud_shield_cycle',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '🛡️ Cykl tarczy 4/4 → 2/4 → 0/4',
            desc: 'Przełącza poziomy energii Tarczy Logiki i Argumentów w górnym HUD (4/4 → 2/4 → 1/4 → 0/4)',
            apply() {
                if (!p1) return;
                const stage = p1.shieldStageEnergy || 1.25;
                const cur = Math.round(p1.shieldEnergy / stage);
                const next = cur >= 4 ? 2 : (cur >= 2 ? 1 : (cur >= 1 ? 0 : 4));
                p1.shieldEnergy = next * stage;
                p1.shieldDepleted = next === 0;
            }
        },
        {
            id: 'hud_spells_max',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '⚡ Pełne ładunki (AJSEM/FAJ/Wyrzut 3/3)',
            desc: 'Wypełnia na maksa paski AJSEM 3/3, FAJAJAJAJ 3/3 oraz Wyrzut Emocji 3/3 w HUD',
            apply() {
                if (!p1 || !p2) return;
                p1.ajsemHits = 3;
                p1.fajajajQueued = 3;
                p1.fajajajHoldTier = 3;
                p1.fajajajAnim = 0.6;
                p2.emotionHits = 3;
            }
        },
        {
            id: 'hud_cooldowns',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '⏱️ Aktywne kółka cooldownów (Drabina/⚧/Foto)',
            desc: 'Uruchamia wszystkie wskaźniki odnawiania w górnym HUD (Drabina, ⚧ Zamiana płci, Foto, Unik)',
            apply() {
                if (!p1 || !p2) return;
                p1.hatDropped = null;
                p1.castTimer = 0;
                p1.castBrokenDownTimer = 0;
                p1.ladderCooldown = 1.6;
                p1.proszepanaCd = 9.5;
                if (p2.isKorwin) {
                    p2.ladderCooldown = 1.4;
                    p2.proszepanaCd = 8.0;
                } else {
                    p2.dashCd = 0.55;
                    p2.fotoCd = 5.2;
                    p2.thresholdCd = 5.8;
                }
            }
        },
        {
            id: 'hud_no_hat_cast',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '🎩✕ Brak kapelusza + ⚧✕ + 🦴 Gips',
            desc: 'Pokazuje w HUD stany blokad Korwina (brak kapelusza 🎩✕, zablokowane ⚧✕ oraz czas gipsu)',
            apply() {
                if (!p1) return;
                p1.hatDropped = { x: Math.max(90, p1.x - 80), y: GROUND_Y, vx: 0, vy: 0, rot: 0.4, onGround: true };
                p1.castTimer = 6.2;
                p1.castBrokenDownTimer = 0;
            }
        },
        {
            id: 'hud_round_overtime',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '🏆 Runda 3 • Dogrywka (1:1)',
            desc: 'Ustawia wynik rund 1:1, rundę 3 (decydującą) i zegar 01:42 w środkowym HUD',
            apply() {
                if (typeof roundWins !== 'undefined') { roundWins.p1 = 1; roundWins.p2 = 1; }
                if (typeof currentRound !== 'undefined') currentRound = 3;
                if (typeof matchElapsed !== 'undefined') matchElapsed = 102;
            }
        },
        {
            id: 'hud_toggle_sound',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '🔊 Przełącz dźwięk (🔊 ↔ 🔇)',
            desc: 'Klika przycisk wyciszenia w górnym HUD — sprawdza zmianę ikony i żywego tooltipa',
            apply() {
                const btn = document.getElementById('soundToggleBtn');
                if (btn) btn.click();
            }
        },
        {
            id: 'hud_reset_normal',
            group: 'hud_ui',
            char: 'any',
            noReset: true,
            label: '↺ Normalny HUD (100% HP, Runda 1)',
            desc: 'Przywraca czysty stan górnego HUD: 100/100 HP, 4/4 tarcza, brak cooldownów, Runda 1 (0:0)',
            apply() {
                if (p1) { resetWizardStates(p1); p1.hp = MAX_HP; p1.shieldEnergy = p1.maxShieldEnergy; }
                if (p2) { resetWizardStates(p2); p2.hp = MAX_HP; p2.shieldEnergy = p2.maxShieldEnergy; }
                if (typeof roundWins !== 'undefined') { roundWins.p1 = 0; roundWins.p2 = 0; }
                if (typeof currentRound !== 'undefined') currentRound = 1;
                if (typeof matchElapsed !== 'undefined') matchElapsed = 0;
            }
        },

        // ---------------- MENU, PAUZA I ONLINE P2P — STANY I AKCJE ----------------
        {
            id: 'ui_menu_initial',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '📋 Menu główne (startowe)',
            desc: 'Otwiera ekran startowy Menu Głównego (bez aktywnej gry, bez przycisku ↩ Wróć)',
            apply() {
                if (window.OnlineP2P) { window.OnlineP2P.closeModal(); window.OnlineP2P.closeNickModal(); }
                if (typeof openMenu === 'function') openMenu();
            }
        },
        {
            id: 'ui_menu_from_match',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '↩ Menu z trakcie gry (przycisk Wróć)',
            desc: 'Otwiera Menu Główne w trakcie aktywnej walki — górny przycisk 📋 Menu zmienia się w ↩ Wróć',
            apply() {
                if (window.OnlineP2P) { window.OnlineP2P.closeModal(); window.OnlineP2P.closeNickModal(); }
                ensurePlaying();
                if (typeof openMenuDuringMatch === 'function') {
                    if (typeof menuOpenDuringMatch !== 'undefined' && menuOpenDuringMatch) resumeFromMenu();
                    openMenuDuringMatch();
                }
            }
        },
        {
            id: 'ui_pause_screen',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '⏸ Ekran Pauzy (górny ▶ Wznów)',
            desc: 'Zatrzymuje grę i otwiera nakładkę Pauzy — górny przycisk zmienia się w ▶ Wznów',
            apply() {
                if (window.OnlineP2P) { window.OnlineP2P.closeModal(); window.OnlineP2P.closeNickModal(); }
                ensurePlaying();
                if (gameState !== 'paused' && typeof togglePause === 'function') togglePause();
            }
        },
        {
            id: 'ui_resume_all',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '▶ Zamknij nakładki / Wznów grę',
            desc: 'Zamyka Menu, Pauzę, Game Over, modale Online P2P i wraca bezpośrednio na arenę',
            apply() {
                if (window.OnlineP2P) {
                    window.OnlineP2P.closeModal();
                    window.OnlineP2P.closeNickModal();
                    if (window.OnlineP2P.matchReadyGate) {
                        window.OnlineP2P.matchReadyGate.active = false;
                        if (typeof window.OnlineP2P._applyReadyGateOverlay === 'function') window.OnlineP2P._applyReadyGateOverlay();
                    }
                    window.OnlineP2P.pendingProposal = null;
                    window.OnlineP2P.pauseReq = null;
                    if (typeof window.OnlineP2P._renderProposalBar === 'function') window.OnlineP2P._renderProposalBar();
                }
                if (typeof menuOpenDuringMatch !== 'undefined' && menuOpenDuringMatch && typeof resumeFromMenu === 'function') {
                    resumeFromMenu();
                }
                ensurePlaying();
                if (typeof syncPauseBtnLabel === 'function') syncPauseBtnLabel();
            }
        },
        {
            id: 'ui_gameover_korwin',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '🏆 Koniec walki — Wygrana Korwina',
            desc: 'Wyświetla ekran podsumowania po wygranej Arcymaga Korwina (2:1)',
            apply() {
                ensurePlaying();
                if (typeof roundWins !== 'undefined') { roundWins.p1 = 2; roundWins.p2 = 1; }
                p1.hp = 42; p2.hp = 0;
                if (typeof showGameOver === 'function') showGameOver();
                else {
                    gameState = 'gameover';
                    document.getElementById('gameOverOverlay')?.classList.remove('hidden');
                }
            }
        },
        {
            id: 'ui_gameover_nieu',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '🏆 Koniec walki — Wygrana Nieuczesanej',
            desc: 'Wyświetla ekran podsumowania po wygranej Nieuczesanej (1:2)',
            apply() {
                ensurePlaying();
                if (typeof roundWins !== 'undefined') { roundWins.p1 = 1; roundWins.p2 = 2; }
                p1.hp = 0; p2.hp = 58;
                if (typeof showGameOver === 'function') showGameOver();
                else {
                    gameState = 'gameover';
                    document.getElementById('gameOverOverlay')?.classList.remove('hidden');
                }
            }
        },
        {
            id: 'ui_online_modal_create',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '🌐 Dialog Online P2P (Utwórz / Dołącz)',
            desc: 'Otwiera okno modalne tworzenia i dołączania do pokoju Online P2P (z nawigacją ↑/↓)',
            apply() {
                if (window.OnlineP2P && typeof window.OnlineP2P.openModal === 'function') {
                    window.OnlineP2P.closeNickModal();
                    window.OnlineP2P.openModal();
                }
            }
        },
        {
            id: 'ui_online_modal_nick',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '✏️ Dialog zmiany nicka (Online P2P)',
            desc: 'Otwiera okno modalne zmiany nicka gracza w trybie Online P2P',
            apply() {
                if (window.OnlineP2P && typeof window.OnlineP2P.openNickModal === 'function') {
                    window.OnlineP2P.closeModal();
                    window.OnlineP2P.openNickModal();
                }
            }
        },
        {
            id: 'ui_online_ready_gate',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '✅ Ekran Gotowości 2 Graczy (Ready Gate)',
            desc: 'Pokazuje nakładkę potwierdzenia gotowości obu graczy przed startem pojedynku Online P2P',
            apply() {
                if (!window.OnlineP2P) return;
                window.OnlineP2P.closeModal();
                window.OnlineP2P.closeNickModal();
                if (!window.OnlineP2P.isActive()) {
                    window.OnlineP2P.startDevOnlinePreset('p1_vs_bot');
                }
                window.OnlineP2P.matchReadyGate = { active: true, host: false, p2: true };
                if (typeof window.OnlineP2P._applyReadyGateOverlay === 'function') {
                    window.OnlineP2P._applyReadyGateOverlay();
                }
            }
        },
        {
            id: 'ui_online_proposal',
            group: 'ui_screens',
            char: 'any',
            noEnsurePlaying: true,
            label: '🤝 Pasek propozycji Online (Pauza / Restart)',
            desc: 'Pokazuje pasek akceptacji propozycji drugiego gracza (zgoda / odrzucenie) w pokoju Online P2P',
            apply() {
                if (!window.OnlineP2P) return;
                window.OnlineP2P.closeModal();
                if (!window.OnlineP2P.isActive()) {
                    window.OnlineP2P.startDevOnlinePreset('p1_vs_bot');
                }
                window.OnlineP2P.pauseReq = null;
                window.OnlineP2P.pendingProposal = { kind: 'restart', from: 'p2', timer: 12 };
                if (typeof window.OnlineP2P._renderProposalBar === 'function') {
                    window.OnlineP2P._renderProposalBar();
                }
            }
        },

        // ---------------- PANEL CZATU I ONLINE — STANY I AKCJE ----------------
        {
            id: 'chat_open_room',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🌐 Otwórz pokój (Host P1, slot P2 wolny)',
            desc: 'Uruchamia czysty lokalny pokój Online P2P z Hostem na P1, wolnym slotem P2 i 0 widzami',
            apply() {
                if (!window.OnlineP2P) return;
                window.OnlineP2P.joinOrCreateRoom('DEVCHAT', true, { autoShare: false, skipUrl: true });
                clearTimeout(window.OnlineP2P._probeTimeout);
                clearTimeout(window.OnlineP2P._probeRetryTimeout);
                window.OnlineP2P._becomeHost();
            }
        },
        {
            id: 'chat_p2_join',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '⚡ Wejście gracza P2 (żywy gracz)',
            desc: 'Symuluje dołączenie drugiego żywego gracza na slot P2 (aktualizuje listę obecnych i log czatu)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                if (onl.p2GuestId && onl.guests.has(onl.p2GuestId)) {
                    onl._appendSystemMsg('⚡ Gracz P2 już siedzi na slocie.');
                    return;
                }
                const pid = 'dev-p2-guest';
                const nick = 'Nieuczesana_PL';
                onl.botInP2 = false;
                onl.p2GuestId = pid;
                onl.guests.set(pid, { id: pid, nick, role: 'p2', ctrl: null, fast: null });
                onl._broadcastChat({ sys: true, text: `⚡ ${nick} dołączył(a) jako Gracz 2 (P2)!` });
                onl._broadcastRoster();
                onl._updateRoleUI();
            }
        },
        {
            id: 'chat_p2_afk',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '⏳ Symuluj AFK gracza P2 (25s → Wyrzuć)',
            desc: 'Ustawia brak aktywności P2 (25s), odblokowując u Hosta przycisk „Wyrzuć” przenoszący P2 na Widza',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                if (!onl.p2GuestId || !onl.guests.has(onl.p2GuestId)) {
                    const pid = 'dev-p2-guest';
                    onl.botInP2 = false;
                    onl.localP2 = false;
                    onl.p2GuestId = pid;
                    onl.guests.set(pid, { id: pid, nick: 'Nieuczesana_PL', role: 'p2', ctrl: null, fast: null });
                }
                onl.p2IdleSec = onl.AFK_LIMIT_SEC;
                onl.p2AfkKickUnlocked = true;
                onl._broadcastRoster();
                onl._appendSystemMsg(`⏳ Gracz P2 nieaktywny od ${onl.AFK_LIMIT_SEC}s — odblokowano przycisk „Wyrzuć” na slocie P2.`);
            }
        },
        {
            id: 'chat_p2_leave',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🔌 Wyjście gracza P2 (slot wolny)',
            desc: 'Symuluje rozłączenie gracza P2 — zwalnia slot P2 („Slot wolny”) i dodaje komunikat na czacie',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                if (onl.p2GuestId && onl.guests.has(onl.p2GuestId)) {
                    onl._onHostGuestLeft(onl.p2GuestId);
                } else {
                    onl.p2GuestId = null;
                    onl.botInP2 = false;
                    onl._broadcastRoster();
                    onl._updateRoleUI();
                }
            }
        },
        {
            id: 'chat_spec_join',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '👀 Wejście widza (+1 widz)',
            desc: 'Dodaje kolejnego widza/wyborcę do pokoju i wypisuje powitanie na czacie (można klikać wielokrotnie)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                const names = ['Radykalny_Prawicowiec', 'Wyborca_4.9%', 'Konfederata', 'Fan_Nieuczesanej', 'Drabiniarz', 'Hermiona_Fan', 'Gipsiarz', 'Odi_Petarda', 'Kuc_z_YouTube', 'Wolny_Rynek', 'Paróweczki_TV'];
                const existingSpecs = Array.from(onl.guests.values()).filter((g) => g.role === 'spec');
                const idx = existingSpecs.length;
                const nick = names[idx % names.length] + (idx >= names.length ? `_${idx + 1}` : '');
                const pid = `dev-spec-${Date.now().toString(36)}-${idx}`;
                onl.guests.set(pid, { id: pid, nick, role: 'spec', ctrl: null, fast: null });
                onl._broadcastChat({ sys: true, text: `👀 ${nick} dołączył(a) jako Widz!` });
                onl._broadcastRoster();
            }
        },
        {
            id: 'chat_spec_leave',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '👋 Wyjście widza (-1 widz)',
            desc: 'Symuluje wyjście ostatniego widza z widowni i zmniejsza licznik widzów',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                const specs = Array.from(onl.guests.values()).filter((g) => g.role === 'spec');
                if (specs.length === 0) {
                    onl._appendSystemMsg('👀 Brak widzów do usunięcia.');
                    return;
                }
                const last = specs[specs.length - 1];
                onl._onHostGuestLeft(last.id);
            }
        },
        {
            id: 'chat_spec_crowd',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🏟️ Tłum widzów (8 widzów + pełny czat)',
            desc: 'Wypełnia pokój 8 widzami, żywym P2 i serią wiadomości na czacie (test przewijania i liczników)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                // Zapewnij P2
                if (!onl.p2GuestId || !onl.guests.has(onl.p2GuestId)) {
                    const p2Id = 'dev-p2-guest';
                    onl.botInP2 = false;
                    onl.p2GuestId = p2Id;
                    onl.guests.set(p2Id, { id: p2Id, nick: 'Nieuczesana_PL', role: 'p2', ctrl: null, fast: null });
                }
                const crowd = ['Wyborca_4.9%', 'Konfederata', 'Fan_Nieuczesanej', 'Drabiniarz', 'Hermiona_Fan', 'Gipsiarz', 'Odi_Petarda', 'Wolny_Rynek'];
                // Usuń stare dev-spec i dodaj dokładnie 8
                for (const [k, g] of Array.from(onl.guests.entries())) {
                    if (g.role === 'spec' && k.startsWith('dev-spec-')) onl.guests.delete(k);
                }
                crowd.forEach((nick, i) => {
                    onl.guests.set(`dev-spec-crowd-${i}`, { id: `dev-spec-crowd-${i}`, nick, role: 'spec', ctrl: null, fast: null });
                });
                onl._broadcastRoster();
                onl._updateRoleUI();
                const msgs = [
                    { sys: true, text: '🏟️ Na widownię weszło 8 widzów!' },
                    { role: 'p1', nick: onl.nick, text: 'AJSEM TIBITI OOOOO!! 🎩🪜' },
                    { role: 'p2', nick: 'Nieuczesana_PL', text: 'Nienoalejakto, dawaj na foto! 📸⚡' },
                    { role: 'spec', nick: 'Wyborca_4.9%', text: '4.9% znowu blisko progu 😂📉' },
                    { role: 'spec', nick: 'Odi_Petarda', text: 'Dawaj finiszera z Odim! 🐾🧨' },
                    { role: 'spec', nick: 'Hermiona_Fan', text: 'Avada Kedavra na koniec rundy! ✨' }
                ];
                msgs.forEach((m) => onl._appendChatMsg(m));
            }
        },
        {
            id: 'chat_host_stepdown',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🪑 Host ustępuje P1 (Widz + Bot vs Bot)',
            desc: 'Przełącza Hosta w rolę Widza i sadza Boty na P1/P2 (sprawdza układ przycisków Usiądź/Wyrzuć/Bot)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                onl.hostInP1 = false;
                onl.botInP1 = true;
                if (!onl.p2GuestId) onl.botInP2 = true;
                onl._setStatus('ok', `Host (Widz • Bot vs Bot) • Pokój ${onl.roomId}`);
                onl._broadcastChat({ sys: true, text: `👀 ${onl.nick} ustąpił(a) miejsca P1 — tryb pokazowy Bot vs Bot!` });
                onl._broadcastRoster();
                onl._updateRoleUI();
            }
        },
        {
            id: 'chat_bot_sub_p1',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🤖 Zastępstwo Bota za P1 (Gracz + 🤖)',
            desc: 'Przełącza zastępstwo Bota na slocie P1 przy zachowaniu statusu gracza (Nick (Ty) + 🤖)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                onl.hostInP1 = true;
                onl.toggleBotInP1();
            }
        },
        {
            id: 'chat_local_p2',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '⌨️ Posadź gracza obok na P2 (1 kl.)',
            desc: 'Przełącza tryb 2 graczy na 1 klawiaturze w pokoju Online (Host na P1 + gracz obok na P2)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                if (onl.p2GuestId && onl.guests.has(onl.p2GuestId)) onl._onHostGuestLeft(onl.p2GuestId);
                onl.toggleLocalP2();
            }
        },
        {
            id: 'chat_send_msgs',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '💬 Wyślij serię wiadomości (P1 / P2 / Widz)',
            desc: 'Dodaje na czat kolorowe wiadomości od P1, P2, Widza oraz komunikat systemowy',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                const batch = [
                    { role: 'p1', nick: onl.nick, text: 'PROSZĘ PANI!! Tarcza Logiki i Argumentów! 🛡️' },
                    { role: 'p2', nick: 'Nieuczesana_PL', text: 'Foch! A czy za Hitlera podatki były niższe? 💢' },
                    { role: 'spec', nick: 'Drabiniarz', text: 'W+S w locie i drabina stoi! 🪜🔥' },
                    { sys: true, text: '🔔 Nowa runda rozpoczęta — 2 graczy online.' }
                ];
                batch.forEach((m) => onl._appendChatMsg(m));
            }
        },
        {
            id: 'chat_status_cycle',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '📶 Cykl statusu (OK → Łączenie → Błąd)',
            desc: 'Przełącza kropkę i etykietę statusu połączenia w nagłówku panelu Online (zielony / żółty / czerwony)',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                const dot = document.getElementById('onlStatusDot');
                const cur = dot?.classList.contains('wait') ? 'wait' : (dot?.classList.contains('err') ? 'err' : 'ok');
                if (cur === 'ok') {
                    onl._setStatus('wait', `Łączenie P2P z pokojem ${onl.roomId}...`);
                } else if (cur === 'wait') {
                    onl._setStatus('err', `Utracono połączenie WebRTC (${onl.roomId})`);
                } else {
                    onl._setStatus('ok', `Host (P1) • Pokój ${onl.roomId}`);
                }
            }
        },
        {
            id: 'chat_clear_log',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🧹 Wyczyść czat i usuń widzów',
            desc: 'Czyści historię wiadomości w panelu czatu i usuwa wszystkich symulowanych widzów',
            apply() {
                const onl = ensureDevOnlineHost();
                if (!onl) return;
                for (const [k, g] of Array.from(onl.guests.entries())) {
                    if (g.role === 'spec') onl.guests.delete(k);
                }
                const log = document.getElementById('onlChatLog');
                if (log) log.innerHTML = '';
                onl._broadcastRoster();
                onl._appendSystemMsg('🧹 Czat wyczyszczony.');
            }
        },
        {
            id: 'chat_leave_room',
            group: 'online_chat',
            char: 'any',
            noEnsurePlaying: true,
            label: '🚪 Opuść pokój Online (zamknij czat)',
            desc: 'Rozłącza pokój Online P2P i chowa panel czatu (powrót do trybu offline)',
            apply() {
                if (window.OnlineP2P && typeof window.OnlineP2P.disconnect === 'function') {
                    window.OnlineP2P.disconnect(true);
                }
            }
        }
    ];

    const STATE_MAP = Object.fromEntries(STATE_CATALOG.map((s) => [s.id, s]));

    function ensureDevOnlineHost() {
        const onl = window.OnlineP2P;
        if (!onl) return null;
        if (!onl.isActive() || onl.role !== 'host') {
            onl.joinOrCreateRoom('DEVCHAT', true, { autoShare: false, skipUrl: true });
            clearTimeout(onl._probeTimeout);
            clearTimeout(onl._probeRetryTimeout);
            onl._becomeHost();
        }
        return onl;
    }

    // Mapa: jak WPROST w grze wywołać dany stan (klawisze / warunek)
    const STATE_TRIGGERS = {
        k_finisher_odi: 'W decydującej rundzie sprowadź Nieuczesaną do 1 HP (chwieje się z grzebieniami) → naciśnij Z / X (lub L / ;)',
        n_finish_him_dizzy: 'Sprowadź HP Nieuczesanej do 0 w decydującej rundzie (Korwin ma już 1 wygraną rundę lub trwa dogrywka)',
        k_backfall_roll: 'Poziomy dash (C / Num3) Nieuczesanej po ziemi przez Korwina → wciśnij ↓ (lub S) w trakcie upadku na plecy',
        k_backfall_vault: 'W trakcie upadku na plecy po przeskoku Nieuczesanej wciśnij ↓ (lub S) mając laskę → niski fikołek po ziemi i sprężyste wybicie na lasce',
        k_on_ladder: 'W + S (↑ + ↓) w locie (bez gipsu i z kapeluszem)',
        k_ladder_abandoned: 'Zejdź (A/D) lub zeskocz (W) z drabiny',
        k_ladder_wobble: '1 spell Nieuczesanej w stojącą drabinę',
        k_ladder_broken: 'Porcja 2 speli Nieuczesanej w drabinę',
        k_ladder_fall_cast: 'Porcja 3 speli lub wbiegnięcie Nieuczesanej w drabinę',
        k_cast_fresh: 'Wywrotka z drabiny (8.5s gipsu)',
        k_cast_walk: 'Ruch A/D mając gips na nodze',
        k_cast_vault: 'Skok W (↑) na ziemi mając gips',
        k_cast_air: 'Skok w gipsie (wybicie o laskę)',
        k_air_fajajaj_windup: 'Klik L (Num1) w locie w gipsie',
        k_air_fajajaj_fire: 'Koniec zamachu po kliku L w locie w gipsie',
        k_dropped_staff_air: 'Automatycznie po powietrznym FAJAJAJJ?! w gipsie (łap przez S)',
        k_dropped_staff_ground: 'Laska spadła na ziemię bez chwycenia',
        k_cast_broken: 'Lądowanie w gipsie bez chwycenia upuszczonej laski',
        k_cast_patched: 'Wstanie po rozbiciu gipsu (przyspieszaj klikaniem L / ;)',
        k_berkowicz_run: 'Po rozbiciu gipsu NIE klikaj magii przez 2.2s → poseł Konrad Berkowicz wbiega od strony Korwina, owija nogę i przy ucieczce wypada mu patelnia',
        k_berkowicz_run_repeat: 'Gdy patelnia leży już na planszy i Korwin znów rozbije gips bez magii → Berkowicz przybiega, owija nogę i podnosi swoją patelnię',
        k_cast_berkowicz: 'Po tym jak poseł Konrad Berkowicz owinie nogę Korwina bez magii (nieidealny, ale działa!)',
        k_no_hat: 'Krótki klik+puszczenie Num1 (L) Nieuczesanej z bliska (≤105px)',
        k_ajsem_ready: '3 celne trafienia Korwina w rywala (FAJAJAJJ lub małe AJSEM)',
        k_charge_ajsem: 'Krótki klik ; (Num2) — dostępne zawsze',
        k_charge_tibiti: 'Mash ; (Num2) ≥48% po 3 trafieniach',
        k_charge_ooooo: 'Mash ; (Num2) ≥85% po 3 trafieniach',
        k_fire_charged: 'Puszczenie ; (Num2) po ładowaniu',
        k_fajajaj_1: '1× klik L (Num1) z dystansu',
        k_fajajaj_2: '2× szybki klik L (Num1) z dystansu',
        k_fajajaj: '3× szybki klik L (Num1) z dystansu',
        k_steal_headphones: 'Klik ; (Num2) z bliska (≤105px) w Nieuczesaną ze słuchawkami',
        k_raise_headphones: 'Trzymaj S (↓) mając słuchawki na czubku laski',
        k_shield_push: 'Tarcza \' (Num3) gdy rywal jest ≤96px (zużywa 50% tarczy)',
        k_melee_spank: 'Krótki klik+puszczenie L (Num1) z bliska (≤105px)',
        k_prosze_pana: 'Przytrzymaj L (Num1) ≥0.30s (gotowe, z kapeluszem)',
        k_prosze_pana_depleted: 'Przytrzymaj L (Num1) ≥0.30s na cooldownie (pełna animacja, niewyraźnie)',
        k_prosze_pana_window: 'Przez 1.9s po użyciu Proszę Pana (okno kontry Foto)',
        k_shield_on: 'Trzymaj \' (Num3)',
        k_shield_block: 'Trzymaj \' (Num3) gdy leci zaklęcie Nieuczesanej — argument wyskakuje przy zwarciu!',
        k_shield_low: 'Po 1 odepchnięciu lub kilku blokach tarczą',
        k_shield_depleted: 'Zużycie energii tarczy do 0% (odbudowa 4×1.3s)',
        n_crazy_laugh_left: 'Num2 (;) z bliska (≤125px) gdy Korwin patrzy w lewo (lewe ucho)',
        n_crazy_laugh_right: 'Num2 (;) z bliska (≤125px) gdy Korwin patrzy w prawo (prawe głuche ucho)',
        n_steal_hat: 'Krótki klik+puszczenie Num1 (L) z bliska (≤105px)',
        n_crouch: 'Trzymaj ↓ (S) na ziemi',
        n_dash: 'Num3 (\') bez skoku (przez Korwina → fikołek!)',
        n_fast_jump: '↑ + Num3 (W + \') — sięga słuchawek nad Korwinem!',
        n_reclaim_headphones_ground: 'Przejdź przez słuchawki leżące na ziemi',
        n_reclaim_headphones_low_staff: 'Podejdź blisko do Korwina gdy trzyma słuchawki na opuszczonej lasce',
        n_reclaim_headphones_fast_jump: '↑ + Num3 (szybki skok w górę) pod Korwinem skaczącym z laską uniesioną w górę (S)',
        n_reclaim_headphones_hit_drop: 'Traf Korwina zaklęciem/ciosem w locie gdy podnosi laskę ze słuchawkami → upuszcza je na ziemię',
        n_burst_1: '1× klik Num1 (L) z dystansu',
        n_burst_2: '2× szybki klik Num1 (L)',
        n_burst_3: '3× szybki klik Num1 (L)',
        n_emotion_ready: '3 celne trafienia Nieuczesanej w Korwina',
        n_emotion_fire: 'Num2 (;) z dystansu przy 3/3 (ze słuchawkami)',
        s_headphones_ground: 'Trafienie Korwina w locie gdy podnosi laskę ze słuchawkami',
        s_confused: 'Trafienie falą Proszę Pana/Pani (≤265px)',
        s_stun: 'Lewacka brednia podczas fazy POSE wspólnego foto',
        s_tumble: 'Wywrotka z drabiny lub brak S przy upadku po dashu',
        s_photo_request: 'Przytrzymaj Num1 (L) ≥0.30s z bliska (≤130px; z drabiny Korwin schodzi)',
        s_photo_counter: 'Przytrzymaj Num1 (L) ≥0.30s podczas okna Proszę Pana (≤280px)',
        s_photo_pose: 'Po 0.78s fazy request (bez kontry skokiem Korwina)',
        s_photo_korwin_counter: 'Klik L (Num1) Korwina w fazie POSE — mówi „Zawsze się trochę...”, odbiera 45 HP i udaremnia brednię Nieuczesanej',
        s_photo_brednia: 'Klik Num1 (L) Nieuczesanej w fazie POSE (zanim Korwin skontruje)',
        s_photo_nice: 'Brak kliku ataku obu stron przez 1.05s fazy POSE (+85 HP, powrót na drabinę)',
        s_photo_refuse: 'Próba drugiego foto gdy fotoCd > 0 („Time is money!”)',
        s_photo_ladder_counter: 'Skok W (↑) Korwina w fazie REQUEST foto (bez gipsu i z kapeluszem)',
        s_close_range: 'Ustawienie pomocnicze Dev (110px — zasięg Foto i ciosów z bliska)',
        s_mid_range: 'Ustawienie pomocnicze Dev (220px — zasięg Proszę Pana)',
        s_clean: 'Reset pomocniczy Dev (czyści wszystkie statusy)'
    };

    // Pełne growe sekwencje prowadzące krok po kroku do danego stanu (z samym stanem na końcu)
    const STATE_CHAIN_PREFIX = {
        k_ladder_abandoned: ['s_clean', 'k_on_ladder'],
        k_ladder_wobble: ['s_clean', 'k_on_ladder'],
        k_ladder_broken: ['s_clean', 'k_on_ladder', 'k_ladder_wobble'],
        k_ladder_fall_cast: ['s_clean', 'k_on_ladder', 'k_ladder_wobble'],
        k_cast_fresh: ['s_clean', 'k_on_ladder', 'k_ladder_fall_cast'],
        k_cast_walk: ['s_clean', 'k_cast_fresh'],
        k_cast_vault: ['s_clean', 'k_cast_fresh'],
        k_cast_air: ['s_clean', 'k_cast_fresh', 'k_cast_vault'],
        k_air_fajajaj_windup: ['s_clean', 'k_cast_fresh', 'k_cast_vault'],
        k_air_fajajaj_fire: ['s_clean', 'k_cast_fresh', 'k_cast_vault', 'k_air_fajajaj_windup'],
        k_dropped_staff_air: ['s_clean', 'k_cast_fresh', 'k_cast_vault', 'k_air_fajajaj_fire'],
        k_dropped_staff_ground: ['s_clean', 'k_cast_fresh', 'k_cast_vault', 'k_air_fajajaj_fire'],
        k_cast_broken: ['s_clean', 'k_cast_fresh', 'k_cast_vault', 'k_air_fajajaj_fire'],
        k_cast_patched: ['s_clean', 'k_cast_fresh', 'k_cast_broken'],
        k_berkowicz_run: ['s_clean', 'k_cast_fresh', 'k_cast_broken'],
        k_berkowicz_run_repeat: ['s_clean', 'k_cast_fresh', 'k_cast_broken'],
        k_cast_berkowicz: ['s_clean', 'k_cast_fresh', 'k_cast_broken', 'k_berkowicz_run'],
        k_no_hat: ['s_clean', 's_close_range', 'n_steal_hat'],
        k_charge_tibiti: ['s_clean', 'k_ajsem_ready'],
        k_charge_ooooo: ['s_clean', 'k_ajsem_ready'],
        k_fire_charged: ['s_clean', 'k_ajsem_ready', 'k_charge_ooooo'],
        k_steal_headphones: ['s_clean', 's_close_range'],
        k_raise_headphones: ['s_clean', 'k_steal_headphones'],
        s_headphones_ground: ['s_clean', 'k_steal_headphones', 'k_raise_headphones'],
        n_reclaim_headphones_ground: ['s_clean', 'k_steal_headphones', 's_headphones_ground'],
        n_reclaim_headphones_low_staff: ['s_clean', 'k_steal_headphones'],
        n_reclaim_headphones_fast_jump: ['s_clean', 'k_steal_headphones', 'k_raise_headphones'],
        n_reclaim_headphones_hit_drop: ['s_clean', 'k_steal_headphones', 'k_raise_headphones'],
        k_shield_push: ['s_clean', 's_close_range'],
        k_melee_spank: ['s_clean', 's_close_range'],
        k_prosze_pana: ['s_clean', 's_mid_range'],
        k_prosze_pana_depleted: ['s_clean', 's_mid_range', 'k_prosze_pana'],
        k_prosze_pana_window: ['s_clean', 's_mid_range'],
        k_finisher_odi: ['s_clean', 'n_finish_him_dizzy'],
        n_finish_him_dizzy: ['s_clean'],
        k_finish_him_dizzy: ['s_clean'],
        n_finisher_avada: ['s_clean', 'k_finish_him_dizzy'],
        n_finisher_avada_cast: ['s_clean', 'k_cast_fresh', 'k_finish_him_dizzy'],
        n_finisher_avada_ladder: ['s_clean', 'k_ladder_abandoned', 'k_finish_him_dizzy'],
        n_finisher_avada_cast_ladder: ['s_clean', 'k_cast_fresh', 'k_ladder_abandoned', 'k_finish_him_dizzy'],
        n_finisher_avada_nohat: ['s_clean', 'k_no_hat', 'k_finish_him_dizzy'],
        n_finisher_avada_cast_nohat: ['s_clean', 'k_cast_fresh', 'k_no_hat', 'k_finish_him_dizzy'],
        n_finisher_avada_ladder_nohat: ['s_clean', 'k_ladder_abandoned', 'k_no_hat', 'k_finish_him_dizzy'],
        n_finisher_avada_cast_ladder_nohat: ['s_clean', 'k_cast_fresh', 'k_ladder_abandoned', 'k_no_hat', 'k_finish_him_dizzy'],
        n_electoral_threshold: ['s_clean', 's_mid_range'],
        k_new_party: ['s_clean', 's_mid_range', 'n_electoral_threshold'],
        k_backfall_roll: ['s_clean', 's_close_range'],
        k_backfall_vault: ['s_clean', 's_close_range', 'k_backfall_roll'],
        n_crazy_laugh_left: ['s_clean', 's_close_range'],
        n_crazy_laugh_right: ['s_clean', 's_close_range'],
        n_steal_hat: ['s_clean', 's_close_range'],
        n_emotion_fire: ['s_clean', 'n_emotion_ready'],
        s_confused: ['s_clean', 's_mid_range', 'k_prosze_pana'],
        s_stun: ['s_clean', 's_photo_request', 's_photo_pose', 's_photo_brednia'],
        s_photo_request: ['s_clean', 's_close_range'],
        s_photo_counter: ['s_clean', 's_mid_range', 'k_prosze_pana_window'],
        s_photo_pose: ['s_clean', 's_photo_request'],
        s_photo_korwin_counter: ['s_clean', 's_photo_request', 's_photo_pose'],
        s_photo_brednia: ['s_clean', 's_photo_request', 's_photo_pose'],
        s_photo_nice: ['s_clean', 's_photo_request', 's_photo_pose'],
        s_photo_refuse: ['s_clean', 's_photo_request', 's_photo_pose', 's_photo_nice'],
        s_photo_ladder_counter: ['s_clean', 's_photo_request']
    };

    function getChainStepsForState(st, targetMode) {
        const prefix = STATE_CHAIN_PREFIX[st.id] || (st.id === 's_clean' ? [] : ['s_clean']);
        const ids = [...prefix.filter((id) => id !== st.id), st.id];
        return ids.map((id, idx) => {
            const prevId = idx > 0 ? ids[idx - 1] : null;
            const stepDef = STATE_CATALOG.find((s) => s.id === id);
            let delayMs = 750;
            if (idx === 0) delayMs = 0;
            else if (id === 's_close_range' || id === 's_mid_range') delayMs = 200;
            else if (id === 'k_backfall_vault') delayMs = 300;
            else if (id === 'k_new_party' && prevId === 'n_electoral_threshold') delayMs = 3400;
            else if (prevId === 'k_berkowicz_run' || prevId === 'k_berkowicz_run_repeat') delayMs = 2600;
            // Jeśli krok pośredni należy do innej postaci niż docelowa akcja (np. k_* przed n_finisher_avada*), odpal na 'both', bo apply(w) samo filtruje isKorwin!
            const stepTarget = (id === 's_clean' || id.endsWith('_range') || (stepDef && stepDef.char !== st.char))
                ? 'both'
                : targetMode;
            return {
                stateId: id,
                delayMs,
                target: stepTarget
            };
        });
    }

    // Wyjaśnienia prawdziwych memów / nawiązań lore dla stanów, mechanik i akcji
    const MEME_EXPLANATIONS_STATE = {
        k_finisher_odi: 'Prawdziwy lore Korwina: jego pies Odi uwielbia petardy i fajerwerki — Korwin wielokrotnie podawał Odiego jako przykład w dyskusjach przeciwko zakazowi fajerwerków w Sylwestra.',
        n_finish_him_dizzy: 'Nawiązanie do pseudonimu Nieuczesanej — w stanie oszołomienia tuż przed nokautem zamiast gwiazdek kręcą się wokół jej głowy grzebienie.',
        k_on_ladder: 'Nawiązanie do słynnej aluminiowej drabiny, z której JKM spadł podczas prac w domu i złamał stopę.',
        k_ladder_abandoned: 'Aluminiowa drabina z realnego incydentu JKM pozostawiona na arenie jako przeszkoda.',
        k_ladder_wobble: 'Chwiejąca się aluminiowa drabina tuż przed słynnym upadkiem JKM.',
        k_ladder_broken: 'Złamanie aluminiowej drabiny — nawiązanie do wypadku JKM z drabiną.',
        k_ladder_fall_cast: 'Słynny upadek JKM z aluminiowej drabiny, po którym chodził z lewą stopą w gipsie i o lasce.',
        k_cast_fresh: 'Prawdziwy epizod z lewą stopą JKM w gipsie po upadku z drabiny (stąd chodzenie o lasce).',
        k_cast_walk: 'Chodzenie JKM o lasce w okresie, gdy miał lewą stopę w gipsie.',
        k_berkowicz_run: 'Nawiązanie do posła Konrada Berkowicza (współpracownika JKM) oraz słynnego mema z patelnią ze sklepu — przy ucieczce patelnia wypada mu spod marynarki.',
        k_berkowicz_run_repeat: 'Powtórna wizyta posła Konrada Berkowicza — zamiast upuszczać kolejną patelnię, podnosi tę, która wypadła mu poprzednio i chowa pod marynarkę.',
        k_cast_berkowicz: 'Nieidealny gips nałożony w pośpiechu bez magii przez posła Konrada Berkowicza (powrót Berkowicza do Korwina).',
        k_ajsem_ready: 'Memiczny okrzyk/bełkot JKM z internetu („AJSEM → TIBITI → OOOOO!!”).',
        k_charge_ajsem: 'Pierwsze słowo z memicznej sekwencji okrzyku JKM „AJSEM → TIBITI → OOOOO!!”.',
        k_charge_tibiti: 'Drugie słowo z memicznej sekwencji okrzyku JKM „AJSEM → TIBITI → OOOOO!!”.',
        k_charge_ooooo: 'Kulminacja memicznej sekwencji okrzyku JKM „AJSEM → TIBITI → OOOOO!!”.',
        k_fire_charged: 'Odpalenie pełnej memicznej sekwencji „AJSEM → TIBITI → OOOOO!!”.',
        k_fajajaj_1: 'Charakterystyczny memiczny odgłos „FAJAJAJJ!!” z energicznym machaniem dłońmi JKM.',
        k_fajajaj_2: 'Drugi stopień memicznego „FAJAJAJJ!!” z ponownym machnięciem dłońmi.',
        k_fajajaj: 'Pełny trzeci stopień memicznego „FAJAJAJJ!!” z opadającą i magicznie wracającą laską.',
        k_prosze_pana: 'Słynny mem JKM z odwracaniem/myleniem zwrotów („Proszę Pana!” do kobiety, „Proszę Pani!” do mężczyzny).',
        k_prosze_pana_depleted: 'Niewyraźna dykcja JKM — mimo pełnego gestu wychodzi niezrozumiałe mamrotanie.',
        k_shield_on: 'Tarcza „Logika i argumenty” — nawiązanie do powtarzanych przez JKM argumentów (m.in. rurkowce, wolny rynek, chcącemu nie dzieje się krzywda).',
        k_shield_block: 'Przy zwarciu zaklęcia rywala z tarczą Korwina pojawia się konkretny logiczny argument (np. rurkowce, wolny rynek), który odbija atak.',
        k_steal_headphones: 'Zabranie słuchawek Nieuczesanej odcina ją od kolegów/streamerów podpowiadających jej na Discordzie.',
        k_raise_headphones: 'Podnoszenie słuchawek na czubku laski — podczas gdy słychać przecieki głosowe z Discorda.',
        n_reclaim_headphones_ground: 'Odzyskanie słuchawek z ziemi przywraca Nieuczesanej łączność z kolegami na Discordzie (pełna szybkość speli i Wyrzut Emocji).',
        n_reclaim_headphones_low_staff: 'Ściągnięcie słuchawek z opuszczonej laski Korwina — powrót podpowiedzi z Discorda.',
        n_reclaim_headphones_fast_jump: 'Szybki skok Nieuczesanej (↑+Num3) jest szybszy niż skok Korwina — pozwala dosięgnąć słuchawek na wysoko wystawionej lasce w locie.',
        n_reclaim_headphones_hit_drop: 'Trafienie Korwina w locie z podniesioną laską zachwiewa jego skokiem i strąca słuchawki na ziemię.',
        n_crazy_laugh_left: 'Atak w lewe (zdrowe) ucho JKM — w przeciwieństwie do prawego, na które JKM przyznał w wywiadzie, że nie słyszy.',
        n_crazy_laugh_right: 'Prawdziwy cytat z wywiadu JKM (YT): „Ja na to ucho i tak nie słyszę” — wskazując palcem prawej ręki na prawe ucho.',
        n_burst_1: 'Streamerskie „rzucanie speli” i szybki słowotok Nieuczesanej (porcje _-^).',
        n_burst_2: 'Podwójna porcja speli Nieuczesanej (streamerski słowotok).',
        n_burst_3: 'Potrójna porcja speli Nieuczesanej łamiąca drabinę Korwina.',
        s_photo_request: 'Memiczne prośby o wspólne zdjęcie z JKM (które często kończą się kontrowersyjnym tekstem lub żartem).',
        s_photo_korwin_counter: 'Kultowy, kontrowersyjny mem-cytat JKM (tutaj w skróconej formie „Zawsze się trochę...”), którym ucina dyskusję podczas foto.',
        s_photo_brednia: 'Kontra Nieuczesanej w trakcie zdjęcia lewacką/streamerską prowokacją.',
        s_photo_refuse: 'Klasyczne powiedzonko JKM „Time is money!” — odmowa drugiego zdjęcia pod rząd.',
        s_photo_ladder_counter: 'Kultowy mem JKM „Nie ma dowodu, że Hitler wiedział...” połączony z ucieczką na drabinę.'
    };

    function getTextMemeExplanation(text, meta = '') {
        const t = (text || '').toLowerCase();
        const m = (meta || '').toLowerCase();
        if (t.includes('rurkowc')) return 'Kultowy mem JKM z wywiadu o „rurkowcach żyjących na dnie oceanu”.';
        if (t.includes('chcącemu nie dzieje się krzywda') || t.includes('volenti')) return 'Ulubiona paremia prawnicza JKM („Volenti non fit iniuria”).';
        if (t.includes('wolny rynek') || t.includes('niewidzialna ręka') || t.includes('parówki') || t.includes('podatki')) return 'Klasyczne korwinowskie hasła wolnorynkowe / parówkowe z debat i memów.';
        if (t.includes('nie ma dowodu') || t.includes('hitler')) return 'Najsłynniejszy internetowy mem-cytat JKM („Nie ma dowodu, że...”).';
        if (t.includes('zawsze się trochę')) return 'Kontrowersyjny mem-cytat JKM (tutaj w skróconej, bezpiecznej wersji).';
        if (t.includes('time is money')) return 'Charakterystyczne powiedzonko JKM z wywiadów („Time is money!”).';
        if (t.includes('proszę pana') || t.includes('proszę pani') || t.includes('prsz') || t.includes('pszzz')) return 'Mem z odwracaniem zwrotów przez JKM oraz jego niewyraźną dykcją.';
        if (t.includes('ajsem') || t.includes('tibiti') || t.includes('ooooo')) return 'Memiczny okrzyk/sekwencja JKM „AJSEM → TIBITI → OOOOO!!”.';
        if (t.includes('fajajaj') || t.includes('fa-ja-jaj') || t.includes('faj!')) return 'Memiczny odgłos „FAJAJAJJ!!” kojarzony z gestykulacją JKM.';
        if (t.includes('ucho') && t.includes('słyszę')) return 'Prawdziwy cytat z wywiadu JKM na YouTube: „Ja na to ucho i tak nie słyszę” (prawe ucho).';
        if (t.includes('gips') || t.includes('drabin')) return 'Nawiązanie do prawdziwego upadku JKM z aluminiowej drabiny i lewej stopy w gipsie.';
        if (t.includes('berkowicz') || t.includes('konrad') || t.includes('patelni')) return 'Nawiązanie do posła Konrada Berkowicza oraz słynnego mema z patelnią.';
        if (t.includes('chłopy') || t.includes('chłopów')) return 'Prowokacyjny tekst w stylu internetowych dyskusji streamerskich / redpill-vs-twitch (dodany na życzenie autora gry).';
        if (m.includes('discord') || t.includes('discord') || t.includes('słuchawk')) return 'Lore gry: Nieuczesana gra w słuchawkach z kolegami na Discordzie, którzy podpowiadają jej zaklęcia.';
        return 'slopowy placeholder (tekst pomocniczy wygenerowany na potrzeby gry)';
    }

    function getStateFullTip(st) {
        const how = STATE_TRIGGERS[st.id] || st.desc;
        const seqs = PRESET_SEQUENCES.filter((sq) => sq.steps.some((step) => step.stateId === st.id)).map((sq) => sq.name);
        const chainIds = [...(STATE_CHAIN_PREFIX[st.id] || []), st.id];
        const chainNames = chainIds.filter((id) => id !== 's_clean').map((id) => STATE_MAP[id]?.label || id);
        const memeNote = MEME_EXPLANATIONS_STATE[st.id] || 'brak opisu mema';
        let tip = `${st.label}\n${st.desc}\n• W grze: ${how}`;
        if (chainNames.length > 1) tip += `\n• Sekwencja 🎬: ${chainNames.join(' → ')}`;
        if (seqs.length > 0) tip += `\n• W scenariuszach: ${seqs.join(', ')}`;
        tip += `\n\n• Mem/lore: ${memeNote}`;
        return tip;
    }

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
                category: '🎧 Podpowiedzi z Discorda (ze zdjętych słuchawek)',
                char: 'nieu',
                items: [
                    ...DISCORD_ON_STAFF_LINES.map((t) => ({ text: t, meta: 'Słuchawki na lasce Korwina' })),
                    ...DISCORD_ON_GROUND_LINES.map((t) => ({ text: t, meta: 'Słuchawki na ziemi' })),
                    ...NIEU_NO_DISCORD_LINES.map((t) => ({ text: t, meta: 'Nieuczesana bez słuchawek' }))
                ]
            },
            {
                category: '🪄 Nazwy zaklęć i etykiety pocisków',
                char: 'any',
                items: [
                    { text: 'AJSEM!', meta: 'Korwin etap 0 (55 dmg, clash 6)' },
                    { text: 'TIBITI!!', meta: 'Korwin etap 1 (135 dmg, clash 14)' },
                    { text: 'OOOOO!!', meta: 'Korwin etap 2 (240 dmg, clash 35)' },
                    { text: 'FAJAJAJAJ!!', meta: 'Korwin falujące stopień 3 (74 dmg, clash 10)' },
                    { text: 'FAJAJAJAJ?! ⚡', meta: 'Korwin niestabilne w gipsie (76 dmg, clash 9)' },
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
                    { text: 'Dziękuję! Świetne zdjęcie! +85 HP!', meta: 'Miłe foto (bez bredni)' },
                    { text: 'Zawsze się trochę...', meta: 'Kontra Korwina w fazie POSE (udaremnia brednię, -45 HP)' },
                    { text: 'Time is money!', meta: 'Odmowa drugiego foto (na cooldownie)' }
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
                    add('Kontra „Zawsze się trochę...” (-45 HP)', w.getKeyLabel('atk1'), 'mod', `Okno kontry w fazie POSE (${photoEvent.timer.toFixed(2)}s) — udaremnia brednię!`);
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
            } else if (w.hatDropped) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', 'Zablokowane: brak kapelusza (przejdź przez cylinder!)');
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
            } else if (w.hatDropped) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', 'Zablokowane: brak kapelusza (przejdź przez cylinder!)');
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
            } else if (w.hatDropped) {
                add('Wyczarowanie drabiny', w.getKeyLabel('down'), 'blk', 'Zablokowane: brak kapelusza (przejdź przez cylinder!)');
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

            // PROSZĘ PANA / PANI (L trzymaj — PUSZCZANE ZAWSZE, chyba że brak kapelusza!)
            const phrase = w.getGenderFlipPhrase(foe);
            const dist = foe ? Math.round(Math.hypot(foe.x - w.x, (foe.y - 45) - (w.y - 50))) : 999;
            if (w.hatDropped) {
                add(phrase, `${w.getKeyLabel('atk1')} (trzymaj)`, 'blk', 'Brak kapelusza! Zbierz cylinder z ziemi');
            } else if (w.proszepanaCd > 0) {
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

            // Tarcza Logiki i Argumentów
            if (w.charging || w.fajajajAnim > 0 || w.airCaneWindup > 0) {
                add('Tarcza Logiki i Argumentów', w.getKeyLabel('def'), 'blk', 'Trwa ładowanie lub animacja FAJAJAJJ');
            } else if (w.shieldDepleted || w.shieldEnergy <= 0.04) {
                add('Tarcza Logiki i Argumentów', w.getKeyLabel('def'), 'blk', `Wyczerpana — ładowanie etapu (${w.shieldRechargeTimer.toFixed(1)}/${w.shieldStageDuration}s)`);
            } else {
                const pct = Math.round((w.shieldEnergy / w.shieldMaxEnergy) * 100);
                add('Tarcza Logiki i Argumentów', w.getKeyLabel('def'), 'ok', `${w.shieldActive ? 'AKTYWNA' : 'Gotowa'} (${pct}%)`);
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
            } else if (w.headphonesMissing) {
                add('Słowotok _-^ (bez Discorda 🔇)', `${w.getKeyLabel('atk1')} (klikaj)`, 'mod', '2× dłużej + 45% niewypałów, słabsze pociski (6–9 dmg)!');
            } else {
                add('Słowotok w porcjach _-^', `${w.getKeyLabel('atk1')} (klikaj)`, 'ok', `Kolejka: ${w.burstQueued}/3, odstęp: ${w.burstGapTimer.toFixed(2)}s`);
            }

            if (w.confusedTimer > 0) {
                add('Wyrzut Emocji', w.getKeyLabel('atk2'), 'blk', 'Dezorientacja (confusedTimer > 0)');
            } else if (w.headphonesMissing) {
                add('Wyrzut Emocji', w.getKeyLabel('atk2'), 'blk', 'Brak słuchawek — nie słyszy podpowiedzi z Discorda!');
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
    // KATALOG AKCJI KLAWISZOWYCH W KONTEKŚCIE (do szukania po klawiszu, sposobie wciśnięcia i nazwie zaklęcia)
    // ---------------------------------------------------------------------
    const KEY_ACTION_CATALOG = [
        // KORWIN
        {
            id: 'ka_k_backfall_vault',
            char: 'korwin',
            keys: '↓ / S (podczas upadku na plecy)',
            label: 'Wybicie na lasce z upadku na plecy',
            ctx: 'dol s strzalka w dol upadek plecy przewracanie fikolek wybicie laska odbicie korwin',
            tip: 'Klawisz: ↓ (lub S w 2P) podczas przewracania się na plecy (gdy Korwin ma laskę).\n• Co robi: Niski fikołek po ziemi, wbicie czubka laski w podłoże i sprężyste wybicie z powrotem na nogi.',
            chainStateId: 'k_backfall_roll',
            sim: { kind: 'hold', field: 'down', duration: 0.14 }
        },
        {
            id: 'ka_k_l_close',
            char: 'korwin',
            keys: 'L (krótki klik z bliska)',
            label: 'Pac laską w pupę',
            ctx: 'l num1 klik z bliska pac pupa laska melee uderzenie korwin',
            tip: 'Klawisz: L (lub Num1) — krótki klik z bliska (≤119px).\n• Co robi: Korwin macha laską po łuku od dołu w pupę Nieuczesanej (-28 HP, -1 pkt Wyrzutu). Z bliska ZAWSZE pac — nigdy nie wysmykuje się FAJAJAJAJ!!',
            chainStateId: 'k_melee_spank',
            sim: { kind: 'taps', field: 'atk1Taps', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_k_l_1',
            char: 'korwin',
            keys: 'L (1× klik z dystansu)',
            label: 'FAJ! (1. stopień FAJAJAJAJ)',
            ctx: 'l num1 klik 1x raz z dystansu faj fajajaj fajajajaj zaklecie korwin',
            tip: 'Klawisz: L (lub Num1) — pojedynczy klik z dystansu.\n• Co robi: 1. stopień FAJAJAJAJ!! (FAJ!, 28 dmg) z jednym machnięciem dłońmi.',
            chainStateId: 'k_fajajaj_1',
            sim: { kind: 'taps', field: 'atk1Taps', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_k_l_2',
            char: 'korwin',
            keys: 'L (2× szybki klik z dystansu)',
            label: 'FAJAJ!! (2. stopień FAJAJAJAJ)',
            ctx: 'l num1 klik 2x dwa razy z dystansu faj fajaj fajajajaj zaklecie korwin',
            tip: 'Klawisz: L (lub Num1) — 2 szybkie kliki z dystansu.\n• Co robi: 2. stopień FAJAJAJAJ!! (FAJAJ!!, 50 dmg) z ponownym machnięciem dłońmi.',
            chainStateId: 'k_fajajaj_2',
            sim: { kind: 'taps', field: 'atk1Taps', count: 2, interval: 0.17 }
        },
        {
            id: 'ka_k_l_3',
            char: 'korwin',
            keys: 'L (3× szybki klik z dystansu)',
            label: 'FAJAJAJAJ!! (3. stopień — pełne)',
            ctx: 'l num1 klik 3x trzy razy z dystansu faj fajaj fajajajaj zaklecie laska spada korwin',
            tip: 'Klawisz: L (lub Num1) — 3 szybkie kliki z dystansu.\n• Co robi: Pełne FAJAJAJAJ!! (74 dmg), 3 machnięcia dłońmi, laska spada (razem ze słuchawkami) i magicznie wraca do dłoni.',
            chainStateId: 'k_fajajaj',
            sim: { kind: 'taps', field: 'atk1Taps', count: 3, interval: 0.17 }
        },
        {
            id: 'ka_k_l_hold',
            char: 'korwin',
            keys: 'L (przytrzymaj ≥0.30s)',
            label: 'PROSZĘ PANA / PANI!',
            ctx: 'l num1 przytrzymaj hold prosze pana prosze pani dezorientacja fala banki niewyraznie korwin',
            tip: 'Klawisz: L (lub Num1) — przytrzymaj ≥0.30s (wymaga kapelusza).\n• Co robi: Zawsze puszcza pełną falę z bańkami. Gdy gotowe i w zasięgu → dezorientuje; gdy na CD → niewyraźne mamrotanie kursywą.',
            chainStateId: 'k_prosze_pana',
            sim: { kind: 'hold', field: 'atk1Held', duration: 0.36 }
        },
        {
            id: 'ka_k_l_pose',
            char: 'korwin',
            keys: 'L (klik w fazie POSE foto)',
            label: 'Kontra Foto: „Zawsze się trochę...”',
            ctx: 'l num1 klik foto pose kontra zawsze sie troche brednia korwin',
            tip: 'Klawisz: L (lub Num1) — klik w fazie POSE wspólnego foto.\n• Co robi: Rzuca „Zawsze się trochę...”, zadaje -45 HP, oszałamia Nieuczesaną i udaremnia jej brednię.',
            chainStateId: 's_photo_korwin_counter',
            sim: { kind: 'taps', field: 'atk1Taps', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_k_semi_1',
            char: 'korwin',
            keys: '; (1× klik z dystansu)',
            label: 'Małe AJSEM! (dostępne zawsze)',
            ctx: '; srednik num2 klik 1x raz ajsem tibiti ooo ooooo korwin',
            tip: 'Klawisz: ; (lub Num2) — pojedynczy klik z dystansu.\n• Co robi: Zawsze odpala małe AJSEM! (55 dmg) i nie zeruje licznika 3 trafień.',
            chainStateId: 'k_charge_ajsem',
            sim: { kind: 'taps', field: 'atk2Taps', holdAlso: 'atk2', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_k_semi_3',
            char: 'korwin',
            keys: '; (klikaj 3× przy 3/3 trafień)',
            label: 'AJSEM → TIBITI!! → OOOOO!!',
            ctx: '; srednik num2 klikaj 2x 3x mash ajsem tibiti ooo ooooo 3/3 super korwin',
            tip: 'Klawisz: ; (lub Num2) — klikaj po kolei 1→2→3 przy odblokowanych 3 trafieniach.\n• Co robi: Kolejno ładuje AJSEM → TIBITI!! → OOOOO!! (każde słowo po kolei bez pomijania) i strzela po puszczeniu.',
            chainStateId: 'k_fire_charged',
            sim: { kind: 'taps', field: 'atk2Taps', holdAlso: 'atk2', count: 3, interval: 0.21 }
        },
        {
            id: 'ka_k_semi_hold',
            char: 'korwin',
            keys: '; (przytrzymaj bez klikania)',
            label: 'Podtrzymanie ładowania AJSEM (brak osobnej akcji)',
            ctx: '; srednik num2 przytrzymaj hold ajsem tibiti ooo ooooo korwin',
            tip: 'Klawisz: ; (lub Num2) — samo przytrzymanie.\n• Co robi: Brak osobnej akcji — przytrzymanie jedynie podtrzymuje bieżący etap ładowania AJSEM/TIBITI/OOOOO przed wypuszczeniem (strzał następuje po puszczeniu).',
            chainStateId: 'k_charge_ajsem',
            sim: { kind: 'hold', field: 'atk2', tapFirst: 'atk2Taps', duration: 0.55 }
        },
        {
            id: 'ka_k_semi_close',
            char: 'korwin',
            keys: '; (klik z bliska)',
            label: 'Zabranie słuchawek na laskę',
            ctx: '; srednik num2 klik z bliska sluchawki discord zabranie kradziez korwin ajsem',
            tip: 'Klawisz: ; (lub Num2) — klik z bliska (≤105px) przy Nieuczesanej ze słuchawkami.\n• Co robi: Zabiera jej słuchawki na czubek laski (odcina ją od podpowiedzi z Discorda).',
            chainStateId: 'k_steal_headphones',
            sim: { kind: 'taps', field: 'atk2Taps', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_k_s_hold',
            char: 'korwin',
            keys: 'S (trzymaj ze słuchawkami)',
            label: 'Uniesienie laski ze słuchawkami w górę',
            ctx: 's dol strzalka przytrzymaj hold sluchawki laska w gore korwin',
            tip: 'Klawisz: S (lub ↓) — przytrzymaj mając słuchawki Nieuczesanej na lasce.\n• Co robi: Podnosi laskę ze słuchawkami wysoko nad głowę (Nieuczesana musi użyć szybkiego skoku ↑+Num3).',
            chainStateId: 'k_raise_headphones',
            sim: { kind: 'hold', field: 'down', duration: 0.9 }
        },
        {
            id: 'ka_k_s_air',
            char: 'korwin',
            keys: 'S (w locie / w upadku)',
            label: 'Drabina (W+S) / Chwyć laskę / Fikołek',
            ctx: 's dol strzalka w locie drabina zlap laske fikolek dash korwin',
            tip: 'Klawisz: S (lub ↓) w powietrzu lub w upadku.\n• Co robi: W locie wyczarowuje drabinę (lub łapie upuszczoną laskę w gipsie); w upadku do tyłu po dashu robi fikołek i wyskok laską.',
            chainStateId: 'k_on_ladder',
            sim: { kind: 'hold', field: 'down', duration: 0.18 }
        },
        {
            id: 'ka_k_quote_hold',
            char: 'korwin',
            keys: "' (przytrzymaj — tarcza)",
            label: 'Tarcza Logiki i Argumentów (z bliska: odepchnięcie)',
            ctx: "' apostrof num3 przytrzymaj hold tarcza logika argumenty rurkowce odepchniecie korwin",
            tip: "Klawisz: ' (lub Num3) — przytrzymaj.\n• Co robi: Aktywuje tarczę Logiki (argumenty wyskakują przy zwarciu z atakiem); użyta z bliska (≤96px) odpycha rywala kosztem 50% tarczy.",
            chainStateId: 'k_shield_block',
            sim: { kind: 'hold', field: 'def', duration: 0.7 }
        },
        {
            id: 'ka_k_w_foto',
            char: 'korwin',
            keys: 'W (skok w fazie REQUEST foto)',
            label: 'Kontra Foto: ucieczka na drabinę',
            ctx: 'w gora skok foto request kontra drabina nie ma dowodu korwin',
            tip: 'Klawisz: W (lub ↑) w fazie REQUEST wspólnego foto (bez gipsu i z kapeluszem).\n• Co robi: Korwin ucieka na drabinę („NIE MA DOWODU...”) i przerywa prośbę o zdjęcie.',
            chainStateId: 's_photo_ladder_counter',
            sim: { kind: 'hold', field: 'jump', duration: 0.12 }
        },
        // NIEUCZESANA
        {
            id: 'ka_n_num1_close',
            char: 'nieu',
            keys: 'Num1 (krótki klik z bliska)',
            label: 'Strącenie kapelusza Korwina',
            ctx: 'num1 l krotki klik z bliska kapelusz cylinder stracenie nieuczesana',
            tip: 'Klawisz: Num1 (lub L) — krótki klik i puszczenie z bliska (≤105px).\n• Co robi: Strąca cylinder Korwina (traci moc Proszę Pana, drabinę i 1 pkt AJSEM dopóki nie podniesie kapelusza).',
            chainStateId: 'n_steal_hat',
            sim: { kind: 'taps', field: 'atk1Taps', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_n_num1_dist',
            char: 'nieu',
            keys: 'Num1 (1–3× klik z dystansu)',
            label: 'Porcje zaklęć _-^ (1–3 spele)',
            ctx: 'num1 l klik 1x 2x 3x porcje spele slowotok drabina nieuczesana',
            tip: 'Klawisz: Num1 (lub L) — 1 do 3 kliknięć z dystansu.\n• Co robi: Wysyła porcję speli _-^ (1=chwieje drabinę, 2=łamie drabinę, 3=wywrotka i gips!).',
            chainStateId: 'n_burst_3',
            sim: { kind: 'taps', field: 'atk1Taps', count: 3, interval: 0.17 }
        },
        {
            id: 'ka_n_num1_hold',
            char: 'nieu',
            keys: 'Num1 (przytrzymaj ≥0.30s)',
            label: 'Wspólne Foto / Kontra na Proszę Pana',
            ctx: 'num1 l przytrzymaj hold foto zdjecie kontra prosze pana nieuczesana',
            tip: 'Klawisz: Num1 (lub L) — przytrzymaj ≥0.30s z bliska (≤130px) lub w oknie Proszę Pana.\n• Co robi: Rozpoczyna wspólne Foto (jeśli Korwin jest na drabinie, schodzi do zdjęcia).',
            chainStateId: 's_photo_request',
            sim: { kind: 'hold', field: 'atk1Held', duration: 0.36 }
        },
        {
            id: 'ka_n_num2_close',
            char: 'nieu',
            keys: 'Num2 (klik z bliska)',
            label: 'Głupkowaty śmiech w twarz',
            ctx: 'num2 ; klik z bliska smiech ucho lewe prawe gluche nieuczesana',
            tip: 'Klawisz: Num2 (lub ;) — klik z bliska (≤125px).\n• Co robi: Śmiech w twarz Korwina — na lewe ucho (twarz w lewo) odskakuje łapiąc się za uszy; na prawe (głuche) odpowiada, że i tak nie słyszy.',
            chainStateId: 'n_crazy_laugh_left',
            sim: { kind: 'taps', field: 'atk2Taps', holdAlso: 'atk2', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_n_num2_dist',
            char: 'nieu',
            keys: 'Num2 (klik przy 3/3 trafień)',
            label: 'Wyrzut Emocji (5 pocisków)',
            ctx: 'num2 ; klik 3/3 wyrzut emocji super nieuczesana',
            tip: 'Klawisz: Num2 (lub ;) z dystansu przy 3/3 trafień (wymaga słuchawek).\n• Co robi: Wystrzeliwuje wachlarz 5 fioletowych pocisków Wyrzutu Emocji.',
            chainStateId: 'n_emotion_fire',
            sim: { kind: 'taps', field: 'atk2Taps', holdAlso: 'atk2', count: 1, interval: 0.18 }
        },
        {
            id: 'ka_n_fast_jump',
            char: 'nieu',
            keys: '↑ + Num3 (szybki skok w górę)',
            label: 'Szybki skok (sięga słuchawek w górze!)',
            ctx: 'gora strzalka w num3 apostrof szybki skok super skok sluchawki laska nieuczesana',
            tip: 'Klawisze: ↑ + Num3 (lub W + \').\n• Co robi: Szybszy, wyższy skok w górę (vy=-900) — pozwala dosięgnąć słuchawek na wysoko podniesionej lasce Korwina.',
            chainStateId: 'n_reclaim_headphones_fast_jump',
            sim: { kind: 'hold2', f1: 'jump', f2: 'def', duration: 0.14 }
        },
        {
            id: 'ka_n_dash',
            char: 'nieu',
            keys: 'Num3 (unik poziomy)',
            label: 'Unik / przeskok przez Korwina',
            ctx: 'num3 apostrof unik dash przeskok przez korwina fikolek nieuczesana',
            tip: 'Klawisz: Num3 (lub \') bez skoku.\n• Co robi: Szybki dash poziomy — przeskoczenie po ziemi przez Korwina wywraca go do tyłu (musi nacisnąć S!).',
            chainStateId: 'n_dash',
            sim: { kind: 'hold', field: 'def', duration: 0.14 }
        },
        {
            id: 'ka_n_crouch',
            char: 'nieu',
            keys: '↓ (przytrzymaj na ziemi)',
            label: 'Pochylenie (unik wysokiego AJSEM)',
            ctx: 'dol s strzalka przytrzymaj hold pochylenie crouch unik ajsem nieuczesana',
            tip: 'Klawisz: ↓ (lub S) na ziemi.\n• Co robi: Obniża hitbox do 44px — pozwala przejść bez obrażeń pod wysokim AJSEM z powietrza/drabiny.',
            chainStateId: 'n_crouch',
            sim: { kind: 'hold', field: 'down', duration: 0.7 }
        }
    ];
    const KEY_ACTION_MAP = Object.fromEntries(KEY_ACTION_CATALOG.map((k) => [k.id, k]));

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
        hud_ui: false,
        ui_screens: false,
        online_chat: false,
        live_actions: false,
        gui_inventory: false,
        key_actions: false,
        live_inspector: false,
        sequences: false
    };

    const PANEL_TIPS = {
        dock_left: 'Wywołujesz stany 1 klikiem lub łączysz wiele stanów checkboxami (Kombo). Gdy cel nie pasuje do postaci, automatycznie kieruje stan na właściwą. F4 powtarza ostatni stan, kombinację albo sekwencję.',
        dock_right: 'Podgląd na żywo zmiennych silnika, faktycznej dostępności akcji w bieżącym stanie oraz podgląd tekstów na arenie bez uruchamiania pełnej walki.',
        dock_bottom: 'Sterujesz tempem symulacji, zamrażaniem timerów i widocznością okien gry. Szukajka filtruje naraz wszystkie 3 panele i automatycznie rozwija pasujące sekcje.',
        presets: 'Gotowe skrajne zbiegi stanów do testowania konfliktów mechanik (np. gips + lot + zgubiona laska). Kliknięcie od razu zaznacza checkboxy i odpala zestaw.',
        korwin_ladder: 'Sprawdzasz cały łańcuch: drabinę, chwianie/złamanie/wywrotkę, ograniczenia w gipsie, łapanie laski, sklejanie rozbitego gipsu oraz utratę drabiny bez kapelusza.',
        korwin_magic: 'Sprawdzasz 3 stopnie FAJAJAJJ, małe AJSEM vs odblokowane TIBITI/OOOOO po 3 trafieniach, uderzenie laską z bliska, wyczerpane (niewyraźne) Proszę Pana i 4-etapową tarczę.',
        nieu: 'Sprawdzasz zabranie kapelusza z bliska, pochylenie pod wysokim AJSEM, super-skok, porcje _-^ (1/2/3 spele na drabinę) i Wyrzut Emocji.',
        shared: 'Ustawiasz dokładne dystanse (110px Foto / 220px Proszę Pana) i ręcznie przeskakujesz między fazami Foto (okno kontry drabiną vs brednia vs miłe foto).',
        hud_ui: 'Testujesz wszystkie stany górnego paska HUD: krytyczne HP, etapy tarczy 0/4..4/4, pełne ładunki zaklęć, kółka cooldownów, brak kapelusza, dogrywkę i przełącznik dźwięku.',
        ui_screens: 'Podglądasz i przełączasz stany ekranów UI: Menu Główne (startowe i z gry z ↩ Wróć), Pauzę (z górnym ▶ Wznów), ekran Wygranej oraz okna i paski Online P2P.',
        online_chat: 'Testujesz panel Czatu i Online: wejścia/wyjścia P2 i widzów (+1/-1/tłum 8 widzów), ustąpienie Hosta, zastępstwo Bota za P1, serię wiadomości, stany połączenia i opuszczenie pokoju.',
        history: 'Ostatnie 12 wywołań (stany, kombinacje, sekwencje). Klik ▶ powtarza dokładnie ten wpis bez zmiany bieżącego celu.',
        dev_modes: 'Ukryte tryby gry niewystępujące w menu głównym: 2 Graczy na jednej klawiaturze, Bot vs Bot oraz Korwin vs Korwin (2P).',
        live_inspector: 'Surowe pola obiektu Wizard aktualizowane na bieżąco. Złote podświetlenie oznacza aktywny stan lub timer wpływający na zachowanie postaci.',
        live_actions: 'Wylicza 1:1 z logiki gry, które akcje są teraz dozwolone, zmienione albo zablokowane — wraz z dokładnym powodem blokady z kodu.',
        gui_inventory: 'Pełny spis elementów HUD, menu, modali Online i obiektów GUI na arenie z oznaczeniem na żywo, które są obecnie widoczne/aktywne, a które ukryte. Kliknięcie wiersza podświetla element na ekranie.',
        key_actions: 'Pełna mapa akcji klawiszowych w kontekście (klik, przytrzymanie, z bliska, w locie, w foto). Klik i pętla ♾️ symulują prawdziwe wciskanie klawisza (respektując aktualną sytuację gry), a 🎬 odtwarza sekwencję prowadzącą do tej sytuacji.',
        texts: 'Wszystkie dialogi i napisy z gry. 💬 pokazuje tekst jako dymek nad postacią, ✨ jako unoszący się napis — do sprawdzenia czytelności na Canvasie.',
        mechanics: 'Ściągawka aktualnych liczb z silnika (obrażenia, clashHP, zasięgi, cooldowny i czasy trwania) bez szukania w kodzie.',
        sequences: 'Odtwarzasz wieloetapowe scenariusze z opóźnieniami, krokujesz je ręcznie (⏭ Krok) albo puszczasz w pętli (♾️), by wielokrotnie sprawdzać przejścia między stanami.',
        freeze_cfg: 'Wybierasz, które konkretnie timery zostają zatrzymane po włączeniu „⏱️ Bez limitu” — np. możesz zamrozić fazę Foto albo gips, zostawiając normalne animacje.'
    };

    const DevMode = {
        active: false,
        targetMode: 'p1',        // 'p1' | 'p2' | 'both'
        resetBeforeApply: false,
        actionsViewTarget: 'p1', // 'p1' | 'p2'
        guiInventoryFilter: 'all', // 'all' | 'on' | 'off'

        // Widoczność paneli gry i zwijanie 3 skrzydeł + podpaneli (zapamiętywane!)
        hideHud: false,
        hideArena: false,
        hideOnline: false,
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
        _frameHistory: [],
        _maxFrameHistory: 240,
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
        godMode2: false,
        freezeAI: false,
        showOverlay: false,

        // Kombinator, powtarzanie, zapętlanie stanów i symulacja akcji klawiszowych
        selectedStates: new Set(),
        lastAction: null,
        history: [],
        keyActionLoop: { active: false, keyId: null, intervalMs: 1350, nextAt: 0 },
        _simTasks: [],
        stateLoop: {
            active: false,
            stateId: null,
            target: 'p1',
            intervalMs: 1800,
            nextAt: 0
        },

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

        _saveSettings() {
            this._writeStore('kvn_dev_settings', JSON.stringify({
                godMode: this.godMode,
                godMode2: this.godMode2,
                noCooldowns: this.noCooldowns,
                freezeTimers: this.freezeTimers,
                freezeFlags: this.freezeFlags,
                freezeAI: this.freezeAI,
                showOverlay: this.showOverlay,
                timeScale: this.timeScale,
                globalSearch: this.globalSearch,
                textSearch: this.textSearch
            }));
        },

        _saveScrollPositions() {
            const l = document.getElementById('devLeft');
            const r = document.getElementById('devRightStack');
            const b = document.getElementById('devBottomBody');
            this.panelScrolls = {
                left: l ? Math.round(l.scrollTop) : (this.panelScrolls?.left || 0),
                right: r ? Math.round(r.scrollTop) : (this.panelScrolls?.right || 0),
                bottom: b ? Math.round(b.scrollTop) : (this.panelScrolls?.bottom || 0)
            };
            this._writeStore('kvn_dev_scrolls', JSON.stringify(this.panelScrolls));
        },

        _restoreScrollPositions() {
            const sc = this.panelScrolls || { left: 0, right: 0, bottom: 0 };
            requestAnimationFrame(() => {
                const l = document.getElementById('devLeft');
                const r = document.getElementById('devRightStack');
                const b = document.getElementById('devBottomBody');
                if (l && sc.left > 0) l.scrollTop = sc.left;
                if (r && sc.right > 0) r.scrollTop = sc.right;
                if (b && sc.bottom > 0) b.scrollTop = sc.bottom;
            });
        },

        _bindScrollPersistence() {
            const bindEl = (el, key) => {
                if (!el || el.dataset.scrollBound) return;
                el.dataset.scrollBound = '1';
                let raf = 0;
                el.addEventListener('scroll', () => {
                    if (raf) return;
                    raf = requestAnimationFrame(() => {
                        raf = 0;
                        if (!this.panelScrolls) this.panelScrolls = { left: 0, right: 0, bottom: 0 };
                        this.panelScrolls[key] = Math.round(el.scrollTop);
                        this._writeStore('kvn_dev_scrolls', JSON.stringify(this.panelScrolls));
                    });
                }, { passive: true });
            };
            bindEl(document.getElementById('devLeft'), 'left');
            bindEl(document.getElementById('devRightStack'), 'right');
            bindEl(document.getElementById('devBottomBody'), 'bottom');
            if (!this._beforeUnloadScrollBound) {
                this._beforeUnloadScrollBound = true;
                window.addEventListener('beforeunload', () => {
                    if (this.active) this._saveScrollPositions();
                });
            }
        },

        resetAllSettings() {
            this.godMode = false;
            this.godMode2 = false;
            this.noCooldowns = false;
            this.freezeTimers = false;
            this.freezeAI = false;
            this.showOverlay = false;
            this.simPaused = false;
            this.timeScale = 1.0;
            this.globalSearch = '';
            this.textSearch = '';
            this.hideHud = false;
            this.hideArena = false;
            this.hideOnline = false;
            this.hideControls = false;
            this.dockCollapsed = { left: false, right: false, bottom: false };
            this.sectionCollapsed = { ...DEFAULT_COLLAPSED };
            this.stopSequence();
            this.stopStateLoop();
            this.stopKeyActionLoop();
            if (window.OnlineP2P && window.OnlineP2P.isDevRoom) {
                window.OnlineP2P.disconnect(true);
            }

            const gSearch = document.getElementById('devGlobalSearch');
            const gClear = document.getElementById('devGlobalSearchClear');
            if (gSearch) gSearch.value = '';
            if (gClear) gClear.style.display = 'none';

            this._writeStore('kvn_dev_hide_hud', '0');
            this._writeStore('kvn_dev_hide_arena', '0');
            this._writeStore('kvn_dev_hide_online', '0');
            this._writeStore('kvn_dev_hide_controls', '0');
            this.panelScrolls = { left: 0, right: 0, bottom: 0 };
            this._writeStore('kvn_dev_scrolls', JSON.stringify(this.panelScrolls));
            this._saveSettings();
            this._saveCollapsedState();
            this._applyLayoutClasses();
            this.renderAll();
            this.applyGlobalSearch();
            ['devLeft', 'devRightStack', 'devBottomBody'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.scrollTop = 0;
            });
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
        isLocalDevHost() {
            const h = window.location.hostname;
            return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
        },

        init() {
            const urlHasDev = this.hasUrlDevParam();
            const storedActive = this._readStore('kvn_dev_active', '0') === '1';
            this.hideHud = this._readStore('kvn_dev_hide_hud', '0') === '1';
            this.hideArena = this._readStore('kvn_dev_hide_arena', '0') === '1';
            this.hideOnline = this._readStore('kvn_dev_hide_online', '0') === '1';
            this.hideControls = this._readStore('kvn_dev_hide_controls', '0') === '1';
            this.hotReloadEnabled = this.isLocalDevHost() && this._readStore('kvn_dev_hot_reload', '1') !== '0';
            this.dockCollapsed = this._readJsonStore('kvn_dev_docks', { left: false, right: false, bottom: false });
            this.dockCollapsed.bottom = false; // Dolny panel zwijany przez własne podpanele
            this.sectionCollapsed = this._readJsonStore('kvn_dev_sections', { ...DEFAULT_COLLAPSED });

            const savedCfg = this._readJsonStore('kvn_dev_settings', null);
            if (savedCfg) {
                this.godMode = Boolean(savedCfg.godMode);
                this.godMode2 = Boolean(savedCfg.godMode2);
                this.noCooldowns = Boolean(savedCfg.noCooldowns);
                this.freezeTimers = Boolean(savedCfg.freezeTimers);
                if (savedCfg.freezeFlags) this.freezeFlags = { ...this.freezeFlags, ...savedCfg.freezeFlags };
                this.freezeAI = Boolean(savedCfg.freezeAI);
                this.showOverlay = Boolean(savedCfg.showOverlay);
                this.timeScale = Number(savedCfg.timeScale) || 1.0;
                this.globalSearch = typeof savedCfg.globalSearch === 'string' ? savedCfg.globalSearch : '';
                this.textSearch = typeof savedCfg.textSearch === 'string' ? savedCfg.textSearch : '';
            }
            this.panelScrolls = this._readJsonStore('kvn_dev_scrolls', { left: 0, right: 0, bottom: 0 });

            // Ładne ciemne tooltipy działają w całej grze (HUD, menu, przyciski i panele dev — zero domyślnych tooltipów przeglądarki!)
            this._initTooltips();

            if (urlHasDev) {
                document.body.classList.add('dev-param-enabled');
                const devBtn = document.getElementById('devModeBtn');
                if (devBtn) {
                    devBtn.addEventListener('click', () => this.toggle());
                }
            } else {
                document.body.classList.remove('dev-param-enabled', 'dev-mode-open', 'dev-hide-hud', 'dev-hide-arena', 'dev-hide-online', 'dev-hide-controls');
                return;
            }

            if (urlHasDev && storedActive) {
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
            document.body.classList.toggle('dev-hide-arena', this.active && this.hideArena);
            document.body.classList.toggle('dev-hide-online', this.active && this.hideOnline);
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
            const tip = document.getElementById('devTooltip');
            if (tip) tip.classList.remove('visible');
            const btn = document.getElementById('devModeBtn');
            if (btn) btn.classList.add('dev-active');
            this._applyLayoutClasses();
            this.renderAll();
            this._bindScrollPersistence();
            this._restoreScrollPositions();
            this.syncHotReload();
        },

        close() {
            this.active = false;
            this._writeStore('kvn_dev_active', '0');
            this.stopSequence();
            this.stopStateLoop();
            this.stopHotReload();
            document.body.classList.remove(
                'dev-mode-open',
                'dev-hide-hud',
                'dev-hide-arena',
                'dev-hide-online',
                'dev-hide-controls',
                'dev-left-collapsed',
                'dev-right-collapsed',
                'dev-bottom-collapsed'
            );
            const tip = document.getElementById('devTooltip');
            if (tip) tip.classList.remove('visible');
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
            if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                if (e.code === 'Comma') {
                    e.preventDefault();
                    this.stepBackFrame();
                    return true;
                }
                if (e.code === 'Period') {
                    e.preventDefault();
                    this.stepForwardFrame();
                    return true;
                }
            }
            // Ręczny ruch gracza kasuje starą kotwicę powtórzeń -> kolejne wywołanie akcji wystartuje z nowego miejsca!
            if (this._repeatAnchor && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'KeyW')) {
                this._repeatAnchor = null;
            }
            return false;
        },

        // -----------------------------------------------------------------
        // HOT RELOAD (SSE z dev-server.mjs + fallback HEAD polling + CSS hot-swap)
        // -----------------------------------------------------------------
        syncHotReload() {
            this.stopHotReload();
            // Hot Reload działa WYŁĄCZNIE na lokalnym hoście (localhost / 127.0.0.1) — nigdy na GitHub Pages ani innych domenach!
            if (!this.isLocalDevHost()) {
                this.hotReloadEnabled = false;
                this.hotReloadStatus = 'off';
                this._updateHotReloadBadge();
                return;
            }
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
            if (!this.isLocalDevHost() || !this.active || !this.hotReloadEnabled) return;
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
            if (this._reloadingNow) return;
            this._reloadingNow = true;
            try {
                const curIdx = typeof MENU_MODES !== 'undefined' && currentMode ? MENU_MODES.indexOf(currentMode) : -1;
                const snap = {
                    wasPlaying: gameState === 'playing' && !menuOpenDuringMatch,
                    wasOnline: Boolean(window.OnlineP2P && typeof window.OnlineP2P.isActive === 'function' && window.OnlineP2P.isActive()),
                    modeIndex: curIdx >= 0 ? curIdx : selectedMenuIndex,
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
                const hasRoom = Boolean(new URLSearchParams(window.location.search).get('room'));
                if (snap.wasPlaying && !hasRoom && !snap.wasOnline) {
                    const restoreNow = () => {
                        startModeByIndex(typeof snap.modeIndex === 'number' ? snap.modeIndex : 0);
                        addFloatingText(WORLD_W * 0.5, 130, '🔥 Hot Reload — stan dev przywrócony!', '#4ade80', 14);
                        this._updateToolbarButtons();
                    };
                    if (window.__kvnGameBooted) restoreNow();
                    else window.addEventListener('kvn:booted', restoreNow, { once: true });
                } else {
                    this._updateToolbarButtons();
                }
            } catch (e) {}
        },

        _updateHotReloadBadge() {
            const btn = document.getElementById('devHotReloadBtn');
            if (!btn) return;
            if (!this.isLocalDevHost()) {
                btn.style.display = 'none';
                return;
            }
            btn.style.display = '';
            const st = this.hotReloadStatus;
            const dotCls = st === 'sse' ? 'sse' : (st === 'poll' ? 'poll' : 'off');
            const txt = st === 'sse'
                ? 'Hot Reload (SSE)'
                : (st === 'poll' ? 'Hot Reload (HTTP)' : (st === 'file' ? 'Hot Reload (file://)' : 'Hot Reload: OFF'));
            btn.innerHTML = `<span class="dev-hr-dot ${dotCls}"></span> ${txt}`;
            btn.classList.toggle('active', this.hotReloadEnabled && (st === 'sse' || st === 'poll'));
            btn.setAttribute('data-dev-tip', st === 'file'
                ? 'Na file:// Hot Reload nie działa — uruchom: node dev-server.mjs'
                : 'Automatyczne odświeżanie przy zmianie plików (CSS na żywo, HTML/JS z zachowaniem stanu dev)');
            btn.removeAttribute('title');
        },

        // -----------------------------------------------------------------
        // HOOKI SILNIKA GRY
        // -----------------------------------------------------------------
        transformDt(dt) {
            if (this.simPaused) {
                if (this.stepFrames > 0) {
                    this.stepFrames--;
                    return (1 / 60) * this.timeScale;
                }
                return 0;
            }
            return dt * this.timeScale;
        },

        onModeChanged() {
            this._snap = null;
            this._frameHistory = [];
            // Wewnętrzne wznowienie meczu przez ensurePlaying() (np. po gameover/końcu rundy z finiszera) NIE kasuje kotwicy powtórzeń!
            if (this._internalModeSwitch) return;
            this._repeatAnchor = null;
            if (this.simInput) this.simInput = null;
            if (this.seqRunner && this.seqRunner.running) this.stopSequence();
            if (this.stateLoop && this.stateLoop.active) this.stopStateLoop();
            if (this.keyActionLoop && this.keyActionLoop.active) this.stopKeyActionLoop();
        },

        _cloneWorldVal(val, depth = 0) {
            if (val === null || typeof val !== 'object') return val;
            if (typeof p1 !== 'undefined' && val === p1) return '__DEV_REF_P1__';
            if (typeof p2 !== 'undefined' && val === p2) return '__DEV_REF_P2__';
            if (depth > 5) return val;
            if (Array.isArray(val)) {
                const arr = new Array(val.length);
                for (let i = 0; i < val.length; i++) arr[i] = this._cloneWorldVal(val[i], depth + 1);
                return arr;
            }
            const out = {};
            for (const k in val) {
                if (Object.prototype.hasOwnProperty.call(val, k)) {
                    const v = val[k];
                    if (typeof v !== 'function') out[k] = this._cloneWorldVal(v, depth + 1);
                }
            }
            return out;
        },

        _restoreWorldVal(val) {
            if (val === '__DEV_REF_P1__') return typeof p1 !== 'undefined' ? p1 : null;
            if (val === '__DEV_REF_P2__') return typeof p2 !== 'undefined' ? p2 : null;
            if (val === null || typeof val !== 'object') return val;
            if (Array.isArray(val)) {
                const arr = new Array(val.length);
                for (let i = 0; i < val.length; i++) arr[i] = this._restoreWorldVal(val[i]);
                return arr;
            }
            const out = {};
            for (const k in val) {
                if (Object.prototype.hasOwnProperty.call(val, k)) {
                    out[k] = this._restoreWorldVal(val[k]);
                }
            }
            return out;
        },

        _cloneWizardFull(w) {
            if (!w) return null;
            const out = {};
            for (const k in w) {
                if (Object.prototype.hasOwnProperty.call(w, k)) {
                    const v = w[k];
                    if (typeof v !== 'function') out[k] = this._cloneWorldVal(v, 0);
                }
            }
            return out;
        },

        _restoreWizardFull(w, snap) {
            if (!w || !snap) return;
            for (const k in w) {
                if (Object.prototype.hasOwnProperty.call(w, k) && !Object.prototype.hasOwnProperty.call(snap, k)) {
                    delete w[k];
                }
            }
            for (const k in snap) {
                if (Object.prototype.hasOwnProperty.call(snap, k)) {
                    w[k] = this._restoreWorldVal(snap[k]);
                }
            }
        },

        _captureFullFrame(dt = 0) {
            if (typeof p1 === 'undefined' || !p1 || typeof p2 === 'undefined' || !p2) return null;
            return {
                p1: this._cloneWizardFull(p1),
                p2: this._cloneWizardFull(p2),
                projectiles: this._cloneWorldVal(projectiles, 0),
                particles: this._cloneWorldVal(particles, 0),
                bubbles: this._cloneWorldVal(bubbles, 0),
                shockwaves: this._cloneWorldVal(shockwaves, 0),
                jumpRings: this._cloneWorldVal(jumpRings, 0),
                floatingTexts: this._cloneWorldVal(floatingTexts, 0),
                ladders: this._cloneWorldVal(ladders, 0),
                droppedHeadphones: this._cloneWorldVal(droppedHeadphones, 0),
                discordLeak: this._cloneWorldVal(discordLeak, 0),
                finisherEvent: typeof finisherEvent !== 'undefined' ? this._cloneWorldVal(finisherEvent, 0) : null,
                photoEvent: this._cloneWorldVal(photoEvent, 0),
                polaroidBanner: this._cloneWorldVal(polaroidBanner, 0),
                berkowiczHelper: typeof berkowiczHelper !== 'undefined' ? this._cloneWorldVal(berkowiczHelper, 0) : null,
                droppedPan: typeof droppedPan !== 'undefined' ? this._cloneWorldVal(droppedPan, 0) : null,
                electoralThreshold: typeof electoralThreshold !== 'undefined' ? this._cloneWorldVal(electoralThreshold, 0) : null,
                worldTime: Math.max(0, worldTime - dt),
                matchElapsed: matchElapsed,
                screenShake: screenShake,
                cameraFlash: cameraFlash
            };
        },

        _restoreFullFrame(frame) {
            if (!frame || !p1 || !p2) return false;
            this._restoreWizardFull(p1, frame.p1);
            this._restoreWizardFull(p2, frame.p2);
            projectiles = this._restoreWorldVal(frame.projectiles) || [];
            particles = this._restoreWorldVal(frame.particles) || [];
            bubbles = this._restoreWorldVal(frame.bubbles) || [];
            shockwaves = this._restoreWorldVal(frame.shockwaves) || [];
            jumpRings = this._restoreWorldVal(frame.jumpRings) || [];
            floatingTexts = this._restoreWorldVal(frame.floatingTexts) || [];
            ladders = this._restoreWorldVal(frame.ladders) || [];
            droppedHeadphones = this._restoreWorldVal(frame.droppedHeadphones);
            discordLeak = this._restoreWorldVal(frame.discordLeak) || { text: '', timer: 0, cd: 0.6 };
            if (typeof finisherEvent !== 'undefined') finisherEvent = this._restoreWorldVal(frame.finisherEvent);
            photoEvent = this._restoreWorldVal(frame.photoEvent);
            polaroidBanner = this._restoreWorldVal(frame.polaroidBanner);
            if (typeof berkowiczHelper !== 'undefined') berkowiczHelper = this._restoreWorldVal(frame.berkowiczHelper);
            if (typeof droppedPan !== 'undefined') droppedPan = this._restoreWorldVal(frame.droppedPan);
            if (typeof electoralThreshold !== 'undefined') electoralThreshold = this._restoreWorldVal(frame.electoralThreshold);
            worldTime = frame.worldTime;
            matchElapsed = frame.matchElapsed;
            screenShake = frame.screenShake;
            cameraFlash = frame.cameraFlash;
            return true;
        },

        stepForwardFrame() {
            this.simPaused = true;
            this.stepFrames++;
            this._updateToolbarButtons();
        },

        stepBackFrame() {
            this.simPaused = true;
            this.stepFrames = 0;
            if (this._frameHistory.length > 0) {
                const prev = this._frameHistory.pop();
                this._restoreFullFrame(prev);
            }
            this._updateToolbarButtons();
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

        beforeWorldUpdate(dt) {
            if (this.active && dt > 0 && typeof gameState !== 'undefined' && gameState === 'playing' && p1 && p2) {
                const snap = this._captureFullFrame(dt);
                if (snap) {
                    this._frameHistory.push(snap);
                    if (this._frameHistory.length > this._maxFrameHistory) {
                        this._frameHistory.shift();
                    }
                    if (this._frameHistory.length === 1) {
                        const sb = document.getElementById('devStepBackBtn');
                        if (sb && sb.disabled) sb.disabled = false;
                    }
                }
            }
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
            } else if (this.godMode2 && w.hp <= 0) {
                w.hp = MAX_HP;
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
                const berkWrapping = typeof berkowiczHelper !== 'undefined' && berkowiczHelper && berkowiczHelper.owner === w && (berkowiczHelper.phase === 'run_in' || berkowiczHelper.phase === 'wrap');
                if (f.castBroken && !berkWrapping && pre.castBrokenDownTimer > 0 && w.castBrokenDownTimer < pre.castBrokenDownTimer) w.castBrokenDownTimer = pre.castBrokenDownTimer;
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

            if (this.stateLoop.active && this.stateLoop.stateId) {
                const now = performance.now();
                if (now >= this.stateLoop.nextAt) {
                    this.invokeState(this.stateLoop.stateId, this.stateLoop.target, false);
                    this.stateLoop.nextAt = now + this.stateLoop.intervalMs;
                }
            }

            if (this.keyActionLoop.active && this.keyActionLoop.keyId) {
                const now = performance.now();
                if (now >= this.keyActionLoop.nextAt) {
                    this.triggerKeyAction(this.keyActionLoop.keyId);
                    this.keyActionLoop.nextAt = now + this.keyActionLoop.intervalMs;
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
        _syncRepeatAnchor(actionKey) {
            if (!p1 || !p2) return;
            if (actionKey === 'st:s_clean' || actionKey.endsWith('_range')) {
                // Wewnątrz uruchomionej sekwencji (🎬) s_clean przywraca kotwicę zamiast ją kasować!
                if (this.seqRunner && this.seqRunner.running && this._repeatAnchor && actionKey === 'st:s_clean') {
                    const a = this._repeatAnchor;
                    p1.x = a.p1x; p1.y = a.p1y; p1.vx = 0; p1.vy = 0; p1.onGround = a.p1y >= GROUND_Y; p1.facing = a.p1f;
                    p2.x = a.p2x; p2.y = a.p2y; p2.vx = 0; p2.vy = 0; p2.onGround = a.p2y >= GROUND_Y; p2.facing = a.p2f;
                    return;
                }
                this._repeatAnchor = null;
                return;
            }
            if (this._repeatAnchor) {
                const a = this._repeatAnchor;
                p1.x = a.p1x; p1.y = a.p1y; p1.vx = 0; p1.vy = 0; p1.onGround = a.p1y >= GROUND_Y; p1.facing = a.p1f;
                p2.x = a.p2x; p2.y = a.p2y; p2.vx = 0; p2.vy = 0; p2.onGround = a.p2y >= GROUND_Y; p2.facing = a.p2f;
            } else {
                this._repeatAnchor = {
                    p1x: p1.x, p1y: p1.y, p1f: p1.facing,
                    p2x: p2.x, p2y: p2.y, p2f: p2.facing
                };
            }
        },

        invokeState(stateId, customTarget, record = true) {
            const st = STATE_MAP[stateId];
            if (!st) return;
            const tgt = customTarget || this.targetMode;
            if (st.noEnsurePlaying) {
                st.apply();
            } else {
                ensurePlaying();
                if (!this._inBatchInvoke && !st.noReset) {
                    this._syncRepeatAnchor('st:' + stateId);
                }
                const fighters = getFightersFor(tgt, st.char);

                if (this.resetBeforeApply && stateId !== 's_clean' && !st.noReset) {
                    fighters.forEach((f) => resetWizardStates(f));
                }
                if (st.char === 'any' && (stateId.startsWith('s_photo_') || stateId.endsWith('_range') || st.group === 'hud_ui')) {
                    st.apply(fighters[0], getFoeOf(fighters[0]));
                } else {
                    fighters.forEach((f) => st.apply(f, getFoeOf(f)));
                }
            }

            if (record) {
                this._recordAction({
                    type: 'state',
                    label: `${st.label} [${tgt.toUpperCase()}]`,
                    payload: { stateId, target: tgt }
                });
            }
            if (typeof updateHUD === 'function') updateHUD();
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
            this._inBatchInvoke = true;
            try {
                ids.forEach((id) => this.invokeState(id, tgt, false));
            } finally {
                this._inBatchInvoke = false;
            }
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
            if (this.globalSearch.trim()) this.applyGlobalSearch();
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
            this._inBatchInvoke = true;
            try {
                this.invokeState(step.stateId, step.target || this.targetMode, false);
            } finally {
                this._inBatchInvoke = false;
            }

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

        toggleStateLoop(stateId) {
            if (this.stateLoop.active && this.stateLoop.stateId === stateId) {
                this.stopStateLoop();
                return;
            }
            this.stateLoop = {
                active: true,
                stateId,
                target: this.targetMode,
                intervalMs: 1800,
                nextAt: performance.now()
            };
            this.invokeState(stateId, this.targetMode, true);
            this.stateLoop.nextAt = performance.now() + this.stateLoop.intervalMs;
            this.renderLeftPanel();
        },

        stopStateLoop() {
            this.stateLoop.active = false;
            this.stateLoop.stateId = null;
            this.renderLeftPanel();
        },

        applySimulatedInputs(dt, inp1, inp2) {
            if (!this._simTasks || this._simTasks.length === 0) return;
            for (let i = this._simTasks.length - 1; i >= 0; i--) {
                const task = this._simTasks[i];
                const targetInp = task.slot === 2 ? inp2 : inp1;
                if (!targetInp) {
                    this._simTasks.splice(i, 1);
                    continue;
                }
                if (task.kind === 'hold') {
                    if (task.tapFirst && !task.tappedFirst) {
                        targetInp[task.tapFirst] = (targetInp[task.tapFirst] || 0) + 1;
                        task.tappedFirst = true;
                    }
                    targetInp[task.field] = true;
                    task.remaining -= dt;
                    if (task.remaining <= 0) this._simTasks.splice(i, 1);
                } else if (task.kind === 'hold2') {
                    targetInp[task.f1] = true;
                    targetInp[task.f2] = true;
                    task.remaining -= dt;
                    if (task.remaining <= 0) this._simTasks.splice(i, 1);
                } else if (task.kind === 'taps') {
                    if (task.holdAlso) targetInp[task.holdAlso] = true;
                    task.nextTapIn -= dt;
                    if (task.nextTapIn <= 0 && task.tapsLeft > 0) {
                        targetInp[task.field] = (targetInp[task.field] || 0) + 1;
                        task.tapsLeft--;
                        task.nextTapIn = task.interval;
                    }
                    if (task.tapsLeft <= 0) {
                        this._simTasks.splice(i, 1);
                    }
                }
            }
        },

        triggerKeyAction(keyId) {
            const item = KEY_ACTION_MAP[keyId];
            if (!item) return;
            ensurePlaying();
            this._syncRepeatAnchor('ka:' + keyId);
            const [w] = getFightersFor(this.targetMode, item.char);
            if (!w) return;
            const slot = w.slot;
            const s = item.sim;
            if (s.kind === 'hold') {
                this._simTasks.push({ slot, kind: 'hold', field: s.field, tapFirst: s.tapFirst || null, tappedFirst: false, remaining: s.duration });
            } else if (s.kind === 'hold2') {
                this._simTasks.push({ slot, kind: 'hold2', f1: s.f1, f2: s.f2, remaining: s.duration });
            } else if (s.kind === 'taps') {
                this._simTasks.push({ slot, kind: 'taps', field: s.field, holdAlso: s.holdAlso || null, tapsLeft: s.count, interval: s.interval, nextTapIn: 0 });
            }
        },

        toggleKeyActionLoop(keyId) {
            if (this.keyActionLoop.active && this.keyActionLoop.keyId === keyId) {
                this.keyActionLoop.active = false;
                this.keyActionLoop.keyId = null;
                this._renderKeyActionsList();
                return;
            }
            this.keyActionLoop = {
                active: true,
                keyId,
                intervalMs: 1350,
                nextAt: performance.now()
            };
            this.triggerKeyAction(keyId);
            this.keyActionLoop.nextAt = performance.now() + this.keyActionLoop.intervalMs;
            this._renderKeyActionsList();
        },

        resetStateAction(stateId, targetModeOverride = null) {
            ensurePlaying();
            if (this.seqRunner.running) {
                this.seqRunner.running = false;
                this.renderSequencesContent();
            }
            if (this.stateLoop.active && (!stateId || this.stateLoop.stateId === stateId)) {
                this.stateLoop.active = false;
                this.stateLoop.stateId = null;
            }
            this.keyActionLoop.active = false;
            this.keyActionLoop.keyId = null;
            const savedAnchor = this._repeatAnchor ? { ...this._repeatAnchor } : null;
            this._simTasks = [];
            if (typeof berkowiczHelper !== 'undefined') berkowiczHelper = null;
            if (typeof droppedPan !== 'undefined') droppedPan = null;
            photoEvent = null;
            polaroidBanner = null;
            droppedHeadphones = null;
            projectiles = [];
            ladders = [];
            this.invokeState('s_clean', targetModeOverride || 'both', false);
            if (savedAnchor && p1 && p2) {
                p1.x = savedAnchor.p1x; p1.y = savedAnchor.p1y; p1.vx = 0; p1.vy = 0; p1.onGround = savedAnchor.p1y >= GROUND_Y; p1.facing = savedAnchor.p1f;
                p2.x = savedAnchor.p2x; p2.y = savedAnchor.p2y; p2.vx = 0; p2.vy = 0; p2.onGround = savedAnchor.p2y >= GROUND_Y; p2.facing = savedAnchor.p2f;
                this._repeatAnchor = savedAnchor;
            }
            const label = stateId && STATE_MAP[stateId] ? STATE_MAP[stateId].label : 'Akcja';
            if (p1) addFloatingText(WORLD_W * 0.5, 118, `↺ RESET: ${label}`, '#93c5fd', 13);
            this.renderLeftPanel();
            this._updateLiveBar();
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
            const tip = PANEL_TIPS[id] ? ` data-dev-tip="${this._esc(PANEL_TIPS[id])}"` : '';
            return `
                <section class="dev-section ${collapsed ? 'collapsed' : ''}" data-sec="${id}">
                    <button type="button" class="dev-section-head ${colorCls || ''}" data-sec-toggle="${id}"${tip}>
                        <span>${title}</span>
                        <span class="dev-chevron">${collapsed ? '▸' : '▾'}</span>
                    </button>
                    <div class="dev-section-body" id="devSec_${id}">${innerHtml}</div>
                </section>
            `;
        },

        _initTooltips() {
            if (document.getElementById('devTooltip')) return;
            const tipEl = document.createElement('div');
            tipEl.id = 'devTooltip';
            document.body.appendChild(tipEl);

            let activeTarget = null;
            const positionTip = (anchor) => {
                const rect = anchor.getBoundingClientRect();
                tipEl.style.left = '0px';
                tipEl.style.top = '0px';
                const margin = 8;
                const arenaEl = document.getElementById('arenaWrap');
                const arenaRect = arenaEl ? arenaEl.getBoundingClientRect() : null;
                const hasArena = Boolean(arenaRect && arenaRect.width > 0 && arenaRect.height > 0);
                const inLeft = Boolean(anchor.closest && anchor.closest('#devLeft'));
                const inRight = Boolean(anchor.closest && anchor.closest('#devRight, #devRightStack'));
                const inBottom = Boolean(anchor.closest && anchor.closest('#devBottom'));

                // Dopasuj maxWidth do szerokości bocznego pasa, żeby tooltip nawet na węższym ekranie NIE wszedł na #arenaWrap!
                if (hasArena && inLeft) {
                    tipEl.style.maxWidth = `${Math.max(170, Math.floor(arenaRect.left - margin * 2))}px`;
                } else if (hasArena && inRight) {
                    tipEl.style.maxWidth = `${Math.max(170, Math.floor(window.innerWidth - arenaRect.right - margin * 2))}px`;
                } else {
                    tipEl.style.maxWidth = '';
                }
                const tw = tipEl.offsetWidth || 280;
                const th = tipEl.offsetHeight || 60;
                let left = rect.left + 8;
                let top = rect.bottom + 6;

                if (hasArena && inLeft) {
                    // Lewy panel Dev: tooltip ZAWSZE po lewej stronie od okienka gry (nigdy nie nachodzi na #arenaWrap!)
                    const maxRight = arenaRect.left - margin;
                    left = Math.min(left, maxRight - tw);
                    if (left < margin) left = margin;
                    if (top + th > window.innerHeight - margin) top = Math.max(margin, rect.top - th - 6);
                } else if (hasArena && inRight) {
                    // Prawy panel Dev: tooltip ZAWSZE po prawej stronie od okienka gry (nigdy nie nachodzi na #arenaWrap!)
                    const minLeft = arenaRect.right + margin;
                    if (left + tw > window.innerWidth - margin) left = window.innerWidth - tw - margin;
                    left = Math.max(minLeft, left);
                    if (top + th > window.innerHeight - margin) top = Math.max(margin, rect.top - th - 6);
                } else if (hasArena && inBottom) {
                    // Dolny panel Dev: tooltip ZAWSZE poniżej krawędzi okienka gry (nigdy nie wyskakuje w górę na #arenaWrap!)
                    if (left + tw > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - tw - margin);
                    if (top + th > window.innerHeight - margin) {
                        const aboveTop = rect.top - th - 6;
                        top = aboveTop >= arenaRect.bottom + margin
                            ? aboveTop
                            : Math.max(arenaRect.bottom + margin, window.innerHeight - th - margin);
                    }
                } else {
                    if (left + tw > window.innerWidth - 10) left = Math.max(10, window.innerWidth - tw - 10);
                    if (top + th > window.innerHeight - 10) top = Math.max(10, rect.top - th - 6);
                }

                tipEl.style.left = `${Math.round(left)}px`;
                tipEl.style.top = `${Math.round(top)}px`;
            };

            // Zamień wszystkie istniejące atrybuty title w dokumencie na data-dev-tip (eliminuje domyślne systemowe tooltipy!)
            const upgradeTitles = (root = document) => {
                if (!root || !root.querySelectorAll) return;
                root.querySelectorAll('[title]').forEach((node) => {
                    const t = node.getAttribute('title');
                    if (t && !node.getAttribute('data-dev-tip')) {
                        node.setAttribute('data-dev-tip', t);
                    }
                    node.removeAttribute('title');
                });
            };
            upgradeTitles(document);

            const computeTipText = (el, truncNode) => {
                if (!el) return '';
                let tipText = '';
                if (el.hasAttribute('title')) {
                    const t = el.getAttribute('title') || '';
                    if (t) el.setAttribute('data-dev-tip', t);
                    el.removeAttribute('title');
                }
                tipText = el.getAttribute('data-dev-tip') || '';
                const labelEl = truncNode && el.contains(truncNode)
                    ? truncNode
                    : (el.querySelector ? el.querySelector('.dev-state-trigger, .dev-list-label, .dev-text-val') : null);
                const checkEl = labelEl || el;
                if (checkEl && checkEl.scrollWidth > checkEl.clientWidth + 1) {
                    const fullLabel = (checkEl.textContent || '').replace(/\s+/g, ' ').trim();
                    if (fullLabel && !tipText.includes(fullLabel)) {
                        tipText = tipText ? `${fullLabel}\n${tipText}` : fullLabel;
                    }
                }
                return tipText;
            };

            const refreshActiveTip = (el, truncNode = null) => {
                if (!el || !el.isConnected) {
                    activeTarget = null;
                    tipEl.classList.remove('visible');
                    return;
                }
                const st = getComputedStyle(el);
                if (st.visibility === 'hidden' || st.display === 'none') {
                    activeTarget = null;
                    tipEl.classList.remove('visible');
                    return;
                }
                const tipText = computeTipText(el, truncNode);
                if (!tipText) {
                    activeTarget = null;
                    tipEl.classList.remove('visible');
                    return;
                }
                tipEl.style.whiteSpace = 'pre-line';
                tipEl.textContent = tipText;
                tipEl.classList.add('visible');
                positionTip(el);
            };

            // Live obserwator: każda zmiana data-dev-tip lub title (np. po kliknięciu Pauza -> Wznów, 🔊 -> 🔇, ⛶ -> 🗗) od razu aktualizuje widoczny tooltip!
            if (typeof MutationObserver === 'function' && document.body) {
                const tipObs = new MutationObserver((mutations) => {
                    for (const m of mutations) {
                        const target = m.target;
                        if (m.attributeName === 'title' && target && target.nodeType === 1 && target.hasAttribute('title')) {
                            const t = target.getAttribute('title') || '';
                            if (t) target.setAttribute('data-dev-tip', t);
                            target.removeAttribute('title');
                        }
                        if (activeTarget && (target === activeTarget || (activeTarget.contains && activeTarget.contains(target)))) {
                            refreshActiveTip(activeTarget);
                        }
                    }
                });
                tipObs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-dev-tip', 'title'] });
            }

            document.addEventListener('click', () => {
                if (!activeTarget) return;
                requestAnimationFrame(() => {
                    if (activeTarget) refreshActiveTip(activeTarget);
                });
            }, true);

            document.addEventListener('mouseover', (e) => {
                const rawTarget = e.target;
                let el = rawTarget && rawTarget.closest ? rawTarget.closest('[data-dev-tip], [title]') : null;
                // Jeśli najechano na obcięty (ellipsis) element menuitemu bez własnego tooltipa, też pokaż pełny tekst!
                const truncNode = rawTarget && rawTarget.closest
                    ? rawTarget.closest('.dev-state-trigger, .dev-list-label, .dev-text-val, .dev-btn, .ctrl-title')
                    : null;
                if (!el && truncNode && truncNode.scrollWidth > truncNode.clientWidth + 1) {
                    el = truncNode;
                }
                if (!el) return;
                if (el === activeTarget) return;
                const tipText = computeTipText(el, truncNode);
                if (!tipText) return;
                activeTarget = el;
                tipEl.style.whiteSpace = 'pre-line';
                tipEl.textContent = tipText;
                tipEl.classList.add('visible');
                positionTip(el);
            });

            document.addEventListener('mouseout', (e) => {
                if (!activeTarget) return;
                const rel = e.relatedTarget;
                if (rel && activeTarget.contains(rel)) return;
                activeTarget = null;
                tipEl.classList.remove('visible');
            });
        },

        _bindSectionToggles(root) {
            root.querySelectorAll('[data-sec-toggle]').forEach((btn) => {
                btn.addEventListener('click', () => this.toggleSection(btn.dataset.secToggle));
            });
        },

        buildDOM() {
            // 1. LEWY PANEL: Przewijana kolumna (kapsułka separatora + panel Cel/Kombo + sekcje stanów)
            const left = document.createElement('aside');
            left.id = 'devLeft';
            left.className = 'dev-dock dev-side-scroll';
            left.innerHTML = `
                <div class="dev-cat-pill" data-dev-tip="${this._esc(PANEL_TIPS.dock_left)}">🎛️ STANY & KOMBINACJE</div>
                <div class="dev-dock-subbar dev-card-panel" id="devLeftSubbar"></div>
                <div class="dev-dock-body" id="devLeftBody"></div>
            `;

            // 2. PRAWY STOS: Jedna przewijana kolumna (Tryby gry + kapsułka separatora + Inspektor/Teksty/Mechaniki)
            const rightStack = document.createElement('div');
            rightStack.id = 'devRightStack';
            rightStack.className = 'dev-side-scroll';

            const hiddenModes = document.createElement('aside');
            hiddenModes.id = 'devHiddenModes';
            hiddenModes.className = 'dev-dock dev-hidden-modes-card';
            hiddenModes.innerHTML = `
                <div class="dev-dock-header dev-hm-header" id="devHiddenModesHeader" data-dev-tip="${this._esc(PANEL_TIPS.dev_modes)}">
                    <span class="dev-dock-title">🎮 TRYBY GRY (ARENA)</span>
                    <span class="dev-sec-chev" id="devHiddenModesChev">▾</span>
                </div>
                <div class="dev-hm-body" id="devHiddenModesBody">
                    <div class="dev-hm-grid">
                        <button class="dev-btn xs" data-dev-mode="1" title="Podstawowy tryb: Arcymag Korwin vs Bot Nieuczesana (Strzałki + Z X C)">🎩 Korwin vs Bot</button>
                        <button class="dev-btn xs" data-dev-mode="2" title="Podstawowy tryb: Nieuczesana vs Bot Korwin (Strzałki + Z X C)">🎧 Nieuczesana vs Bot</button>
                        <button class="dev-btn xs" data-dev-mode="0" title="2 Graczy na jednej klawiaturze (WASD + L ; ' vs Strzałki + Num1–3)">⚔️ 2 Graczy (1 Kl.)</button>
                        <button class="dev-btn xs" data-dev-mode="3" title="Lokalny tryb pokazowy (Bot vs Bot)">🤖 Bot vs Bot (lokalnie)</button>
                        <button class="dev-btn xs" data-dev-mode="4" title="2 Graczy na jednej klawiaturze: Korwin vs Korwin („Proszę Pani!”)">🎩⚔️🎩 Korwin vs Korwin</button>
                        <button class="dev-btn xs" data-dev-online="modal" title="Otwórz okno tworzenia / dołączania do pokoju Online P2P">🌐 Online P2P (Pokój)</button>
                        <button class="dev-btn xs" data-dev-online="p1_vs_bot" title="Online P2P: Ty jako P1 przeciwko Botowi na P2 (widzowie oglądają i mogą zastąpić Bota)">🌐🤖 Online: P1 vs Bot</button>
                        <button class="dev-btn xs" data-dev-online="bot_vs_bot" title="Online P2P: Pokazowy Bot vs Bot — Ty jako Widz/Host na czacie!">🌐🤖 Online: Bot vs Bot (Widz)</button>
                        <button class="dev-btn xs" data-dev-online="two_korwins" title="Online P2P: Korwinów Dwóch („Proszę Pani!”)">🌐🎩 Online: Korwinów Dwóch</button>
                    </div>
                </div>
            `;

            const rightSep = document.createElement('div');
            rightSep.className = 'dev-cat-pill';
            rightSep.setAttribute('data-dev-tip', PANEL_TIPS.dock_right);
            rightSep.textContent = '⚡ INSPEKTOR, TEKSTY & MECHANIKI';

            const right = document.createElement('aside');
            right.id = 'devRight';
            right.className = 'dev-dock dev-bare-group';
            right.innerHTML = `
                <div class="dev-dock-body" id="devRightBody"></div>
            `;
            rightStack.appendChild(hiddenModes);
            rightStack.appendChild(rightSep);
            rightStack.appendChild(right);

            // 3. DOLNY PANEL: Sterowanie, Czas, Limity, Hot Reload & Sekwencje
            const bottom = document.createElement('section');
            bottom.id = 'devBottom';
            bottom.className = 'dev-dock';
            bottom.innerHTML = `
                <div class="dev-dock-header" style="flex-direction:column;align-items:stretch;gap:6px;" data-dev-tip="${this._esc(PANEL_TIPS.dock_bottom)}">
                    <div class="dev-row" style="width:100%;align-items:center;">
                        <span class="dev-dock-title">🛠️ DEV</span>
                        <div class="dev-group">
                            <span class="dev-group-lbl">Widok</span>
                            <button class="dev-btn xs" id="devToggleLeftDockBtn" title="Pokaż / ukryj lewy panel Dev (Stany i Kombinacje) — zero layout shift">◀ Lewy</button>
                            <button class="dev-btn xs" id="devToggleRightDockBtn" title="Pokaż / ukryj prawy panel Dev (Tryby i Inspektor) — zero layout shift">Prawy ▶</button>
                            <button class="dev-btn xs" id="devToggleHudBtn" title="Pokaż / ukryj cały górny panel HUD">📊 HUD</button>
                            <button class="dev-btn xs" id="devToggleArenaBtn" title="Pokaż / ukryj okienko gry (Canvas)">🎮 Gra</button>
                            <button class="dev-btn xs" id="devToggleOnlineBtn" title="Pokaż / ukryj pasek Online i Czat">💬 Czat</button>
                            <button class="dev-btn xs" id="devToggleCtrlBtn" title="Pokaż / ukryj cały panel klawiszy sterowania">⌨️ Klawisze</button>
                            <button class="dev-btn xs" id="devOverlayBtn" title="Rysuje hitboxy, zasięgi 265px/130px i timery">📐 Hitboxy</button>
                        </div>
                        <div class="dev-row" style="margin-left:auto;gap:5px;">
                            <button class="dev-btn xs warn hidden" id="devPhotoStepBtn" title="Ręcznie przejdź do kolejnej fazy Foto">📸 Następna faza Foto</button>
                            <button class="dev-btn xs" id="devHotReloadBtn"></button>
                            <button class="dev-btn xs" id="devResetSettingsBtn" title="Resetuj wszystkie zapamiętane ustawienia dev (God, limity, widoczność paneli, zwinięcia)">↺ Reset ust.</button>
                        </div>
                    </div>
                    <div class="dev-row" style="width:100%;align-items:center;">
                        <div class="dev-group">
                            <span class="dev-group-lbl">Czas</span>
                            <button class="dev-btn xs" id="devPauseSimBtn" title="Zatrzymaj / wznów symulację fizyki">⏸</button>
                            <button class="dev-btn xs" id="devStepBackBtn" title="Pauzuje i cofa dokładnie o 1 klatkę wstecz (klawisz: ,)">⏮-1</button>
                            <button class="dev-btn xs" id="devStepBtn" title="Pauzuje i wykonuje dokładnie 1 klatkę naprzód (klawisz: .)">⏭+1</button>
                            <button class="dev-btn xs" data-speed="0.1" title="Ultra spowolnienie czasu 10× (do dokładnego podglądu animacji)">0.1x</button>
                            <button class="dev-btn xs" data-speed="0.25" title="Spowolnienie czasu 4× (do oglądania szybkich animacji)">0.25x</button>
                            <button class="dev-btn xs" data-speed="0.5" title="Spowolnienie czasu 2×">0.5x</button>
                            <button class="dev-btn xs active" data-speed="1" title="Normalna prędkość symulacji (100%)">1x</button>
                        </div>
                        <div class="dev-group">
                            <span class="dev-group-lbl">Limity</span>
                            <button class="dev-btn xs" id="devFreezeBtn" title="Zamraża timery stanów — brak limitu czasowego!">⏱️ Bez limitu</button>
                            <button class="dev-btn xs" id="devNoCdBtn" title="Zeruje cooldowny">⚡ 0s CD</button>
                            <button class="dev-btn xs" id="devGodBtn" title="Wyłącza utratę życia (HP nie spada)">🛡️ God</button>
                            <button class="dev-btn xs" id="devGod2Btn" title="HP spada normalnie, a przy 0 HP natychmiast oddaje 100% i leci dalej bez przerwy">♻️ God#2</button>
                            <button class="dev-btn xs" id="devFreezeAiBtn" title="Zatrzymuje Bota">🤖 Stop Bot</button>
                        </div>
                        <div class="dev-search-wrap" style="margin-left:auto;" title="Szukaj we wszystkich panelach: stany, akcje, teksty, mechaniki, sekwencje">
                            <span>🔍</span>
                            <input id="devGlobalSearch" type="text" placeholder="Szukaj wszystkiego (stany, mechaniki, teksty)...">
                            <span class="dev-search-count" id="devGlobalSearchCount"></span>
                            <button class="dev-btn xs" id="devGlobalSearchClear" style="display:none;padding:0 4px;" title="Wyczyść szukanie">✕</button>
                        </div>
                    </div>
                </div>
                <div class="dev-dock-body" id="devBottomBody"></div>
            `;

            const shell = document.querySelector('.game-shell');
            document.body.insertBefore(left, shell);
            document.body.appendChild(rightStack);
            (shell || document.body).appendChild(bottom);

            // Obsługa zwijania i klikania ukrytych trybów gry (pod przyciskiem Dev, nad Inspektorem)
            const syncHiddenModesCollapse = () => {
                const col = Boolean(this.sectionCollapsed.dev_modes);
                hiddenModes.classList.toggle('collapsed', col);
                const chev = hiddenModes.querySelector('#devHiddenModesChev');
                if (chev) chev.textContent = col ? '▸' : '▾';
            };
            hiddenModes.querySelector('#devHiddenModesHeader').addEventListener('click', () => {
                this.sectionCollapsed.dev_modes = !this.sectionCollapsed.dev_modes;
                syncHiddenModesCollapse();
                this._saveSettings();
            });
            hiddenModes.querySelectorAll('[data-dev-mode]').forEach((b) => {
                b.addEventListener('click', () => {
                    if (typeof startModeByIndex === 'function') startModeByIndex(Number(b.dataset.devMode));
                });
            });
            hiddenModes.querySelectorAll('[data-dev-online]').forEach((b) => {
                b.addEventListener('click', () => {
                    if (!window.OnlineP2P) return;
                    const preset = b.dataset.devOnline;
                    if (preset === 'modal') window.OnlineP2P.openModal();
                    else if (typeof window.OnlineP2P.startDevOnlinePreset === 'function') window.OnlineP2P.startDevOnlinePreset(preset);
                });
            });
            syncHiddenModesCollapse();
            this._initTooltips();

            // Podpięcie przycisków paska narzędziowego i ukrywania paneli bocznych (ze środkowego dolnego panelu — zero layout shift!)
            bottom.querySelector('#devToggleLeftDockBtn').addEventListener('click', () => this.toggleDock('left'));
            bottom.querySelector('#devToggleRightDockBtn').addEventListener('click', () => this.toggleDock('right'));
            bottom.querySelector('#devResetSettingsBtn').addEventListener('click', () => this.resetAllSettings());

            bottom.querySelector('#devToggleHudBtn').addEventListener('click', () => {
                this.hideHud = !this.hideHud;
                this._writeStore('kvn_dev_hide_hud', this.hideHud ? '1' : '0');
                this._applyLayoutClasses();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devToggleArenaBtn').addEventListener('click', () => {
                this.hideArena = !this.hideArena;
                this._writeStore('kvn_dev_hide_arena', this.hideArena ? '1' : '0');
                this._applyLayoutClasses();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devToggleOnlineBtn').addEventListener('click', () => {
                this.hideOnline = !this.hideOnline;
                this._writeStore('kvn_dev_hide_online', this.hideOnline ? '1' : '0');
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
                this._saveSettings();
                this._updateToolbarButtons();
            });

            bottom.querySelector('#devPauseSimBtn').addEventListener('click', () => {
                this.simPaused = !this.simPaused;
                this._updateToolbarButtons();
            });
            const bindStepHoldRepeat = (btn, stepFn) => {
                if (!btn) return;
                let holdDelay = null;
                let holdInterval = null;
                const stopHold = () => {
                    if (holdDelay) { clearTimeout(holdDelay); holdDelay = null; }
                    if (holdInterval) { clearInterval(holdInterval); holdInterval = null; }
                };
                btn.addEventListener('pointerdown', (e) => {
                    if (e.button !== 0 || btn.disabled) return;
                    e.preventDefault();
                    stopHold();
                    stepFn();
                    holdDelay = setTimeout(() => {
                        holdDelay = null;
                        holdInterval = setInterval(() => {
                            if (btn.disabled) { stopHold(); return; }
                            stepFn();
                        }, 55);
                    }, 260);
                });
                btn.addEventListener('pointerup', stopHold);
                btn.addEventListener('pointercancel', stopHold);
                btn.addEventListener('pointerleave', stopHold);
                window.addEventListener('pointerup', stopHold);
                window.addEventListener('blur', stopHold);
                btn.addEventListener('click', (e) => {
                    // Klawiatura (Enter/Spacja na fokusie) albo syntetyczny .click()
                    if (e.detail === 0 && !btn.disabled) stepFn();
                });
            };
            const stepBackBtn = bottom.querySelector('#devStepBackBtn');
            const stepFwdBtn = bottom.querySelector('#devStepBtn');
            bindStepHoldRepeat(stepBackBtn, () => this.stepBackFrame());
            bindStepHoldRepeat(stepFwdBtn, () => this.stepForwardFrame());
            if (stepBackBtn) {
                stepBackBtn.disabled = this._frameHistory.length === 0;
            }
            bottom.querySelectorAll('[data-speed]').forEach((b) => {
                b.addEventListener('click', () => {
                    this.timeScale = parseFloat(b.dataset.speed);
                    this.simPaused = false;
                    this._saveSettings();
                    this._updateToolbarButtons();
                });
            });

            bottom.querySelector('#devFreezeBtn').addEventListener('click', () => {
                this.freezeTimers = !this.freezeTimers;
                this._saveSettings();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devNoCdBtn').addEventListener('click', () => {
                this.noCooldowns = !this.noCooldowns;
                this._saveSettings();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devGodBtn').addEventListener('click', () => {
                this.godMode = !this.godMode;
                if (this.godMode) this.godMode2 = false;
                this._saveSettings();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devGod2Btn').addEventListener('click', () => {
                this.godMode2 = !this.godMode2;
                if (this.godMode2) this.godMode = false;
                this._saveSettings();
                this._updateToolbarButtons();
            });
            bottom.querySelector('#devFreezeAiBtn').addEventListener('click', () => {
                this.freezeAI = !this.freezeAI;
                this._saveSettings();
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
            gSearch.value = this.globalSearch || '';
            gClear.style.display = this.globalSearch ? 'inline-flex' : 'none';
            gSearch.addEventListener('input', (e) => {
                this.globalSearch = e.target.value;
                gClear.style.display = this.globalSearch ? 'inline-flex' : 'none';
                this._saveSettings();
                this.applyGlobalSearch();
            });
            gClear.addEventListener('click', () => {
                this.globalSearch = '';
                gSearch.value = '';
                gClear.style.display = 'none';
                this._saveSettings();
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
            const itemSelector = '.dev-state-item, .dev-key-item, .dev-list-row, .dev-text-row, tbody tr, .dev-kv, .dev-check, [data-preset], .dev-mech-note';

            roots.forEach((root) => {
                root.querySelectorAll('.dev-section').forEach((sec) => {
                    const secId = sec.dataset.sec;
                    const items = sec.querySelectorAll(itemSelector);
                    let secMatches = 0;

                    items.forEach((it) => {
                        // Przeszukuj treść, tooltip ORAZ słowa kontekstowe (np. klawisz, rodzaj akcji, powiązane zaklęcia)
                        const hay = (
                            (it.textContent || '') + ' ' +
                            (it.getAttribute('title') || '') + ' ' +
                            (it.getAttribute('data-dev-tip') || '') + ' ' +
                            (it.getAttribute('data-search-ctx') || '')
                        ).toLowerCase();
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

            const stepBackBtn = bottom.querySelector('#devStepBackBtn');
            if (stepBackBtn) {
                stepBackBtn.disabled = this._frameHistory.length === 0;
            }
            bottom.querySelectorAll('[data-speed]').forEach((b) => {
                b.classList.toggle('active', parseFloat(b.dataset.speed) === this.timeScale);
            });
            bottom.querySelector('#devFreezeBtn').classList.toggle('active-gold', this.freezeTimers);
            bottom.querySelector('#devNoCdBtn').classList.toggle('active', this.noCooldowns);
            bottom.querySelector('#devGodBtn').classList.toggle('active', this.godMode);
            const g2Btn = bottom.querySelector('#devGod2Btn');
            if (g2Btn) g2Btn.classList.toggle('active-gold', this.godMode2);
            bottom.querySelector('#devFreezeAiBtn').classList.toggle('active', this.freezeAI);
            bottom.querySelector('#devOverlayBtn').classList.toggle('active', this.showOverlay);

            const hudBtn = bottom.querySelector('#devToggleHudBtn');
            const arenaBtn = bottom.querySelector('#devToggleArenaBtn');
            const onlineBtn = bottom.querySelector('#devToggleOnlineBtn');
            const ctrlBtn = bottom.querySelector('#devToggleCtrlBtn');
            hudBtn.classList.toggle('active', !this.hideHud);
            hudBtn.textContent = this.hideHud ? '📊 HUD: OFF' : '📊 HUD: ON';
            arenaBtn.classList.toggle('active', !this.hideArena);
            arenaBtn.textContent = this.hideArena ? '🎮 Gra: OFF' : '🎮 Gra: ON';
            onlineBtn.classList.toggle('active', !this.hideOnline);
            onlineBtn.textContent = this.hideOnline ? '💬 Czat: OFF' : '💬 Czat: ON';
            ctrlBtn.classList.toggle('active', !this.hideControls);
            ctrlBtn.textContent = this.hideControls ? '⌨️ Klaw.: OFF' : '⌨️ Klaw.: ON';

            const leftDockBtn = bottom.querySelector('#devToggleLeftDockBtn');
            const rightDockBtn = bottom.querySelector('#devToggleRightDockBtn');
            if (leftDockBtn) leftDockBtn.classList.toggle('active', !this.dockCollapsed.left);
            if (rightDockBtn) rightDockBtn.classList.toggle('active', !this.dockCollapsed.right);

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
            const prevScroll = body.scrollTop;
            const comboCount = this.selectedStates.size;

            sub.innerHTML = `
                <div class="dev-row-between">
                    <div class="dev-row">
                        <span style="color:#94a3b8;font-weight:700;" title="Wybiera postać na arenie, na której odpalą się kliknięte poniżej akcje, stany, kombinacje i pętle">Cel:</span>
                        <button class="dev-btn xs ${this.targetMode === 'p1' ? 'active' : ''}" data-tgt="p1" title="Uruchamiaj kliknięte poniżej akcje i stany na LEWEJ postaci (Gracz 1 — Korwin). Dotyczy przycisków z listy poniżej, kombinacji oraz pętli.">Lewy</button>
                        <button class="dev-btn xs ${this.targetMode === 'p2' ? 'active' : ''}" data-tgt="p2" title="Uruchamiaj kliknięte poniżej akcje i stany na PRAWEJ postaci (Gracz 2 — Nieuczesana, lub drugi Korwin w trybie Korwin vs Korwin). Przydatne do testów stanów wspólnych i drugiego Korwina.">Prawy</button>
                        <button class="dev-btn xs ${this.targetMode === 'both' ? 'active' : ''}" data-tgt="both" title="Uruchamiaj kliknięte poniżej akcje i stany jednocześnie na OBU postaciach na arenie (lewej i prawej).">Obie</button>
                    </div>
                    <div class="dev-row">
                        <label class="dev-check" title="Wyczyść wszystkie poprzednie statusy postaci przed zastosowaniem nowego stanu">
                            <input type="checkbox" id="devResetBeforeChk" ${this.resetBeforeApply ? 'checked' : ''}> Reset
                        </label>
                        <button class="dev-btn xs danger" id="devCleanBothBtn" title="Czysty stan obu postaci (resetuje gips, kapelusz, słuchawki, drabinę, stun)">🧹</button>
                    </div>
                </div>
                <div class="dev-row-between">
                    <div id="devRepeatLabel" style="font-size:10.5px;color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;"></div>
                    <button class="dev-btn xs primary" id="devRepeatBtn" title="Powtórz ostatni stan, kombinację lub sekwencję (skrót F4)">🔁 F4</button>
                </div>
                <div class="dev-row-between dev-loop-slot ${this.stateLoop.active ? 'active' : ''}">
                    <span class="dev-loop-slot-label">${this.stateLoop.active
                        ? `♾️ Pętla: ${this._esc(STATE_MAP[this.stateLoop.stateId]?.label || this.stateLoop.stateId)}`
                        : '♾️ Pętla: wyłączona'}</span>
                    <button class="dev-btn xs ${this.stateLoop.active ? 'danger' : ''}" id="devStopLoopBtn" ${this.stateLoop.active ? '' : 'disabled'} title="Zatrzymaj zapętlone wywoływanie stanu">⏹ Stop</button>
                </div>
                <div class="dev-row-between">
                    <span style="color:#fde047;font-weight:800;font-size:10.5px;">Kombo (${comboCount})</span>
                    <div class="dev-row">
                        <button class="dev-btn xs primary" id="devApplyComboBtn" ${comboCount === 0 ? 'disabled' : ''} title="Zastosuj naraz wszystkie zaznaczone checkboxami stany">▶ Zastosuj</button>
                        <button class="dev-btn xs" id="devAddComboSeqBtn" ${comboCount === 0 ? 'disabled' : ''} title="Dodaj zaznaczone stany jako kolejne kroki do kreatora sekwencji">+Sekw.</button>
                        <button class="dev-btn xs" id="devClearComboBtn" ${comboCount === 0 ? 'disabled' : ''} title="Odznacz wszystkie checkboxy kombinatora">✕</button>
                    </div>
                </div>
            `;

            const groups = [
                { key: 'korwin_ladder', title: '🎩 Korwin — Drabina, Gips i Laska', cls: '' },
                { key: 'korwin_magic', title: '🪄 Korwin — Zaklęcia i Tarcza', cls: '' },
                { key: 'nieu', title: '⚡ Nieuczesana — Ruch i Zaklęcia', cls: 'pink' },
                { key: 'shared', title: '📸 Wspólne, Interakcje i Foto', cls: 'gold' },
                { key: 'hud_ui', title: '📊 HUD Górny — stany i akcje', cls: 'gold' },
                { key: 'ui_screens', title: '🖥️ Menu, Pauza i Online P2P', cls: 'gold' },
                { key: 'online_chat', title: '💬 Panel Czatu i Widownia', cls: 'gold' }
            ];

            const presetsHtml = `<div class="dev-row">${COMBO_PRESETS.map((p, i) => `<button class="dev-btn xs" data-preset="${i}" data-dev-tip="${this._esc('Stany: ' + p.ids.map((id) => STATE_MAP[id]?.label || id).join(' + '))}">${this._esc(p.name)}</button>`).join('')}</div>`;

            body.innerHTML =
                this._sectionHtml('presets', '🧩 Presety kombinacji', 'gold', presetsHtml) +
                groups.map((g) => {
                    const items = STATE_CATALOG.filter((s) => s.group === g.key);
                    const html = `<div class="dev-state-list">${items.map((st) => {
                        const checked = this.selectedStates.has(st.id);
                        const isLooping = this.stateLoop.active && this.stateLoop.stateId === st.id;
                        const fullTip = getStateFullTip(st);
                        return `
                            <div class="dev-state-item ${checked ? 'checked' : ''}" data-dev-tip="${this._esc(fullTip)}">
                                <input type="checkbox" data-chk="${st.id}" ${checked ? 'checked' : ''} title="Zaznacz do kombinacji">
                                <button class="dev-state-trigger" data-run="${st.id}">${this._esc(st.label)}</button>
                                <button class="dev-btn xs" data-reset-state="${st.id}" title="Zatrzymaj sekwencję / pętlę i zresetuj tę akcję do czystego stanu">↺</button>
                                <button class="dev-btn xs" data-chain="${st.id}" title="Odtwórz całą grową sekwencję prowadzącą do tej akcji + samą akcję na końcu">🎬</button>
                                <button class="dev-btn xs ${isLooping ? 'active-gold' : ''}" data-loop="${st.id}" title="Zapętl ten stan (wywołuje co 1.8s; klik ponownie zatrzymuje)">♾️</button>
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
            const stopLoopBtn = sub.querySelector('#devStopLoopBtn');
            if (stopLoopBtn) stopLoopBtn.addEventListener('click', () => this.stopStateLoop());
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
            body.querySelectorAll('[data-chain]').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const st = STATE_MAP[btn.dataset.chain];
                    if (!st) return;
                    const steps = getChainStepsForState(st, this.targetMode);
                    this.playSequence(steps, `Ścieżka → ${st.label}`, false, true);
                });
            });
            body.querySelectorAll('[data-loop]').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.toggleStateLoop(btn.dataset.loop);
                });
            });
            body.querySelectorAll('[data-reset-state]').forEach((btn) => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.resetStateAction(btn.dataset.resetState, this.targetMode);
                });
            });

            this.renderHistoryList();
            if (this.globalSearch.trim()) this.applyGlobalSearch();
            body.scrollTop = prevScroll;
        },

        renderHistoryList() {
            const box = document.getElementById('devHistoryList');
            if (!box) return;
            if (this.history.length === 0) {
                box.innerHTML = '<div style="color:#64748b;font-size:10.5px;">Brak historii — kliknij stan powyżej.</div>';
                return;
            }
            box.innerHTML = this.history.map((h, i) => {
                const detail = h.type === 'combo'
                    ? `Kombinacja (${h.payload.ids.length}): ${h.payload.ids.map((id) => STATE_MAP[id]?.label || id).join(' + ')}`
                    : (h.type === 'sequence'
                        ? `Sekwencja (${h.payload.steps.length} kroków): ${h.payload.steps.map((s) => STATE_MAP[s.stateId]?.label || s.stateId).join(' → ')}`
                        : h.label);
                const fullTip = `[${h.time}] ${detail}`;
                return `
                    <div class="dev-list-row" data-dev-tip="${this._esc(fullTip)}">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">
                            <span style="color:#64748b;font-family:monospace;">${h.time}</span> ${this._esc(h.label)}
                        </span>
                        <button class="dev-btn xs success" data-hplay="${i}" title="Powtórz dokładnie to wywołanie">▶</button>
                    </div>
                `;
            }).join('');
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
                            <button class="dev-btn xs ${this.actionsViewTarget === 'p1' ? 'active' : ''}" data-av="p1" title="Pokaż w tym panelu (Inspektor Live i Dostępne akcje) parametry oraz możliwe ruchy dla LEWEJ postaci (Gracz 1 — Korwin).">Lewy</button>
                            <button class="dev-btn xs ${this.actionsViewTarget === 'p2' ? 'active' : ''}" data-av="p2" title="Pokaż w tym panelu (Inspektor Live i Dostępne akcje) parametry oraz możliwe ruchy dla PRAWEJ postaci (Gracz 2 — Nieuczesana lub Korwin II).">Prawy</button>
                        </div>
                        <span id="devLiveMeta" style="color:#94a3b8;font-size:10px;"></span>
                    </div>
                    <div id="devLiveInspectorContent"></div>
                `) +
                this._sectionHtml('live_actions', '⚡ Dostępne akcje (Live)', 'gold', `<div id="devLiveActionsContent"></div>`) +
                this._sectionHtml('gui_inventory', '📋 Spis elementów HUD / GUI (Live)', '', `
                    <div class="dev-row-between" style="margin-bottom:4px;">
                        <div class="dev-row">
                            <button class="dev-btn xs ${this.guiInventoryFilter === 'all' ? 'active' : ''}" data-guif="all" title="Pokaż wszystkie elementy HUD i GUI">Wszystkie</button>
                            <button class="dev-btn xs ${this.guiInventoryFilter === 'on' ? 'active' : ''}" data-guif="on" title="Pokaż tylko elementy obecnie widoczne / aktywne">Obecne</button>
                            <button class="dev-btn xs ${this.guiInventoryFilter === 'off' ? 'active' : ''}" data-guif="off" title="Pokaż tylko elementy obecnie ukryte / nieaktywne">Ukryte</button>
                        </div>
                        <span id="devGuiInvCount" style="color:#94a3b8;font-size:10px;font-weight:700;"></span>
                    </div>
                    <div id="devGuiInventoryContent"></div>
                `) +
                this._sectionHtml('key_actions', '⌨️ Klawisze i akcje (w kontekście)', '', `<div id="devKeyActionsList" class="dev-state-list"></div>`) +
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

            body.querySelectorAll('[data-guif]').forEach((b) => {
                b.addEventListener('click', () => {
                    this.guiInventoryFilter = b.dataset.guif;
                    this._lastGuiInventoryHtml = '';
                    body.querySelectorAll('[data-guif]').forEach((x) => x.classList.toggle('active', x === b));
                    this._refreshLiveRight();
                });
            });

            const searchInp = body.querySelector('#devTextSearch');
            searchInp.addEventListener('input', (e) => {
                this.textSearch = e.target.value;
                this._saveSettings();
                this._renderTextsList();
            });

            this._refreshLiveRight();
            this._renderKeyActionsList();
            this._renderTextsList();
        },

        _renderKeyActionsList() {
            const box = document.getElementById('devKeyActionsList');
            if (!box) return;
            box.innerHTML = KEY_ACTION_CATALOG.map((ka) => {
                const isLooping = this.keyActionLoop.active && this.keyActionLoop.keyId === ka.id;
                const st = ka.chainStateId ? STATE_MAP[ka.chainStateId] : null;
                const meme = st ? (MEME_EXPLANATIONS_STATE[st.id] || 'brak opisu mema') : 'brak opisu mema';
                const fullTip = `${ka.keys} → ${ka.label}\n${ka.tip}\n\n• Mem/lore: ${meme}`;
                const badgeCol = ka.char === 'korwin' ? '#38bdf8' : '#f472b6';
                return `
                    <div class="dev-state-item dev-key-item" data-dev-tip="${this._esc(fullTip)}" data-search-ctx="${this._esc(ka.ctx)}">
                        <button class="dev-state-trigger" data-ka-run="${ka.id}">
                            <span style="color:${badgeCol};font-family:monospace;font-weight:900;">${this._esc(ka.keys)}</span> → ${this._esc(ka.label)}
                        </button>
                        <button class="dev-btn xs" data-ka-reset="${ka.id}" data-dev-tip="Zatrzymaj pętlę klawisza / sekwencję i zresetuj stan areny">↺</button>
                        <button class="dev-btn xs" data-ka-chain="${ka.id}" ${st ? '' : 'disabled'} data-dev-tip="Odtwórz sekwencję prowadzącą do tej sytuacji + wykonaj tę akcję klawiszową">🎬</button>
                        <button class="dev-btn xs ${isLooping ? 'active-gold' : ''}" data-ka-loop="${ka.id}" data-dev-tip="Powtarzaj naciskanie tego klawisza co 1.35s w bieżącej sytuacji gry (respektuje warunki i cooldowny)">♾️</button>
                    </div>
                `;
            }).join('');

            box.querySelectorAll('[data-ka-run]').forEach((b) => {
                b.addEventListener('click', () => this.triggerKeyAction(b.dataset.kaRun));
            });
            box.querySelectorAll('[data-ka-reset]').forEach((b) => {
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const ka = KEY_ACTION_MAP[b.dataset.kaReset];
                    this.resetStateAction(ka?.chainStateId || null, 'both');
                    this._renderKeyActionsList();
                });
            });
            box.querySelectorAll('[data-ka-chain]').forEach((b) => {
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const ka = KEY_ACTION_MAP[b.dataset.kaChain];
                    const st = ka && ka.chainStateId ? STATE_MAP[ka.chainStateId] : null;
                    if (!st) return;
                    const steps = getChainStepsForState(st, this.targetMode);
                    this.playSequence(steps, `Klawisz → ${ka.label}`, false, true);
                });
            });
            box.querySelectorAll('[data-ka-loop]').forEach((b) => {
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.toggleKeyActionLoop(b.dataset.kaLoop);
                });
            });
            if (this.globalSearch.trim()) this.applyGlobalSearch();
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
                    ['castTimer', w.castTimer > 0 ? `${w.castTimer.toFixed(1)}s${w.berkowiczCast ? '🩹B' : (w.patchedCast ? '🩹' : '')}` : '0', w.castTimer > 0],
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
                const mapActionToStateId = (name) => {
                    const n = name.toLowerCase();
                    if (n.includes('zawsze się trochę')) return 's_photo_korwin_counter';
                    if (n.includes('bredni')) return 's_photo_brednia';
                    if (n.includes('kontra na drabin')) return 's_photo_ladder_counter';
                    if (n.includes('wyczarowanie drabiny') || n.includes('wybicie z drabiny')) return 'k_on_ladder';
                    if (n.includes('chwycenie laski')) return 'k_dropped_staff_air';
                    if (n.includes('wybicie o laskę')) return 'k_cast_vault';
                    if (n.includes('sklejanie gipsu')) return 'k_cast_broken';
                    if (n.includes('powietrzne fajajajj')) return 'k_air_fajajaj_fire';
                    if (n.includes('fajajajj')) return 'k_fajajaj';
                    if (n.includes('proszę pan')) return 'k_prosze_pana';
                    if (n.includes('ajsem')) return 'k_fire_charged';
                    if (n.includes('tarcza')) return 'k_shield_on';
                    if (n.includes('pochylenie')) return 'n_crouch';
                    if (n.includes('unik') || n.includes('szybki skok')) return 'n_fast_jump';
                    if (n.includes('słowotok')) return 'n_burst_3';
                    if (n.includes('wyrzut emocji')) return 'n_emotion_fire';
                    if (n.includes('kontra foto')) return 's_photo_counter';
                    if (n.includes('foto')) return 's_photo_request';
                    return null;
                };
                const nextHtml = `
                    <table class="dev-action-table">
                        <thead><tr><th>Akcja</th><th>Stan</th><th>Powód / Efekt</th><th></th></tr></thead>
                        <tbody>
                            ${actions.map((a) => {
                                const sid = mapActionToStateId(a.action);
                                const st = sid ? STATE_MAP[sid] : null;
                                const btns = st
                                    ? `<button class="dev-btn xs" data-act-reset="${sid}" title="Zatrzymaj sekwencję / pętlę i zresetuj tę akcję do czystego stanu">↺</button><button class="dev-btn xs" data-act-chain="${sid}" title="Odtwórz całą grową sekwencję prowadzącą do tej akcji + samą akcję na końcu">🎬</button>`
                                    : `<button class="dev-btn xs" disabled title="Podstawowy ruch / opis blokady — brak osobnej sekwencji do odtworzenia">🎬</button>`;
                                return `
                                    <tr>
                                        <td style="font-weight:700;color:#f8fafc;">${this._esc(a.action)}</td>
                                        <td><span class="dev-badge ${a.status}">${badgeLabel[a.status]}</span></td>
                                        <td style="color:#cbd5e1;">${this._esc(a.note)}</td>
                                        <td style="white-space:nowrap;">${btns}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                `;
                if (!actBox.dataset.delegated) {
                    actBox.dataset.delegated = '1';
                    actBox.addEventListener('click', (e) => {
                        const chainBtn = e.target.closest('[data-act-chain]');
                        if (chainBtn) {
                            const st = STATE_MAP[chainBtn.dataset.actChain];
                            if (!st) return;
                            const steps = getChainStepsForState(st, this.actionsViewTarget);
                            this.playSequence(steps, `Ścieżka → ${st.label}`, false, true);
                            return;
                        }
                        const resetBtn = e.target.closest('[data-act-reset]');
                        if (resetBtn) {
                            this.resetStateAction(resetBtn.dataset.actReset, this.actionsViewTarget);
                        }
                    });
                }
                if (this._lastLiveActionsHtml !== nextHtml) {
                    this._lastLiveActionsHtml = nextHtml;
                    actBox.innerHTML = nextHtml;
                }
            }
            if (!this.sectionCollapsed.gui_inventory) {
                this._refreshGuiInventory();
            }
            const qLive = this.globalSearch.trim().toLowerCase();
            if (qLive) {
                this._filterContainerByQuery(inspBox, qLive);
                this._filterContainerByQuery(actBox, qLive);
                this._filterContainerByQuery(document.getElementById('devGuiInventoryContent'), qLive);
            }
        },

        _collectGuiInventory() {
            const isVis = (el) => {
                if (!el) return false;
                if (el.classList.contains('hidden')) return false;
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0;
            };
            const domItem = (group, name, sel, requireText = false) => {
                const el = document.querySelector(sel);
                const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
                const on = isVis(el) && (!requireText || t.length > 0);
                return { group, name, on, val: on ? (t.slice(0, 32) || 'widoczny') : 'ukryty', sel };
            };
            const onl = window.OnlineP2P;
            const specCount = onl && Array.isArray(onl.roster) ? onl.roster.filter((r) => r.role === 'spec').length : 0;

            return [
                // HUD Górny
                domItem('HUD', 'Pasek HUD Górny', '#hudBar'),
                domItem('HUD', 'P1: Tarcza i AJSEM', '#p1StatusA', true),
                domItem('HUD', 'P1: Drabina / Gips / Kapelusz', '#ladderStatusP1', true),
                domItem('HUD', 'P1: Proszę Pana (⚧)', '#p1StatusC', true),
                domItem('HUD', 'P1: Akcja sytuacyjna (wiersz 3)', '#p1StatusSit', true),
                domItem('HUD', 'Środek: Pauza / Wznów', '#pauseBtn'),
                domItem('HUD', 'Środek: Dźwięk (🔊/🔇)', '#soundToggleBtn'),
                domItem('HUD', 'Środek: Pełny ekran', '#fullscreenBtn'),
                domItem('HUD', 'Środek: Menu / Wróć', '#menuBtn'),
                domItem('HUD', 'Środek: Rundy i wynik', '#roundDisplay'),
                domItem('HUD', 'P2: Unik i Wyrzut Emocji', '#p2StatusA', true),
                domItem('HUD', 'P2: Wspólne Foto', '#p2StatusB', true),
                domItem('HUD', 'P2: Próg Wyborczy (5%)', '#p2StatusC', true),
                domItem('HUD', 'P2: Akcja sytuacyjna (wiersz 3)', '#p2StatusSit', true),
                domItem('HUD', 'Plakietka wersji na arenie', '.arena-version-badge'),
                domItem('HUD', 'Toasty mobilne P1/P2', '#mobStatP1', true),

                // Ekrany i Menu
                domItem('Menu', 'Menu główne', '#menuOverlay'),
                domItem('Menu', 'Ekran Pauzy', '#pauseOverlay'),
                domItem('Menu', 'Ekran końca walki', '#gameOverOverlay'),
                domItem('Menu', 'Legenda skrótów klawiszowych', '#controlsLegend'),
                domItem('Menu', 'Sterowanie mobilne', '#mobileControls'),

                // Online P2P i Czat
                domItem('Online', 'Pasek pokoju Online P2P', '#onlineBar'),
                domItem('Online', 'Panel Czatu Online', '#onlChatPanel'),
                {
                    group: 'Online',
                    name: 'Lista obecnych i widzów',
                    on: isVis(document.getElementById('onlRosterBox')),
                    val: isVis(document.getElementById('onlRosterBox'))
                        ? `Obecni: ${onl?.roster?.length || 0} • Widzowie: ${specCount}`
                        : 'ukryty',
                    sel: '#onlRosterBox'
                },
                domItem('Online', 'Pasek propozycji Online', '#onlProposalBar', true),
                domItem('Online', 'Ekran gotowości 2 graczy', '#onlReadyOverlay'),
                {
                    group: 'Online',
                    name: 'Dialog Online (Utwórz/Dołącz)',
                    on: Boolean(document.getElementById('onlineModal')?.classList.contains('open')),
                    val: document.getElementById('onlineModal')?.classList.contains('open') ? 'otwarty' : 'zamknięty',
                    sel: '#onlineModal'
                },
                {
                    group: 'Online',
                    name: 'Dialog zmiany nicka',
                    on: Boolean(document.getElementById('onlNickModal')?.classList.contains('open')),
                    val: document.getElementById('onlNickModal')?.classList.contains('open') ? 'otwarty' : 'zamknięty',
                    sel: '#onlNickModal'
                },

                // Elementy na Arenie (Canvas)
                {
                    group: 'Arena',
                    name: 'Dymki dialogowe',
                    on: Array.isArray(bubbles) && bubbles.length > 0,
                    val: Array.isArray(bubbles) && bubbles.length > 0 ? `${bubbles.length} akt.` : 'brak',
                    sel: ''
                },
                {
                    group: 'Arena',
                    name: 'Napisy unoszące się',
                    on: Array.isArray(floatingTexts) && floatingTexts.length > 0,
                    val: Array.isArray(floatingTexts) && floatingTexts.length > 0 ? `${floatingTexts.length} akt.` : 'brak',
                    sel: ''
                },
                {
                    group: 'Arena',
                    name: 'Scenka Foto / Polaroid',
                    on: Boolean(photoEvent || polaroidBanner),
                    val: photoEvent ? `faza: ${photoEvent.phase}` : (polaroidBanner ? 'baner Polaroid' : 'brak'),
                    sel: ''
                },
                {
                    group: 'Arena',
                    name: 'Próg Wyborczy 5% / 4.9%',
                    on: Boolean(typeof electoralThreshold !== 'undefined' && electoralThreshold),
                    val: (typeof electoralThreshold !== 'undefined' && electoralThreshold) ? `faza: ${electoralThreshold.phase}` : 'brak',
                    sel: ''
                },
                {
                    group: 'Arena',
                    name: 'Drabina na arenie',
                    on: Array.isArray(ladders) && ladders.length > 0,
                    val: Array.isArray(ladders) && ladders.length > 0 ? `${ladders.length} szt.` : 'brak',
                    sel: ''
                },
                {
                    group: 'Arena',
                    name: 'Sekwencja Finiszera',
                    on: Boolean(typeof finisherEvent !== 'undefined' && finisherEvent),
                    val: (typeof finisherEvent !== 'undefined' && finisherEvent) ? `${finisherEvent.kind || 'aktywny'}` : 'brak',
                    sel: ''
                }
            ];
        },

        _refreshGuiInventory() {
            const box = document.getElementById('devGuiInventoryContent');
            if (!box) return;
            const all = this._collectGuiInventory();
            const onCount = all.filter((x) => x.on).length;
            const cntEl = document.getElementById('devGuiInvCount');
            if (cntEl) cntEl.textContent = `Obecne: ${onCount} / ${all.length}`;

            const filtered = this.guiInventoryFilter === 'on'
                ? all.filter((x) => x.on)
                : (this.guiInventoryFilter === 'off' ? all.filter((x) => !x.on) : all);

            const nextHtml = `
                <table class="dev-action-table">
                    <thead><tr><th>Element</th><th>Stan</th><th>Podgląd</th></tr></thead>
                    <tbody>
                        ${filtered.map((item) => {
                            const badge = item.on
                                ? `<span class="dev-badge ok">✅ JEST</span>`
                                : `<span class="dev-badge" style="background:rgba(100,116,139,0.2);color:#94a3b8;border:1px solid rgba(148,163,184,0.25);">NIE</span>`;
                            const rowStyle = item.on ? '' : 'opacity:0.58;';
                            const clickAttr = item.sel ? `data-gui-hl="${this._esc(item.sel)}" style="cursor:pointer;${rowStyle}"` : `style="${rowStyle}"`;
                            return `
                                <tr ${clickAttr} data-dev-tip="${this._esc(`[${item.group}] ${item.name} — ${item.on ? 'obecnie widoczny/aktywny' : 'obecnie ukryty/nieaktywny'}${item.sel ? ' (kliknij, aby podświetlić na ekranie)' : ''}`)}">
                                    <td style="font-weight:700;color:${item.on ? '#f8fafc' : '#94a3b8'};"><span style="color:#64748b;font-size:9px;margin-right:3px;">${this._esc(item.group)}</span>${this._esc(item.name)}</td>
                                    <td style="white-space:nowrap;">${badge}</td>
                                    <td style="color:${item.on ? '#fde047' : '#64748b'};max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${this._esc(item.val)}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            `;

            if (!box.dataset.delegated) {
                box.dataset.delegated = '1';
                box.addEventListener('click', (e) => {
                    const tr = e.target.closest('[data-gui-hl]');
                    if (!tr) return;
                    const target = document.querySelector(tr.dataset.guiHl);
                    if (!target) return;
                    const prevOutline = target.style.outline;
                    const prevOffset = target.style.outlineOffset;
                    target.style.outline = '2px solid #fde047';
                    target.style.outlineOffset = '2px';
                    setTimeout(() => {
                        target.style.outline = prevOutline;
                        target.style.outlineOffset = prevOffset;
                    }, 1200);
                });
            }

            if (this._lastGuiInventoryHtml !== nextHtml) {
                this._lastGuiInventoryHtml = nextHtml;
                box.innerHTML = nextHtml;
            }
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
                    ${items.map((it) => {
                        const memeTip = getTextMemeExplanation(it.text, it.meta);
                        const rowTip = `${it.meta}\n\n• Mem/lore: ${memeTip}`;
                        return `
                        <div class="dev-text-row" data-dev-tip="${this._esc(rowTip)}">
                            <div style="flex:1;min-width:0;">
                                <div class="dev-text-quote">${this._esc(it.text)}</div>
                                <div class="dev-text-meta">${this._esc(it.meta)}</div>
                            </div>
                            <div class="dev-row" style="flex-shrink:0;">
                                <button class="dev-btn xs" data-say="${this._esc(it.text)}" data-schar="${cat.char}" title="Wyświetl jako dymek dialogowy nad postacią">💬</button>
                                <button class="dev-btn xs" data-flt="${this._esc(it.text)}" data-schar="${cat.char}" title="Wyświetl jako unoszący się napis na arenie">✨</button>
                            </div>
                        </div>
                    `;
                    }).join('')}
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
                inp.addEventListener('change', () => {
                    this.freezeFlags[inp.dataset.fk] = inp.checked;
                    this._saveSettings();
                });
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
                        ${PRESET_SEQUENCES.map((seq, i) => {
                            const memeNotes = [...new Set(seq.steps.map((s) => MEME_EXPLANATIONS_STATE[s.stateId]).filter(Boolean))];
                            const seqTip = `Kroki: ${seq.steps.map((s) => STATE_MAP[s.stateId]?.label || s.stateId).join(' → ')}\n\n• Mem/lore: ${memeNotes.length > 0 ? memeNotes.join(' ') : 'brak opisu mema'}`;
                            return `
                            <div class="dev-list-row" data-dev-tip="${this._esc(seqTip)}">
                                <span style="flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${this._esc(seq.name)}</span>
                                <div class="dev-row" style="flex-shrink:0;">
                                    <button class="dev-btn xs primary" data-pseq="${i}" title="Odtwórz tę sekwencję raz">▶</button>
                                    <button class="dev-btn xs" data-pseq-loop="${i}" title="Odtwarzaj tę sekwencję w pętli">♾️</button>
                                    <button class="dev-btn xs" data-pseq-load="${i}" title="Załaduj kroki tej sekwencji do kreatora do edycji">✏️</button>
                                    <button class="dev-btn xs" data-pseq-reset="${i}" title="Zatrzymaj i zresetuj tę sekwencję do czystego stanu">↺</button>
                                </div>
                            </div>
                        `;
                        }).join('')}
                    </div>

                    <div class="dev-list">
                        <div class="dev-row-between">
                            <span style="font-weight:800;font-size:10.5px;color:#7dd3fc;">Kreator (${this.customSequence.length}) ${sr.running ? `• krok ${sr.index + 1}/${sr.steps.length}` : ''}</span>
                            <div class="dev-row">
                                <button class="dev-btn xs primary" id="devSeqPlayBtn" title="Odtwórz własną sekwencję od kroku 1">▶ Start</button>
                                <button class="dev-btn xs ${sr.running && sr.loop ? 'active-gold' : ''}" id="devSeqLoopBtn" title="Odtwarzaj własną sekwencję w nieskończonej pętli">♾️</button>
                                <button class="dev-btn xs" id="devSeqStepBtn" title="Wykonaj ręcznie kolejny krok sekwencji">⏭ Krok</button>
                                <button class="dev-btn xs danger" id="devSeqStopBtn" ${sr.running ? '' : 'disabled'} title="Zatrzymaj odtwarzanie sekwencji">⏹</button>
                                <button class="dev-btn xs" id="devSeqClearBtn" title="Usuń wszystkie kroki z kreatora">🗑️</button>
                            </div>
                        </div>
                        <div class="dev-row">
                            <select class="dev-select" id="devSeqAddState" style="flex:1;min-width:0;" title="Wybierz stan do dodania jako krok">
                                ${STATE_CATALOG.map((s) => `<option value="${s.id}">${this._esc(s.label)}</option>`).join('')}
                            </select>
                            <select class="dev-select" id="devSeqAddTarget" style="width:72px;" title="Na której postaci wykonać ten krok sekwencji: Lewa (Gracz 1 — Korwin), Prawa (Gracz 2 — Nieuczesana / Korwin II) czy Obie naraz">
                                <option value="p1">Lewy</option>
                                <option value="p2">Prawy</option>
                                <option value="both">Obie</option>
                            </select>
                            <input class="dev-input" id="devSeqAddDelay" type="number" min="0" step="100" value="800" style="width:60px;" title="Opóźnienie przed wykonaniem kroku (ms)">
                            <button class="dev-btn xs success" id="devSeqAddBtn" title="Dodaj krok na koniec sekwencji">+</button>
                        </div>
                        <div class="dev-list">
                            ${this.customSequence.map((st, idx) => {
                                const info = STATE_MAP[st.stateId];
                                const isRunningThis = sr.index === idx && sr.steps.length === this.customSequence.length;
                                return `
                                    <div class="dev-list-row ${isRunningThis ? 'running' : ''}" data-dev-tip="${this._esc(info ? getStateFullTip(info) : st.stateId)}">
                                        <span style="color:#94a3b8;font-family:monospace;">${idx + 1}.</span>
                                        <span style="flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${info ? this._esc(info.label) : st.stateId}</span>
                                        <span style="color:#fde047;font-family:monospace;font-size:10px;">+${st.delayMs}ms</span>
                                        <button class="dev-btn xs" data-srun="${idx}" title="Wywołaj natychmiast tylko ten krok">▶</button>
                                        <button class="dev-btn xs" data-sdel="${idx}" title="Usuń ten krok z sekwencji">✕</button>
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
            box.querySelectorAll('[data-pseq-reset]').forEach((b) => {
                b.addEventListener('click', () => {
                    const seq = PRESET_SEQUENCES[Number(b.dataset.pseqReset)];
                    this.resetStateAction(null, 'both');
                    if (seq && p1) addFloatingText(WORLD_W * 0.5, 118, `↺ RESET: ${seq.name}`, '#93c5fd', 13);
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
