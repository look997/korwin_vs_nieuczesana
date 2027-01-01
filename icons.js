/* =========================================================================
   WŁASNY ZESTAW IKON WEKTOROWYCH SVG — KORWIN i NIEUCZESANA
   Zastępuje standardowe emoji spójnymi ikonkami SVG w całym interfejsie gry.
   ========================================================================= */
(function () {
    'use strict';

    // Spójne, lekkie ikonki SVG (viewBox 0 0 24 24) w palecie gry (złoto, cyjan, róż, fiolet)
    const SVG_MAP = {
        // Postacie i atrybuty główne
        '🎩': '<ellipse cx="12" cy="18.5" rx="9.5" ry="2.4" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6"/><rect x="6.5" y="5" width="11" height="13" rx="2" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6"/><rect x="6.8" y="13.2" width="10.4" height="2.8" fill="#facc15"/>',
        '🎧': '<path d="M5 13a7 7 0 0 1 14 0" fill="none" stroke="#f472b6" stroke-width="2.3" stroke-linecap="round"/><rect x="3" y="12.5" width="4" height="7" rx="2" fill="#ec4899" stroke="#fbcfe8" stroke-width="1.2"/><rect x="17" y="12.5" width="4" height="7" rx="2" fill="#ec4899" stroke="#fbcfe8" stroke-width="1.2"/>',
        '⚡': '<path d="M13.8 2.5L5.8 13h5.4l-1.4 8.5L18.2 11h-5.4l1-8.5z" fill="#facc15" stroke="#fef08a" stroke-width="1.1" stroke-linejoin="round"/>',
        '🛡️': '<path d="M12 2.5L4.5 5.6v5.8c0 4.9 3.2 8.7 7.5 10.1 4.3-1.4 7.5-5.2 7.5-10.1V5.6L12 2.5z" fill="#0c4a6e" stroke="#38bdf8" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6v11M8.5 10.5h7" stroke="#7dd3fc" stroke-width="1.5" stroke-linecap="round"/>',
        '🪜': '<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8" stroke="#cbd5e1" stroke-width="2.1" stroke-linecap="round"/>',
        '🦯': '<line x1="5" y1="20" x2="16.5" y2="7.5" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/><circle cx="18" cy="6" r="3" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/>',
        '🦴': '<path d="M7.5 16.5l9-9" stroke="#f8fafc" stroke-width="3.6" stroke-linecap="round"/><circle cx="6" cy="15.5" r="2.1" fill="#e2e8f0"/><circle cx="8.5" cy="18" r="2.1" fill="#e2e8f0"/><circle cx="15.5" cy="6" r="2.1" fill="#e2e8f0"/><circle cx="18" cy="8.5" r="2.1" fill="#e2e8f0"/>',
        '🩹': '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-35 12 12)" fill="#fde68a" stroke="#d97706" stroke-width="1.4"/><circle cx="10.5" cy="11.5" r="0.9" fill="#92400e"/><circle cx="13.5" cy="12.5" r="0.9" fill="#92400e"/>',
        '📸': { vb: '0 0 28 24', w: '1.45em', svg: '<path d="M8.5 6.8L10.5 3.6h7L19.5 6.8z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/><rect x="2.2" y="6.4" width="23.6" height="15" rx="3.2" fill="#f1f5f9" stroke="#0f172a" stroke-width="1.4"/><rect x="4" y="8.2" width="20" height="11.4" rx="2" fill="#cbd5e1"/><circle cx="14" cy="13.9" r="5.1" fill="#0f172a" stroke="#f472b6" stroke-width="1.8"/><circle cx="14" cy="13.9" r="2.7" fill="#38bdf8"/><circle cx="12.9" cy="12.7" r="1.05" fill="#ffffff"/><circle cx="21.4" cy="9.9" r="1.4" fill="#facc15" stroke="#0f172a" stroke-width="0.7"/><path d="M23.5 1.8l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#fde047"/>' },
        '💨': '<path d="M4 9h10.5a2.5 2.5 0 1 0-2.2-3.6M3 13.5h14.5a2.5 2.5 0 1 1-2.2 3.6M6 17.5h6" fill="none" stroke="#c084fc" stroke-width="2" stroke-linecap="round"/>',
        '🍳': '<circle cx="10" cy="11" r="6.5" fill="#1e293b" stroke="#94a3b8" stroke-width="1.8"/><circle cx="10" cy="11" r="4" fill="#0f172a"/><line x1="15" y1="16" x2="21" y2="21" stroke="#cbd5e1" stroke-width="2.6" stroke-linecap="round"/>',
        '👑': '<path d="M3 18L4.8 7.5 9.5 12 12 5.5 14.5 12 19.2 7.5 21 18H3z" fill="#facc15" stroke="#a16207" stroke-width="1.4" stroke-linejoin="round"/>',
        '⚔️': '<path d="M5 19L18 6M15 5l4 4M19 19L6 6M9 5L5 9" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2" fill="#fde047"/>',
        '🏆': '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="#facc15" stroke="#ca8a04" stroke-width="1.5"/><path d="M7 6H4.5a2 2 0 0 0 2 4M17 6h2.5a2 2 0 0 1-2 4M12 14v4M8.5 20h7" stroke="#fde047" stroke-width="1.8" stroke-linecap="round" fill="none"/>',

        // Nawigacja, kontrolki HUD, multimedia
        '🔊': '<path d="M4 9.5h3.8L13 5.5v13l-5.2-4H4z" fill="#7dd3fc" stroke="#38bdf8" stroke-width="1.3" stroke-linejoin="round"/><path d="M16 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round"/>',
        '🔇': '<path d="M4 9.5h3.8L13 5.5v13l-5.2-4H4z" fill="#64748b" stroke="#94a3b8" stroke-width="1.3" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fb7185" stroke-width="2" stroke-linecap="round"/>',
        '⛶': '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="#7dd3fc" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
        '🗗': '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="#fde047" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
        '⏸': '<rect x="6" y="4.5" width="4.2" height="15" rx="1.2" fill="#e2e8f0"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" fill="#e2e8f0"/>',
        '▶': '<path d="M7 4.8l12 7.2-12 7.2V4.8z" fill="#4ade80" stroke="#86efac" stroke-width="1.1" stroke-linejoin="round"/>',
        '◀': '<path d="M17 4.8L5 12l12 7.2V4.8z" fill="#7dd3fc" stroke="#0284c7" stroke-width="1.1" stroke-linejoin="round"/>',
        '⏹': '<rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="#fb7185"/>',
        '⏭': '<path d="M5 5.5l8.5 6.5L5 18.5V5.5z" fill="#7dd3fc"/><rect x="15.5" y="5.5" width="3" height="13" rx="1" fill="#fde047"/>',
        '⏮': '<rect x="5.5" y="5.5" width="3" height="13" rx="1" fill="#fde047"/><path d="M19 5.5L10.5 12 19 18.5V5.5z" fill="#7dd3fc"/>',
        '⚧': { vb: '0 0 56 24', w: '2.65em', svg: '<circle cx="8.5" cy="14.5" r="5" fill="none" stroke="#38bdf8" stroke-width="2.3"/><path d="M12.2 10.8l5.3-5.3M13 5.5h4.5V10" fill="none" stroke="#38bdf8" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M22.5 9.2h11M30.2 6.2l3.3 3-3.3 3M33.5 15.2h-11M25.8 12.2l-3.3 3 3.3 3" fill="none" stroke="#fde047" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46.5" cy="9.5" r="5" fill="none" stroke="#f472b6" stroke-width="2.3"/><path d="M46.5 14.5v6.5M43 18h7" fill="none" stroke="#f472b6" stroke-width="2.3" stroke-linecap="round"/>' },
        '🏛': '<path d="M3.5 9.5L12 4l8.5 5.5z" fill="#fde047" stroke="#ca8a04" stroke-width="1.2"/><rect x="4" y="18.5" width="16" height="2.5" rx="0.8" fill="#cbd5e1"/><path d="M6.5 10v8.5M10.2 10v8.5M13.8 10v8.5M17.5 10v8.5" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>',
        '❌': '<path d="M6 6l12 12M18 6L6 18" stroke="#fb7185" stroke-width="3" stroke-linecap="round"/>',
        '📉': '<rect x="3.5" y="4" width="17" height="16" rx="2.5" fill="#1e293b" stroke="#64748b" stroke-width="1.3"/><path d="M6 8.5l4.2 4 3-2.5L18 15.5" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.8 15.5H18v-3.2" fill="none" stroke="#fb7185" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
        '💢': '<path d="M7 5c1 2.2 2.2 3.2 4.2 3.5-2 .3-3.2 1.3-4.2 3.5M17 5c-1 2.2-2.2 3.2-4.2 3.5 2 .3 3.2 1.3 4.2 3.5M5 14c2.2 1 3.2 2.2 3.5 4.2.3-2 1.3-3.2 3.5-4.2M19 14c-2.2 1-3.2 2.2-3.5 4.2-.3-2-1.3-3.2-3.5-4.2" fill="none" stroke="#f43f5e" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
        '📋': '<rect x="5.5" y="4.5" width="13" height="16" rx="2.2" fill="#1e293b" stroke="#7dd3fc" stroke-width="1.6"/><rect x="9" y="2.5" width="6" height="3.5" rx="1" fill="#facc15"/><path d="M8.5 10.5h7M8.5 14h7M8.5 17.5h4.5" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>',
        '↩': '<path d="M9 7L4 12l5 5" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12h9.5a4.5 4.5 0 0 1 0 9H12" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>',
        '🔄': '<path d="M19.5 11a7.5 7.5 0 0 0-13.2-4.8M4.5 13a7.5 7.5 0 0 0 13.2 4.8" fill="none" stroke="#7dd3fc" stroke-width="2.1" stroke-linecap="round"/><path d="M6 3.5v3.5h3.5M18 20.5V17h-3.5" fill="none" stroke="#fde047" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
        '🔁': '<path d="M4 9h14l-3-3M20 15H6l3 3" fill="none" stroke="#c084fc" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
        '↺': '<path d="M6 8a7 7 0 1 1-1.2 6.5" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round"/><path d="M4.5 4.5V9H9" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
        '♻️': '<path d="M7 10l5-6 5 6M17 14l-5 6-5-6" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',

        // Online, Bot, PWA, Społeczność
        '🌐': '<circle cx="12" cy="12" r="9" fill="#0c4a6e" stroke="#38bdf8" stroke-width="1.7"/><ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="#7dd3fc" stroke-width="1.3"/><path d="M3.5 9h17M3.5 15h17" stroke="#7dd3fc" stroke-width="1.3"/>',
        '🤖': '<rect x="5" y="7.5" width="14" height="11.5" rx="3" fill="#1e293b" stroke="#38bdf8" stroke-width="1.7"/><line x1="12" y1="3.5" x2="12" y2="7.5" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="3" r="1.4" fill="#fde047"/><circle cx="9.2" cy="12.5" r="1.5" fill="#4ade80"/><circle cx="14.8" cy="12.5" r="1.5" fill="#4ade80"/><path d="M9 16h6" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>',
        '📲': '<rect x="6" y="2.8" width="10" height="18.4" rx="2.2" fill="#1e293b" stroke="#7dd3fc" stroke-width="1.6"/><path d="M16 12h5m-2.5-2.5L21 12l-2.5 2.5" fill="none" stroke="#4ade80" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
        '💬': '<path d="M4.5 6.5A3 3 0 0 1 7.5 4h9a3 3 0 0 1 3 2.5v7a3 3 0 0 1-3 3h-5l-4.5 3.5V16.5h-.5a2 2 0 0 1-2-2v-8z" fill="#1e293b" stroke="#7dd3fc" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 9.5h7M8.5 12.5h4.5" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>',
        '🗳️': '<rect x="4" y="10" width="16" height="10" rx="2" fill="#1e293b" stroke="#fde047" stroke-width="1.6"/><path d="M8 10V5.5h8V10" fill="#334155" stroke="#7dd3fc" stroke-width="1.5"/><path d="M9.5 14.5l1.8 1.8 3.5-3.5" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        '🚪': '<rect x="6" y="3" width="12" height="18" rx="1.5" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.6"/><circle cx="15" cy="12" r="1.2" fill="#fde047"/>',
        '🔌': '<path d="M9 3v5M15 3v5M7 8h10v3.5a5 5 0 0 1-10 0V8zM12 16.5V21" fill="none" stroke="#fb7185" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
        '🔗': '<path d="M10 14a4 4 0 0 1 0-5.6l2-2a4 4 0 0 1 5.6 5.6l-1 1M14 10a4 4 0 0 1 0 5.6l-2 2a4 4 0 0 1-5.6-5.6l1-1" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>',
        '🤝': '<path d="M4 12l4-4 4 3 4-3 4 4-4 5-4-2-4 2-4-5z" fill="#fde68a" stroke="#d97706" stroke-width="1.4" stroke-linejoin="round"/>',
        '👋': '<path d="M8 13V6.5a1.3 1.3 0 0 1 2.6 0V11M10.6 10.5V5.5a1.3 1.3 0 0 1 2.6 0v5M13.2 10.5V6.8a1.3 1.3 0 0 1 2.6 0v5.7c0 3.6-2.2 6.5-5.5 6.5-2.6 0-4.8-1.8-5.3-4.3l-.6-3.2a1.3 1.3 0 0 1 2.5-.6L8 13z" fill="#fde68a" stroke="#d97706" stroke-width="1.3" stroke-linejoin="round"/>',
        '👏': '<path d="M6 15l5-8 2 2-3 5M11 16l5-8 2 2-4 7H8z" fill="#fde047" stroke="#ca8a04" stroke-width="1.3" stroke-linejoin="round"/>',
        '😂': '<circle cx="12" cy="12" r="9" fill="#facc15" stroke="#ca8a04" stroke-width="1.4"/><path d="M7.5 10l2-1.5M16.5 10l-2-1.5M8 14.2c1.2 2.2 6.8 2.2 8 0" fill="none" stroke="#0f172a" stroke-width="1.7" stroke-linecap="round"/><circle cx="6.2" cy="12.5" r="1.4" fill="#38bdf8"/><circle cx="17.8" cy="12.5" r="1.4" fill="#38bdf8"/>',

        // DevMode, narzędzia, stany i akcje
        '🛠️': '<path d="M14.5 6.5a4 4 0 0 0-5 5l-5.5 5.5 2.5 2.5L12 14a4 4 0 0 0 5-5l-2.2 2.2-2.5-2.5 2.2-2.2z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2" stroke-linejoin="round"/>',
        '🔍': '<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="#7dd3fc" stroke-width="2.1"/><line x1="15.2" y1="15.2" x2="20" y2="20" stroke="#fde047" stroke-width="2.3" stroke-linecap="round"/>',
        '⏱️': '<circle cx="12" cy="13" r="7.5" fill="#1e293b" stroke="#38bdf8" stroke-width="1.7"/><path d="M9.5 3.5h5M12 13V9M12 13l3 2" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>',
        '🕒': '<circle cx="12" cy="12" r="8.5" fill="#1e293b" stroke="#7dd3fc" stroke-width="1.7"/><path d="M12 7v5l3.5 2" fill="none" stroke="#fde047" stroke-width="1.9" stroke-linecap="round"/>',
        '⏳': '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4 4 5.5 4 8.5s-4 4.5-4 8.5M16 3.5c0 4-4 5.5-4 8.5s4 4.5 4 8.5" fill="none" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>',
        '🎬': '<rect x="3.5" y="9.5" width="17" height="10.5" rx="2" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.6"/><path d="M3.5 9.5l16-4.2 1 3.4-16 4.2z" fill="#334155" stroke="#f8fafc" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 8.5l2-1.8M12 7.2l2-1.8M16.5 6l1.8-1.6" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>',
        '♾️': '<path d="M8 15.5a3.5 3.5 0 1 1 0-7c2.8 0 5.2 7 8 7a3.5 3.5 0 1 0 0-7c-2.8 0-5.2 7-8 7z" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round"/>',
        '🪄': '<line x1="4" y1="20" x2="15" y2="9" stroke="#c084fc" stroke-width="2.4" stroke-linecap="round"/><path d="M17 4l.8 2.2L20 7l-2.2.8L17 10l-.8-2.2L14 7l2.2-.8L17 4z" fill="#fde047"/>',
        '🎛️': '<path d="M4 7h16M4 12h16M4 17h16" stroke="#64748b" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="7" r="2.2" fill="#38bdf8"/><circle cx="15" cy="12" r="2.2" fill="#f472b6"/><circle cx="11" cy="17" r="2.2" fill="#fde047"/>',
        '🎮': '<path d="M6.5 8h11a4 4 0 0 1 3.8 5.2l-1 3.2a2.5 2.5 0 0 1-4.3.9L14 15h-4l-2 2.3a2.5 2.5 0 0 1-4.3-.9l-1-3.2A4 4 0 0 1 6.5 8z" fill="#1e293b" stroke="#c084fc" stroke-width="1.6"/><path d="M7.5 11.5h3M9 10v3" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round"/><circle cx="15.5" cy="11" r="1" fill="#fde047"/><circle cx="17.2" cy="12.5" r="1" fill="#f472b6"/>',
        '📊': '<rect x="4" y="12" width="3.8" height="8" rx="1" fill="#38bdf8"/><rect x="10.1" y="7" width="3.8" height="13" rx="1" fill="#fde047"/><rect x="16.2" y="4" width="3.8" height="16" rx="1" fill="#f472b6"/>',
        '📐': '<path d="M4 20V5l15 15H4z" fill="none" stroke="#7dd3fc" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 16.5v-4.5l4.5 4.5H7.5z" fill="#fde047"/>',
        '📏': '<rect x="3" y="9" width="18" height="6" rx="1.5" transform="rotate(-35 12 12)" fill="#1e293b" stroke="#fde047" stroke-width="1.6"/>',
        '🧹': '<line x1="15" y1="4" x2="10" y2="12" stroke="#d97706" stroke-width="2.2" stroke-linecap="round"/><path d="M6 12h9l2 8H4l2-8z" fill="#fde047" stroke="#ca8a04" stroke-width="1.4" stroke-linejoin="round"/>',
        '🧩': '<path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H5V9z" fill="#1e293b" stroke="#a855f7" stroke-width="1.7" stroke-linejoin="round"/>',
        '📝': '<rect x="4.5" y="3.5" width="13" height="17" rx="2" fill="#1e293b" stroke="#f472b6" stroke-width="1.6"/><path d="M8 8.5h6M8 12h6M8 15.5h4" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/><path d="M15 15l5-5 1.5 1.5-5 5H15V15z" fill="#fde047"/>',
        '⚙️': '<circle cx="12" cy="12" r="3.5" fill="none" stroke="#fde047" stroke-width="1.9"/><path d="M12 3.5v2.3M12 18.2v2.3M3.5 12h2.3M18.2 12h2.3M6 6l1.7 1.7M16.3 16.3L18 18M18 6l-1.7 1.7M7.7 16.3L6 18" stroke="#94a3b8" stroke-width="2.1" stroke-linecap="round"/>',
        '✏️': '<path d="M4 20l1.5-5L15 5.5l3.5 3.5L9 18.5 4 20z" fill="#34d399" stroke="#6ee7b7" stroke-width="1.2" stroke-linejoin="round"/><path d="M15 5.5l1.8-1.8a1.6 1.6 0 0 1 2.3 0l1.2 1.2a1.6 1.6 0 0 1 0 2.3L18.5 9 15 5.5z" fill="#fda4af" stroke="#fb7185" stroke-width="1.1"/>',
        '🗑️': '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13" fill="none" stroke="#fb7185" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        '⌨️': '<rect x="2.8" y="6" width="18.4" height="12" rx="2.4" fill="#1e293b" stroke="#7dd3fc" stroke-width="1.6"/><path d="M6 10h2M10 10h2M14 10h2M7 14h10" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>',

        // Efekty, emocje, stany, kropki
        '🎆': '<circle cx="12" cy="12" r="2.2" fill="#fde047"/><path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21M5.6 5.6l3.2 3.2M15.2 15.2l3.2 3.2M18.4 5.6l-3.2 3.2M8.8 15.2l-3.2 3.2" stroke="#f97316" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="3" r="1.3" fill="#fde047"/><circle cx="21" cy="12" r="1.3" fill="#38bdf8"/><circle cx="3" cy="12" r="1.3" fill="#f472b6"/>',
        '🐾': '<ellipse cx="12" cy="15.2" rx="4.2" ry="3.4" fill="#d97706" stroke="#fde68a" stroke-width="1"/><circle cx="7" cy="9.8" r="1.7" fill="#d97706"/><circle cx="10.3" cy="7.5" r="1.7" fill="#d97706"/><circle cx="13.7" cy="7.5" r="1.7" fill="#d97706"/><circle cx="17" cy="9.8" r="1.7" fill="#d97706"/>',
        '✦': '<path d="M12 2.5L14.5 9.5 21.5 12 14.5 14.5 12 21.5 9.5 14.5 2.5 12 9.5 9.5 12 2.5z" fill="#fde047"/>',
        '✨': '<path d="M10 3l1.7 4.8L16.5 9.5 11.7 11.2 10 16 8.3 11.2 3.5 9.5 8.3 7.8 10 3z" fill="#fde047"/><path d="M18 13l.9 2.6L21.5 16.5l-2.6.9L18 20l-.9-2.6-2.6-.9 2.6-.9L18 13z" fill="#7dd3fc"/>',
        '💥': '<path d="M12 2l2.3 5.2L20 5l-2.8 5.2L22 13l-5.5 1.8L18 21l-5.5-3L8 21l.8-6.2L3 12.5l4.8-2.5L5.5 4.5l5.2 2.7L12 2z" fill="#fb923c" stroke="#fde047" stroke-width="1.1" stroke-linejoin="round"/>',
        '🔥': '<path d="M12.5 2.5c1.5 3.5-1 5.5 1.5 8 1-1.5 2.5-2.5 2.5-4.5 2.2 2.2 3 5.2 2.2 8.2-.8 3.2-3.5 5.8-6.7 5.8-3.8 0-6.8-3-6.8-6.8 0-3.2 2-6.2 4.8-8.2-.2 1.8.8 2.8 1.5 2.8-.2-2 .2-3.8 1-5.3z" fill="#f97316" stroke="#fde047" stroke-width="1.2" stroke-linejoin="round"/>',
        '🌀': '<path d="M12 12a2 2 0 1 1 2-2 4 4 0 0 1-4 4 6 6 0 0 1 6-6 8 8 0 0 1-8 8" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>',
        '💫': '<circle cx="12" cy="12" r="7.5" fill="none" stroke="#7dd3fc" stroke-width="1.6" stroke-dasharray="6 4"/><path d="M17 5l.9 2.2L20 8l-2.1.8L17 11l-.9-2.2L14 8l2.1-.8L17 5z" fill="#fde047"/>',
        '🫧': '<circle cx="9.5" cy="13.5" r="5" fill="rgba(56,189,248,0.22)" stroke="#7dd3fc" stroke-width="1.6"/><circle cx="16.5" cy="7.5" r="3" fill="rgba(244,114,182,0.22)" stroke="#f9a8d4" stroke-width="1.4"/><circle cx="17.5" cy="16.5" r="2" fill="none" stroke="#bae6fd" stroke-width="1.3"/>',
        '❤️': '<path d="M12 20.2s-7.5-4.8-8.8-9.5C2.3 7.5 4.6 4.8 7.5 4.8c1.9 0 3.5 1.1 4.5 2.7 1-1.6 2.6-2.7 4.5-2.7 2.9 0 5.2 2.7 4.3 5.9-1.3 4.7-8.8 9.5-8.8 9.5z" fill="#f43f5e" stroke="#fda4af" stroke-width="1.2"/>',
        '⚖️': '<path d="M12 4v16M7 20h10M5 8h14M5 8l-2.5 5h5L5 8zm14 0l-2.5 5h5L19 8z" fill="none" stroke="#fde047" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        '💸': '<rect x="3.5" y="7" width="17" height="10" rx="2" fill="#166534" stroke="#4ade80" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" fill="#4ade80"/>',
        '🗣️': '<circle cx="9" cy="9.5" r="4" fill="#fde68a"/><path d="M4 19c.6-3 2.6-4.5 5-4.5s4.4 1.5 5 4.5" fill="#38bdf8"/><path d="M15.5 8.5l4-1.5M16 11.5h4.5M15.5 14.5l4 1.5" stroke="#fde047" stroke-width="1.7" stroke-linecap="round"/>',
        '🏃': '<circle cx="14.5" cy="5.5" r="2.2" fill="#fde68a"/><path d="M8 10.5l4-1.5 3.5 2.5 3-1M12 9l-2 5.5-4 2.5M12.5 13l3 3.5 1.5 3.5" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
        '😤': '<circle cx="12" cy="12" r="8.5" fill="#fb923c" stroke="#fdba74" stroke-width="1.4"/><path d="M8 9.5l2.5 1.2M16 9.5l-2.5 1.2M9 15.5h6" stroke="#0f172a" stroke-width="1.7" stroke-linecap="round"/>',
        '🥺': '<circle cx="12" cy="12" r="8.5" fill="#fde047" stroke="#ca8a04" stroke-width="1.4"/><circle cx="9" cy="10.5" r="1.7" fill="#0f172a"/><circle cx="15" cy="10.5" r="1.7" fill="#0f172a"/><path d="M9.5 16c1.5-1.2 3.5-1.2 5 0" fill="none" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round"/>',
        '😜': '<circle cx="12" cy="12" r="8.5" fill="#fde047" stroke="#ca8a04" stroke-width="1.4"/><circle cx="9" cy="10" r="1.3" fill="#0f172a"/><path d="M14 10h2.5M8.5 14c1.8 1.8 5.2 1.8 7 0" fill="none" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/><path d="M13 15.2v2.4a1.5 1.5 0 0 1-3 0v-2.4" fill="#f43f5e"/>',
        '🤪': '<circle cx="12" cy="12" r="8.5" fill="#f472b6" stroke="#fbcfe8" stroke-width="1.4"/><circle cx="8.8" cy="9.5" r="1.8" fill="#ffffff"/><circle cx="8.8" cy="9.5" r="0.9" fill="#0f172a"/><circle cx="15.2" cy="10.8" r="1.3" fill="#ffffff"/><circle cx="15.2" cy="10.8" r="0.7" fill="#0f172a"/><path d="M8.5 14.5c2 2 5 2 7 0" fill="none" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/>',
        '🙉': '<circle cx="12" cy="12" r="7.5" fill="#92400e" stroke="#d97706" stroke-width="1.5"/><circle cx="5" cy="12" r="2.5" fill="#fde68a"/><circle cx="19" cy="12" r="2.5" fill="#fde68a"/><circle cx="9.8" cy="11" r="1.1" fill="#0f172a"/><circle cx="14.2" cy="11" r="1.1" fill="#0f172a"/>',
        '👂': '<path d="M9 8.5a4.5 4.5 0 0 1 8.5 2c0 3-2.5 4.2-3 6.2a2.5 2.5 0 0 1-4.8.3" fill="none" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>',

        // Statusy, akceptacja, błędy, kropki kolorowe
        '✅': '<circle cx="12" cy="12" r="9" fill="#166534" stroke="#4ade80" stroke-width="1.7"/><path d="M8 12.2l2.8 2.8 5.4-5.6" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
        '✖': '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="#fb7185" stroke-width="2.4" stroke-linecap="round"/>',
        '✕': '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="#fb7185" stroke-width="2.4" stroke-linecap="round"/>',
        '🚫': '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#fb7185" stroke-width="2.1"/><line x1="6.2" y1="6.2" x2="17.8" y2="17.8" stroke="#fb7185" stroke-width="2.1" stroke-linecap="round"/>',
        '⚠️': '<path d="M12 3.2L2.8 19.5h18.4L12 3.2z" fill="#78350f" stroke="#facc15" stroke-width="1.7" stroke-linejoin="round"/><line x1="12" y1="9.2" x2="12" y2="14.2" stroke="#fde047" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.1" fill="#fde047"/>',
        '❓': '<circle cx="12" cy="12" r="8.5" fill="#1e293b" stroke="#fde047" stroke-width="1.6"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.6 1.2c0 1.6-2.2 1.8-2.2 3.2" fill="none" stroke="#fde047" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="16.6" r="1.1" fill="#fde047"/>',
        'ℹ️': '<circle cx="12" cy="12" r="8.5" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1.6"/><line x1="12" y1="10.8" x2="12" y2="16.2" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.1" fill="#e0f2fe"/>',
        '🔵': '<circle cx="12" cy="12" r="7" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.6"/>',
        '🟣': '<circle cx="12" cy="12" r="7" fill="#a855f7" stroke="#e9d5ff" stroke-width="1.6"/>',
        '🟡': '<circle cx="12" cy="12" r="7" fill="#facc15" stroke="#fef08a" stroke-width="1.6"/>',
        '🟠': '<circle cx="12" cy="12" r="7" fill="#fb923c" stroke="#fed7aa" stroke-width="1.6"/>',
        '💜': '<path d="M12 20.2s-7.5-4.8-8.8-9.5C2.3 7.5 4.6 4.8 7.5 4.8c1.9 0 3.5 1.1 4.5 2.7 1-1.6 2.6-2.7 4.5-2.7 2.9 0 5.2 2.7 4.3 5.9-1.3 4.7-8.8 9.5-8.8 9.5z" fill="#a855f7" stroke="#e9d5ff" stroke-width="1.2"/>',
        '🖥️': '<rect x="3" y="4.2" width="18" height="12.2" rx="1.8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.7"/><line x1="9" y1="20" x2="15" y2="20" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round"/><line x1="12" y1="16.4" x2="12" y2="20" stroke="#94a3b8" stroke-width="1.8"/><rect x="5.6" y="6.8" width="12.8" height="7" rx="0.8" fill="#0f172a" stroke="#7dd3fc" stroke-width="0.9"/>',
        '👀': '<ellipse cx="8.2" cy="12" rx="4.1" ry="5.6" fill="#f8fafc" stroke="#334155" stroke-width="1.4"/><ellipse cx="15.8" cy="12" rx="4.1" ry="5.6" fill="#f8fafc" stroke="#334155" stroke-width="1.4"/><circle cx="9.2" cy="12.3" r="2" fill="#0f172a"/><circle cx="16.8" cy="12.3" r="2" fill="#0f172a"/><circle cx="9.8" cy="11.4" r="0.7" fill="#fff"/><circle cx="17.4" cy="11.4" r="0.7" fill="#fff"/>',
        '🏟️': '<ellipse cx="12" cy="10.5" rx="9" ry="4.5" fill="#1e293b" stroke="#38bdf8" stroke-width="1.6"/><path d="M3 10.5v5.5c0 2.5 4 4.5 9 4.5s9-2 9-4.5v-5.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6"/><ellipse cx="12" cy="10.5" rx="5.5" ry="2.2" fill="#166534" stroke="#4ade80" stroke-width="1.1"/><path d="M6 6.2V4M12 5.4V3.2M18 6.2V4" stroke="#fde047" stroke-width="1.6" stroke-linecap="round"/>',
        '🪑': '<path d="M7 4.5h10v6.5H7z" fill="#78350f" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.5 11.5h13v2.5h-13z" fill="#92400e" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.5 14v6.5M16.5 14v6.5M7.5 17.2h9" stroke="#f59e0b" stroke-width="1.7" stroke-linecap="round"/>',
        '📶': '<rect x="3.5" y="15.5" width="3" height="5" rx="0.8" fill="#4ade80"/><rect x="8.2" y="12" width="3" height="8.5" rx="0.8" fill="#4ade80"/><rect x="12.9" y="8.2" width="3" height="12.3" rx="0.8" fill="#38bdf8"/><rect x="17.6" y="4.2" width="3" height="16.3" rx="0.8" fill="#38bdf8"/>',
        '🧨': '<rect x="6.5" y="8" width="9.5" height="12.5" rx="2.2" transform="rotate(-14 11 14)" fill="#dc2626" stroke="#fca5a5" stroke-width="1.4"/><path d="M12.5 8.2c.8-2.2 2.4-3.4 4.4-3.6" fill="none" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/><path d="M18.2 2.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="#fde047"/>'
    };

    // Obsługa wariantów bez i z selektorem \uFE0F
    const LOOKUP = Object.create(null);
    const keys = [];
    for (const [k, body] of Object.entries(SVG_MAP)) {
        const bare = k.replace(/\uFE0F/g, '');
        LOOKUP[k] = body;
        LOOKUP[bare] = body;
        keys.push(k);
        if (bare !== k) keys.push(bare);
    }
    // Sortuj najdłuższe najpierw (warianty z \uFE0F przed gołymi)
    keys.sort((a, b) => b.length - a.length);
    const ESC_RE = new RegExp(keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');

    // Wstrzyknij lekki CSS dla ikonek
    const style = document.createElement('style');
    style.id = 'gameIconsStyle';
    style.textContent = `
        .gi-ico {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 1.16em;
            height: 1.16em;
            vertical-align: -0.18em;
            flex-shrink: 0;
            pointer-events: none;
        }
        .gi-ico svg {
            width: 100%;
            height: 100%;
            display: block;
            overflow: visible;
        }
    `;
    document.head.appendChild(style);

    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'CODE', 'PRE', 'SVG', 'TITLE']);

    function makeIconNode(match) {
        const entry = LOOKUP[match];
        if (!entry) return null;
        const isWide = typeof entry === 'object' && entry !== null;
        const vb = isWide ? (entry.vb || '0 0 24 24') : '0 0 24 24';
        const body = isWide ? entry.svg : entry;
        const span = document.createElement('span');
        span.className = 'gi-ico';
        if (isWide && entry.w) span.style.width = entry.w;
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
        return span;
    }

    function replaceTextNode(textNode) {
        const val = textNode.nodeValue;
        if (!val) return;
        ESC_RE.lastIndex = 0;
        if (!ESC_RE.test(val)) return;
        ESC_RE.lastIndex = 0;

        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        let m;
        while ((m = ESC_RE.exec(val)) !== null) {
            if (m.index > lastIdx) {
                frag.appendChild(document.createTextNode(val.slice(lastIdx, m.index)));
            }
            const ico = makeIconNode(m[0]);
            if (ico) frag.appendChild(ico);
            else frag.appendChild(document.createTextNode(m[0]));
            lastIdx = m.index + m[0].length;
        }
        if (lastIdx < val.length) {
            frag.appendChild(document.createTextNode(val.slice(lastIdx)));
        }
        if (textNode.parentNode) {
            textNode.parentNode.replaceChild(frag, textNode);
        }
    }

    function replaceInTree(root) {
        if (!root) return;
        if (root.nodeType === 3) {
            const p = root.parentElement;
            if (!p || SKIP_TAGS.has(p.tagName) || p.closest('.gi-ico')) return;
            replaceTextNode(root);
            return;
        }
        if (root.nodeType !== 1) return;
        if (SKIP_TAGS.has(root.tagName) || root.classList.contains('gi-ico')) return;

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const p = node.parentElement;
                if (!p || SKIP_TAGS.has(p.tagName) || p.closest('.gi-ico')) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        const nodes = [];
        let cur;
        while ((cur = walker.nextNode())) nodes.push(cur);
        for (let i = 0; i < nodes.length; i++) {
            replaceTextNode(nodes[i]);
        }
    }

    let observer = null;
    function startObserving() {
        if (observer || !document.body) return;
        replaceInTree(document.body);
        observer = new MutationObserver((mutations) => {
            for (let i = 0; i < mutations.length; i++) {
                const mut = mutations[i];
                if (mut.type === 'characterData') {
                    replaceInTree(mut.target);
                } else if (mut.type === 'childList') {
                    for (let j = 0; j < mut.addedNodes.length; j++) {
                        const n = mut.addedNodes[j];
                        if (n.nodeType === 1 && n.classList.contains('gi-ico')) continue;
                        replaceInTree(n);
                    }
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    window.GameIcons = {
        replaceInTree,
        has(sym) { return Boolean(LOOKUP[sym]); },
        count: Object.keys(SVG_MAP).length
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startObserving);
    } else {
        startObserving();
    }
})();
