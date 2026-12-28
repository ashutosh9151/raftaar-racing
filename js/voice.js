/* ============================================================================
   RAFTAAR 3D — Voice Director (race commentator)
   Upgraded bilingual commentary: multiple punchy lines per event (so repeats
   stay fresh), priority queue + per-event cooldowns, smart voice matching
   (hi-IN / en-IN / en-GB ...), tuned rate & pitch per event, and a synced
   on-screen ticker banner. Falls back gracefully when speechSynthesis is
   unavailable (banner still works). Classic script (no modules).
   ============================================================================ */
(function () {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------ LINE BANK ------------------------------- */
  // pri: 1..10 (higher interrupts lower) | gap: ms before same line can repeat
  // rate/pitch: speech tuning | HI = Hinglish (Latin), EN = English
  const BANKS = {
    start: {
      pri: 10, gap: 8000, rate: 1.08, pitch: 1.1,
      HI: [
        '3... 2... 1... JAAAO! Shuruaat ho gayi hai, aaj ka race shuru!',
        'Teen... do... ek... GO! RAFTAAR ka maidan saaf karo!',
        'Lights out... aur JAAAO! Pehle mod tak sabko peeche chhodo!'
      ],
      EN: [
        '3... 2... 1... GOOO! Lights out and away we go!',
        'Three... two... one... GO! The RAFTAAR Grand Prix is underway!',
        'Lights out... and they are off! Fight your way to the front!'
      ]
    },
    overtake: {
      pri: 6, gap: 2600, rate: 1.18, pitch: 1.14,
      HI: [
        'Kya baat hai! Kya overtake maara hai!',
        'Zabardast! Ek aur rival ko peeche chhod diya!',
        'Makkhan jaisa overtake! Bilkul clean pass!'
      ],
      EN: [
        'Unbelievable move! What a clinical overtake!',
        'Superb pass! Another rival left behind!',
        'Smooth as butter! Textbook overtake!'
      ]
    },
    first: {
      pri: 9, gap: 5000, rate: 1.14, pitch: 1.16,
      HI: [
        'Aap first par ho! P1! Bas aise hi bane raho!',
        'P1! Aapne race apne naam kar li, ab bas finish line pakdo!',
        'Shandaar! Aap poore grid ke aage ho!'
      ],
      EN: [
        'You are in P1! Hold that racing line!',
        'P1! You have taken the lead — now bring it home!',
        'Magnificent! You are ahead of the entire grid!'
      ]
    },
    lostLead: {
      pri: 8, gap: 6000, rate: 1.16, pitch: 1.02,
      HI: [
        'Arre! P1 haath se nikal gaya, wapas attack karo!',
        'Dhyan se! Peeche se koi nikal gaya, lead wapas lo!'
      ],
      EN: [
        'They have taken P1 from you! Fight back right now!',
        'Watch out! You have lost the lead — hunt them down!'
      ]
    },
    crash: {
      pri: 8, gap: 3200, rate: 1.18, pitch: 0.92,
      HI: [
        'Arre! Gadi thok di, sambhal ke!',
        'Dhadaam! Bodywork ko bachao, race abhi baaki hai!',
        'Ouch! Takkar ho gayi, gadi par control rakho!'
      ],
      EN: [
        'Heavy impact! Watch the bodywork, keep it clean!',
        'Crash! Easy on the bodywork, the race is not over!',
        'Ouch! Big contact — keep the car under control!'
      ]
    },
    nearmiss: {
      pri: 5, gap: 4500, rate: 1.2, pitch: 1.18,
      HI: [
        'Oho! Baal-baal bache! Plus fifty coins near-miss!',
        'Ek inch ka fark! Kya kamaal ka near miss!',
        'Shish khela hai! Paas se nikal gaye, bonus mil gaya!'
      ],
      EN: [
        'Razor close! Plus fifty coins near-miss bonus!',
        'An inch to spare! What a near miss!',
        'Heart-stopping stuff! Threaded the needle for bonus coins!'
      ]
    },
    nitro: {
      pri: 7, gap: 3000, rate: 1.24, pitch: 1.2,
      HI: [
        'NITRO ON! Bijli ki raftaar!',
        'NOS chalu! Rocket ki tarah udd rahe ho!',
        'Full boost! Saamne wala ab dikh nahi raha hoga!'
      ],
      EN: [
        'NITRO ENGAGED! Supersonic acceleration!',
        'NOS online! You are moving like a rocket!',
        'Full boost! Rivals are turning into specks!'
      ]
    },
    police: {
      pri: 9, gap: 6500, rate: 1.08, pitch: 0.9,
      HI: [
        'Police dispatch: Ruk jao! Tum chaaro taraf se ghir chuke ho!',
        'Pehredaar aa pahunche hain! Ab bach ke nikalna!',
        'Siren sunai de rahi hai! Boxed in mat hone dena!'
      ],
      EN: [
        'Police dispatch: Pull over! You are surrounded!',
        'The interceptors are on you! Break out now!',
        'Sirens everywhere! Do not let them box you in!'
      ]
    },
    offroad: {
      pri: 5, gap: 6500, rate: 1.12, pitch: 0.98,
      HI: [
        'Off road! Road par wapas aao, speed gir rahi hai!',
        'Gadi ghaas par hai! Asphalt par wapas lao!',
        'Tarmac chhod diya! Jaldi se road par wapas aayein!'
      ],
      EN: [
        'Off the road! Get back on the asphalt, you are losing speed!',
        'You are on the grass! Bring it back to the tarmac!',
        'Gravel trap! Get back on the road before you bleed speed!'
      ]
    },
    backOnRoad: {
      pri: 3, gap: 6500, rate: 1.1, pitch: 1.04,
      HI: [
        'Wapas track par! Achha kiya, ab full throttle!',
        'Tarmac par wapas aa gaye, ghaas chhod do!'
      ],
      EN: [
        'Back on the tarmac! Good recovery — full throttle now!',
        'Back on track! Leave the grass alone!'
      ]
    },
    jump: {
      pri: 4, gap: 6500, rate: 1.2, pitch: 1.2,
      HI: [
        'Hawa mein! Kya jump lagaya hai! Plus fifty coins!',
        'Udaan! Speed sambhal ke, landing ke liye taiyaar raho!'
      ],
      EN: [
        'Airborne! What a jump — bonus coins banked!',
        'Flying high! Brace for the landing!'
      ]
    },
    lap: {
      pri: 7, gap: 8000, rate: 1.1, pitch: 1.06,
      HI: [
        'Lap {lap} of {total} shuru! Momentum banaye rakho!',
        'Agla lap shuru — lap {lap} of {total}, focus banaye rakho!',
        'Lap {lap} of {total} chalu! Ab galtiyan mat karna!'
      ],
      EN: [
        'Lap {lap} of {total} underway! Keep that momentum going!',
        'Starting lap {lap} of {total} — stay razor focused!',
        'Lap {lap} of {total}! Time to turn the heat up!'
      ]
    },
    finalLap: {
      pri: 9, gap: 9000, rate: 1.14, pitch: 1.14,
      HI: [
        'Aakhri lap! Final lap! Saari taakat laga do!',
        'Yeh final lap hai! Ab ya kabhi nahi!',
        'Aakhri lap shuru! Chequered flag bas kareeb hai!'
      ],
      EN: [
        'Final lap! This is it — give it everything!',
        'Last lap! Now or never — push to the limit!',
        'One lap to glory! The chequered flag is waiting!'
      ]
    },
    finish: {
      pri: 10, gap: 10000, rate: 1.06, pitch: 1.06,
      HI: [
        'Jeet gaye! RAFTAAR ke Legend ban gaye aap!',
        'Chequered flag! P1! Kya shandaar jeet hai!',
        'Payiye tak! Aap jeet gaye — RAFTAAR ke naye champion!'
      ],
      EN: [
        'Checkered flag! You are a true RAFTAAR Legend!',
        'Chequered flag, P1! What a magnificent victory!',
        'You crossed the line first — RAFTAAR champion!'
      ]
    },
    podium: {
      pri: 10, gap: 10000, rate: 1.08, pitch: 1.08,
      HI: [
        'Podium finish! Shandaar race, medal aapka pakka!',
        'Payiye par jagah bana li! Bahut badhiya drive!'
      ],
      EN: [
        'Podium finish! A brilliant drive — you are up on the rostrum!',
        'On the podium! Excellent race craft out there!'
      ]
    },
    midFinish: {
      pri: 10, gap: 10000, rate: 1.06, pitch: 1.02,
      HI: [
        'Race poora hua! Points zaroor mile, agli baar podium par aana!',
        'Finish line paar! Thoda aur push chahiye tha, agli baar aur tez!'
      ],
      EN: [
        'Race complete! Points in the bag — come back for the podium!',
        'Chequered flag! Solid effort — next time we push higher!'
      ]
    },
    busted: {
      pri: 10, gap: 10000, rate: 1.04, pitch: 0.94,
      HI: [
        'Police ne chaaro taraf se gher liya! Dobara koshish karo!',
        'Pakar liye gaye! Interceptors jeet gaye is baar!'
      ],
      EN: [
        'Busted! The interceptors boxed you in — run it back!',
        'Caught! The police shut every gap. Try again!'
      ]
    }
  };

  /* ------------------------------ STATE ----------------------------------- */
  let voices = [];
  let cursor = {};
  let lastSpokeAt = 0;
  const lastKeyAt = {};
  let speakSeq = 0;
  let speakTimer = null;
  let bannerTimer = null;
  let testIdx = 0;
  const TEST_KEYS = ['start', 'overtake', 'first', 'nitro', 'nearmiss', 'finalLap', 'finish', 'busted'];
  const TEST_LAP = { lap: 2, total: 3 };

  function synth() {
    return (typeof window !== 'undefined' && window.speechSynthesis) ? window.speechSynthesis : null;
  }
  function now() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }
  function loadVoices() {
    const s = synth();
    if (!s) return;
    try { voices = s.getVoices() || []; } catch (e) { voices = []; }
  }
  if (synth()) {
    loadVoices();
    try {
      if ('onvoiceschanged' in window.speechSynthesis) window.speechSynthesis.onvoiceschanged = loadVoices;
    } catch (e) {}
  }

  function pickVoice(lang) {
    const s = synth();
    if (!s) return null;
    if (!voices.length) loadVoices();
    if (!voices.length) return null;
    const prefs = lang === 'HI'
      ? [/^hi[-_]?in/i, /^hi\b/i, /^en[-_]?in/i, /^en[-_]?gb/i]
      : [/^en[-_]?in/i, /^en[-_]?gb/i, /^en[-_]?au/i, /^en[-_]?us/i, /^en/i];
    for (let p = 0; p < prefs.length; p++) {
      const re = prefs[p];
      const matches = voices.filter(v => re.test(v.lang || ''));
      if (!matches.length) continue;
      matches.sort((a, b) => ((b.localService === true) - (a.localService === true)) || ((b.default === true) - (a.default === true)));
      return matches[0];
    }
    return null;
  }

  function pickLine(bank, lang, vars) {
    const list = bank[lang] || bank.HI;
    if (!list || !list.length) return '';
    if (cursor[lang] == null) cursor[lang] = Math.floor(Math.random() * list.length);
    const raw = list[cursor[lang] % list.length];
    cursor[lang] = (cursor[lang] + 1) % 100000;
    return String(raw).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? String(vars[k]) : ''));
  }

  function showBanner(text) {
    const banner = document.getElementById('commentary-banner');
    if (!banner) return;
    banner.textContent = text;
    banner.style.opacity = '1';
    banner.style.transform = 'translateX(-50%) scale(1.04)';
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { banner.style.transform = 'translateX(-50%) scale(1)'; }, 220);
  }

  function speakNow(text, bank, lang, volume) {
    const s = synth();
    if (!s || typeof window.SpeechSynthesisUtterance !== 'function') return;
    const seq = ++speakSeq;
    try { s.cancel(); } catch (e) {}
    if (speakTimer) clearTimeout(speakTimer);
    speakTimer = setTimeout(() => {
      speakTimer = null;
      if (seq !== speakSeq) return;
      try {
        const u = new window.SpeechSynthesisUtterance(text);
        const v = pickVoice(lang);
        if (v) u.voice = v;
        u.lang = (v && v.lang) ? v.lang : (lang === 'HI' ? 'hi-IN' : 'en-IN');
        const baseRate = lang === 'HI' ? 1.04 : 1.12;
        const basePitch = lang === 'HI' ? 1.08 : 1.04;
        u.rate = clamp((bank.rate || baseRate), 0.7, 1.6);
        u.pitch = clamp((bank.pitch || basePitch), 0.7, 1.5);
        u.volume = clamp(volume != null ? volume : 0.8, 0, 1);
        s.speak(u);
      } catch (e) {}
    }, 45);
  }

  function isSpeaking() {
    const s = synth();
    return !!(s && (s.speaking || s.pending));
  }

  /* ------------------------------ TRIGGER --------------------------------- */
  // opts: { force, lang:'HI'|'EN', muted, volume, banner:false, ...vars }
  // Returns true when the key exists (handled), false for unknown keys.
  function trigger(key, opts) {
    const bank = BANKS[key];
    if (!bank) return false;
    opts = opts || {};
    const lang = opts.lang === 'EN' ? 'EN' : 'HI';
    const force = !!opts.force;
    const t = now();
    const gap = bank.gap != null ? bank.gap : 4200;

    if (!force) {
      if (t - (lastKeyAt[key] || 0) < gap) return true;
      const minGap = bank.pri >= 7 ? 1200 : 2400;
      if (t - lastSpokeAt < minGap) return true;
      if (bank.pri < 8 && isSpeaking()) return true;
    }

    const text = pickLine(bank, lang, opts);
    if (!text) return true;
    showBanner(text);
    lastSpokeAt = t;
    lastKeyAt[key] = t;
    if (!opts.muted) speakNow(text, bank, lang, opts.volume);
    return true;
  }

  function test() {
    const key = TEST_KEYS[testIdx % TEST_KEYS.length];
    testIdx++;
    const lang = (window.state && window.state.lang === 'EN') ? 'EN' : ((document.getElementById('btn-lang-label') || {}).textContent === 'ENGLISH' ? 'EN' : 'HI');
    trigger(key, { force: true, lang: lang, muted: false, volume: 0.85, lap: TEST_LAP.lap, total: TEST_LAP.total });
    return key;
  }

  function stop() {
    speakSeq++;
    if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
    const s = synth();
    if (s) { try { s.cancel(); } catch (e) {} }
  }

  function describe() {
    const s = synth();
    if (!s) return { supported: false };
    return { supported: true, voices: voices.length, hi: pickVoice('HI') ? pickVoice('HI').name : null, en: pickVoice('EN') ? pickVoice('EN').name : null };
  }

  window.RT_Voice = {
    banks: BANKS,
    keys: Object.keys(BANKS),
    trigger: trigger,
    test: test,
    stop: stop,
    describe: describe,
    refreshVoices: loadVoices
  };
})();
