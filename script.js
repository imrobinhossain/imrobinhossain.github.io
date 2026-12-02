console.log('script.js loaded');

// Track preloader start time from when script loads
const preloaderStartTime = Date.now();
console.log('Preloader tracking started at:', preloaderStartTime);

/* ==========================================================================
   BOOKING & NOTIFICATION CONFIGURATION
   ========================================================================== */
window.BOOKING_CONFIG = {
    // Primary recipient email for booking notifications:
    recipientEmail: "robin.hossain@cutebd.biz",

    // Option 1 (Recommended, private): Deployed Google Apps Script Web App URL
    // from assets/api/booking-apps-script.gs (must end with /exec):
    appsScriptUrl: "https://script.google.com/macros/s/AKfycbzSuhzG5yhKF88zeTH7FIxRcdsKGE2xwhSwtCEfo2eBGbJGOOSbmen78PkhKV0769wdJQ/exec",

    // Option 2 (Alternative): Web3Forms public access key linked to robin.hossain@cutebd.biz
    web3formsAccessKey: ""
};

// Kokonut UI - Pull Cord Theme Switcher (BT-10)
(function() {
    const html = document.documentElement;
    const themeToggle = document.getElementById('theme-toggle');
    if (!themeToggle) return;

    const svg = themeToggle.querySelector('.pull-cord-svg');
    const cordPathEl = themeToggle.querySelector('.pull-cord-line');
    const cordHitEl = themeToggle.querySelector('.pull-cord-hit');
    const beadGroup = themeToggle.querySelector('.pull-cord-bead');

    // Web Audio realistic mechanical pull-chain click sound
    let audioCtx = null;
    function playPullClickSound() {
        try {
            if (!audioCtx) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (AudioContextClass) audioCtx = new AudioContextClass();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            if (!audioCtx) return;

            const t = audioCtx.currentTime;
            // Primary crisp metallic transient
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(1400, t);
            osc.frequency.exponentialRampToValueAtTime(320, t + 0.045);
            gain.gain.setValueAtTime(0.25, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(t);
            osc.stop(t + 0.05);

            // Secondary subtle spring resonance
            const osc2 = audioCtx.createOscillator();
            const gain2 = audioCtx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(650, t + 0.015);
            osc2.frequency.exponentialRampToValueAtTime(180, t + 0.06);
            gain2.gain.setValueAtTime(0.12, t + 0.015);
            gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
            osc2.connect(gain2);
            gain2.connect(audioCtx.destination);
            osc2.start(t + 0.015);
            osc2.stop(t + 0.07);
        } catch (e) {
            // Audio error non-blocking
        }
    }

    function haptic() {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try { navigator.vibrate(8); } catch (e) {}
        }
    }

    // Theme state persistence & application
    function getStoredTheme() {
        return localStorage.getItem('theme');
    }

    function updateComponentAria(theme) {
        const isDark = theme === 'dark';
        themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
        themeToggle.setAttribute('aria-checked', isDark ? 'false' : 'true');
        themeToggle.setAttribute('title', isDark ? 'Pull the cord for light mode' : 'Pull the cord for dark mode');
    }

    function setTheme(theme) {
        html.setAttribute('data-theme', theme);
        if (document.body) {
            document.body.classList.toggle('light-mode', theme === 'light');
        }
        localStorage.setItem('theme', theme);
        updateComponentAria(theme);
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme } }));
    }

    function toggleTheme() {
        const current = html.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        setTheme(next);
        haptic();
        playPullClickSound();
    }

    // Kokonut UI Simulation Constants (matching BT-10)
    const ANCHOR = { x: 180, y: 116 };
    const LINKS = 12;
    const LINK = 8.5;
    const STEP = 1 / 120;
    const GRAVITY = 1400;
    const DAMPING = 0.992;
    const MAX_SPEED = 4;
    const BEND_MIN = LINK * 1.9;
    const BEND_STIFFNESS = 0.8;
    const ITERATIONS = 14;
    const CLICK_PULL = 22;
    const MAX_STRETCH = 34;
    const REST_EPSILON = 0.015;
    const REST_STEPS = 24;

    function damp(distance, max) {
        return max * (1 - Math.exp(-distance / max));
    }

    function relax(chain, a, b, length, bend) {
        const { xs, ys, held } = chain;
        const aFixed = a === 0 || a === held;
        const bFixed = b === held;
        if (aFixed && bFixed) return;

        const dx = xs[b] - xs[a];
        const dy = ys[b] - ys[a];
        const dist = Math.hypot(dx, dy) || 0.0001;
        if (bend && dist >= length) return;

        const diff = ((dist - length) / dist) * (bend ? BEND_STIFFNESS : 1);
        let wa = 0.5;
        if (aFixed) {
            wa = 0;
        } else if (bFixed) {
            wa = 1;
        }
        xs[a] += dx * diff * wa;
        ys[a] += dy * diff * wa;
        xs[b] -= dx * diff * (1 - wa);
        ys[b] -= dy * diff * (1 - wa);
    }

    function cordPath(xs, ys) {
        let d = `M${xs[0].toFixed(2)} ${ys[0].toFixed(2)}`;
        for (let i = 1; i < xs.length - 1; i++) {
            const mx = (xs[i] + xs[i + 1]) / 2;
            const my = (ys[i] + ys[i + 1]) / 2;
            d += ` Q${xs[i].toFixed(2)} ${ys[i].toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
        }
        const n = xs.length - 1;
        d += ` L${xs[n].toFixed(2)} ${ys[n].toFixed(2)}`;
        return d;
    }

    function restingChain() {
        const xs = new Float64Array(LINKS + 1);
        const ys = new Float64Array(LINKS + 1);
        for (let i = 0; i <= LINKS; i++) {
            xs[i] = ANCHOR.x;
            ys[i] = ANCHOR.y + i * LINK;
        }
        return { xs, ys };
    }

    const REST = restingChain();

    // Simulation state
    const sim = {
        xs: Float64Array.from(REST.xs),
        ys: Float64Array.from(REST.ys),
        pxs: Float64Array.from(REST.xs),
        pys: Float64Array.from(REST.ys),
        raf: 0,
        last: 0,
        carry: 0,
        still: 0,
        held: -1,
        targetX: 0,
        targetY: 0,
        armed: true,
        reduceMotion: false
    };

    sim.reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function draw() {
        if (!cordPathEl || !beadGroup) return;
        const { xs, ys } = sim;
        const d = cordPath(xs, ys);
        cordPathEl.setAttribute('d', d);
        if (cordHitEl) cordHitEl.setAttribute('d', d);

        const n = LINKS;
        const angle = (Math.atan2(xs[n] - xs[n - 1], ys[n] - ys[n - 1]) * 180) / Math.PI;
        beadGroup.setAttribute(
            'transform',
            `translate(${xs[n].toFixed(2)} ${ys[n].toFixed(2)}) rotate(${(-angle).toFixed(2)})`
        );
    }

    function integrate() {
        const { xs, ys, pxs, pys } = sim;
        let moved = 0;
        for (let i = 1; i <= LINKS; i++) {
            if (i === sim.held) continue;
            let vx = (xs[i] - pxs[i]) * DAMPING;
            let vy = (ys[i] - pys[i]) * DAMPING;
            const speed = Math.hypot(vx, vy);
            if (speed > MAX_SPEED) {
                vx *= MAX_SPEED / speed;
                vy *= MAX_SPEED / speed;
            }
            pxs[i] = xs[i];
            pys[i] = ys[i];
            xs[i] += vx;
            ys[i] += vy + GRAVITY * STEP * STEP;
            moved = Math.max(moved, Math.abs(vx) + Math.abs(vy));
        }
        if (sim.held > 0) {
            const i = sim.held;
            moved = Math.max(
                moved,
                Math.abs(sim.targetX - xs[i]) + Math.abs(sim.targetY - ys[i])
            );
            pxs[i] = xs[i];
            pys[i] = ys[i];
            xs[i] = sim.targetX;
            ys[i] = sim.targetY;
        }
        return moved;
    }

    function constrain() {
        for (let k = 0; k < ITERATIONS; k++) {
            for (let i = 0; i < LINKS; i++) {
                relax(sim, i, i + 1, LINK, false);
            }
            for (let i = 0; i + 2 <= LINKS; i++) {
                relax(sim, i, i + 2, BEND_MIN, true);
            }
        }
    }

    function step() {
        const moved = integrate();
        constrain();
        return moved;
    }

    function tick(now) {
        sim.raf = 0;
        const elapsed = sim.last ? Math.min((now - sim.last) / 1000, 0.05) : STEP;
        sim.last = now;
        sim.carry += elapsed;
        let moved = 0;
        while (sim.carry >= STEP) {
            moved = Math.max(moved, step());
            sim.carry -= STEP;
        }
        draw();
        sim.still = moved < REST_EPSILON ? sim.still + 1 : 0;
        if (sim.held > 0 || sim.still < REST_STEPS) {
            sim.raf = requestAnimationFrame(tick);
        } else {
            sim.last = 0;
        }
    }

    function wake() {
        sim.still = 0;
        if (!sim.raf) {
            sim.raf = requestAnimationFrame(tick);
        }
    }

    function localPoint(event) {
        if (!svg) return { x: ANCHOR.x, y: ANCHOR.y + LINKS * LINK };
        const rect = svg.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: ANCHOR.x, y: ANCHOR.y + LINKS * LINK };
        const vb = svg.viewBox.baseVal;
        return {
            x: vb.x + ((event.clientX - rect.left) / rect.width) * vb.width,
            y: vb.y + ((event.clientY - rect.top) / rect.height) * vb.height
        };
    }

    function reach(index, x, y) {
        const dx = x - ANCHOR.x;
        const dy = y - ANCHOR.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const length = index * LINK;
        if (dist <= length) {
            return { x, y, pull: 0 };
        }
        const allowed = length + damp(dist - length, MAX_STRETCH);
        return {
            x: ANCHOR.x + (dx / dist) * allowed,
            y: ANCHOR.y + (dy / dist) * allowed,
            pull: dy > 0 ? (allowed - length) * (dy / dist) : 0
        };
    }

    // Tug impulse when tapped, clicked, or triggered by key
    function tugCord() {
        toggleTheme();
        if (!sim.reduceMotion) {
            sim.pys[LINKS] = sim.ys[LINKS] - 22;
            sim.pxs[LINKS] = sim.xs[LINKS] + (Math.random() > 0.5 ? 7 : -7);
            wake();
        }
    }

    // Pointer interaction handling
    let pointerDownTime = 0;
    let pointerDownPos = { x: 0, y: 0 };
    let didClickDuringDrag = false;

    function handlePointerDown(event) {
        if (sim.held > 0) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        event.preventDefault();
        const point = localPoint(event);
        pointerDownTime = Date.now();
        pointerDownPos = { x: point.x, y: point.y };
        didClickDuringDrag = false;

        let nearest = LINKS;
        let best = Number.POSITIVE_INFINITY;
        for (let i = 1; i <= LINKS; i++) {
            const d = Math.hypot(sim.xs[i] - point.x, sim.ys[i] - point.y);
            if (d < best) {
                best = d;
                nearest = i;
            }
        }

        try {
            if (svg && svg.setPointerCapture) {
                svg.setPointerCapture(event.pointerId);
            }
        } catch (e) {}

        sim.held = nearest;
        sim.targetX = sim.xs[nearest];
        sim.targetY = sim.ys[nearest];
        sim.armed = true;
        themeToggle.classList.add('is-grabbing');
        wake();
    }

    function handlePointerMove(event) {
        if (sim.held < 0) return;
        const point = localPoint(event);
        const target = reach(sim.held, point.x, point.y);
        sim.targetX = target.x;
        sim.targetY = target.y;

        if (sim.armed && target.pull > CLICK_PULL) {
            sim.armed = false;
            didClickDuringDrag = true;
            toggleTheme();
        } else if (!sim.armed && target.pull < CLICK_PULL * 0.4) {
            sim.armed = true;
        }
        wake();
    }

    function handlePointerUp(event) {
        if (sim.held < 0) return;
        sim.held = -1;
        themeToggle.classList.remove('is-grabbing');

        // Check if quick tap/click without drag
        const point = event ? localPoint(event) : pointerDownPos;
        const dist = Math.hypot(point.x - pointerDownPos.x, point.y - pointerDownPos.y);
        const duration = Date.now() - pointerDownTime;

        if (!didClickDuringDrag && duration < 380 && dist < 16) {
            tugCord();
            return;
        }

        if (sim.reduceMotion) {
            sim.xs.set(REST.xs);
            sim.ys.set(REST.ys);
            sim.pxs.set(REST.xs);
            sim.pys.set(REST.ys);
            draw();
            return;
        }
        wake();
    }

    // Bind pointer events on SVG and interactive parts
    if (svg) {
        svg.addEventListener('pointerdown', handlePointerDown);
        svg.addEventListener('pointermove', handlePointerMove);
        svg.addEventListener('pointerup', handlePointerUp);
        svg.addEventListener('pointercancel', handlePointerUp);
        svg.addEventListener('lostpointercapture', handlePointerUp);
    }

    // Keyboard support: Enter / Space triggers cord tug
    themeToggle.addEventListener('keydown', function(e) {
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            tugCord();
        }
    });

    // Shade click also pulls the cord
    const shade = themeToggle.querySelector('.lamp-shade');
    if (shade) {
        shade.addEventListener('click', function(e) {
            e.stopPropagation();
            tugCord();
        });
    }

    // Listen for system theme changes
    if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!getStoredTheme()) {
                const theme = e.matches ? 'dark' : 'light';
                setTheme(theme);
            }
        });
    }

    // Initialize theme on start
    function initTheme() {
        const stored = getStoredTheme();
        const theme = stored || 'dark';
        setTheme(theme);
        draw();
    }

    initTheme();
})();

/* Sticky header accent color sampler
   - Samples the page background (prefers .particle-background if present)
   - Extracts a representative color from gradients or solid backgrounds
   - Updates the existing .sticky-header element's CSS variables:
       --sticky-accent-rgb
   - Smoothly transitions via the CSS transitions added to .sticky-header
   This script does NOT create any new CSS classes; it only updates variables
   on the existing `.sticky-header` element. */
(function(){
    function hexToRgb(hex) {
        const h = hex.replace('#', '');
        const bigint = parseInt(h.length === 3 ? h.split('').map(c=>c+c).join('') : h, 16);
        return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
    }

    function parseRgbString(str) {
        const m = str.match(/rgba?\s*\(([^)]+)\)/i);
        if (!m) return null;
        const parts = m[1].split(',').map(p=>p.trim());
        return { r: parseInt(parts[0]), g: parseInt(parts[1]), b: parseInt(parts[2]) };
    }

    function extractColorsFromCss(bg) {
        if (!bg) return null;
        // Try to find rgb(...) or rgba(...)
        const rgbMatch = bg.match(/rgba?\([^)]*\)/gi);
        if (rgbMatch && rgbMatch.length) {
            return rgbMatch.map(s => parseRgbString(s)).filter(Boolean);
        }
        // Try to find hex colors
        const hexMatch = bg.match(/#([0-9a-fA-F]{3,6})/g);
        if (hexMatch && hexMatch.length) {
            return hexMatch.map(h => hexToRgb(h));
        }
        return null;
    }

    function applyAccent(rgb) {
        if (!rgb) return;
        const el = document.querySelector('.sticky-header');
        if (!el) return;
        const value = `${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`;
        el.style.setProperty('--sticky-accent-rgb', value);
    }

    function sampleBackground() {
        try {
            const preferred = document.querySelector('.particle-background') || document.body;
            const cs = window.getComputedStyle(preferred);
            const bg = cs.backgroundImage || cs.background || cs.backgroundColor || '';
            const colors = extractColorsFromCss(bg);
            if (colors && colors.length) {
                // pick a middle color if gradient, otherwise first
                const pick = colors[Math.floor(colors.length / 2)];
                applyAccent(pick);
                return;
            }

            // fallback: if no usable css color, try reading body computed background-color
            const bodyBg = window.getComputedStyle(document.body).backgroundColor;
            const parsed = parseRgbString(bodyBg);
            if (parsed) applyAccent(parsed);
        } catch (e) {
            console.warn('Sticky accent sampler error:', e);
        }
    }

    function debounce(fn, wait){ let t; return function(){ clearTimeout(t); t=setTimeout(()=>fn(), wait);} }

    document.addEventListener('DOMContentLoaded', function(){
        // initial sample
        sampleBackground();

        // re-sample when the document's class/style attributes change
        const observer = new MutationObserver(debounce(sampleBackground, 220));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class','style'] });
        observer.observe(document.body, { attributes: true, attributeFilter: ['class','style'] });

        // also resample on resize (background gradients might be responsive)
        window.addEventListener('resize', debounce(sampleBackground, 200));
    });
})();

// PRELOADER PAUSED - Hide scrollbar immediately when script loads
if (window.innerWidth <= 768) {
    if (document.body) {
        document.body.classList.add('preloader-active');
    } else {
        document.addEventListener('DOMContentLoaded', function() {
            document.body.classList.add('preloader-active');
        });
    }
}

// Global Variables
let isMenuOpen = false;
let skillsAnimated = false;
let mouse = { x: 0, y: 0 };

// --- HERO PARTICLE SYSTEM ---
let heroParticles = [];

// --- ACETERNITY BACKGROUND RIPPLE EFFECT SYSTEM ---
let backgroundCanvas, backgroundCtx;
let mousePos = { x: null, y: null };
let rippleGrid = { cellSize: 56, cols: 0, rows: 0, ripples: [], mouseCol: -1, mouseRow: -1 };

/* ==========================================================================
   FRAMER CURSOR DOT TRAIL SYSTEM (Desktop Only)
   Cloned directly from: https://framer.com/m/CursorDotTrail-ZDqFAE.js@iLyzK205nNCuHNDP5Nsc
   ========================================================================== */

// Check if current theme is light mode
function isLightMode() {
    return document.documentElement.getAttribute('data-theme') === 'light';
}

function initFramerCursorDotTrail() {
    // Only initialize on desktop
    if (window.matchMedia && !window.matchMedia('(min-width: 1025px)').matches) {
        return;
    }

    const canvas = document.getElementById('cursor-dot-trail-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Component parameters matching Framer CursorDotTrail specification
    const config = {
        color: '#FFFFFF',          // Pure white in Dark Mode
        colorInverted: '#080808',  // Inverted color for light elements
        size: 12,                  // Dot Size in px (radius 6)
        hoverSize: 40,             // Hover Size in px (radius 20)
        borderWidth: 2,            // Border width of expanding ring
        spring: 0.15,              // Follow spring stiffness
        friction: 0.5,             // Follow friction damping
        trailDuration: 200,        // Trail duration in ms
        transitionSpeed: 0.15      // Lerp transition speed
    };

    let points = [];
    let ball = { x: -2000, y: -2000 };
    let target = { x: -2000, y: -2000 };
    let velocity = { x: 0, y: 0 };
    let animId = null;
    let lastTime = performance.now();
    let hasMoved = false;
    let isVisible = false;

    let radius = config.size / 2;
    let fillOpacity = 1;
    let strokeOpacity = 0;
    let lineOpacity = 0;
    let lineWidth = 0;
    let lineTargetWidth = 0;
    let lineProgress = 0;

    function lerp(from, to, amt) {
        return from + (to - from) * amt;
    }

    function hexToRgba(color, alpha) {
        if (!color) return `rgba(255, 255, 255, ${alpha})`;
        if (color.startsWith('rgba')) {
            return color.replace(/rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*[^)]+\)/, (_, r, g, b) => `rgba(${r},${g},${b},${alpha})`);
        }
        if (color.startsWith('rgb(')) {
            const body = color.slice(4, -1);
            return `rgba(${body}, ${alpha})`;
        }
        if (color.startsWith('#')) {
            let r = 0, g = 0, b = 0;
            if (color.length === 4) {
                r = parseInt(color[1] + color[1], 16);
                g = parseInt(color[2] + color[2], 16);
                b = parseInt(color[3] + color[3], 16);
            } else if (color.length === 7) {
                r = parseInt(color.slice(1, 3), 16);
                g = parseInt(color.slice(3, 5), 16);
                b = parseInt(color.slice(5, 7), 16);
            }
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return `rgba(255, 255, 255, ${alpha})`;
    }

    function resize() {
        const dpr = Math.max(1, window.devicePixelRatio || 1);
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (!hasMoved) {
            ball = { x: w / 2, y: h / 2 };
            target = { x: w / 2, y: h / 2 };
        }
    }

    resize();
    window.addEventListener('resize', resize);

    let needsElementCheck = true;
    let cachedEl = null;

    function wakeCursorTrail() {
        if (!animId && isVisible && hasMoved && !document.hidden) {
            lastTime = performance.now();
            animId = requestAnimationFrame(animate);
        }
    }

    const onMouseMove = (e) => {
        target.x = e.clientX;
        target.y = e.clientY;
        needsElementCheck = true;
        if (!hasMoved) {
            ball.x = e.clientX;
            ball.y = e.clientY;
            hasMoved = true;
        }
        isVisible = true;
        wakeCursorTrail();
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('scroll', () => {
        if (hasMoved && isVisible) {
            needsElementCheck = true;
            wakeCursorTrail();
        }
    }, { passive: true });

    document.addEventListener('mouseenter', () => {
        isVisible = true;
        needsElementCheck = true;
        wakeCursorTrail();
    });

    document.addEventListener('mouseleave', () => {
        isVisible = false;
        points = [];
        cachedEl = null;
        if (animId) {
            cancelAnimationFrame(animId);
            animId = null;
        }
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && animId) {
            cancelAnimationFrame(animId);
            animId = null;
        } else {
            wakeCursorTrail();
        }
    });

    function animate() {
        animId = null;
        const now = performance.now();
        const dt = Math.min(now - lastTime, 33);
        lastTime = now;

        const w = window.innerWidth;
        const h = window.innerHeight;
        ctx.clearRect(0, 0, w, h);

        if (!isVisible || !hasMoved || document.hidden) {
            return;
        }

        // Spring physics matching Framer CursorDotTrail
        const dx = target.x - ball.x;
        const dy = target.y - ball.y;
        velocity.x += dx * config.spring;
        velocity.y += dy * config.spring;
        velocity.x *= config.friction;
        velocity.y *= config.friction;
        ball.x += velocity.x;
        ball.y += velocity.y;

        // Trail points tracking with age
        if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1 || points.length > 0) {
            points.push({ x: ball.x, y: ball.y, age: 0 });
        }
        for (let i = 0; i < points.length; i++) {
            points[i].age += dt;
        }
        points = points.filter(p => p.age < config.trailDuration);

        // Hit-test element under cursor only when pointer moved or page scrolled
        if (needsElementCheck) {
            cachedEl = document.elementFromPoint(target.x, target.y);
            needsElementCheck = false;
        }
        const el = cachedEl;

        // Hide trail on specified elements
        const isHideTrail = !!el?.closest('[aria-label~="trail{hide}"],[data-framer-name~="trail{hide}"]');
        if (isHideTrail) {
            ctx.clearRect(0, 0, w, h);
            if (points.length > 0 || Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
                animId = requestAnimationFrame(animate);
            }
            return;
        }

        // Color inversion check
        const isInvertColor = !!el?.closest('[aria-label~="trail{invert-color}"],[data-framer-name~="trail{invert-color}"]');
        const isLight = isLightMode();
        const baseColor = isLight ? config.colorInverted : config.color;
        const invertedColor = isLight ? config.color : config.colorInverted;
        const currentColor = isInvertColor ? invertedColor : baseColor;

        // Draw trail stroke with fading gradient
        if (points.length > 1) {
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
                const p = points[i];
                ctx.lineTo(p.x, p.y);
            }
            const oldest = points[0];
            const newest = points[points.length - 1];
            const oldestOpacity = 1 - oldest.age / config.trailDuration;
            const gradient = ctx.createLinearGradient(oldest.x, oldest.y, newest.x, newest.y);
            gradient.addColorStop(0, hexToRgba(currentColor, Math.max(0, oldestOpacity * 0.3)));
            gradient.addColorStop(1, hexToRgba(currentColor, 1));
            ctx.strokeStyle = gradient;
            ctx.lineWidth = Math.max(2, config.size / 4);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.stroke();
        }

        // Interactive detection (matches Framer isRing & isLink, plus portfolio interactive elements)
        const isRing = !!el?.closest("a, button, [role~='button'], .btn, .nav-link, .portfolio-tab, .accordion-header, .social-link, .kokonut-pull-cord, .clickable, input, textarea, select, .project-card, .achievements-card, .skill-item, .dossier-tab-btn, .dossier-card-root, .dossier-btn-primary, .dossier-btn-secondary, .fa-tab-btn, .fa-primary-cta, .fa-secondary-cta, .fa-nav-btn, .ma-stage.is-hover-interactive, .lanyard-pass-stage.is-hover-interactive, .lanyard-pass-stage.is-fallback .lanyard-pass-card");
        const hideDot = !!el?.closest('[aria-label~="button"]');
        const linkEl = el?.closest('[aria-label~="trail{link}"],[data-framer-name~="trail{link}"]');
        const isLink = !!linkEl;

        // Target radius and opacities (dot morphs to hollow ring on hover)
        const targetRadius = (!isRing && !isLink) ? (config.size / 2) : (config.hoverSize / 2);
        radius = lerp(radius, targetRadius, config.transitionSpeed);
        fillOpacity = lerp(fillOpacity, (isRing || isLink) ? 0 : 1, config.transitionSpeed);
        strokeOpacity = lerp(strokeOpacity, isRing ? 1 : 0, config.transitionSpeed);
        lineOpacity = lerp(lineOpacity, isLink ? 1 : 0, config.transitionSpeed);

        // Underline animation for trail{link}
        const targetProgress = isLink ? 1 : 0;
        lineProgress = lerp(lineProgress, targetProgress, 0.15);
        if (isLink && linkEl) {
            const rect = linkEl.getBoundingClientRect();
            lineTargetWidth = rect.width;
        } else {
            lineTargetWidth = 0;
        }
        lineWidth = lerp(lineWidth, lineTargetWidth * lineProgress, config.transitionSpeed);

        if (!hideDot) {
            if (isLink && lineOpacity > 0.01 && linkEl) {
                const linkRect = linkEl.getBoundingClientRect();
                const y = linkRect.bottom + 1;
                const currentWidth = lineWidth;
                const startX = linkRect.left + (linkRect.width - currentWidth) / 2;
                ctx.beginPath();
                ctx.moveTo(startX, y);
                ctx.lineTo(startX + currentWidth, y);
                ctx.strokeStyle = hexToRgba(currentColor, lineOpacity);
                ctx.lineWidth = Math.max(1, config.borderWidth - 1);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
                if (strokeOpacity > 0.01) {
                    ctx.strokeStyle = hexToRgba(currentColor, strokeOpacity);
                    ctx.lineWidth = config.borderWidth;
                    ctx.stroke();
                }
                if (fillOpacity > 0.01) {
                    ctx.fillStyle = hexToRgba(currentColor, fillOpacity);
                    ctx.fill();
                }
            }
        }

        const isSettled =
            points.length === 0 &&
            Math.abs(target.x - ball.x) < 0.25 &&
            Math.abs(target.y - ball.y) < 0.25 &&
            Math.abs(velocity.x) < 0.05 &&
            Math.abs(velocity.y) < 0.05 &&
            Math.abs(targetRadius - radius) < 0.05;

        if (!isSettled) {
            animId = requestAnimationFrame(animate);
        }
    }

    function updateThemeState() {
        resize();
        wakeCursorTrail();
    }

    window.addEventListener('themeChanged', updateThemeState);
    const themeObserver = new MutationObserver(updateThemeState);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    updateThemeState();
}

/* ==========================================================================
   FRAMER MOUSE TRAIL SYSTEM (Disabled in favor of unified cursor style)
   ========================================================================== */
function initFramerMouseTrail() {
    return;

    const canvas = document.getElementById('mouse-trail-canvas');
    if (!canvas) return;

    // Component parameters matching Framer MouseTrail component specification
    const config = {
        variant: "line",           // "line" | "dots" | "particles" | "pixel"
        fillType: "solid",         // "solid" | "gradient"
        trailColor: "#0099FF",     // Default component color (Signature Framer Cyan/Blue)
        trailColorEnd: "#FF00FF",  // Gradient end color
        trailLength: 25,           // Trail length
        lineWidth: 3.5,            // Line width in px
        fadeOut: true,             // Fade trail towards tail
        smoothing: 0.3,            // Motion smoothing factor
        dotSize: 6,
        dotSpacing: 10,
        particleCount: 6,
        particleSize: 3,
        spreadAngle: 30,
        drift: 0.4,
        pixelSize: 6,
        snapToGrid: true,
        blendMode: "source-over",
        autoFade: true,
        fadeDuration: 1.8          // Seconds until trail dissolves when stationary
    };

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let trailPoints = [];
    let particles = [];
    let rafId = null;
    let lastTime = performance.now();
    let isRunning = false;

    // Helper: Parse color (hex or rgb) into {r, g, b}
    function parseColor(col) {
        if (!col) return { r: 0, g: 153, b: 255 };
        if (col.startsWith("#")) {
            let hex = col.slice(1);
            if (hex.length === 3) {
                hex = hex.split("").map(c => c + c).join("");
            }
            return {
                r: parseInt(hex.slice(0, 2), 16),
                g: parseInt(hex.slice(2, 4), 16),
                b: parseInt(hex.slice(4, 6), 16)
            };
        } else if (col.startsWith("rgb")) {
            const m = col.match(/\d+/g);
            return m ? { r: +m[0], g: +m[1], b: +m[2] } : { r: 0, g: 153, b: 255 };
        }
        return { r: 0, g: 153, b: 255 };
    }

    const rgbStart = parseColor(config.trailColor);
    const rgbEnd = parseColor(config.trailColorEnd);

    function rgba(a, t) {
        const clampedAlpha = Math.max(0, Math.min(1, a));
        if (config.fillType === "gradient") {
            const r = rgbStart.r + (rgbEnd.r - rgbStart.r) * t;
            const g = rgbStart.g + (rgbEnd.g - rgbStart.g) * t;
            const b = rgbStart.b + (rgbEnd.b - rgbStart.b) * t;
            return `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${clampedAlpha})`;
        }
        return `rgba(${rgbStart.r}, ${rgbStart.g}, ${rgbStart.b}, ${clampedAlpha})`;
    }

    function indexAlpha(i, n) {
        if (!config.fadeOut) return 1;
        const t = n <= 1 ? 1 : i / (n - 1);
        return 1 - (1 - t) * (1 - t);
    }

    // Responsive canvas resizing with DPR scaling
    function resizeCanvas() {
        const dpr = window.devicePixelRatio || 1;
        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Track pointer movement
    function handlePointerMove(e) {
        if (!isLightMode()) return;

        const x = e.clientX;
        const y = e.clientY;
        const last = trailPoints[trailPoints.length - 1];

        // Debounce dots based on spacing
        if (config.variant === "dots" && last) {
            const dx = x - last.x;
            const dy = y - last.y;
            if (Math.hypot(dx, dy) < config.dotSpacing) return;
        }

        // Smoothing (interpolation)
        const s = Math.max(0.001, 1 - config.smoothing);
        const sx = last ? last.x + (x - last.x) * s : x;
        const sy = last ? last.y + (y - last.y) * s : y;
        trailPoints.push({ x: sx, y: sy, life: 1 });

        // Trim trail length
        if (trailPoints.length > config.trailLength) {
            trailPoints.splice(0, trailPoints.length - config.trailLength);
        }

        // Spawn particles
        if (config.variant === "particles" && last) {
            const dx = sx - last.x;
            const dy = sy - last.y;
            const speed = Math.hypot(dx, dy);
            if (speed > 2) {
                const angle = Math.atan2(dy, dx);
                const spread = (config.spreadAngle * Math.PI) / 180;
                for (let i = 0; i < config.particleCount; i++) {
                    const a = angle + (Math.random() - 0.5) * spread;
                    const v = speed * 0.1 + Math.random() * 2;
                    particles.push({
                        x: sx,
                        y: sy,
                        vx: Math.cos(a) * v,
                        vy: Math.sin(a) * v,
                        life: 0.8 + Math.random() * 0.4,
                        size: config.particleSize + Math.random() * 1.5
                    });
                }
            }
        }

        if (!isRunning) {
            startLoop();
        }
    }

    document.addEventListener('pointermove', handlePointerMove, { passive: true });

    function updateAndDrawParticles(dt) {
        const damping = Math.pow(0.98, dt * 60);
        const g = config.drift * 60 * 0.001 * dt * 60;
        const decayP = 1.6 * dt;
        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx * dt * 60;
            pt.y += pt.vy * dt * 60;
            pt.vx *= damping;
            pt.vy = pt.vy * damping + g;
            pt.life -= decayP;
            if (pt.life <= 0) {
                particles[i] = particles[particles.length - 1];
                particles.pop();
            } else {
                ctx.fillStyle = rgba(pt.life, 1 - pt.life);
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    // Animation frame render loop
    function animate(now) {
        if (!isLightMode()) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            trailPoints = [];
            particles = [];
            isRunning = false;
            return;
        }

        let dt = (now - lastTime) / 1000;
        dt = Math.max(0, Math.min(dt, 0.05));
        lastTime = now;

        const dpr = window.devicePixelRatio || 1;
        const width = window.innerWidth;
        const height = window.innerHeight;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        ctx.globalCompositeOperation = config.blendMode;
        ctx.clearRect(0, 0, width, height);

        // Age points (autoFade)
        if (config.autoFade && trailPoints.length) {
            const decay = dt / Math.max(0.001, config.fadeDuration);
            for (let i = trailPoints.length - 1; i >= 0; i--) {
                trailPoints[i].life -= decay;
                if (trailPoints[i].life <= 0) {
                    trailPoints.splice(i, 1);
                }
            }
        }

        if (trailPoints.length < 1) {
            if (config.variant === "particles" && particles.length > 0) {
                updateAndDrawParticles(dt);
                rafId = requestAnimationFrame(animate);
                return;
            }
            isRunning = false;
            return;
        }

        if (config.variant === "dots") {
            for (let i = 0; i < trailPoints.length; i++) {
                const pt = trailPoints[i];
                const t = i / (trailPoints.length - 1 || 1);
                const a = indexAlpha(i, trailPoints.length) * (config.autoFade ? pt.life : 1);
                const r = config.dotSize * (config.fadeOut ? 0.3 + 0.7 * a : 1);
                ctx.fillStyle = rgba(a, t);
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (config.variant === "pixel") {
            for (let i = 0; i < trailPoints.length; i++) {
                let { x, y } = trailPoints[i];
                if (config.snapToGrid) {
                    x = Math.round(x / config.pixelSize) * config.pixelSize;
                    y = Math.round(y / config.pixelSize) * config.pixelSize;
                }
                const t = i / (trailPoints.length - 1 || 1);
                const a = indexAlpha(i, trailPoints.length) * (config.autoFade ? trailPoints[i].life : 1);
                const s = config.pixelSize * (config.fadeOut ? 0.6 + 0.4 * a : 1);
                ctx.fillStyle = rgba(a, t);
                ctx.fillRect(x - s / 2, y - s / 2, s, s);
            }
        } else if (config.variant === "particles") {
            updateAndDrawParticles(dt);
            if (trailPoints.length > 1) {
                for (let i = 1; i < trailPoints.length; i++) {
                    const p1 = trailPoints[i - 1];
                    const p2 = trailPoints[i];
                    const lifeFactor = config.autoFade ? trailPoints[i].life : 1;
                    const a = 0.15 * indexAlpha(i, trailPoints.length) * lifeFactor;
                    ctx.strokeStyle = rgba(a, i / (trailPoints.length - 1 || 1));
                    ctx.lineWidth = Math.max(1, config.lineWidth * 0.5 * a);
                    ctx.lineCap = "round";
                    ctx.lineJoin = "round";
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        } else {
            // Line variant (Framer default)
            if (trailPoints.length < 2) {
                const pt = trailPoints[0];
                const a = config.autoFade ? pt.life : 1;
                ctx.fillStyle = rgba(a, 0);
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, Math.max(1, config.lineWidth / 2), 0, Math.PI * 2);
                ctx.fill();
            } else {
                for (let i = 1; i < trailPoints.length; i++) {
                    const p1 = trailPoints[i - 1];
                    const p2 = trailPoints[i];
                    const t = i / (trailPoints.length - 1 || 1);
                    const lifeFactor = config.autoFade ? trailPoints[i].life : 1;
                    const a = indexAlpha(i, trailPoints.length) * lifeFactor;
                    const widthScale = config.fadeOut ? 0.3 + 0.7 * a : 1;
                    ctx.strokeStyle = rgba(a, t);
                    ctx.lineWidth = Math.max(1, config.lineWidth * widthScale);
                    ctx.lineCap = "round";
                    ctx.lineJoin = "round";
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        }

        rafId = requestAnimationFrame(animate);
    }

    function startLoop() {
        if (!isRunning && isLightMode()) {
            isRunning = true;
            lastTime = performance.now();
            rafId = requestAnimationFrame(animate);
        }
    }

    function stopAndClear() {
        if (rafId) cancelAnimationFrame(rafId);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        trailPoints = [];
        particles = [];
        isRunning = false;
    }

    // Watch for theme toggles
    window.addEventListener('themeChanged', function() {
        if (isLightMode()) {
            startLoop();
        } else {
            stopAndClear();
        }
    });

    const themeObserver = new MutationObserver(function() {
        if (isLightMode()) {
            startLoop();
        } else {
            stopAndClear();
        }
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    if (isLightMode()) {
        startLoop();
    }
}

/* ==========================================================================
   FRAMER PARTICLE TEXT SYSTEM (Robin Hossain)
   Component Source: https://framer.com/m/ParticleText-2NZQ.js@otOSwmqP2acS2BjTve4l
   ========================================================================== */
function initFramerParticleText() {
    const canvas = document.getElementById('hero-particle-text-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const text = "Robin Hossain";
    const particleDensity = 2.2; // Dense, crisp letter definition
    const mouseRadius = 95;
    const returnSpeed = 0.065;
    let particles = [];
    let mouse = { x: -2000, y: -2000 };
    let rafId = null;
    let canvasWidth = 0;
    let canvasHeight = 0;

    function buildParticles() {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
            requestAnimationFrame(buildParticles);
            return;
        }

        canvasWidth = rect.width;
        canvasHeight = rect.height;
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        // Responsive font calculation to fit container cleanly
        const fontFamily = "'Space Grotesk', 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
        const fontWeight = "800";
        let fontSize = Math.min(canvasWidth * 0.115, canvasHeight * 0.74);
        fontSize = Math.max(34, Math.min(fontSize, 84));
        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        let metrics = ctx.measureText(text);

        // Adjust font size if text exceeds maximum container width
        const maxTextWidth = canvasWidth * 0.94;
        if (metrics.width > maxTextWidth) {
            fontSize = fontSize * (maxTextWidth / metrics.width);
            ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        }

        // Render text
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, canvasWidth / 2, canvasHeight / 2);

        // Scan pixels
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;
        particles = [];
        const gap = Math.max(2, Math.round(particleDensity * dpr));

        for (let y = 0; y < canvas.height; y += gap) {
            for (let x = 0; x < canvas.width; x += gap) {
                const index = (y * canvas.width + x) * 4;
                if (pixels[index + 3] > 120) {
                    const px = x / dpr;
                    const py = y / dpr;
                    particles.push({
                        x: px + (Math.random() - 0.5) * 2,
                        y: py + (Math.random() - 0.5) * 2,
                        baseX: px,
                        baseY: py,
                        vx: 0,
                        vy: 0,
                        size: 1.8 + Math.random() * 0.4
                    });
                }
            }
        }

        ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        wakeParticles();
    }

    let isInView = true;
    function wakeParticles() {
        if (!rafId && isInView && !document.hidden) {
            rafId = requestAnimationFrame(animate);
        }
    }

    // Initial build with font load handling
    buildParticles();
    wakeParticles();
    if (document.fonts) {
        document.fonts.ready.then(() => { buildParticles(); wakeParticles(); });
    }
    setTimeout(() => { buildParticles(); wakeParticles(); }, 200);
    setTimeout(() => { buildParticles(); wakeParticles(); }, 600);

    // Mouse tracking
    function updateMouse(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        mouse.x = clientX - rect.left;
        mouse.y = clientY - rect.top;
    }

    window.addEventListener('mousemove', function(e) {
        if (!isInView) return;
        const rect = canvas.getBoundingClientRect();
        if (e.clientX >= rect.left - 80 && e.clientX <= rect.right + 80 &&
            e.clientY >= rect.top - 80 && e.clientY <= rect.bottom + 80) {
            updateMouse(e.clientX, e.clientY);
            wakeParticles();
        } else if (mouse.x > -1000) {
            mouse.x = -2000;
            mouse.y = -2000;
        }
    }, { passive: true });

    canvas.addEventListener('mouseleave', function() {
        mouse.x = -2000;
        mouse.y = -2000;
    });

    // Touch support for mobile
    window.addEventListener('touchmove', function(e) {
        if (!isInView) return;
        if (e.touches && e.touches[0]) {
            const touch = e.touches[0];
            const rect = canvas.getBoundingClientRect();
            if (touch.clientX >= rect.left - 40 && touch.clientX <= rect.right + 40 &&
                touch.clientY >= rect.top - 40 && touch.clientY <= rect.bottom + 40) {
                updateMouse(touch.clientX, touch.clientY);
                wakeParticles();
            }
        }
    }, { passive: true });

    window.addEventListener('touchend', function() {
        mouse.x = -2000;
        mouse.y = -2000;
    });

    // Click interactive impulse burst
    canvas.addEventListener('click', function(e) {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            const dx = p.x - cx;
            const dy = p.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < 130) {
                const angle = Math.atan2(dy, dx);
                const force = (130 - dist) * 0.16;
                p.vx += Math.cos(angle) * force;
                p.vy += Math.sin(angle) * force;
            }
        }
        wakeParticles();
    });

    // Animation render loop (pauses when off-screen or settled)
    function animate() {
        rafId = null;
        if (!isInView || document.hidden) return;

        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        ctx.fillStyle = isLight ? "#0f172a" : "#FFFFFF";

        let moving = mouse.x > -1000;
        const count = particles.length;
        for (let i = 0; i < count; i++) {
            const p = particles[i];
            const dx = mouse.x - p.x;
            const dy = mouse.y - p.y;
            const dist = Math.hypot(dx, dy);

            // Push particles away from mouse pointer
            if (dist < mouseRadius) {
                const force = (mouseRadius - dist) / mouseRadius;
                const angle = Math.atan2(dy, dx);
                p.vx -= Math.cos(angle) * force * 3.4;
                p.vy -= Math.sin(angle) * force * 3.4;
            }

            // Return to base position
            p.vx += (p.baseX - p.x) * returnSpeed;
            p.vy += (p.baseY - p.y) * returnSpeed;

            // Velocity damping
            p.vx *= 0.94;
            p.vy *= 0.94;

            p.x += p.vx;
            p.y += p.vy;

            if (!moving && (Math.abs(p.baseX - p.x) > 0.05 || Math.abs(p.baseY - p.y) > 0.05 || Math.abs(p.vx) > 0.02 || Math.abs(p.vy) > 0.02)) {
                moving = true;
            }

            // Draw particle
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }

        if (moving) {
            rafId = requestAnimationFrame(animate);
        }
    }

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
            isInView = entry.isIntersecting;
            if (isInView) wakeParticles();
            else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        }, { threshold: 0.01 });
        observer.observe(canvas);
    }

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) wakeParticles();
    });

    // Rebuild on window resize & theme toggle
    let resizeTimer = null;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { buildParticles(); wakeParticles(); }, 120);
    });
    window.addEventListener('themeChanged', function() {
        setTimeout(() => { buildParticles(); wakeParticles(); }, 50);
    });
}

// Initialize cursor and interactive components when DOM is ready
function initHeroInteractiveComponents() {
    try {
        if (typeof initFramerCursorDotTrail === 'function') {
            initFramerCursorDotTrail();
        }
    } catch (e) {
        console.error('Error initializing cursor dot trail:', e);
    }

    try {
        if (typeof initFramerMouseTrail === 'function') {
            initFramerMouseTrail();
        }
    } catch (e) {
        console.error('Error initializing mouse trail:', e);
    }

    try {
        if (typeof initFramerParticleText === 'function') {
            initFramerParticleText();
        }
    } catch (e) {
        console.error('Error initializing particle text:', e);
    }
}

let heroVisualsStarted = false;
function startHeroVisuals() {
    if (heroVisualsStarted) return;
    heroVisualsStarted = true;

    if (window.innerWidth <= 768) {
        const particleCount = window.innerWidth <= 480 ? 30 : 50;
        initHeroParticles(particleCount);
    } else {
        initHeroParticles();
    }
    initBackgroundParticles();
    initKineticTextSwapper();
    initHeroShaderBg();
    try {
        if (typeof initFramerParticleText === 'function') {
            initFramerParticleText();
        }
    } catch (e) {
        console.error('Error initializing particle text:', e);
    }
    animateHeroParticles();
    animateBackgroundParticles();
}

window.addEventListener('preloader:ready', startHeroVisuals, { once: true });

// Interactive Preloader functionality (Greeting Loader - greatingloader.framer.website)
let preloaderStarted = false;
function initPreloader() {
    if (preloaderStarted) return;
    preloaderStarted = true;

    const preloader = document.getElementById('preloader');
    const reel = document.getElementById('greetingReel');
    
    // Always lock scrolling and hide navbar/sidebars during preloader
    document.body.classList.add('preloader-active');
    
    if (!preloader || !reel) {
        document.body.classList.remove('preloader-active');
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', startHeroVisuals, { once: true });
        } else {
            setTimeout(startHeroVisuals, 0);
        }
        return;
    }

    // Cubic-bezier solver matching Framer component cubic-bezier(0.68, 0, 0.22, 0.98)
    function solveCubicBezier(p1x, p1y, p2x, p2y) {
        return function(t) {
            if (t <= 0) return 0;
            if (t >= 1) return 1;
            let s = t;
            for (let i = 0; i < 8; i++) {
                const currentX = 3 * (1 - s) * (1 - s) * s * p1x + 3 * (1 - s) * s * s * p2x + s * s * s;
                const dx = 3 * (1 - s) * (1 - s) * p1x + 6 * (1 - s) * s * (p2x - p1x) + 3 * s * s * (1 - p2x);
                if (Math.abs(currentX - t) < 1e-5 || Math.abs(dx) < 1e-5) break;
                s -= (currentX - t) / dx;
            }
            return 3 * (1 - s) * (1 - s) * s * p1y + 3 * (1 - s) * s * s * p2y + s * s * s;
        };
    }

    const rawWords = [
        { word: 'Hello', lang: 'en' },
        { word: 'Hola', lang: 'es' },
        { word: 'Bonjour', lang: 'fr' },
        { word: 'Ciao', lang: 'it' },
        { word: 'Hallo', lang: 'de' },
        { word: 'مرحبا', lang: 'ar' },
        { word: 'হ্যালো', lang: 'bn' }
    ];

    // Reorder so user browser language is the final destination word
    const words = [...rawWords];
    const userLangs = (navigator.languages || [navigator.language || 'en']).map(function(l) {
        return (l || '').split('-')[0].toLowerCase();
    });
    let matchedIdx = -1;
    for (let j = 0; j < userLangs.length; j++) {
        const ul = userLangs[j];
        matchedIdx = words.findIndex(function(w) { return w.lang === ul; });
        if (matchedIdx !== -1) break;
    }
    if (matchedIdx !== -1 && matchedIdx !== words.length - 1) {
        const item = words.splice(matchedIdx, 1)[0];
        words.push(item);
    }

    // Sequence padding matching Framer implementation
    const padCount = Math.ceil(4 / words.length);
    const padding = Array(padCount).fill(words).flat();
    const sequence = [].concat(padding, words, padding);
    const startIndex = padding.length;
    const endIndex = startIndex + words.length - 1;

    // Responsive word spacing in px (computed once to avoid per-frame calc/rem parsing)
    const isMobile = window.innerWidth < 560;
    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const spacingPx = (isMobile ? 4.6 : 5.6) * rootFontSize;

    // Populate reel with static vertical offsets so only the reel container translates
    reel.innerHTML = '';
    reel.style.transition = 'none';
    reel.style.opacity = '1';
    const elements = sequence.map(function(item, idx) {
        const el = document.createElement('div');
        el.className = 'greeting-word';
        el.textContent = item.word;
        el.style.top = 'calc(50% + ' + (idx * spacingPx).toFixed(2) + 'px)';
        reel.appendChild(el);
        return el;
    });
    const visibleState = new Array(elements.length).fill(false);

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const easeFn = solveCubicBezier(0.38, 0.04, 0.2, 1);
    const duration = 1850; // ms scroll duration
    let startTime = null;
    let lastNow = null;
    let currentProgress = startIndex;
    let rafId = null;
    let exitTimer = null;
    let safetyTimer = null;
    let animCompleted = false;

    function renderFrame(progress) {
        currentProgress = progress;
        reel.style.transform = 'translate3d(0, ' + (-progress * spacingPx).toFixed(2) + 'px, 0)';

        for (let i = 0; i < elements.length; i++) {
            const el = elements[i];
            const dist = Math.abs(i - progress);

            if (dist > 2.3) {
                if (visibleState[i]) {
                    el.style.opacity = '0';
                    el.style.visibility = 'hidden';
                    visibleState[i] = false;
                }
                continue;
            }

            const norm = dist / 2.3;
            const opacity = Math.pow(Math.cos(norm * Math.PI * 0.5), 2.4);
            const scale = 1 - Math.pow(Math.min(dist / 2.2, 1), 1.4) * 0.14;

            if (!visibleState[i]) {
                el.style.visibility = 'visible';
                visibleState[i] = true;
            }
            el.style.opacity = Math.max(0, opacity).toFixed(3);
            el.style.transform = 'translate3d(-50%, -50%, 0) scale(' + scale.toFixed(3) + ')';
        }
    }

    function finishPreloader() {
        preloader.style.display = 'none';
        preloader.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('preloader-active');
    }

    function completeExit() {
        if (animCompleted) return;
        animCompleted = true;

        if (rafId) cancelAnimationFrame(rafId);
        clearTimeout(exitTimer);
        clearTimeout(safetyTimer);

        // Start hero background & particle text behind the curtain before fade-out
        window.dispatchEvent(new Event('preloader:ready'));

        const endY = -currentProgress * spacingPx;
        requestAnimationFrame(function() {
            if (!reduceMotion) {
                reel.style.transition = 'transform 0.5s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.45s ease';
                reel.style.transform = 'translate3d(0, ' + (endY - 28).toFixed(2) + 'px, 0)';
            } else {
                reel.style.transition = 'opacity 0.25s ease';
            }
            reel.style.opacity = '0';

            setTimeout(function() {
                let cleanedUp = false;
                function onFadeDone() {
                    if (cleanedUp) return;
                    cleanedUp = true;
                    preloader.removeEventListener('transitionend', onTransitionEnd);
                    finishPreloader();
                }
                function onTransitionEnd(e) {
                    if (e.target === preloader && e.propertyName === 'opacity') {
                        onFadeDone();
                    }
                }
                preloader.addEventListener('transitionend', onTransitionEnd);
                preloader.classList.add('fade-out');

                requestAnimationFrame(function() {
                    if (!cleanedUp && typeof preloader.getAnimations === 'function' && preloader.getAnimations().length === 0) {
                        onFadeDone();
                    }
                });
                setTimeout(onFadeDone, 560);
            }, reduceMotion ? 80 : 160);
        });
    }

    function step(now) {
        if (animCompleted) return;
        if (!startTime) {
            startTime = now;
            lastNow = now;
        } else {
            // Absorb main-thread spikes so the reel never skips words on initial frame settle
            const frameGap = now - lastNow;
            if (frameGap > 50) {
                startTime += frameGap - 16.67;
            }
            lastNow = now;
        }
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const progress = startIndex + (endIndex - startIndex) * easeFn(t);

        renderFrame(progress);

        if (t < 1) {
            rafId = requestAnimationFrame(step);
        } else {
            exitTimer = setTimeout(completeExit, 200);
        }
    }

    // Paint initial frame synchronously, then start reel once initial frame commits
    if (reduceMotion) {
        renderFrame(endIndex);
        exitTimer = setTimeout(completeExit, 350);
    } else {
        renderFrame(startIndex);
        safetyTimer = setTimeout(completeExit, 3600);
        rafId = requestAnimationFrame(function() {
            if (!animCompleted) rafId = requestAnimationFrame(step);
        });
    }
}

// Start preloader immediately once DOM element exists so it doesn't wait behind heavy page init
if (document.getElementById('preloader')) {
    initPreloader();
}

/* Mobile-only metadata items are now displayed via CSS media queries. 
   The DOM removal function has been removed to allow the items to render on mobile. */

// Initialize preloader when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    initPreloader();
    try {
        if (typeof initFramerCursorDotTrail === 'function') {
            initFramerCursorDotTrail();
        }
    } catch (e) {
        console.error('Error initializing cursor dot trail:', e);
    }
    
    console.log('particles.js test:', typeof window.particlesJS);
    
    // Initialize KokonutUI Shape Hero footer animation
    initKokonutShapeHeroFooter();
    initFooterAnimatedUnderlink();
    
    initNavigation();
    initDriftTimeline();
    initScrollAnimations();
    initStickyHeader();
    initProfileImageTransition();
    initScrollToTopButton();
    initPillScrollBar();
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (!href || href === '#') return;
            const target = document.querySelector(href);
            if (!target) return;
            e.preventDefault();

            // If this is a nav link, update active state and underline immediately
            if (this.classList.contains('nav-link')) {
                document.querySelectorAll('.nav-link').forEach(link => {
                    link.classList.remove('active');
                });
                this.classList.add('active');
                if (window.innerWidth > 1024) {
                    updateNavIndicator(this);
                }
            }

            scrollToSection(target.id || href.slice(1));
        });
    });

    // Scroll indicator show/hide logic via IntersectionObserver (avoids per-scroll layout reads)
    const scrollIndicator = document.querySelector('.scroll-indicator');
    const heroSection = document.querySelector('.hero-section');
    if (scrollIndicator && heroSection) {
        if ('IntersectionObserver' in window) {
            const indicatorObserver = new IntersectionObserver(([entry]) => {
                scrollIndicator.classList.toggle('scroll-indicator--visible', !entry.isIntersecting);
            }, { threshold: 0 });
            indicatorObserver.observe(heroSection);
        } else {
            const toggleScrollIndicator = () => {
                const heroBottom = heroSection.getBoundingClientRect().bottom;
                scrollIndicator.classList.toggle('scroll-indicator--visible', heroBottom <= 0);
            };
            window.addEventListener('scroll', toggleScrollIndicator, { passive: true });
            toggleScrollIndicator();
        }
    }

    // =========================================================================
    // Quotes Text Visualization — Masked Text Reveal Style
    // Reference: https://masked-text-reveal.framer.website/
    // =========================================================================
    const quotes = [
        {
            text: `Every one of us is, in the cosmic perspective, precious. If a human disagrees with you, let him live. In a hundred billion galaxies, you will not find another.`,
            author: 'Carl Sagan',
            duration: 10000
        },
        {
            text: `If you're brave enough to say goodbye, life will reward you with a new hello.`,
            author: 'Paulo Coelho',
            duration: 10000
        },
        {
            text: `Nothing is impossible. Because 'impossible' says that "I-m-possible."`,
            author: 'Audrey Hepburn',
            duration: 10000
        },
        {
            text: `What are you afraid of losing when nothing in the world actually belongs to you?`,
            author: 'Marcus Aurelius',
            duration: 10000
        },
        {
            text: `Everything that happens helps you grow, even if it's hard to see right now.`,
            author: 'Austin Mahone',
            duration: 10000
        }
    ];

    const nrQuoteSection = document.getElementById('quote');
    const nrQuoteText = document.getElementById('nrQuoteText') || document.querySelector('.nr-quote-text') || document.querySelector('.quote-text');
    const nrAuthorName = document.getElementById('nrAuthorName') || document.querySelector('.nr-author-name') || document.querySelector('.author-name');
    let nrQuoteIndex = 0;
    let nrRotateTimer = null;
    let nrRotateStartTime = 0;
    let nrRotateDuration = 10000;
    let nrRotateRemaining = null;

    function getNrQuoteDuration(index) {
        const q = quotes[index];
        if (q && typeof q.duration === 'number') {
            return q.duration;
        }
        return 10000;
    }

    function buildNrQuoteHtml(text) {
        const words = text.trim().split(/\s+/).filter(Boolean);
        return words.map((word, idx) => {
            const isFirst = (idx === 0);
            const isLast = (idx === words.length - 1);
            let displayWord = word;
            if (isFirst) {
                displayWord = '<span class="nr-quote-mark nr-quote-mark--open" aria-hidden="true">&ldquo;</span>' + displayWord.replace(/^["“]+/, '');
            }
            if (isLast) {
                displayWord = displayWord.replace(/["”]+$/, '') + '<span class="nr-quote-mark nr-quote-mark--close" aria-hidden="true">&rdquo;</span>';
            }
            return `<span class="nr-word-wrap"><span class="nr-word" style="--word-idx: ${idx}">${displayWord} </span></span>`;
        }).join('');
    }

    function renderNrQuoteWords(text) {
        if (!nrQuoteText) return;
        nrQuoteText.innerHTML = buildNrQuoteHtml(text);
    }

    function syncNrQuoteMinHeight() {
        const nrQuoteContent = nrQuoteText && nrQuoteText.parentNode;
        if (!nrQuoteText || !nrQuoteContent) return;
        const width = nrQuoteText.getBoundingClientRect().width;
        if (!width) return;

        const sizer = nrQuoteText.cloneNode(false);
        sizer.removeAttribute('id');
        sizer.setAttribute('aria-hidden', 'true');
        sizer.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;height:auto;min-height:0;width:${width}px;`;
        nrQuoteContent.appendChild(sizer);

        let maxHeight = 0;
        for (const q of quotes) {
            sizer.innerHTML = buildNrQuoteHtml(q.text);
            maxHeight = Math.max(maxHeight, sizer.getBoundingClientRect().height);
        }
        sizer.remove();

        if (maxHeight > 0) {
            const authorEl = nrQuoteContent.querySelector('.nr-author');
            const authorHeight = authorEl ? authorEl.getBoundingClientRect().height : 0;
            const gap = parseFloat(getComputedStyle(nrQuoteContent).rowGap) || 0;
            nrQuoteText.style.minHeight = '';
            nrQuoteContent.style.setProperty('min-height', `${Math.ceil(maxHeight + gap + authorHeight)}px`, 'important');
        }
    }


    // =========================================================================
    // Authentic Framer Handwriting Engine for Author Name
    // Source: https://handwriting.framer.website
    // =========================================================================
    const framerHandwritingGlyphs = {a:{minX:10,width:27.3,paths:[`M33.07,51.39s-5.37-11.42-12.72-2.6c-7.36,8.83-13.67,17.22-8.39,21.11,5.28,3.89,21.63-17.57,21.63-17.57,0,0-4.85,15.06,5.11,17.31`]},ae:{minX:10,width:29.4,paths:[`M33.07,51.39s-5.37-11.42-12.72-2.6c-7.36,8.83-13.67,17.22-8.39,21.11s21.63-17.57,21.63-17.57c0,0-4.85,15.06,5.11,17.31`,`M24.88,34.74L26.33,32.88`,`M37.84,35.37L39.39,32.88`]},b:{minX:10,width:25.1,paths:[`M23.85,21.97s-12.12,25.96-13.85,40.41c0,0,17.57-20.34,23.8-12.37,6.23,7.96-10.82,20.51-19.3,22.15`]},c:{minX:10,width:17.7,paths:[`M27.04,52.78s2.94-9.43-6.66-5.71c-9.61,3.72-13.15,19.99-8.05,23.88,5.11,3.89,15.14-6.32,15.14-6.32`]},"cap-a":{minX:10,width:35.1,paths:[`M10,75.29S37.42,20.18,43.13,19.98s2.97,12.15,1.4,32.28-1.01,22.03-1.01,22.03`,`M15.23,55.06s15.43-3.8,25.39-4.36`]},"cap-ae":{minX:10,width:45.5,paths:[`M10,75.88S37.42,20.76,43.13,20.56s2.97,12.15,1.4,32.28c-1.57,20.13-1.01,22.03-1.01,22.03`,`M15.23,55.64s15.43-3.8,25.39-4.36`,`M40.62,8.19L43.05,5.63`,`M54.17,8.19L55.45,5.63`]},"cap-b":{minX:10.5,width:35.9,paths:[`M28.79,22.18s-13.64,31.09-18.79,47.42`,`M22.75,23.07s24.38-6.29,23.71,4.47c-.67,10.76-15.21,21.58-25.39,22.26,0,0,22.93-4.14,23.26,7.05s-11.63,30.08-29.52,19.24`]},"cap-c":{minX:10,width:37.1,paths:[`M47.18,22.18l-5.05,16.45s3.17-16.84-5.55-17.93S4.19,51.24,11.32,69.6c7.13,18.36,25.46-1.85,25.46-1.85`]},"cap-d":{minX:10.5,width:43.2,paths:[`M28.51,21.33s-13.84,29.13-18.51,51.5`,`M14.67,21.33s27.84-7.72,36.85,11.59c9.01,19.31-10.78,42.27-39.1,44.39`]},"cap-e":{minX:9.6,width:41.4,paths:[`M30.32,23.26S2.8,58.18,11.81,69.93c9.01,11.75,32.67-3.54,32.67-3.54`,`M25.32,26.59s17.25-4.55,26.58-4.55`,`M19.6,48.82L41.75,44.62`]},"cap-f":{minX:10.4,width:36.2,paths:[`M30.16,19.96S13.36,56.74,10,74.37`,`M18.74,25.34s17.34-2.4,33.46-2.08`,`M18.06,47.17s11.96,1.8,23.11,0`]},"cap-g":{minX:10.1,width:34.5,paths:[`M44.6,25.34S25.12,5.29,13.02,47.97c-12.09,42.68,15.45,31.26,24.06,14.59,8.6-16.66-8.33-12.9-8.33-12.9`]},"cap-h":{minX:10.5,width:48.3,paths:[`M30.02,17.81s-15.72,31.31-20.02,61.01`,`M58.78,20.63s-13.3,41.93-17.07,58.19`,`M20.62,46.84s27.41,3.49,33.06,5.64`]},"cap-i":{minX:10,width:41.5,paths:[`M23.04,26.41s16.4-3.9,29.83-3.63`,`M10,75.29s19.35-.9,26.74-1.71`,`M38.09,21.98L21.02,76.81`]},"cap-j":{minX:22,width:23,paths:[`M34.19,20.63l12.9-1.48s-13.57,44.88-22.44,62.09c-8.87,17.2-14.65,6.32-14.65,6.32`]},"cap-k":{minX:10,width:43.1,paths:[`M53.14,26.41s-26,16.5-31.31,23.65c0,0,9.81,13.71,21.77,26.07`,`M29.62,19.16L10,76.13`]},"cap-l":{minX:10,width:22.5,paths:[`M29.86,22.77s-14.24,21.25-17.74,33.07c-3.24,10.98-6.45,24.19,20.43,17.6`]},"cap-m":{minX:10,width:59,paths:[`M10,74.66s25.94-51.6,28.62-49.86-8.74,41.26-3.49,44.08,31.85-47.57,33.87-47.17-9.31,48.23-8.74,52.95`]},"cap-n":{minX:10,width:47.5,paths:[`M10,74.66s14.38-43.41,23.25-50.66c0,0-1.48,30.77,4.3,43.41,5.78,12.63,20.02-44.63,20.02-44.63`]},"cap-o":{minX:10,width:35.4,paths:[`M35.86,22.77s-15.59,3.1-21.77,22.86c-6.18,19.75-5.38,29.03,2.55,30.91s26.47-15.86,28.76-33.6-10.08-21.24-10.08-21.24`]},"cap-oe":{minX:10,width:40,paths:[`M35.86,21.97s-15.59,3.1-21.77,22.86c-6.18,19.75-5.38,29.03,2.55,30.91s26.47-15.86,28.76-33.6-10.08-21.24-10.08-21.24`,`M34.95,8.19L36.66,6.2`,`M48.49,7.99L50.05,6.2`]},"cap-p":{minX:10.4,width:36.8,paths:[`M30.43,22.77S13.9,58.19,10,75.29`,`M28.14,23.86s18.28-7.39,19.08,2.96c.81,10.35-9.41,26.74-27.01,24.73`]},"cap-q":{minX:10,width:32.6,paths:[`M35.26,21.3s-16.4,1.89-22.17,25c-5.78,23.11-2.69,30.64,3.09,32.52s20.16-12.09,26.47-38.17-14.11-19.36-14.11-19.36`,`M22.22,64.04L31.36,82.59`]},"cap-r":{minX:10.3,width:35.8,paths:[`M26.13,21.3s-13.84,37.63-16.13,50.67`,`M21.69,22.77s23.38-2.54,24.32,10.9c.94,13.44-20.02,24.86-24.32,24.73,0,0,13.98,10.89,17.34,14.92`]},"cap-s":{minX:10,width:35.9,paths:[`M40.64,31.92s10.62-9.42,0-10.62-22.44,3.9-20.56,15.32,15.99,37.42,3.09,38.67-13.17-12.19-13.17-12.19`]},"cap-t":{minX:10,width:31.4,paths:[`M10,26.55s22.44-3.09,32.39-1.21`,`M27.6,25.34L10.81,75.29`]},"cap-u":{minX:9.8,width:38.9,paths:[`M24.81,19.02S5.86,56.38,10.83,69.28s28.22,4.57,38.97-46.09`]},"cap-ue":{minX:9.8,width:38.3,paths:[`M24.81,19.64S5.86,57,10.83,69.9c4.97,12.9,28.22,4.57,38.97-46.09`,`M32.81,8.48L34.66,6.06`,`M45.95,9.12L47.99,6.06`]},"cap-v":{minX:10,width:33.1,paths:[`M10,24.73s2.42,37.03,2.55,46.84c0,0,17.07-29.3,32.92-50.26`]},"cap-w":{minX:9.9,width:46.2,paths:[`M17.07,22.78s-9.54,40.32-6.45,46.63c3.09,6.32,24.46-36.82,24.46-36.82,0,0-7.53,37.8-3.49,40.32s22.58-34.94,24.73-46.63`]},"cap-x":{minX:13,width:42.3,paths:[`M26.66,22.78s6.45,51.34,18.55,51.34`,`M55.29,22.78s-14.78,22.91-45.29,52.51`]},"cap-y":{minX:10,width:31.2,paths:[`M10,19.56s4.43,19.75,13.04,28.89`,`M41.18,22.78s-24.06,32.52-29.56,53.89`]},"cap-z":{minX:12,width:40.2,paths:[`M22.9,25.34s23.11-2.42,31.31,0c0,0-36.82,33.46-44.21,47.57,0,0,16.4-4.7,32.92-5.64`]},d:{minX:10,width:28,paths:[`M41.74,22.84s-14.54,33.84-15.14,50.71c0,0,9-29.94-3.2-26.74-12.2,3.2-15.66,20.86-12.03,23.19,3.63,2.34,7.53-1.47,7.53-1.47`]},e:{minX:12.6,width:16.4,paths:[`M12.6,55.46s9.69,5.54,14.88-.95c5.19-6.49-3.37-15.32-12.46-4.85s-6.14,32.02,11.34,17.13`]},f:{minX:10.2,width:22,paths:[`M37.26,30.97s7.01-11.6-4.15-9.26S11.3,61.6,10,79.86`,`M14.85,51.91L28.78,49.06`]},g:{minX:10,width:25.1,paths:[`M33.45,55.29s4.76-10.7-4.15-10.67-17.74,15.69-16.1,19.84,19.9-8.39,19.9-8.39c0,0-7.1,32.62-14.11,32.11s-9-4.15-9-4.15`]},h:{minX:10,width:24.8,paths:[`M25.32,23.36l-15.32,45.35s16.44-19.12,21.81-17.22.26,19.47,2.25,20.25`]},i:{minX:10,width:8,paths:[`M15.28,51.39L10,70.6`,`M19,36.34L20.64,33.13`]},j:{minX:24,width:14,paths:[`M32.16,47.5s-2.73,27.98-10,38.14c-7.27,10.16-10.66,5.64-12.16-1.25`,`M35.95,30.72L37.46,28.58`]},k:{minX:10.2,width:22.6,paths:[`M25.8,25.7s-14.29,33.6-15.8,44.39`,`M32.82,45.39s-13.54,10.53-16.17,12.04c0,0,7.65,14.17,11.91,15.17`]},l:{minX:10.5,width:12,paths:[`M27.43,25.7s-12.91,16.8-17.43,48.15`]},m:{minX:10,width:37.6,paths:[`M15.02,44.62s.5,1.15,0,4.16c-.5,3.01-5.02,20.77-5.02,20.77,0,0,16.18-19.51,20.19-17.76s-3.39,16.43-3.39,16.43c0,0,14.54-13.67,17.43-13.17,2.88.5.13,13.54,3.89,15.05`]},n:{minX:10,width:19.4,paths:[`M14.51,46.26s.75,2.26-1,7.77c-1.76,5.52-3.51,10.91-3.51,10.91,0,0,16.3-15.05,19.43-13.04s-2.13,16.17,0,19.81`]},"num-0":{minX:10,width:26,paths:[`M32.89,32.46s-18.52-.95-22.39,22.74c-3.88,23.68,16.08,16.36,21.39,6.32s8.32-25.26,0-29.85`]},"num-1":{minX:10,width:22.7,paths:[`M10,45.44s19.81-14.07,22.68-14.5c0,0-11.34,35.74-12.49,42.2`]},"num-2":{minX:10,width:24.5,paths:[`M16.6,36.11s10.62-7.46,16.51,0c5.88,7.46-23.11,33.87-23.11,33.87,0,0,13.78-4.74,26.41-2.58`]},"num-3":{minX:11.2,width:23.8,paths:[`M16.67,32.8s17.8-5.87,18.37,1.31-18.37,15.5-18.37,15.5c0,0,16.08,3.01,15.07,11.05-1,8.04-13.96,12.07-21.74,10.08`]},"num-4":{minX:9.9,width:26.3,paths:[`M21.79,29.34s-14.57,20.58-11.31,23.55,17.31-2.27,17.31-2.27`,`M36.18,32.54s-17.78,31.36-14.98,40.4`]},"num-5":{minX:10.4,width:24.7,paths:[`M20.84,32.54s-4.61,8.97-3.84,11.1,16.3-1.71,14.42,13.57-18.01,16.47-21.42,12.38`,`M19.02,33.57s12.55-5.21,16.47-1.79`]},"num-6":{minX:10,width:25.4,paths:[`M34.86,32.89s-7.34-2.05-14.08,6.91c-6.74,8.96-14.68,25.35-8.62,29.7,6.06,4.35,25.35-6.49,23.04-16.9-2.3-10.41-20.48-1.02-20.48-1.02`]},"num-7":{minX:10,width:21.2,paths:[`M13.24,33.4s16.73-5.52,17.92-.71-20.74,28.96-21.17,40.74`,`M10,51.24s13.31-.09,17.07,3.76`]},"num-8":{minX:10.6,width:29.4,paths:[`M34.51,31.95s-16.3-6.49-16.81,5.12c-.51,11.61,13.23,15.87,12.2,25.94s-16.04,15.19-19.29,11.44,6.83-22.7,17.67-26.2c10.84-3.5,16.3-8.62,6.83-15.96`]},"num-9":{minX:10,width:20.6,paths:[`M30.55,32.63s-2.99-6.77-10.33-2.49c-7.34,4.28-16.56,14.78-4.1,18.02,0,0,6.4,4.1,14.42-12.97,0,0-16.81,27.4-14.51,39.34l1.45-.51`]},o:{minX:10,width:19.7,paths:[`M24.79,46.26s-13.42,4.26-14.67,15.92c-1.25,11.66,7.27,10.78,15.3,1.76,8.02-9.03,3.26-17.45-1.76-17.68`]},oe:{minX:10.1,width:24.5,paths:[`M24.79,46.26s-13.42,4.26-14.67,15.92,7.27,10.78,15.3,1.76c8.02-9.03,3.26-17.45-1.76-17.68`,`M19.45,35.37L21.32,32.46`,`M32.72,35.37L34.58,32.46`]},p:{minX:10,width:29.3,paths:[`M26.68,39.87s-14.17,37.37-16.68,50.66c0,0,9.91-38.37,14.04-40,4.14-1.63,14.17-5.27,15.3-.88s-2.88,17.93-20.19,15.55`]},q:{minX:10,width:22.6,paths:[`M31.95,46.89s-7.15-5.64-16.93,5.77c-9.78,11.41-3.26,14.8,2.63,11.66,5.89-3.13,11.91-6.9,14.92-15.67,0,0-13.92,22.69-12.66,44.14`]},r:{minX:10,width:20.1,paths:[`M12.51,47.27s3.01.38,3.01,2.88-5.52,19.56-5.52,19.56c0,0,12.91-24.73,18.31-24.22l1.76,4.15`]},s:{minX:10,width:21.8,paths:[`M31.44,50.02s1.88-5.43-4.89-5.41-16.8,8.42-13.04,14.06,12.71,7.52,8.68,11.91-12.19,1.13-12.19,1.13`]},"sign-and":{minX:10,width:44.3,paths:[`M54.3,78.63s-5.97.34-17.07-13.14c-11.09-13.48-19.71-21.85-17.07-30.04,2.65-8.19,7.85-15.02,15.28-11.95s6.91,5.97,4.69,9.3-30.55,25.35-30.13,33.46,13.74,6.66,17.75,3.84c4.01-2.82,16.56-12.72,25.35-20.82`]},"sign-apostroph":{minX:4,width:13,paths:[`M15.78,19.49s-7.77,9.56-5.29,13.83,4.27-.68,4.27-.68c0,0,.17-3.33-3.07-1.19`]},"sign-at":{minX:10,width:46.3,paths:[`M40.34,59.43s2.05-10.75-7.68-8.36-9.81,15.96-7.94,17.58,9.49,4.78,15.8-7.34c0,0-1.97,5.12,2.21,6.66s17.41-9.64,12.46-21.85c-4.95-12.2-15.45-13.4-23.56-9.47-8.11,3.93-20.99,13.74-21.59,26.88-.6,13.14,5.8,17.92,17.84,19.71`]},"sign-comma":{minX:10.5,width:5.2,paths:[`M15.63,67.28s-.85,8.19-5.63,12.89`]},"sign-dollar":{minX:10.4,width:38.3,paths:[`M48.75,29.22s-6.14-3.33-13.83-.43c-7.68,2.9-9.81,7.68-8.96,10.5s9.64,11.69,10.67,14.42c1.02,2.73,2.3,8.96-3.07,11.69-5.38,2.73-21.51,9.05-23.56-1.62`,`M47.72,14.03s-14.85,30.81-18.95,39.34c-4.1,8.53-11.27,26.37-11.52,30.13`]},"sign-dot":{minX:10,width:5,paths:[`M10,67.28L11.37,66.26`]},"sign-equal":{minX:10,width:25,paths:[`M14.35,49.53L35.01,49.1`,`M10,61.91L30.65,61.48`]},"sign-euro":{minX:10,width:42,paths:[`M51.07,35.41s3.08-11.54-4.23-12.38c-7.31-.85-21.77,11.61-27.77,28.54-6,16.92-2.77,21.15,2.69,23.23,5.46,2.08,23.15-6.77,23.15-6.77`,`M14.62,44.62s23.23-.29,25.38.64`,`M10,57.13s23.92-.03,26,.66`]},"sign-exclamation":{minX:10,width:19.6,paths:[`M29.63,15.65s-3.41,11.27-7.85,21.34-6.32,17.67-6.32,20.48`,`M11.11,70.1L10,71.29`]},"sign-minus":{minX:10,width:16,paths:[`M10,57.72L25.96,57.08`]},"sign-paragraph":{minX:10.7,width:26.6,paths:[`M36.12,33.83s3.58-8.02-3.41-7.17-13.31,9.39-9.05,15.53c4.27,6.14,12.12,18.26-3.93,14.08`,`M22.89,42.7s-11.95,7-7,15.28c4.95,8.28,7,10.67,5.12,12.29-1.88,1.62-6.32,4.27-11.01,1.19`]},"sign-plus":{minX:10,width:26.5,paths:[`M23.48,43.04L23.83,71.12`,`M10,57.72L36.54,57.08`]},"sign-question":{minX:10,width:22.5,paths:[`M16.14,30.16s-2.56-13.31,11.01-14.51,10.41,16.13.43,24.84c-9.99,8.71-12.38,9.99-13.06,15.96`,`M11.45,70.1L10,71.72`]},"sign-quote-close":{minX:4,width:25,paths:[`M15.78,19.49s-7.77,9.56-5.29,13.83,4.27-.68,4.27-.68c0,0,.17-3.33-3.07-1.19`,`M30.88,19.06s-7.08,8.53-6.23,13.4c.85,4.86,5.04,3.24,5.8,1.37s-1.62-4.35-3.67-2.65`]},"sign-quote-eng-close":{minX:5,width:25,paths:[`M14.52,20.44s-2.82-1.62-3.16,0-.34,5.89,4.01,3.33c0,0-2.48,6.83-5.38,10.92`,`M31.76,20.35s-4.52-2.73-5.21.43,1.62,2.99,4.1,2.05c0,0-1.45,7.94-5.46,12.46`]},"sign-quote-open":{minX:10.4,width:21.3,paths:[`M14.52,67.79s-2.82-1.62-3.16,0-.34,5.89,4.01,3.33c0,0-2.48,6.83-5.38,10.92`,`M31.76,67.71s-4.52-2.73-5.21.43,1.62,2.99,4.1,2.05c0,0-1.45,7.94-5.46,12.46`]},"sign-slash":{minX:10.2,width:33.7,paths:[`M43.97,14.54S11.71,72.32,10,80.77`]},sz:{minX:10,width:35.3,paths:[`M10,89.94s3.73-38.75,16.08-56.33,20.96-10.84,19.09-4.09c-1.87,6.75-13.92,18.8-13.78,20.38s15.5,23.68-5.31,19.95`]},t:{minX:10,width:14,paths:[`M24.68,29.84s-14.29,21.32-14.67,33.23c-.38,11.91,7.27,10.53,16.55,5.52`,`M10.51,42.75s15.92-.88,19.81-.75`]},u:{minX:9.6,width:20.8,paths:[`M16.09,45.49s-11.16,21.21-3.26,24.22,17.55-22.19,17.55-22.19c0,0-8.65,13.99-2.26,25.36`]},ue:{minX:9.6,width:26.3,paths:[`M16.09,45.49s-11.16,21.21-3.26,24.22c7.9,3.01,17.55-22.19,17.55-22.19,0,0-8.65,13.99-2.26,25.36`,`M22.69,32.46L21.13,34.74`,`M35.85,32.46L34.29,34.74`]},v:{minX:10,width:17.4,paths:[`M10,46.89s.31,18.19,2.63,22.19,14.8-18.93,14.8-18.93`]},w:{minX:9.9,width:32.6,paths:[`M10.06,45.49s-.63,24.03,2.26,24.06,13.54-15.64,14.29-21.91c0,0-2.63,21.37,2.01,21.91s13.92-21.03,13.92-21.03`]},x:{minX:10,width:22.7,paths:[`M15.39,47.39s8.15,22.57,17.3,25.45`,`M32.69,48.14L10,69.56`]},y:{minX:13.1,width:24.7,paths:[`M23.04,44.62s-9.31,21.7-2.26,23.21c7.06,1.51,14.29-5.44,17.05-22.34,0,0-6.02,50.05-27.84,49.05`]},z:{minX:10,width:11,paths:[`M13.32,44.62s13.54-.36,14.42,2.78-19.56,20.06-17.3,23.82c2.26,3.76,17.33-1.63,17.33-1.63`]}};

    function mapHandwritingChar(c) {
        if (c === 'ä') return 'ae';
        if (c === 'ö') return 'oe';
        if (c === 'ü') return 'ue';
        if (c === 'Ä') return 'cap-ae';
        if (c === 'Ö') return 'cap-oe';
        if (c === 'Ü') return 'cap-ue';
        if (c === 'ß') return 'sz';
        if (c >= 'A' && c <= 'Z') return 'cap-' + c.toLowerCase();
        if (c >= 'a' && c <= 'z') return c;
        if (c >= '0' && c <= '9') return 'num-' + c;
        if ("'’‘`´ʼʻ".includes(c)) return 'sign-apostroph';
        if ('"”'.includes(c)) return 'sign-quote-close';
        if (c === '„') return 'sign-quote-open';
        if (c === '“') return 'sign-quote-eng-close';
        switch (c) {
            case '.': return 'sign-dot';
            case ',': return 'sign-comma';
            case '!': return 'sign-exclamation';
            case '?': return 'sign-question';
            case '&': return 'sign-and';
            case '@': return 'sign-at';
            case '+': return 'sign-plus';
            case '-': case '—': case '–': return 'sign-minus';
            case '=': return 'sign-equal';
            case '/': return 'sign-slash';
            case '$': return 'sign-dollar';
            case '§': return 'sign-paragraph';
            case '€': return 'sign-euro';
            default: return c;
        }
    }

    function renderHandwriting(container, options = {}) {
        if (!container) return;
        const text = options.text || 'Carl Sagan';
        const isMobile = window.innerWidth < 640;
        const baseSize = options.baseSize || (isMobile ? 30 : 38);
        const strokeWidth = options.strokeWidth || (isMobile ? 3.5 : 3.8);
        const letterSpacing = options.letterSpacing || 2;
        const wordSpacing = options.wordSpacing || (isMobile ? 12 : 15);
        const fontColor = options.fontColor || 'currentColor';
        const speed = options.speed || 0.12;
        const delayBetween = options.delayBetween || 0.02;

        const words = (text || '').split(' ');
        let accumulatedTime = options.initialDelay || 0.05;

        const wrapper = document.createElement('span');
        wrapper.className = 'framer-handwriting-wrap';
        wrapper.setAttribute('aria-label', text);
        wrapper.style.display = 'inline-flex';
        wrapper.style.flexDirection = 'row';
        wrapper.style.alignItems = 'baseline';
        wrapper.style.flexWrap = 'nowrap';
        wrapper.style.gap = wordSpacing + 'px';
        wrapper.style.color = fontColor;
        wrapper.style.verticalAlign = 'middle';

        const srSpan = document.createElement('span');
        srSpan.className = 'sr-only';
        srSpan.textContent = text;
        wrapper.appendChild(srSpan);

        words.forEach(word => {
            const wordDiv = document.createElement('span');
            wordDiv.className = 'framer-handwriting-word';
            wordDiv.style.display = 'inline-flex';
            wordDiv.style.flexDirection = 'row';
            wordDiv.style.alignItems = 'baseline';
            wordDiv.style.gap = letterSpacing + 'px';

            Array.from(word).forEach(char => {
                const charKey = mapHandwritingChar(char);
                const glyph = framerHandwritingGlyphs[charKey];
                const charDuration = speed;
                const charPause = delayBetween;
                const startTime = accumulatedTime;
                accumulatedTime += charDuration + charPause;

                if (!glyph) {
                    const fallbackSpan = document.createElement('span');
                    fallbackSpan.style.fontSize = (baseSize * 0.75) + 'px';
                    fallbackSpan.style.lineHeight = baseSize + 'px';
                    fallbackSpan.style.display = 'inline-block';
                    fallbackSpan.textContent = char;
                    wordDiv.appendChild(fallbackSpan);
                    return;
                }

                const svgWidth = (baseSize * glyph.width) / 100;
                const totalPaths = glyph.paths.length;

                const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                svg.setAttribute('viewBox', glyph.minX + ' 0 ' + glyph.width + ' 100');
                svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
                svg.style.width = svgWidth + 'px';
                svg.style.height = baseSize + 'px';
                svg.style.overflow = 'visible';
                svg.style.flexShrink = '0';
                svg.style.display = 'inline-block';
                svg.setAttribute('aria-hidden', 'true');

                const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                g.setAttribute('fill', 'none');
                g.setAttribute('stroke', fontColor);
                g.setAttribute('stroke-width', strokeWidth);
                g.setAttribute('stroke-linecap', 'round');
                g.setAttribute('stroke-linejoin', 'round');

                glyph.paths.forEach((d, pathIdx) => {
                    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                    path.setAttribute('d', d);
                    path.setAttribute('pathLength', '1');
                    path.style.strokeDasharray = '1';
                    path.style.strokeDashoffset = '0';
                    path.style.opacity = '1';

                    const pathDuration = charDuration / totalPaths;
                    const pathDelay = startTime + pathIdx * pathDuration;

                    path.style.animation = `framerStrokeDraw ${pathDuration}s cubic-bezier(0.42, 0, 0.58, 1) ${pathDelay}s both`;

                    g.appendChild(path);
                });

                svg.appendChild(g);
                wordDiv.appendChild(svg);
            });

            wrapper.appendChild(wordDiv);
        });

        container.innerHTML = '';
        container.appendChild(wrapper);
    }

    function showNrQuote(index) {
        if (!nrQuoteText) return;
        const q = quotes[index];
        nrQuoteText.classList.add('nr-exiting');
        if (nrAuthorName) nrAuthorName.style.opacity = '0';

        setTimeout(() => {
            renderNrQuoteWords(q.text);
            if (nrAuthorName) {
                renderHandwriting(nrAuthorName, { text: q.author, fontColor: 'currentColor' });
                nrAuthorName.style.opacity = '1';
            }
            nrQuoteText.classList.remove('nr-exiting');
        }, 360);
    }

    // Guarantee initial render and immediate visibility
    renderNrQuoteWords(quotes[0].text);
    syncNrQuoteMinHeight();
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(syncNrQuoteMinHeight);
    }
    window.addEventListener('resize', debounce(syncNrQuoteMinHeight, 150), { passive: true });
    if (nrAuthorName) {
        renderHandwriting(nrAuthorName, { text: quotes[0].author, fontColor: 'currentColor' });
        nrAuthorName.style.opacity = '1';
    }
    if (nrQuoteSection) {
        nrQuoteSection.classList.add('nr-inview');
    }

    if (nrQuoteSection && 'IntersectionObserver' in window) {
        const nrObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    nrQuoteSection.classList.add('nr-inview');
                }
            });
        }, { threshold: [0, 0.05, 0.1], rootMargin: '150px 0px' });
        nrObserver.observe(nrQuoteSection);
    }

    function checkNrQuoteVisibility() {
        if (!nrQuoteSection || nrQuoteSection.classList.contains('nr-inview')) {
            window.removeEventListener('scroll', checkNrQuoteVisibility);
            window.removeEventListener('resize', checkNrQuoteVisibility);
            return;
        }
        const r = nrQuoteSection.getBoundingClientRect();
        if (r.top < window.innerHeight + 150 && r.bottom > -150) {
            nrQuoteSection.classList.add('nr-inview');
            window.removeEventListener('scroll', checkNrQuoteVisibility);
            window.removeEventListener('resize', checkNrQuoteVisibility);
        }
    }
    if (nrQuoteSection && !nrQuoteSection.classList.contains('nr-inview')) {
        window.addEventListener('scroll', checkNrQuoteVisibility, { passive: true });
        window.addEventListener('resize', checkNrQuoteVisibility, { passive: true });
        setTimeout(checkNrQuoteVisibility, 200);
    }

    function startNrQuoteRotation(delay) {
        if (nrRotateTimer) {
            clearTimeout(nrRotateTimer);
            nrRotateTimer = null;
        }

        const waitTime = (typeof delay === 'number') ? delay : getNrQuoteDuration(nrQuoteIndex);
        nrRotateDuration = waitTime;
        nrRotateStartTime = Date.now();
        nrRotateRemaining = null;

        nrRotateTimer = setTimeout(() => {
            nrQuoteIndex = (nrQuoteIndex + 1) % quotes.length;
            showNrQuote(nrQuoteIndex);
            startNrQuoteRotation(getNrQuoteDuration(nrQuoteIndex));
        }, waitTime);
    }
    // Start initial rotation with Carl Sagan (10 seconds)
    startNrQuoteRotation(getNrQuoteDuration(0));

    // Initialize desktop nav underline indicator
    updateNavIndicator();
    window.addEventListener('resize', debounce(updateNavIndicator, 150));
    window.addEventListener('load', updateNavIndicator);
    // Real-time sync on scroll using rAF (desktop only)
    let navIndicatorRafPending = false;
    function scheduleNavIndicatorUpdate() {
        if (navIndicatorRafPending) return;
        navIndicatorRafPending = true;
        requestAnimationFrame(() => {
            navIndicatorRafPending = false;
            // Skip scroll-driven updates while a desktop click lock is active
            if (window.innerWidth > 1024) {
                if (Date.now() < __navIndicatorLockUntil) return;
                updateNavIndicator();
            }
        });
    }
    window.addEventListener('scroll', scheduleNavIndicatorUpdate, { passive: true });
    // Move indicator on desktop nav clicks immediately
    const desktopNavLinks = document.querySelectorAll('#navbar .nav-container .nav-links .nav-link');
    desktopNavLinks.forEach(link => {
        link.addEventListener('click', function() {
            if (window.innerWidth > 1024) {
                desktopNavLinks.forEach(l => l.classList.remove('active', 'morphing'));
                this.classList.add('active');
                void this.offsetWidth;
                this.classList.add('morphing');
                // Lock indicator to the clicked link to prevent bounce-back during smooth scroll
                __navIndicatorLockUntil = Date.now() + 900;
                __desktopLastActiveLink = this;
                if (typeof updateNavIndicator === 'function') {
                    updateNavIndicator(this);
                }
            }
        });
    });

    // Initialize Framer floating pill hover effect
    initFloatingPillHover();

    // Initialize Framer Text Video Mask
    initTextVideoMask();
});

function initStickyHeader() {
    const navbar = document.getElementById('navbar');
    const navLogo = document.querySelector('.nav-logo');
    const targetHero = document.getElementById('home') || document.querySelector('.hero-section');
    const mobileMenu = document.querySelector('.mobile-menu');
    const hamburger = document.querySelector('.nav-hamburger');
    if (!navbar) return;

    let stickyRaf = 0;
    function updateStickyHeader() {
        stickyRaf = 0;
        const heroBottom = targetHero ? targetHero.getBoundingClientRect().bottom : -1;
        const hasLeftHero = targetHero ? (heroBottom <= 80) : (window.scrollY > 120);
        if (hasLeftHero) {
            navbar.classList.add('scrolled');
            if (navLogo) navLogo.classList.add('wave-active');
        } else {
            navbar.classList.remove('scrolled');
            if (navLogo) navLogo.classList.remove('wave-active');
            if (mobileMenu && mobileMenu.classList.contains('active')) {
                mobileMenu.classList.remove('active');
                if (hamburger) hamburger.classList.remove('active');
                document.body.classList.remove('no-scroll');
            }
        }
    }
    function scheduleStickyHeader() {
        if (!stickyRaf) stickyRaf = requestAnimationFrame(updateStickyHeader);
    }
    window.addEventListener('scroll', scheduleStickyHeader, { passive: true });
    window.addEventListener('resize', scheduleStickyHeader, { passive: true });
    updateStickyHeader();
}

// Hero Particle Class
class Particle {
    constructor(canvas) {
        this.canvas = canvas;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.vx = (Math.random() - 0.5) * 1;
        this.vy = (Math.random() - 0.5) * 1;
        this.size = Math.random() * 3 + 1;
        this.opacity = Math.random() * 0.8 + 0.2;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        
        // Bounce off edges
        if (this.x <= 0 || this.x >= this.canvas.width) this.vx *= -1;
        if (this.y <= 0 || this.y >= this.canvas.height) this.vy *= -1;
    }
    
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.fillStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function initHeroParticles(particleCount = 30) {
    const canvas = document.getElementById('heroParticleCanvas');
    const heroContent = document.querySelector('.hero-content');
    if (!canvas || !heroContent) return;
    function resizeCanvas() {
        canvas.width = heroContent.clientWidth;
        canvas.height = heroContent.clientHeight;
        heroParticles = [];
        for (let i = 0; i < particleCount; i++) {
            heroParticles.push(new Particle(canvas));
        }
    }
    resizeCanvas();
    window.addEventListener('resize', debounce(resizeCanvas, 250));
}

function animateHeroParticles() {
    const canvas = document.getElementById('heroParticleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    // Draw connecting lines
    for (let i = 0; i < heroParticles.length; i++) {
        for (let j = i + 1; j < heroParticles.length; j++) {
            const dx = heroParticles[i].x - heroParticles[j].x;
            const dy = heroParticles[i].y - heroParticles[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < 100) {
                ctx.save();
                ctx.globalAlpha = 0.22 * (1 - distance / 100);
                ctx.beginPath();
                ctx.moveTo(heroParticles[i].x, heroParticles[i].y);
                ctx.lineTo(heroParticles[j].x, heroParticles[j].y);
                ctx.strokeStyle = '#8b5cf6';
                ctx.lineWidth = 1.1;
                ctx.stroke();
                ctx.restore();
            }
        }
    }
    for (let i = 0; i < heroParticles.length; i++) {
        heroParticles[i].update();
        heroParticles[i].draw(ctx);
    }
    requestAnimationFrame(animateHeroParticles);
}

// --- ACETERNITY BACKGROUND RIPPLE EFFECT SYSTEM ---
// Cloned from: npx shadcn@latest add @aceternity/background-ripple-effect-demo
let cellShadowCanvas = null;
function getCellShadowCanvas() {
    if (!cellShadowCanvas) {
        cellShadowCanvas = document.createElement('canvas');
        cellShadowCanvas.width = 56;
        cellShadowCanvas.height = 56;
        const sCtx = cellShadowCanvas.getContext('2d');
        const grad = sCtx.createRadialGradient(28, 28, 2, 28, 28, 56 / 1.2);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 56, 56);
    }
    return cellShadowCanvas;
}

let bgGridRaf = 0;
let bgFooterEl = null;
let bgInFooter = false;
let bgScrollRaf = 0;

function updateBgFooterVisibility() {
    bgScrollRaf = 0;
    if (!bgFooterEl) bgFooterEl = document.querySelector('.footer');
    if (!bgFooterEl || !backgroundCanvas) return;
    const rect = bgFooterEl.getBoundingClientRect();
    const midY = window.innerHeight / 2;
    const nowInFooter = midY >= rect.top && midY <= rect.bottom;
    if (nowInFooter !== bgInFooter) {
        bgInFooter = nowInFooter;
        backgroundCanvas.style.opacity = nowInFooter ? '0' : '1';
        backgroundCanvas.style.visibility = nowInFooter ? 'hidden' : 'visible';
        if (!nowInFooter) requestBackgroundGridDraw();
    }
}

function requestBackgroundGridDraw() {
    if (!backgroundCanvas || !backgroundCtx || bgGridRaf) return;
    bgGridRaf = requestAnimationFrame(animateBackgroundParticles);
}

function triggerBackgroundRipple(x, y) {
    if (!backgroundCanvas || document.documentElement.getAttribute('data-theme') === 'light') return;
    const originCol = x / rippleGrid.cellSize - 0.5;
    const originRow = y / rippleGrid.cellSize - 0.5;
    rippleGrid.ripples.push({
        col: originCol,
        row: originRow,
        startTime: performance.now(),
        maxDist: Math.hypot(rippleGrid.cols, rippleGrid.rows)
    });
    if (rippleGrid.ripples.length > 8) {
        rippleGrid.ripples.shift();
    }
    requestBackgroundGridDraw();
}

function initBackgroundParticles() {
    backgroundCanvas = document.getElementById('particleBackground');
    if (!backgroundCanvas) return;
    
    backgroundCtx = backgroundCanvas.getContext('2d');
    if (!backgroundCtx) return;
    
    function resizeBackgroundCanvas() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        backgroundCanvas.width = window.innerWidth * dpr;
        backgroundCanvas.height = window.innerHeight * dpr;
        backgroundCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        
        rippleGrid.cols = Math.ceil(window.innerWidth / rippleGrid.cellSize) + 1;
        rippleGrid.rows = Math.ceil(window.innerHeight / rippleGrid.cellSize) + 1;
        updateBgFooterVisibility();
        requestBackgroundGridDraw();
    }
    
    resizeBackgroundCanvas();
    window.addEventListener('resize', debounce(resizeBackgroundCanvas, 200));
    window.addEventListener('themeChanged', requestBackgroundGridDraw);
    window.addEventListener('scroll', () => {
        if (!bgScrollRaf) bgScrollRaf = requestAnimationFrame(updateBgFooterVisibility);
    }, { passive: true });
}

function animateBackgroundParticles() {
    if (bgGridRaf) {
        cancelAnimationFrame(bgGridRaf);
        bgGridRaf = 0;
    }
    if (!backgroundCanvas || !backgroundCtx) return;

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight || bgInFooter) return;
    
    const now = performance.now();
    const width = window.innerWidth;
    const height = window.innerHeight;
    backgroundCtx.clearRect(0, 0, width, height);

    // Clean expired ripples: delay = dist * 55ms, duration = 320 + dist * 80ms
    rippleGrid.ripples = rippleGrid.ripples.filter(r => (now - r.startTime) < (r.maxDist * 135 + 400));

    const baseBorder = 'rgba(255, 255, 255, 0.07)';
    const hoverBorder = 'rgba(255, 255, 255, 0.25)';
    const baseFill = 'rgba(255, 255, 255, 0.015)';

    const cx = width / 2;
    const cy = height * 0.2;
    const maxRadius = Math.hypot(width, height) * 0.65;
    const cellSize = rippleGrid.cellSize;
    const cols = rippleGrid.cols;
    const rows = rippleGrid.rows;
    const mouseCol = rippleGrid.mouseCol;
    const mouseRow = rippleGrid.mouseRow;
    const ripples = rippleGrid.ripples;
    const ripplesCount = ripples.length;
    const shadowCanvas = getCellShadowCanvas();

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = c * cellSize;
            const y = r * cellSize;

            // Radial mask attenuation (stronger near top-center, fading softly outward)
            const distFromCenter = Math.hypot(x + cellSize / 2 - cx, y + cellSize / 2 - cy);
            const maskAlpha = Math.max(0.12, Math.min(1, 1 - Math.pow(distFromCenter / maxRadius, 1.4)));

            const isHovered = (c === mouseCol && r === mouseRow);

            // Calculate ripple wave intensity
            let rippleIntensity = 0;
            if (ripplesCount > 0) {
                for (let i = 0; i < ripplesCount; i++) {
                    const rip = ripples[i];
                    const dist = Math.hypot(c - rip.col, r - rip.row);
                    const delay = dist * 55;
                    const duration = 320 + dist * 80;
                    const elapsed = now - rip.startTime;

                    if (elapsed >= delay && elapsed <= delay + duration) {
                        const progress = (elapsed - delay) / duration;
                        const s = Math.sin(progress * Math.PI);
                        const wave = s * s;
                        if (wave > rippleIntensity) {
                            rippleIntensity = wave;
                        }
                    }
                }
            }

            // Composite opacity
            const baseAlpha = 0.35 * maskAlpha;
            let cellAlpha = baseAlpha;
            if (rippleIntensity > 0) {
                cellAlpha = baseAlpha + (0.85 - baseAlpha) * rippleIntensity * maskAlpha;
            }
            if (isHovered) {
                cellAlpha = Math.max(cellAlpha, 0.85);
            }

            backgroundCtx.globalAlpha = cellAlpha;

            // Cell Fill
            if (rippleIntensity > 0) {
                backgroundCtx.fillStyle = `rgba(14, 165, 233, ${(0.18 * rippleIntensity).toFixed(3)})`;
                backgroundCtx.fillRect(x, y, cellSize, cellSize);
            } else if (isHovered) {
                backgroundCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
                backgroundCtx.fillRect(x, y, cellSize, cellSize);
            } else {
                backgroundCtx.fillStyle = baseFill;
                backgroundCtx.fillRect(x, y, cellSize, cellSize);
            }

            // Cell Border
            backgroundCtx.lineWidth = 0.5;
            if (isHovered) {
                backgroundCtx.strokeStyle = hoverBorder;
            } else if (rippleIntensity > 0) {
                const borderAlpha = (0.07 + 0.58 * rippleIntensity).toFixed(3);
                const rCol = Math.round(255 - 241 * rippleIntensity);
                const gCol = Math.round(255 - 90 * rippleIntensity);
                const bCol = Math.round(255 - 22 * rippleIntensity);
                backgroundCtx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${borderAlpha})`;
            } else {
                backgroundCtx.strokeStyle = baseBorder;
            }
            backgroundCtx.strokeRect(x + 0.25, y + 0.25, cellSize - 0.5, cellSize - 0.5);

            // Inset dark shadow for 3D depth (matching Aceternity dark:shadow-inset)
            if (shadowCanvas) {
                backgroundCtx.drawImage(shadowCanvas, x, y);
            }
        }
    }
    backgroundCtx.globalAlpha = 1;
    // Only keep animating while active ripples are expanding
    if (rippleGrid.ripples.length > 0 && !document.hidden) {
        bgGridRaf = requestAnimationFrame(animateBackgroundParticles);
    }
}

// Global Mouse & Touch tracking for background ripple interaction
if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', function(e) {
        mousePos.x = e.clientX;
        mousePos.y = e.clientY;
        const nextCol = Math.floor(e.clientX / rippleGrid.cellSize);
        const nextRow = Math.floor(e.clientY / rippleGrid.cellSize);
        if (nextCol !== rippleGrid.mouseCol || nextRow !== rippleGrid.mouseRow) {
            rippleGrid.mouseCol = nextCol;
            rippleGrid.mouseRow = nextRow;
            requestBackgroundGridDraw();
        }
    }, { passive: true });

    window.addEventListener('mouseleave', function() {
        mousePos.x = null;
        mousePos.y = null;
        if (rippleGrid.mouseCol !== -1 || rippleGrid.mouseRow !== -1) {
            rippleGrid.mouseCol = -1;
            rippleGrid.mouseRow = -1;
            requestBackgroundGridDraw();
        }
    });

    let lastTouchRippleTime = 0;

    function isMemoryAlbumTarget(target, clientX, clientY, fromClick = false) {
        if (target.closest('.ma-callout')) return true;
        const stage = target.closest('#memoryAlbumStage');
        if (!stage) return false;
        return typeof stage.isBookHit === 'function' ? stage.isBookHit(clientX, clientY, fromClick) : false;
    }

    function shouldSkipBackgroundRipple(target, clientX, clientY, fromClick = false) {
        if (!(target instanceof Element)) return false;
        if (target.closest('#dossierCardRoot')) return true;
        return isMemoryAlbumTarget(target, clientX, clientY, fromClick);
    }

    window.addEventListener('click', function(e) {
        if (performance.now() - lastTouchRippleTime < 500) return;
        if (shouldSkipBackgroundRipple(e.target, e.clientX, e.clientY, true)) return;
        triggerBackgroundRipple(e.clientX, e.clientY);
    });

    window.addEventListener('touchstart', function(e) {
        lastTouchRippleTime = performance.now();
        const touch = e.touches && e.touches[0];
        if (!touch) return;
        if (shouldSkipBackgroundRipple(e.target, touch.clientX, touch.clientY, false)) return;
        triggerBackgroundRipple(touch.clientX, touch.clientY);
    }, { passive: true });
}


function initNavigation() {
    const hamburger = document.querySelector('.nav-hamburger');
    const mobileMenu = document.querySelector('.mobile-menu');
    const navLinks = document.querySelectorAll('.nav-link');
    
    // Ensure mobile menu starts closed
    if (mobileMenu) {
        mobileMenu.classList.remove('active');
    }
    
    if (hamburger && mobileMenu) {
        hamburger.addEventListener('click', () => {
            isMenuOpen = !isMenuOpen;
            hamburger.classList.toggle('active');
            mobileMenu.classList.toggle('active');
            document.body.classList.toggle('no-scroll');
        });
        
        document.querySelectorAll('.mobile-menu .nav-link').forEach(link => {
            link.addEventListener('click', () => {
                isMenuOpen = false;
                hamburger.classList.remove('active');
                mobileMenu.classList.remove('active');
                document.body.classList.remove('no-scroll');
            });
        });

        // Close mobile menu when clicking outside of drawer and hamburger
        document.addEventListener('click', (e) => {
            if (isMenuOpen && mobileMenu.classList.contains('active')) {
                if (!mobileMenu.contains(e.target) && !hamburger.contains(e.target)) {
                    isMenuOpen = false;
                    hamburger.classList.remove('active');
                    mobileMenu.classList.remove('active');
                    document.body.classList.remove('no-scroll');
                }
            }
        });
    }
    const navbarEl = document.getElementById('navbar');
    const expSection = document.getElementById('experience');
    const sectionGroups = [
        { id: 'home', main: document.getElementById('home'), subsections: [] },
        { id: 'about', main: document.getElementById('about'), subsections: [document.querySelector('.stats-section')] },
        { id: 'experience', main: expSection, subsections: [expSection?.querySelector('.container .achievements-section')] },
        { id: 'education', main: document.getElementById('education'), subsections: [] },
        { id: 'skills', main: document.getElementById('skills'), subsections: [document.getElementById('other-skills'), document.getElementById('language-proficiency')] },
        { id: 'projects', main: document.getElementById('projects'), subsections: [] },
        { id: 'portfolio', main: document.getElementById('portfolio'), subsections: [document.getElementById('about-myself')] },
        { id: 'contact', main: document.getElementById('contact'), subsections: [document.getElementById('quote'), document.querySelector('.footer')] }
    ];

    let navScrollRaf = 0;
    function updateActiveNavOnScroll() {
        navScrollRaf = 0;
        const isDesktop = window.innerWidth > 1024;
        if (isDesktop && Date.now() < __navIndicatorLockUntil) return;

        const navbarHeight = isDesktop && navbarEl ? navbarEl.offsetHeight : 70;
        const thresholdY = isDesktop ? navbarHeight : 100;
        let current = '';

        if (window.pageYOffset <= 50) {
            current = 'home';
        } else if (isDesktop) {
            // Read all rects first before mutating DOM classes
            const rects = sectionGroups.map(group => ({
                id: group.id,
                main: group.main ? group.main.getBoundingClientRect() : null,
                subs: group.subsections.map(s => (s ? s.getBoundingClientRect() : null))
            }));

            for (const g of rects) {
                if (g.main && g.main.top <= thresholdY && g.main.bottom > thresholdY) {
                    current = g.id;
                    break;
                }
            }
            if (!current) {
                for (const g of rects) {
                    if (g.subs.some(r => r && r.top <= thresholdY && r.bottom > thresholdY)) {
                        current = g.id;
                        break;
                    }
                }
            }
            if (!current) {
                let bestAbove = null, bestAboveTop = -Infinity;
                let bestBelow = null, bestBelowTop = Infinity;
                for (const g of rects) {
                    const allRects = g.main ? [g.main, ...g.subs] : g.subs;
                    for (const r of allRects) {
                        if (!r) continue;
                        if (r.top <= thresholdY && r.top > bestAboveTop) {
                            bestAboveTop = r.top;
                            bestAbove = g.id;
                        } else if (r.top > thresholdY && r.top < bestBelowTop) {
                            bestBelowTop = r.top;
                            bestBelow = g.id;
                        }
                    }
                }
                current = bestAbove || bestBelow || 'home';
            }
        } else {
            for (const group of sectionGroups) {
                let matchedMain = false;
                if (group.main) {
                    const r = group.main.getBoundingClientRect();
                    if (r.top <= thresholdY && r.bottom >= thresholdY) {
                        matchedMain = true;
                        current = group.id;
                    }
                }
                if (!matchedMain) {
                    for (const sub of group.subsections) {
                        if (!sub) continue;
                        const r = sub.getBoundingClientRect();
                        if (r.top <= thresholdY && r.bottom >= thresholdY) {
                            current = group.id;
                            break;
                        }
                    }
                }
            }
        }

        if (isDesktop && !current) current = 'home';

        if (current) {
            let changed = false;
            navLinks.forEach(link => {
                const isTarget = link.getAttribute('href') === `#${current}`;
                const wasActive = link.classList.contains('active');
                if (isTarget && !wasActive) {
                    link.classList.add('active');
                    link.classList.remove('morphing');
                    void link.offsetWidth;
                    link.classList.add('morphing');
                    changed = true;
                } else if (!isTarget && wasActive) {
                    link.classList.remove('active', 'morphing');
                    changed = true;
                }
            });
            if (isDesktop && changed) {
                updateNavIndicator();
            }
        }
    }

    window.addEventListener('scroll', () => {
        if (!navScrollRaf) navScrollRaf = requestAnimationFrame(updateActiveNavOnScroll);
    }, { passive: true });
}

// ============================================================================
// KokonutUI Dynamic Text (Morph Mode)
// Cloned from: https://kokonutui.com/docs/texts/dynamic-text
// Component Source: https://kokonutui.com/r/dynamic-text.json
// Author: @dorianbaffier
// ============================================================================
function initKineticTextSwapper() {
    const container = document.getElementById('kineticWordWrapper');
    if (!container) return;

    const words = [
        'Junior Officer',
        'IT Support Specialist',
        'Cybersecurity Enthusiast'
    ];

    // Strip any stray whitespace text nodes between tags
    Array.from(container.childNodes).forEach(node => {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
            node.remove();
        }
    });

    let measureEl = container.querySelector('.dynamic-text-measure');
    let liveEl = container.querySelector('.dynamic-text-live');
    const initialEl = container.querySelector('.dynamic-text-initial');
    if (initialEl) initialEl.style.display = 'none';

    if (!measureEl) {
        measureEl = document.createElement('span');
        measureEl.className = 'dynamic-text-measure';
        measureEl.setAttribute('aria-hidden', 'true');
        container.appendChild(measureEl);
    }
    if (!liveEl) {
        liveEl = document.createElement('span');
        liveEl.className = 'dynamic-text-live';
        liveEl.setAttribute('aria-hidden', 'true');
        container.appendChild(liveEl);
    }

    const STEP = 1 / 120;
    const damping = (k, zeta) => 2 * zeta * Math.sqrt(k);
    const TRAVEL_K = 140;
    const TRAVEL_C = damping(TRAVEL_K, 0.8);
    const LIFT_K = 300;
    const LIFT_C = damping(LIFT_K, 0.9);
    const SQUASH_K = 1400;
    const SQUASH_C = damping(SQUASH_K, 0.6);
    const TILT_K = 140;
    const TILT_C = damping(TILT_K, 0.7);
    const WIDTH_K = 220;
    const WIDTH_C = damping(WIDTH_K, 1);
    const GRAVITY = 32;
    const DROP = 0.7;
    const FALL_FADE = 0.9;
    const LAND_SQUASH = -0.16;
    const ENTER_STAGGER = 0.035;
    const MAX_ENTER_SPREAD = 0.45;
    const FADE_RATE = 7;
    const INTERVAL = 2600;

    const clamp01 = (n) => Math.min(1, Math.max(0, n));
    const isBlank = (c) => c.trim() === '';

    let em = parseFloat(getComputedStyle(container).fontSize) || 28;
    let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let nextId = 0;
    let glyphs = [];
    let order = [];
    let w = 0;
    let vw = 0;
    let tw = 0;
    let started = false;
    let raf = 0;
    let last = 0;
    let wordIndex = 0;
    let isRunning = true;

    function measureTokens(text) {
        measureEl.innerHTML = '';
        const chars = Array.from(text);
        const spans = chars.map((char) => {
            const span = document.createElement('span');
            span.textContent = char;
            measureEl.appendChild(span);
            return span;
        });
        const tokens = [];
        chars.forEach((char, i) => {
            const cell = spans[i];
            if (!cell || isBlank(char)) return;
            tokens.push({ char, x: cell.offsetLeft });
        });
        return { tokens, width: measureEl.offsetWidth };
    }

    function paint(g) {
        if (!g.el) return;
        const sy = 1 + g.sq;
        const sx = 1 - g.sq * 0.6;
        g.el.style.transform = `translate3d(${g.x.toFixed(2)}px, ${g.y.toFixed(2)}px, 0) rotate(${g.r.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
        g.el.style.opacity = g.o.toFixed(3);
    }

    function createGlyph(t) {
        const el = document.createElement('span');
        el.className = 'dynamic-text-glyph';
        el.textContent = t.char;
        liveEl.appendChild(el);

        const g = {
            id: nextId++,
            char: t.char,
            el,
            phase: 'rest',
            leaving: false,
            delay: 0,
            x: t.x,
            vx: 0,
            tx: t.x,
            x0: t.x,
            arc: 0,
            y: 0,
            vy: 0,
            ty: 0,
            r: 0,
            vr: 0,
            tr: 0,
            sq: 0,
            vsq: 0,
            o: 1,
        };
        glyphs.push(g);
        return g;
    }

    function moveGlyph(g, t, instant) {
        g.tx = t.x;
        if (instant) {
            g.x = t.x;
            g.y = 0;
            g.vx = 0;
            g.vy = 0;
            g.phase = g.o < 1 ? 'fade' : 'rest';
            return;
        }
        if (g.phase === 'rest' && Math.abs(t.x - g.x) < 0.5) {
            g.x = t.x;
            return;
        }
        g.x0 = g.x;
        g.delay = 0;
        const distance = t.x - g.x;
        g.arc = -Math.sign(distance) * Math.min(0.22 * em, Math.abs(distance) * 0.14);
        g.phase = 'travel';
    }

    function enterGlyph(g, instant, index) {
        g.o = 0;
        if (instant) {
            g.phase = 'fade';
            return;
        }
        g.y = -DROP * em;
        g.phase = 'drop';
        g.delay = index * ENTER_STAGGER;
    }

    function leaveGlyph(g, instant) {
        g.leaving = true;
        g.delay = 0;
        if (instant) {
            g.phase = 'fade';
            return;
        }
        const side = g.x + em * 0.3 < tw / 2 ? -1 : 1;
        g.tr = side * (5 + ((g.id * 7) % 11));
        g.vx = side * 0.4 * em;
        g.vy = Math.max(g.vy, 0);
        g.phase = 'fall';
    }

    function capStagger(list, entering) {
        const spread = entering * ENTER_STAGGER;
        if (spread <= MAX_ENTER_SPREAD) return;
        for (const g of list) {
            g.delay *= MAX_ENTER_SPREAD / spread;
        }
    }

    function update(tokens, width) {
        if (!started) {
            started = true;
            order = tokens.map((t) => createGlyph(t));
            w = width;
            tw = width;
            container.style.width = `${w.toFixed(2)}px`;
            for (const g of order) paint(g);
            return;
        }

        const instant = reduceMotion;
        const letters = new Map();
        for (const g of order) {
            if (!letters.has(g.char)) letters.set(g.char, []);
            letters.get(g.char).push(g);
        }

        const next = [];
        let entering = 0;
        for (const t of tokens) {
            const list = letters.get(t.char);
            const old = list && list.length > 0 ? list.shift() : null;
            if (old) {
                moveGlyph(old, t, instant);
                next.push(old);
                continue;
            }
            const g = createGlyph(t);
            enterGlyph(g, instant, entering++);
            next.push(g);
        }
        capStagger(next, entering);

        for (const list of letters.values()) {
            for (const g of list) {
                leaveGlyph(g, instant);
            }
        }

        order = next;
        tw = width;
        kick();
    }

    function stepSquash(g, h) {
        if (g.sq === 0 && g.vsq === 0) return;
        g.vsq += (-SQUASH_K * g.sq - SQUASH_C * g.vsq) * h;
        g.sq += g.vsq * h;
        if (Math.abs(g.sq) < 0.001 && Math.abs(g.vsq) < 0.01) {
            g.sq = 0;
            g.vsq = 0;
        }
    }

    function stepTravel(g, h) {
        const span = Math.abs(g.tx - g.x0);
        const p = span < 0.5 ? 1 : clamp01(1 - Math.abs(g.tx - g.x) / span);
        g.ty = g.arc * 4 * p * (1 - p);
        g.vx += (-TRAVEL_K * (g.x - g.tx) - TRAVEL_C * g.vx) * h;
        g.x += g.vx * h;
        g.vy += (-LIFT_K * (g.y - g.ty) - LIFT_C * g.vy) * h;
        g.y += g.vy * h;
        g.o = Math.min(1, g.o + FADE_RATE * h);
    }

    function stepDrop(g, h) {
        g.vy += GRAVITY * em * h;
        g.y += g.vy * h;
        if (g.y >= 0) {
            g.y = 0;
            g.vy = 0;
            g.sq = LAND_SQUASH;
            g.phase = 'rest';
        }
        g.o = clamp01(1 + g.y / (DROP * em));
    }

    function stepFall(g, h) {
        g.vy += GRAVITY * em * h;
        g.y += g.vy * h;
        g.x += g.vx * h;
        g.vr += (-TILT_K * (g.r - g.tr) - TILT_C * g.vr) * h;
        g.r += g.vr * h;
        g.o = Math.min(g.o, clamp01(1 - g.y / (FALL_FADE * em)));
    }

    function stepFade(g, h) {
        g.o = clamp01(g.o + (g.leaving ? -FADE_RATE : FADE_RATE) * h);
    }

    function stepGlyph(g, h) {
        switch (g.phase) {
            case 'travel': stepTravel(g, h); break;
            case 'drop': stepDrop(g, h); break;
            case 'fall': stepFall(g, h); break;
            case 'fade': stepFade(g, h); break;
            default: break;
        }
        stepSquash(g, h);
    }

    function settle(g) {
        if (g.leaving) {
            return g.o > 0.002;
        }
        const arrived =
            Math.abs(g.x - g.tx) < 0.05 &&
            Math.abs(g.vx) < 0.5 &&
            Math.abs(g.y) < 0.05 &&
            Math.abs(g.vy) < 0.5;
        const done =
            (g.phase === 'travel' && arrived) ||
            (g.phase === 'fade' && g.o >= 1);
        if (done) {
            g.x = g.tx;
            g.y = 0;
            g.vx = 0;
            g.vy = 0;
            g.o = 1;
            g.phase = 'rest';
        }
        return g.phase !== 'rest' || g.sq !== 0;
    }

    function stepWidth(dt) {
        if (Math.abs(w - tw) < 0.1 && Math.abs(vw) < 0.1) {
            if (w !== tw) {
                w = tw;
                vw = 0;
                container.style.width = `${w.toFixed(2)}px`;
            }
            return false;
        }
        let t = dt;
        while (t > 1e-6) {
            const h = Math.min(STEP, t);
            vw += (-WIDTH_K * (w - tw) - WIDTH_C * vw) * h;
            w += vw * h;
            t -= h;
        }
        container.style.width = `${w.toFixed(2)}px`;
        return true;
    }

    function stepAll(dt) {
        let moving = false;
        for (const g of glyphs) {
            if (g.delay > 0) {
                g.delay -= dt;
                moving = true;
                continue;
            }
            let t = dt;
            while (t > 1e-6) {
                const h = Math.min(STEP, t);
                stepGlyph(g, h);
                t -= h;
            }
            if (settle(g)) {
                moving = true;
            }
            paint(g);
        }
        return moving;
    }

    function tick(now) {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
        last = now;
        const moving = stepAll(dt);
        const resizing = stepWidth(dt);

        if (glyphs.some((g) => g.leaving && g.o <= 0.002)) {
            glyphs = glyphs.filter((g) => {
                if (g.leaving && g.o <= 0.002) {
                    if (g.el && g.el.parentNode) g.el.remove();
                    return false;
                }
                return true;
            });
        }

        raf = moving || resizing ? requestAnimationFrame(tick) : 0;
    }

    function kick() {
        if (!raf) {
            last = 0;
            raf = requestAnimationFrame(tick);
        }
    }

    function setWord(text) {
        em = parseFloat(getComputedStyle(container).fontSize) || 28;
        const { tokens, width } = measureTokens(text);
        update(tokens, width);
    }

    function nextWord() {
        if (!isRunning || document.hidden) return;
        wordIndex = (wordIndex + 1) % words.length;
        setWord(words[wordIndex]);
    }

    // Initial word set
    setWord(words[0]);

    // Rotation cycle
    setInterval(nextWord, INTERVAL);

    // Visibility and resize handling
    document.addEventListener('visibilitychange', () => {
        isRunning = !document.hidden;
    });

    const observer = new IntersectionObserver((entries) => {
        isRunning = entries.some((e) => e.isIntersecting);
    }, { threshold: 0.1 });
    observer.observe(container);

    window.addEventListener('resize', () => {
        em = parseFloat(getComputedStyle(container).fontSize) || 28;
        const { tokens, width } = measureTokens(words[wordIndex]);
        tw = width;
        tokens.forEach((t, i) => {
            const g = order[i];
            if (g) {
                g.tx = t.x;
                if (g.phase === 'rest') {
                    g.x = t.x;
                    paint(g);
                }
            }
        });
        if (!raf) {
            w = width;
            container.style.width = `${w.toFixed(2)}px`;
        }
    }, { passive: true });
}

// ============================================================================
// Hero WebGL Liquid Gradient Background (https://helio-herosection.framer.website)
// Warm liquid gradient with OKLab color blending and filmic noise
// ============================================================================
function initHeroShaderBg() {
    const container = document.getElementById('heroShaderBg') || document.getElementById('heroPrismGradient');
    const canvas = document.getElementById('heroShaderCanvas') || document.getElementById('heroPrismCanvas');
    if (!container || !canvas || container.dataset.shaderInitialized) return;
    container.dataset.shaderInitialized = 'true';

    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: 'default' });
    if (!gl) return;

    const createShader = (type, source) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    };

    const vertShader = createShader(gl.VERTEX_SHADER, `#version 300 es
        in vec2 position;
        out vec2 v_uv;
        void main() {
            v_uv = position * 0.5 + 0.5;
            gl_Position = vec4(position, 0.0, 1.0);
        }
    `);

    const fragShader = createShader(gl.FRAGMENT_SHADER, `#version 300 es
        precision highp float;

        in vec2 v_uv;
        out vec4 fragColor;

        uniform vec2 u_resolution;
        uniform float u_time;
        uniform float u_pixelRatio;
        uniform vec4 u_colors[6];
        uniform int u_colors_length;
        uniform float u_contrast;
        uniform float u_dither;
        uniform float u_exposure;
        uniform float u_saturation;
        uniform float u_scale;
        uniform float u_seed;
        uniform float u_speed;
        uniform float u_turbAmp;
        uniform float u_turbFreq;
        uniform float u_turbIter;
        uniform float u_waveFreq;

        const float GOLDEN_ANGLE = 2.3999632;
        const float TAU = 6.28318530;

        uvec3 hash3(uvec3 v) {
            v = v * 1664525u + 1013904223u;
            v.x += v.y * v.z;
            v.y += v.z * v.x;
            v.z += v.x * v.y;
            v ^= v >> 16u;
            v.x += v.y * v.z;
            v.y += v.z * v.x;
            v.z += v.x * v.y;
            return v;
        }

        vec3 seedRandom(float seedVal) {
            uvec3 s = uvec3(
                floatBitsToUint(seedVal),
                floatBitsToUint(seedVal * 1.5 + 7.31),
                floatBitsToUint(seedVal * 2.7 + 13.37)
            );
            s = hash3(s);
            return vec3(s) / float(0xFFFFFFFFu);
        }

        vec3 toLinear(vec3 c) {
            return pow(c, vec3(2.2));
        }

        vec3 toSrgb(vec3 c) {
            return pow(clamp(c, 0.0, 1.0), vec3(0.4545));
        }

        vec3 linearToOklab(vec3 c) {
            float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
            float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
            float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
            l = pow(max(l, 0.0), 1.0/3.0);
            m = pow(max(m, 0.0), 1.0/3.0);
            s = pow(max(s, 0.0), 1.0/3.0);
            return vec3(
                0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
                1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
                0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
            );
        }

        vec3 oklabToLinear(vec3 c) {
            float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
            float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
            float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
            l = l * l * l;
            m = m * m * m;
            s = s * s * s;
            return vec3(
                +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
            );
        }

        vec3 oklabToLch(vec3 lab) {
            return vec3(lab.x, length(lab.yz), atan(lab.z, lab.y));
        }

        vec3 lchToOklab(vec3 lch) {
            return vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z));
        }

        vec3 mixLch(vec3 lab0, vec3 lab1, float t) {
            vec3 lch0 = oklabToLch(lab0);
            vec3 lch1 = oklabToLch(lab1);
            if (lch0.y < 0.05) lch0.z = lch1.z;
            if (lch1.y < 0.05) lch1.z = lch0.z;
            float dh = lch1.z - lch0.z;
            if (dh > 3.14159265) dh -= 6.28318530;
            if (dh < -3.14159265) dh += 6.28318530;
            return lchToOklab(vec3(mix(lch0.x, lch1.x, t), mix(lch0.y, lch1.y, t), lch0.z + dh * t));
        }

        vec3 getColor(int idx) {
            if (u_colors_length < 1) return vec3(0.0);
            int safeIdx = clamp(idx, 0, u_colors_length - 1);
            return u_colors[safeIdx].rgb;
        }

        vec3 paletteN(float t, int count) {
            if (count < 1) return vec3(0.0);
            if (count < 2) return toLinear(getColor(0));
            float segmentSize = 1.0 / float(count - 1);
            t = clamp(t, 0.0, 1.0);
            int idx = min(int(floor(t / segmentSize)), count - 2);
            float localT = clamp((t - float(idx) * segmentSize) / segmentSize, 0.0, 1.0);
            vec3 lab0 = linearToOklab(toLinear(getColor(idx)));
            vec3 lab1 = linearToOklab(toLinear(getColor(idx + 1)));
            return oklabToLinear(mixLch(lab0, lab1, localT));
        }

        float quickNoise(vec2 I) {
            return fract(sin(dot(I, vec2(12.9898, 78.233))) * 43758.5453);
        }

        vec3 softGamutMap(vec3 linearRgb) {
            float maxC = max(linearRgb.r, max(linearRgb.g, linearRgb.b));
            float minC = min(linearRgb.r, min(linearRgb.g, linearRgb.b));
            if (minC >= 0.0 && maxC <= 1.0) return linearRgb;
            vec3 lab = linearToOklab(max(linearRgb, 0.0));
            float L = clamp(lab.x, 0.0, 1.0);
            float C = length(lab.yz);
            float h = atan(lab.z, lab.y);
            float maxChroma = 0.4 * (1.0 - pow(abs(2.0 * L - 1.0), 2.0));
            if (C > maxChroma * 0.7) {
                float knee = maxChroma * 0.7;
                C = knee + (maxChroma - knee) * tanh((C - knee) / (maxChroma - knee + 0.001));
            }
            return clamp(oklabToLinear(vec3(L, C * cos(h), C * sin(h))), 0.0, 1.0);
        }

        vec3 applyContrastSaturation(vec3 linearRgb, float contrast, float saturation) {
            vec3 lab = linearToOklab(linearRgb);
            float C = length(lab.yz);
            float h = atan(lab.z, lab.y);
            lab.x = clamp((lab.x - 0.5) * contrast + 0.5, 0.0, 1.0);
            C *= saturation;
            lab.y = C * cos(h);
            lab.z = C * sin(h);
            return oklabToLinear(lab);
        }

        void main() {
            vec2 fragCoord = v_uv * u_resolution;
            vec2 r = u_resolution;
            vec2 p = (fragCoord * 2.0 - r) / r.y;
            
            int colorCount = u_colors_length;
            if (colorCount < 1) {
                fragColor = vec4(0.0, 0.0, 0.0, 1.0);
                return;
            }

            float t = u_time * 0.3;
            vec3 seedOffset = seedRandom(u_seed);
            vec3 seedOffset2 = seedRandom(u_seed + 100.0);
            float seedAngle = u_seed * GOLDEN_ANGLE;
            vec2 seedPhase = (seedOffset2.xy - 0.5) * TAU;
            
            float cs = cos(seedAngle);
            float sn = sin(seedAngle);
            p = mat2(cs, -sn, sn, cs) * p;
            
            float dither = quickNoise(floor(fragCoord / u_pixelRatio));
            
            float totalVal = 0.0;
            float totalWeight = 0.0;
            int turbIter = int(u_turbIter);
            float freq = 1.0 / max(u_turbFreq, 0.01);
            
            for (float i = 0.0; i < 4.0; i++) {
                float eph = i / 4.0;
                vec2 q = p * u_scale;
                float sq = eph * eph;
                float a = seedPhase.x;
                float d = seedPhase.y;
                
                for (int j = 2; j < 13; j++) {
                    if (j >= turbIter) break;
                    float fj = float(j);
                    float t1 = t * u_speed;
                    q += u_turbAmp * sin(q.yx / freq * fj + t1 + vec2(a, d) + seedOffset.xy * fj) / fj;
                    a += cos(fj + d * 1.2 + q.x * 2.0 - t1 + seedOffset2.z);
                    d += sin(fj * q.y + a + seedOffset.z + t1 + seedOffset2.y);
                }
                
                float v = 0.5 + 0.5 * sin(length(q.yx + vec2(a, d) * 0.2) * u_waveFreq + i * i + seedOffset.x);
                float weight = smoothstep(0.0, 0.5, eph) * smoothstep(1.0, 0.5, eph);
                totalVal += v * weight;
                totalWeight += weight;
            }
            
            float val = totalVal / totalWeight;
            val = clamp((val - 0.3) / 0.4, 0.0, 1.0);
            val = clamp(val + (dither - 0.5) * u_dither, 0.0, 1.0);
            
            vec3 col = paletteN(val, colorCount);
            col *= u_exposure;
            col = applyContrastSaturation(col, u_contrast, u_saturation);
            col = softGamutMap(col);
            col = toSrgb(col);
            
            fragColor = vec4(col, 1.0);
        }
    `);

    if (!vertShader || !fragShader) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertShader);
    gl.attachShader(program, fragShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        return;
    }
    gl.useProgram(program);

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const u = name => gl.getUniformLocation(program, name);
    const uniforms = {
        res: u('u_resolution'),
        time: u('u_time'),
        pixelRatio: u('u_pixelRatio'),
        colors: u('u_colors'),
        colorsLength: u('u_colors_length'),
        contrast: u('u_contrast'),
        dither: u('u_dither'),
        exposure: u('u_exposure'),
        saturation: u('u_saturation'),
        scale: u('u_scale'),
        seed: u('u_seed'),
        speed: u('u_speed'),
        turbAmp: u('u_turbAmp'),
        turbFreq: u('u_turbFreq'),
        turbIter: u('u_turbIter'),
        waveFreq: u('u_waveFreq')
    };

    // Helio Liquid Gradient Palette & Settings - Matched to website core aesthetics & preloader
    const colors = new Float32Array([
        0/255, 0/255, 0/255, 1,
        6/255, 14/255, 8/255, 1,
        22/255, 48/255, 18/255, 1,
        72/255, 118/255, 42/255, 1,
        200/255, 240/255, 110/255, 1,
        12/255, 32/255, 16/255, 1
    ]);

    gl.uniform1i(uniforms.colorsLength, 6);
    gl.uniform4fv(uniforms.colors, colors);
    gl.uniform1f(uniforms.contrast, 1.15);
    gl.uniform1f(uniforms.dither, 0.06);
    gl.uniform1f(uniforms.exposure, 1.0);
    gl.uniform1f(uniforms.saturation, 1.05);
    gl.uniform1f(uniforms.scale, 0.55);
    gl.uniform1f(uniforms.seed, 412.0);
    gl.uniform1f(uniforms.speed, 0.16);
    gl.uniform1f(uniforms.turbAmp, 0.5);
    gl.uniform1f(uniforms.turbFreq, 0.12);
    gl.uniform1f(uniforms.turbIter, 7.0);
    gl.uniform1f(uniforms.waveFreq, 2.4);

    let animId = null;
    let isVisible = true;
    const startTime = performance.now();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resize() {
        if (!canvas || !gl || !uniforms.res) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniforms.res, canvas.width, canvas.height);
        gl.uniform1f(uniforms.pixelRatio, dpr);
    }

    function render(now) {
        if (!isVisible) {
            animId = null;
            return;
        }
        const elapsed = (now - startTime) * 0.001;
        gl.uniform1f(uniforms.time, elapsed);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        if (!reduceMotion) {
            animId = requestAnimationFrame(render);
        }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    animId = requestAnimationFrame(render);

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                isVisible = entry.isIntersecting;
                if (isVisible && !animId && !reduceMotion) {
                    animId = requestAnimationFrame(render);
                }
            });
        }, { threshold: 0.05 });
        observer.observe(container);
    }
}

function initTypewriter() {
    initKineticTextSwapper();
}

function initScrollAnimations() {
    const observerOptions = {
        threshold: 0.3,
        rootMargin: '0px 0px -50px 0px'
    };
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in');
                if (entry.target.id === 'skills' && !skillsAnimated) {
                    animateSkills();
                    skillsAnimated = true;
                }
                if (entry.target.id === 'language-proficiency') {
                    animateLanguageProficiency();
                }
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    document.querySelectorAll('section').forEach(section => {
        if (!section.classList.contains('stats-section')) {
            observer.observe(section);
        }
    });
    document.querySelectorAll('.skill-card, .project-card, .achievements-card, .education-card, .timeline-item').forEach((el, index) => {
        el.style.animationDelay = `${index * 0.1}s`;
        observer.observe(el);
    });
}

function animateSkills() {
    const skillCards = document.querySelectorAll('.skill-card');
    skillCards.forEach((card, index) => {
        setTimeout(() => {
            const level = card.dataset.level;
            const progressBar = card.querySelector('.skill-progress');
            const skillLevel = card.querySelector('.skill-level');
            if (progressBar) {
                let percentage;
                // Get the specific skill name to set exact percentages
                const skillName = card.dataset.skill;
                
                switch(skillName) {
                    case 'HTML5': percentage = 97; break;
                    case 'JavaScript': percentage = 85; break;
                    case 'CSS': percentage = 88; break;
                    case 'C++': percentage = 73; break;
                    case 'Python': percentage =67; break;
                    case 'Java': percentage = 45; break;
                    default: 
                        // Fallback to level-based percentages if skill not found
                        switch(level) {
                            case 'basic': percentage = 35; break;
                            case 'intermediate': percentage = 70; break;
                            case 'advanced': percentage = 95; break;
                            default: percentage = 50;
                        }
                        break;
                }
                progressBar.style.width = `${percentage}%`;
            }
            if (skillLevel) {
                skillLevel.classList.add('animate');
            }
        }, index * 300);
    });
}

// Language Proficiency Animation (simplified - no water effects)
function animateLanguageProficiency() {
    const languageCircles = document.querySelectorAll('.language-circle');
    languageCircles.forEach((circle, index) => {
        setTimeout(() => {
            // Add animate class to trigger any remaining CSS animations
            circle.classList.add('animate');
        }, index * 500); // Stagger animations by 500ms
    });
}

// Unified smooth scroll controller for wheel surfing and section navigation
const SmoothScroller = (() => {
    const reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let currentY = 0;
    let targetY = 0;
    let lastWrittenY = 0;
    let easeRate = 9.5;
    let rafId = 0;
    let lastTime = 0;

    const isReduced = () => !!(reducedMotionQuery && reducedMotionQuery.matches);
    const getMaxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampY = (y) => Math.max(0, Math.min(getMaxScroll(), y));

    function isScrollLocked() {
        const body = document.body;
        return !body ||
            body.classList.contains('preloader-active') ||
            body.classList.contains('no-scroll') ||
            body.classList.contains('modal-open') ||
            body.style.overflow === 'hidden' ||
            document.documentElement.style.overflow === 'hidden' ||
            !!document.querySelector('dialog[open], .vwg-modal-backdrop.is-open');
    }

    function hasScrollableParent(target, deltaY) {
        let el = target instanceof Element ? target : null;
        while (el && el !== document.body && el !== document.documentElement) {
            const oy = window.getComputedStyle(el).overflowY;
            if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && el.scrollHeight > el.clientHeight + 1) {
                if ((deltaY < 0 && el.scrollTop > 0) || (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1)) {
                    return true;
                }
            }
            el = el.parentElement;
        }
        return false;
    }

    function stop() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        lastTime = 0;
        currentY = targetY = lastWrittenY = window.scrollY;
    }

    function step(now) {
        const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
        lastTime = now;
        targetY = clampY(targetY);

        const diff = targetY - currentY;
        if (Math.abs(diff) < 0.5) {
            currentY = targetY;
            window.scrollTo(0, targetY);
            lastWrittenY = window.scrollY;
            rafId = 0;
            lastTime = 0;
            return;
        }

        currentY += diff * (1 - Math.exp(-easeRate * dt));
        window.scrollTo(0, currentY);
        lastWrittenY = window.scrollY;
        rafId = requestAnimationFrame(step);
    }

    function to(y, rate = 7.5) {
        const clamped = clampY(y);
        if (isReduced()) {
            stop();
            window.scrollTo(0, clamped);
            return;
        }
        if (!rafId) currentY = window.scrollY;
        targetY = clamped;
        easeRate = rate;
        if (!rafId) {
            lastTime = 0;
            rafId = requestAnimationFrame(step);
        }
    }

    function updateActiveClass() {
        document.documentElement.classList.toggle('smooth-scroll-active', !isReduced());
    }

    window.addEventListener('wheel', (e) => {
        if (isReduced() || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
        if (isScrollLocked() || hasScrollableParent(e.target, e.deltaY)) return;

        let delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 32;
        else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85;

        e.preventDefault();

        if (!rafId) currentY = targetY = window.scrollY;
        targetY = clampY(targetY + delta);
        // Keep high-frequency trackpad gestures crisp while smoothing wheel notches
        easeRate = (e.deltaMode === 0 && Math.abs(delta) < 35) ? 18 : 9.5;

        if (!rafId) {
            lastTime = 0;
            rafId = requestAnimationFrame(step);
        }
    }, { passive: false });

    window.addEventListener('scroll', () => {
        if (!rafId) {
            currentY = targetY = lastWrittenY = window.scrollY;
        } else if (Math.abs(window.scrollY - lastWrittenY) > 3) {
            stop();
        }
    }, { passive: true });

    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', (e) => {
        if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) stop();
    }, { passive: true });

    if (reducedMotionQuery) {
        const onReduceChange = () => {
            updateActiveClass();
            if (isReduced()) stop();
        };
        if (reducedMotionQuery.addEventListener) reducedMotionQuery.addEventListener('change', onReduceChange);
        else if (reducedMotionQuery.addListener) reducedMotionQuery.addListener(onReduceChange);
    }

    updateActiveClass();
    return { to, stop };
})();

function getSectionScrollTop(element) {
    if (!element || element.id === 'home' || element.classList.contains('hero-section')) return 0;
    if (window.innerWidth > 1024) {
        const navbar = document.getElementById('navbar');
        const navbarHeight = navbar ? navbar.offsetHeight : 70;
        const targetEl = element.querySelector('.section-title') || element;
        return Math.max(0, targetEl.getBoundingClientRect().top + window.pageYOffset - navbarHeight);
    }
    return Math.max(0, element.getBoundingClientRect().top + window.pageYOffset);
}

function scrollToSection(sectionId) {
    const element = document.getElementById(sectionId);
    if (element) {
        SmoothScroller.to(getSectionScrollTop(element));
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const cards = document.querySelectorAll('.project-card, .achievements-card, .education-card');
    cards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'scale(1.02) translateY(-5px)';
        });
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'scale(1) translateY(0)';
        });
    });
    
    // Call animateSkills to start the progress bar animations
    animateSkills();
    
    // Progress Bars Animation on Scroll
    const progressFills = document.querySelectorAll('.progress-fill');
    if (progressFills.length > 0) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const progressFill = entry.target;
                    const percentage = progressFill.getAttribute('data-percentage');
                    if (typeof animateProgressBar === 'function' && percentage) {
                        animateProgressBar(progressFill, percentage);
                    }
                }
            });
        }, { threshold: 0.2 });
        
        progressFills.forEach(progressFill => {
            observer.observe(progressFill);
        });
    }
});

(function initHeroParallax() {
    const heroContent = document.querySelector('.hero-content');
    if (!heroContent) return;
    let parallaxRaf = 0;
    let wasCleared = false;

    function updateParallax() {
        parallaxRaf = 0;
        if (shouldReduceMotion()) {
            if (!wasCleared) {
                heroContent.style.transform = '';
                wasCleared = true;
            }
            return;
        }
        const scrolled = window.pageYOffset;
        if (scrolled <= window.innerHeight * 1.4) {
            heroContent.style.transform = `translate3d(0, ${(scrolled * 0.1).toFixed(2)}px, 0)`;
            wasCleared = false;
        } else if (!wasCleared) {
            heroContent.style.transform = '';
            wasCleared = true;
        }
    }

    window.addEventListener('scroll', () => {
        if (!parallaxRaf) parallaxRaf = requestAnimationFrame(updateParallax);
    }, { passive: true });
})();

// Utility: Debounce
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Utility: Should Reduce Motion
function shouldReduceMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || 
           window.innerWidth <= 480;
}

// Scroll to Top Button (https://framer.com/m/ScrollButtons-KeZo.js@OiJ8nQukSA4fEYO91j1W)
function initScrollToTopButton() {
    const scrollToTopBtn = document.getElementById('scrollToTopBtn');
    if (!scrollToTopBtn) return;

    let ticking = false;
    const updateScrollState = () => {
        const scrollY = window.pageYOffset || document.documentElement.scrollTop;
        scrollToTopBtn.classList.toggle('show', scrollY > 300);
    };

    const onScroll = () => {
        if (!ticking) {
            requestAnimationFrame(() => {
                updateScrollState();
                ticking = false;
            });
            ticking = true;
        }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateScrollState();

    // Smooth scroll to top when button is clicked
    scrollToTopBtn.addEventListener('click', () => {
        SmoothScroller.to(0);
    });
}

function initProfileImageTransition() {}

// Framer Scroll Sections (https://scrollsections.framer.ai)
function initPillScrollBar() {
    const container = document.getElementById('pillScrollBar');
    if (!container) return;

    const sections = [
        { id: 'home', name: 'Home' },
        { id: 'about', name: 'About' },
        { id: 'experience', name: 'Experience' },
        { id: 'education', name: 'Education' },
        { id: 'skills', name: 'Skills' },
        { id: 'projects', name: 'Projects' },
        { id: 'portfolio', name: 'Portfolio' },
        { id: 'contact', name: 'Contact' }
    ].map(s => ({ ...s, el: document.getElementById(s.id) })).filter(s => s.el);

    if (!sections.length) return;

    let bars = container.querySelectorAll('.scroll-section-bar');
    if (bars.length !== sections.length) {
        container.innerHTML = sections.map(s =>
            `<div class="scroll-section-bar" data-section="${s.id}" title="${s.name}"><div class="scroll-section-fill"></div></div>`
        ).join('');
        bars = container.querySelectorAll('.scroll-section-bar');
    }

    const fills = container.querySelectorAll('.scroll-section-fill');
    let ticking = false;

    function update() {
        const scrollY = window.pageYOffset || document.documentElement.scrollTop;
        const winHeight = window.innerHeight;
        const docHeight = Math.max(
            document.body.scrollHeight, document.documentElement.scrollHeight,
            document.body.offsetHeight, document.documentElement.offsetHeight
        );
        const isBottom = (scrollY + winHeight >= docHeight - 15);

        // Batch all DOM layout reads before writing styles
        const rects = sections.map(sec => sec.el.getBoundingClientRect());
        let activeIdx = 0;
        const progresses = rects.map((rect, idx) => {
            const top = scrollY + rect.top;
            const height = rect.height;
            const bottom = top + height;

            let progress = 0;
            if (scrollY >= bottom) {
                progress = 1;
            } else if (scrollY >= top) {
                const s = (scrollY - top) / (height || 1);
                const c = s < 0.15 ? s + (0.15 - s) * 0.45 : s;
                progress = Math.max(0, Math.min(1, c));
            }

            if (scrollY >= top) {
                activeIdx = idx;
            }
            return progress;
        });

        if (isBottom) {
            activeIdx = sections.length - 1;
            progresses[activeIdx] = 1;
        }

        progresses.forEach((progress, idx) => {
            if (fills[idx]) {
                fills[idx].style.height = `${progress * 100}%`;
            }
        });

        bars.forEach((bar, idx) => {
            bar.classList.toggle('active', idx === activeIdx);
        });
        ticking = false;
    }

    function onScroll() {
        if (!ticking) {
            requestAnimationFrame(update);
            ticking = true;
        }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();

    bars.forEach((bar, idx) => {
        bar.addEventListener('click', () => {
            const sec = sections[idx];
            if (!sec || !sec.el) return;
            if (sec.id === 'home') {
                SmoothScroller.to(0);
            } else {
                const navbar = document.getElementById('navbar');
                const navHeight = navbar ? navbar.offsetHeight : 70;
                const top = sec.el.getBoundingClientRect().top + window.pageYOffset - navHeight;
                SmoothScroller.to(top);
            }
        });
    });
}

// Mobile menu functionality is handled in initNavigation() function

// Flip Card Animation Logic
(function() {
  const flipCard = document.querySelector('.flip-card');
  if (!flipCard) return;
  let isFlipped = false;
  let flipInterval;
  let hoverPaused = false;

  function flip() {
    if (!hoverPaused) {
      isFlipped = !isFlipped;
      flipCard.classList.toggle('flipping', isFlipped);
    }
  }

  function startFlipping() {
    flipInterval = setInterval(flip, 15000);
  }

  function stopFlipping() {
    clearInterval(flipInterval);
  }

  // Start flipping automatically
  startFlipping();

  // Pause on hover
  flipCard.addEventListener('mouseenter', function() {
    hoverPaused = true;
    stopFlipping();
  });
  flipCard.addEventListener('mouseleave', function() {
    hoverPaused = false;
    startFlipping();
  });

  // Ensure the card flips back to front after 10s
  setInterval(function() {
    if (!hoverPaused && isFlipped) {
      isFlipped = false;
      flipCard.classList.remove('flipping');
    }
  }, 20000);
})();

// Ensure particles.js is loaded and initialize as soon as possible
function initParticlesNetwork() {
    if (typeof window.particlesJS !== 'function') {
        console.error('particles.js is not loaded!');
        return;
    }
    particlesJS('particles-js', {
        particles: {
            number: { value: 90, density: { enable: true, value_area: 900 } },
            color: { value: '#a78bfa' },
            shape: { type: 'circle' },
            opacity: { value: 0.11, random: false },
            size: { value: 3.5, random: false },
            line_linked: {
                enable: true,
                distance: 100,
                color: '#a78bfa',
                opacity: 0.45,
                width: 2.2
            },
            move: {
                enable: true,
                speed: 0.4,
                direction: 'none',
                random: true,
                straight: false,
                out_mode: 'out',
                bounce: false
            }
        },
        interactivity: {
            detect_on: 'window',
            events: {
                onhover: { enable: true, mode: 'repulse' },
                onclick: { enable: false },
                resize: true
            },
            modes: {
                repulse: { distance: 70, duration: 1.2 }
            }
        },
        retina_detect: true
    });
}

// Skip initializing particles.js while #particles-js is hidden (display: none)
const particlesContainer = document.getElementById('particles-js');
if (particlesContainer && window.getComputedStyle(particlesContainer).display !== 'none') {
    if (typeof window.particlesJS === 'function') {
        initParticlesNetwork();
    } else {
        let tries = 0;
        const tryInit = setInterval(() => {
            if (typeof window.particlesJS === 'function') {
                clearInterval(tryInit);
                initParticlesNetwork();
            } else if (++tries > 20) {
                clearInterval(tryInit);
            }
        }, 200);
    }
}

// Navigation indicator functionality
// Keep a persistent reference for desktop so the capsule never disappears
let __desktopLastActiveLink = null;
let __navIndicatorLockUntil = 0; // desktop-only: lock scroll-driven updates briefly after clicks

function updateNavIndicator(targetLink) {
  try {
    const container = document.querySelector('.floating-pill-nav') || document.querySelector('#navbar .nav-container .nav-links');
    if (!container) return;

    if (window.innerWidth <= 1024) {
      const activeBg = container.querySelector('.floating-pill-active-bg');
      if (activeBg) activeBg.style.opacity = '0';
      return;
    }

    let activeLink = targetLink || container.querySelector('.nav-link.active');

    // If no active link resolved (edge thresholds during scroll), fall back to last known
    if (!activeLink) {
      if (!__desktopLastActiveLink || !document.body.contains(__desktopLastActiveLink)) {
        // Fallback to the first nav link (usually Home) to keep indicator visible
        __desktopLastActiveLink = container.querySelector('.nav-link');
      }
      activeLink = __desktopLastActiveLink;
    }

    // At this point we must have an element to point at
    if (!activeLink) return;

    // Persist last known for future gaps
    __desktopLastActiveLink = activeLink;

    const left = activeLink.offsetLeft;
    const width = activeLink.offsetWidth;
    const top = activeLink.offsetTop;
    const height = activeLink.offsetHeight;

    const activeBg = container.querySelector('.floating-pill-active-bg');
    if (activeBg) {
      activeBg.style.transform = `translateX(${left}px)`;
      activeBg.style.width = `${width}px`;
      if (height > 0) {
        activeBg.style.top = `${top}px`;
        activeBg.style.height = `${height}px`;
      }
      activeBg.style.opacity = '1';
    }

    // Hide hover indicator if active capsule moved to this link
    const hoverBg = container.querySelector('.floating-pill-hover-bg');
    if (hoverBg && hoverBg.dataset.currentLink === activeLink.getAttribute('href')) {
      hoverBg.style.opacity = '0';
    }

    // Backwards compatibility for CSS variable consumers
    container.style.setProperty('--nav-indicator-left', left + 'px');
    container.style.setProperty('--nav-indicator-width', width + 'px');
    container.style.setProperty('--nav-indicator-opacity', '1');
  } catch (e) {
    console.error('Error updating nav indicator:', e);
  }
}

// Framer Floating Pill Hover effect (slides hover capsule on mouseenter)
function initFloatingPillHover() {
  const container = document.querySelector('.floating-pill-nav');
  if (!container) return;
  const hoverBg = container.querySelector('.floating-pill-hover-bg');
  if (!hoverBg) return;
  const links = container.querySelectorAll('.nav-link');

  links.forEach(link => {
    link.addEventListener('mouseenter', () => {
      if (window.innerWidth <= 1024) return;
      if (link.classList.contains('active')) {
        hoverBg.style.opacity = '0';
        return;
      }
      const left = link.offsetLeft;
      const width = link.offsetWidth;
      const top = link.offsetTop;
      const height = link.offsetHeight;

      hoverBg.style.transform = `translateX(${left}px)`;
      hoverBg.style.width = `${width}px`;
      if (height > 0) {
        hoverBg.style.top = `${top}px`;
        hoverBg.style.height = `${height}px`;
      }
      hoverBg.dataset.currentLink = link.getAttribute('href');
      hoverBg.style.opacity = '1';
    });

    link.addEventListener('click', () => {
      hoverBg.style.opacity = '0';
    });
  });

  container.addEventListener('mouseleave', () => {
    hoverBg.style.opacity = '0';
  });
}

// Framer Text Video Mask component initialization
function initTextVideoMask() {
  const video = document.querySelector('.hero-title-mask-video');
  const fallback = document.querySelector('.hero-title-mask-fallback');
  if (!video) return;

  const onReady = () => {
    video.classList.add('is-playing');
    if (fallback) {
      fallback.style.opacity = '0';
    }
  };

  if (video.readyState >= 2) {
    onReady();
  } else {
    video.addEventListener('playing', onReady, { once: true });
    video.addEventListener('loadeddata', onReady, { once: true });
    video.addEventListener('canplay', onReady, { once: true });
  }

  // Ensure autoplay is attempted
  const playPromise = video.play();
  if (playPromise !== undefined) {
    playPromise.catch(() => {
      // Autoplay blocked by browser policy; fallback gradient text remains visible
    });
  }
}

// Initialize footer floating shapes remains

// ============================================================================
// KokonutUI Shape Hero: Interactive 2D Capsule Physics Background for Footer
// Cloned from: https://kokonutui.com/docs/backgrounds/shape-hero
// Component Source: https://kokonutui.com/r/shape-hero.json
// Author: @dorianbaffier
// ============================================================================
function initKokonutShapeHeroFooter() {
  const footer = document.querySelector('.footer');
  const layer = document.querySelector('.footer-shapes-layer');
  if (!footer || !layer) return;

  const STEP = 1 / 120;
  const GRAVITY = 2600;
  const ITERATIONS = 16;
  const FRICTION = 0.5;
  const RESTITUTION = 0.22;
  const BOUNCE_THRESHOLD = 140;
  const SLOP = 0.4;
  const CORRECTION = 0.3;
  const MAX_SPEED = 3200;
  const MAX_SPIN = 18;
  const SLEEP_SPEED = 9;
  const SLEEP_STEPS = 40;
  const REST_SPEED = 30;
  const DRAG_REACH = 0.28;

  const elements = Array.from(layer.querySelectorAll('[data-shape]'));
  if (elements.length === 0) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fill = window.innerWidth <= 768 ? 0.70 : 0.50;

  const world = {
    bodies: [],
    width: layer.clientWidth,
    height: layer.clientHeight,
    drag: null,
    still: 0,
  };

  let raf = 0;
  let last = 0;
  let carry = 0;
  let started = false;
  let visible = false;

  function ends(body) {
    if (body.half === 0) {
      return [[body.x, body.y]];
    }
    const c = Math.cos(body.a) * body.half;
    const s = Math.sin(body.a) * body.half;
    return [
      [body.x - c, body.y - s],
      [body.x + c, body.y + s],
    ];
  }

  function closest(p, seg) {
    const [a, b = a] = seg;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = dx * dx + dy * dy;
    const t = length === 0
      ? 0
      : Math.min(Math.max(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length, 0), 1);
    return [a[0] + dx * t, a[1] + dy * t];
  }

  function contact(a, b, nx, ny, px, py, depth) {
    return {
      a,
      b,
      nx,
      ny,
      rax: px - a.x,
      ray: py - a.y,
      rbx: b ? px - b.x : 0,
      rby: b ? py - b.y : 0,
      depth,
      correct: true,
      target: 0,
      kn: 0,
      kt: 0,
      jn: 0,
      jt: 0,
    };
  }

  function collidePair(a, b, out) {
    const reach = a.r + b.r;
    const spineA = ends(a);
    const spineB = ends(b);
    const found = [];
    const test = (p, q, fromB) => {
      const dx = fromB ? q[0] - p[0] : p[0] - q[0];
      const dy = fromB ? q[1] - p[1] : p[1] - q[1];
      const distance = Math.hypot(dx, dy);
      if (distance >= reach + 0.5) return;
      const nx = distance > 1e-6 ? dx / distance : 0;
      const ny = distance > 1e-6 ? dy / distance : -1;
      const [ax, ay] = fromB ? q : p;
      const px = ax - nx * (a.r - (reach - distance) / 2);
      const py = ay - ny * (a.r - (reach - distance) / 2);
      found.push(contact(a, b, nx, ny, px, py, reach - distance));
    };
    for (const p of spineA) {
      test(p, closest(p, spineB), false);
    }
    for (const p of spineB) {
      test(p, closest(p, spineA), true);
    }
    if (found.length === 0) {
      const p = closest([b.x, b.y], spineA);
      test(p, closest(p, spineB), false);
    }
    let deepest = null;
    for (const c of found) {
      c.correct = false;
      if (!deepest || c.depth > deepest.depth) {
        deepest = c;
      }
      out.push(c);
    }
    if (deepest) {
      deepest.correct = true;
    }
  }

  function collideWalls(body, width, height, out) {
    const bottomPad = 12;
    const sidePad = 10;
    let deepest = null;
    const add = (c) => {
      c.correct = false;
      if (!deepest || c.depth > deepest.depth) {
        deepest = c;
      }
      out.push(c);
    };
    for (const [x, y] of ends(body)) {
      if (y + body.r - (height - bottomPad) > -0.5) {
        add(contact(body, null, 0, -1, x, height - bottomPad, y + body.r - (height - bottomPad)));
      }
      if (body.r + sidePad - x > -0.5) {
        add(contact(body, null, 1, 0, sidePad, y, body.r + sidePad - x));
      }
      if (x + body.r - (width - sidePad) > -0.5) {
        add(contact(body, null, -1, 0, width - sidePad, y, x + body.r - (width - sidePad)));
      }
    }
    if (deepest) {
      deepest.correct = true;
    }
  }

  function relativeVelocity(c) {
    const { a, b } = c;
    let vx = a.vx - a.w * c.ray;
    let vy = a.vy + a.w * c.rax;
    if (b) {
      vx -= b.vx - b.w * c.rby;
      vy -= b.vy + b.w * c.rbx;
    }
    return [vx, vy];
  }

  function applyImpulse(c, jx, jy) {
    const { a, b } = c;
    a.vx += jx * a.invMass;
    a.vy += jy * a.invMass;
    a.w += a.invInertia * (c.rax * jy - c.ray * jx);
    if (b) {
      b.vx -= jx * b.invMass;
      b.vy -= jy * b.invMass;
      b.w -= b.invInertia * (c.rbx * jy - c.rby * jx);
    }
  }

  function effectiveMass(c, nx, ny) {
    const { a, b } = c;
    const ra = c.rax * ny - c.ray * nx;
    let k = a.invMass + a.invInertia * ra * ra;
    if (b) {
      const rb = c.rbx * ny - c.rby * nx;
      k += b.invMass + b.invInertia * rb * rb;
    }
    return k;
  }

  function prepare(c) {
    c.kn = effectiveMass(c, c.nx, c.ny);
    c.kt = effectiveMass(c, -c.ny, c.nx);
    const [vx, vy] = relativeVelocity(c);
    const vn = vx * c.nx + vy * c.ny;
    if (c.depth < 0) {
      c.target = c.depth / STEP;
    } else {
      c.target = vn < -BOUNCE_THRESHOLD ? -RESTITUTION * vn : 0;
    }
  }

  function solve(c) {
    let [vx, vy] = relativeVelocity(c);
    const vn = vx * c.nx + vy * c.ny;
    const jn = Math.max(c.jn + (c.target - vn) / c.kn, 0);
    const dn = jn - c.jn;
    c.jn = jn;
    applyImpulse(c, c.nx * dn, c.ny * dn);

    [vx, vy] = relativeVelocity(c);
    const tx = -c.ny;
    const ty = c.nx;
    const limit = FRICTION * c.jn;
    const jt = Math.min(
      Math.max(c.jt - (vx * tx + vy * ty) / c.kt, -limit),
      limit
    );
    const dt = jt - c.jt;
    c.jt = jt;
    applyImpulse(c, tx * dt, ty * dt);
  }

  function correct(c) {
    if (!c.correct || c.depth <= SLOP) return;
    const { a, b } = c;
    const total = a.invMass + (b ? b.invMass : 0);
    const push = ((c.depth - SLOP) * CORRECTION) / total;
    a.x += c.nx * push * a.invMass;
    a.y += c.ny * push * a.invMass;
    if (b) {
      b.x -= c.nx * push * b.invMass;
      b.y -= c.ny * push * b.invMass;
    }
  }

  function applyDrag(drag) {
    const { body } = drag;
    const cos = Math.cos(body.a);
    const sin = Math.sin(body.a);
    const rx = drag.lx * cos - drag.ly * sin;
    const ry = drag.lx * sin + drag.ly * cos;
    const handle = contact(body, null, 0, 0, body.x + rx, body.y + ry, 0);
    const [vx] = relativeVelocity(handle);
    const wantX = ((drag.tx - body.x - rx) / STEP) * DRAG_REACH;
    const wantY = ((drag.ty - body.y - ry) / STEP) * DRAG_REACH;
    applyImpulse(handle, (wantX - vx) / effectiveMass(handle, 1, 0), 0);
    const [, vy] = relativeVelocity(handle);
    applyImpulse(handle, 0, (wantY - vy) / effectiveMass(handle, 0, 1));
    body.w *= 0.96;
  }

  function clampSpeed(body) {
    const speed = Math.hypot(body.vx, body.vy);
    if (speed > MAX_SPEED) {
      body.vx *= MAX_SPEED / speed;
      body.vy *= MAX_SPEED / speed;
    }
    body.w = Math.min(Math.max(body.w, -MAX_SPIN), MAX_SPIN);
  }

  function step(w) {
    const { bodies, width, height, drag } = w;
    for (const body of bodies) {
      body.vy += GRAVITY * STEP;
      body.vx *= 0.999;
      body.w *= 0.995;
    }
    if (drag) {
      applyDrag(drag);
    }
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      collideWalls(bodies[i], width, height, contacts);
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const near = a.half + a.r + b.half + b.r;
        if (Math.abs(a.x - b.x) < near && Math.abs(a.y - b.y) < near) {
          collidePair(a, b, contacts);
        }
      }
    }
    for (const c of contacts) {
      prepare(c);
    }
    for (let k = 0; k < ITERATIONS; k++) {
      for (const c of contacts) {
        solve(c);
      }
    }
    let fastest = 0;
    for (const body of bodies) {
      clampSpeed(body);
      if (
        body !== drag?.body &&
        Math.hypot(body.vx, body.vy) + Math.abs(body.w) * body.r < REST_SPEED
      ) {
        body.vx *= 0.8;
        body.vy *= 0.8;
        body.w *= 0.8;
      }
      body.x += body.vx * STEP;
      body.y += body.vy * STEP;
      body.a += body.w * STEP;
      fastest = Math.max(
        fastest,
        Math.hypot(body.vx, body.vy) + Math.abs(body.w) * (body.half + body.r)
      );
    }
    for (const c of contacts) {
      correct(c);
    }
    w.still = fastest < SLEEP_SPEED && !drag ? w.still + 1 : 0;
    return w.still > SLEEP_STEPS;
  }

  function render(bodies) {
    for (const body of bodies) {
      body.el.style.transform = `translate3d(${(body.x - body.width / 2).toFixed(2)}px, ${(body.y - body.height / 2).toFixed(2)}px, 0) rotate(${body.a.toFixed(4)}rad)`;
    }
  }

  const scatter = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

  function createBodies(els, width, height, fillRatio) {
    const bodies = [];
    let area = 0;
    const PHI = 0.618033988749895;
    for (const [index, el] of els.entries()) {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (area + w * h > width * height * fillRatio) {
        el.style.visibility = 'hidden';
        continue;
      }
      area += w * h;
      const r = Math.min(w, h) / 2;
      const mass = (w * h) / 1000;
      const minX = w / 2 + 24;
      const maxX = Math.max(minX, width - w / 2 - 24);
      const span = Math.max(maxX - minX, 1);
      const ratio = (index * PHI) % 1.0;
      const spawnX = minX + span * ratio;
      bodies.push({
        x: spawnX,
        y: -h - index * 52,
        a: (scatter(index + 7) - 0.5) * 0.8,
        vx: (scatter(index + 3) - 0.5) * 120,
        vy: 0,
        w: (scatter(index + 5) - 0.5) * 1.5,
        half: Math.max(w - h, 0) / 2,
        r,
        invMass: 1 / mass,
        invInertia: 12 / (mass * (w * w + h * h)),
        width: w,
        height: h,
        el,
      });
      el.style.visibility = 'visible';
    }
    return bodies;
  }

  function hitTest(bodies, x, y) {
    for (let i = bodies.length - 1; i >= 0; i--) {
      const body = bodies[i];
      const [qx, qy] = closest([x, y], ends(body));
      if (Math.hypot(x - qx, y - qy) <= body.r) {
        return body;
      }
    }
    return null;
  }

  const loop = (now) => {
    raf = 0;
    carry += Math.min((now - last) / 1000, 0.05);
    last = now;
    let asleep = false;
    while (carry >= STEP) {
      asleep = step(world);
      carry -= STEP;
    }
    render(world.bodies);
    if (!asleep && visible) {
      raf = requestAnimationFrame(loop);
    }
  };

  const wake = () => {
    world.still = 0;
    if (!raf && started && visible) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  let visibilityInterval = null;
  const begin = () => {
    if (started) return;
    world.width = layer.clientWidth;
    world.height = layer.clientHeight;
    if (world.width === 0 || world.height === 0) return;
    started = true;
    if (visibilityInterval) {
      clearInterval(visibilityInterval);
      visibilityInterval = null;
    }
    window.removeEventListener('scroll', checkVisibility);
    world.bodies = createBodies(elements, world.width, world.height, fill);
    if (reduceMotion || document.hidden) {
      let steps = 0;
      while (steps < 2400 && !step(world)) {
        steps++;
      }
      render(world.bodies);
      if (reduceMotion) return;
    }
    render(world.bodies);
    wake();
  };

  function checkVisibility() {
    const rect = footer.getBoundingClientRect();
    if (rect.top < (window.innerHeight || document.documentElement.clientHeight) + 100 && rect.bottom > 0) {
      visible = true;
      begin();
      wake();
    }
  }

  const intersection = new IntersectionObserver(([entry]) => {
    if (entry && entry.isIntersecting) {
      visible = true;
      begin();
      wake();
    } else {
      visible = false;
    }
  }, { threshold: 0.05 });
  intersection.observe(footer);

  window.addEventListener('scroll', checkVisibility, { passive: true });
  visibilityInterval = setInterval(checkVisibility, 250);
  checkVisibility();

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && started) {
      visible = true;
      wake();
    }
  });

  const resizeObserver = new ResizeObserver(() => {
    if (layer.clientWidth > 0 && layer.clientHeight > 0) {
      world.width = layer.clientWidth;
      world.height = layer.clientHeight;
      wake();
    }
  });
  resizeObserver.observe(layer);

  const local = (event) => {
    const rect = layer.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  const onDown = (event) => {
    if (!started || world.drag || event.button !== 0) return;
    const [x, y] = local(event);
    const body = hitTest(world.bodies, x, y);
    if (!body) return;
    event.preventDefault();
    const dx = x - body.x;
    const dy = y - body.y;
    const cos = Math.cos(-body.a);
    const sin = Math.sin(-body.a);
    world.drag = {
      body,
      lx: dx * cos - dy * sin,
      ly: dx * sin + dy * cos,
      tx: x,
      ty: y,
      id: event.pointerId,
    };
    layer.setPointerCapture(event.pointerId);
    layer.setAttribute('data-dragging', '');
    wake();
  };

  const onMove = (event) => {
    if (world.drag && world.drag.id === event.pointerId) {
      [world.drag.tx, world.drag.ty] = local(event);
      wake();
    }
  };

  const onUp = (event) => {
    if (world.drag && world.drag.id === event.pointerId) {
      world.drag = null;
      layer.removeAttribute('data-dragging');
      wake();
    }
  };

  layer.addEventListener('pointerdown', onDown);
  layer.addEventListener('pointermove', onMove);
  layer.addEventListener('pointerup', onUp);
  layer.addEventListener('pointercancel', onUp);
}



// Download icon click handler
document.addEventListener('DOMContentLoaded', function() {
  const downloadIcon = document.querySelector('.contact-section .contact-item:nth-child(4) .contact-icon');
  
  if (downloadIcon) {
    downloadIcon.addEventListener('click', function() {
      const iconElement = this.querySelector('i');
      if (iconElement) {
        this.classList.add('clicked');
        
        // Remove the clicked class after animation completes
        setTimeout(() => {
          this.classList.remove('clicked');
        }, 800);
      }
    });
  }
});

// AnimatedSVGUnderlink: Framer style for Footer "Robin Hossain"
// https://framer.com/m/AnimatedSVGUnderlink-3znx.js@ft7WMbqy3v8eCTzx4jMM
function initFooterAnimatedUnderlink() {
    const link = document.querySelector('.footer .developer-link');
    if (!link || link.dataset.underlinkInit) return;
    link.dataset.underlinkInit = 'true';

    let path = link.querySelector('.underlink-path');
    if (!path) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'underlink-svg');
        svg.setAttribute('viewBox', '0 0 310 40');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('class', 'underlink-path');
        path.setAttribute('fill', 'none');
        svg.appendChild(path);
        link.appendChild(svg);
    }

    const svgVariants = [
        "M5 20.9999C26.7762 16.2245 49.5532 11.5572 71.7979 14.6666C84.9553 16.5057 97.0392 21.8432 109.987 24.3888C116.413 25.6523 123.012 25.5143 129.042 22.6388C135.981 19.3303 142.586 15.1422 150.092 13.3333C156.799 11.7168 161.702 14.6225 167.887 16.8333C181.562 21.7212 194.975 22.6234 209.252 21.3888C224.678 20.0548 239.912 17.991 255.42 18.3055C272.027 18.6422 288.409 18.867 305 17.9999",
        "M5 24.2592C26.233 20.2879 47.7083 16.9968 69.135 13.8421C98.0469 9.5853 128.407 4.02322 158.059 5.14674C172.583 5.69708 187.686 8.66104 201.598 11.9696C207.232 13.3093 215.437 14.9471 220.137 18.3619C224.401 21.4596 220.737 25.6575 217.184 27.6168C208.309 32.5097 197.199 34.281 186.698 34.8486C183.159 35.0399 147.197 36.2657 155.105 26.5837C158.11 22.9053 162.993 20.6229 167.764 18.7924C178.386 14.7164 190.115 12.1115 201.624 10.3984C218.367 7.90626 235.528 7.06127 252.521 7.49276C258.455 7.64343 264.389 7.92791 270.295 8.41825C280.321 9.25056 296 10.8932 305 13.0242",
        "M5 29.5014C9.61174 24.4515 12.9521 17.9873 20.9532 17.5292C23.7742 17.3676 27.0987 17.7897 29.6575 19.0014C33.2644 20.7093 35.6481 24.0004 39.4178 25.5014C48.3911 29.0744 55.7503 25.7731 63.3048 21.0292C67.9902 18.0869 73.7668 16.1366 79.3721 17.8903C85.1682 19.7036 88.2173 26.2464 94.4121 27.2514C102.584 28.5771 107.023 25.5064 113.276 20.6125C119.927 15.4067 128.83 12.3333 137.249 15.0014C141.418 16.3225 143.116 18.7528 146.581 21.0014C149.621 22.9736 152.78 23.6197 156.284 24.2514C165.142 25.8479 172.315 17.5185 179.144 13.5014C184.459 10.3746 191.785 8.74853 195.868 14.5292C199.252 19.3205 205.597 22.9057 211.621 22.5014C215.553 22.2374 220.183 17.8356 222.979 15.5569C225.4 13.5845 227.457 11.1105 230.742 10.5292C232.718 10.1794 234.784 12.9691 236.164 14.0014C238.543 15.7801 240.717 18.4775 243.356 19.8903C249.488 23.1729 255.706 21.2551 261.079 18.0014C266.571 14.6754 270.439 11.5202 277.146 13.6125C280.725 14.7289 283.221 17.209 286.393 19.0014C292.321 22.3517 298.255 22.5014 305 22.5014",
        "M17.0039 32.6826C32.2307 32.8412 47.4552 32.8277 62.676 32.8118C67.3044 32.807 96.546 33.0555 104.728 32.0775C113.615 31.0152 104.516 28.3028 102.022 27.2826C89.9573 22.3465 77.3751 19.0254 65.0451 15.0552C57.8987 12.7542 37.2813 8.49399 44.2314 6.10216C50.9667 3.78422 64.2873 5.81914 70.4249 5.96641C105.866 6.81677 141.306 7.58809 176.75 8.59886C217.874 9.77162 258.906 11.0553 300 14.4892",
        "M4.99805 20.9998C65.6267 17.4649 126.268 13.845 187.208 12.8887C226.483 12.2723 265.751 13.2796 304.998 13.9998",
        "M5 29.8857C52.3147 26.9322 99.4329 21.6611 146.503 17.1765C151.753 16.6763 157.115 15.9505 162.415 15.6551C163.28 15.6069 165.074 15.4123 164.383 16.4275C161.704 20.3627 157.134 23.7551 153.95 27.4983C153.209 28.3702 148.194 33.4751 150.669 34.6605C153.638 36.0819 163.621 32.6063 165.039 32.2029C178.55 28.3608 191.49 23.5968 204.869 19.5404C231.903 11.3436 259.347 5.83254 288.793 5.12258C294.094 4.99476 299.722 4.82265 305 5.45025"
    ];

    let nextIndex = Math.floor(Math.random() * svgVariants.length);
    let currentLength = 310;
    let isHovered = false;

    path.setAttribute('d', svgVariants[nextIndex]);

    function onEnter() {
        isHovered = true;
        const currentVariant = svgVariants[nextIndex];
        nextIndex = (nextIndex + 1) % svgVariants.length;

        path.setAttribute('d', currentVariant);
        const len = path.getTotalLength() || 310;
        currentLength = len;

        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        path.style.transition = 'none';
        path.style.opacity = '1';
        path.style.strokeDasharray = `${len} ${len}`;
        path.style.strokeDashoffset = len;
        path.getBoundingClientRect();

        if (prefersReducedMotion) {
            path.style.strokeDashoffset = '0';
        } else {
            path.style.transition = 'stroke-dashoffset 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
            path.style.strokeDashoffset = '0';
        }
    }

    function onLeave() {
        if (!isHovered) return;
        isHovered = false;

        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReducedMotion) {
            path.style.opacity = '0';
            return;
        }

        path.style.transition = 'stroke-dashoffset 0.45s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.45s ease';
        path.style.strokeDashoffset = -currentLength;
        path.style.opacity = '0';
    }

    link.addEventListener('mouseenter', onEnter);
    link.addEventListener('mouseleave', onLeave);
    link.addEventListener('focus', onEnter);
    link.addEventListener('blur', onLeave);
}
initFooterAnimatedUnderlink();

// Statistics counting animation
function animateCount(element, target, duration = 1600, originalTargetText, delayMs = 0) {
    const startTime = performance.now() + delayMs;
    const hasPlus = originalTargetText.includes('+');
    const targetStr = originalTargetText.replace('+', '');
    const decimalIndex = targetStr.indexOf('.');
    const decimalPlaces = decimalIndex >= 0 ? (targetStr.length - decimalIndex - 1) : 0;

    function updateCount(currentTime) {
        if (currentTime < startTime) {
            requestAnimationFrame(updateCount);
            return;
        }
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Smooth easing without overshoot; clamp to target
        const easeOutCubic = 1 - Math.pow(1 - progress, 3);
        let currentValue = Math.min(target * easeOutCubic, target);

        if (progress < 1) {
            if (decimalPlaces > 0) {
                element.textContent = Number(currentValue).toFixed(decimalPlaces) + (hasPlus ? '+' : '');
            } else {
                element.textContent = Math.floor(currentValue) + (hasPlus ? '+' : '');
            }
            requestAnimationFrame(updateCount);
        } else {
            element.textContent = originalTargetText;
        }
    }

    requestAnimationFrame(updateCount);
}

// Intersection Observer for statistics animation
function initStatsAnimation() {
    const statsSection = document.querySelector('.stats-grid');
    if (!statsSection) return;
    
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const statNumbers = entry.target.querySelectorAll('.stat-card h3');
                
                statNumbers.forEach((numberElement, index) => {
                    const targetValue = numberElement.textContent;
                    if (reduceMotion) return;

                    const numericValue = targetValue.includes('+')
                        ? parseFloat(targetValue.replace('+', ''))
                        : parseInt(targetValue, 10);
                    const countDuration = numericValue <= 20 ? 900 : 1600;

                    numberElement.textContent = targetValue.includes('+') ? '0+' : '0';
                    animateCount(numberElement, numericValue, countDuration, targetValue, index * 80);
                });
                
                // Unobserve after animation to prevent re-triggering
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.2 });
    
    observer.observe(statsSection);
}

// Calculate and display dynamic experience based on job start date (June 01, 2025)
function updateExperienceDisplay() {
    const experienceValue = document.getElementById('experience-value');
    const experienceLabel = document.getElementById('experience-label');
    
    if (!experienceValue || !experienceLabel) {
        return;
    }
    
    // Job start date: June 01, 2025
    const jobStartDate = new Date(2025, 5, 1); // Month is 0-indexed, so 5 = June
    
    // Get current date
    const currentDate = new Date();
    
    // Calculate completed years and remaining months (e.g., 17 months = 1 year 5 months -> 1.5+)
    let totalMonths = (currentDate.getFullYear() - jobStartDate.getFullYear()) * 12;
    totalMonths += currentDate.getMonth() - jobStartDate.getMonth();
    totalMonths = Math.max(0, totalMonths);
    
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;
    const displayDecimal = `${years}.${months}+`;
    
    // Update the DOM
    experienceValue.textContent = displayDecimal;
    experienceLabel.textContent = 'Year Of Experience';
}

// Schedule experience update check for the 1st day of each month
function scheduleExperienceUpdate() {
    function checkAndUpdateExperience() {
        const today = new Date();
        
        // Check if today is the 1st day of the month
        if (today.getDate() === 1) {
            updateExperienceDisplay();
        }
    }
    
    // Run the check immediately on page load
    updateExperienceDisplay();
    
    // Set up daily check at midnight to see if it's the 1st
    setInterval(checkAndUpdateExperience, 24 * 60 * 60 * 1000); // Check once per day
}

// Initialize statistics animation when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Update experience display on page load and schedule future updates
    scheduleExperienceUpdate();
    initStatsAnimation();
    initProgressBars();
    initCircularProgress();
});

// Framer Progress Card Animation (Technical Skills & Language Proficiency)
function initProgressBars() {
    const progressBars = document.querySelectorAll('.progress-fill[data-percentage]');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const progressFill = entry.target;
                const percentage = progressFill.getAttribute('data-percentage');
                
                // Animate progress bar fill and metric marker in synchronization
                animateProgressBar(progressFill, percentage);
                
                // Unobserve after animation to prevent re-triggering
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.2 });
    
    progressBars.forEach(bar => observer.observe(bar));
}

function animateProgressBar(progressFill, targetPercentage) {
    const progressBar = progressFill.closest('.progress-bar');
    const marker = progressBar ? progressBar.querySelector('.progress-marker') : null;
    const pct = parseFloat(targetPercentage) || 0;
    
    requestAnimationFrame(() => {
        progressFill.style.setProperty('--target-width', `${pct}%`);
        progressFill.style.width = `${pct}%`;
        if (marker) {
            marker.style.left = `${pct}%`;
            marker.classList.add('animate');
        }
        progressFill.classList.add('animate');
    });
}

// Circular progress bar animation
function initCircularProgress() {
    const circularProgressBars = document.querySelectorAll('.circular-progress');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const progressBar = entry.target;
                const percentage = progressBar.getAttribute('data-percentage');
                const progressFill = progressBar.querySelector('.progress-fill');
                
                // Animate the circular progress from 0 to target percentage
                animateCircularProgress(progressFill, percentage);
                
                // Unobserve after animation to prevent re-triggering
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    
    circularProgressBars.forEach(bar => observer.observe(bar));
}

function animateCircularProgress(progressFill, targetPercentage) {
    const duration = 2000; // 2 seconds
    const startTime = performance.now();
    const circumference = 283; // 2 * π * radius (45)
    
    function updateProgress(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Smooth easing function
        const easeOutCubic = 1 - Math.pow(1 - progress, 3);
        const currentPercentage = targetPercentage * easeOutCubic;
        
        if (progress < 1) {
            // Update the SVG stroke-dashoffset to show progress
            const offset = circumference - (currentPercentage / 100) * circumference;
            progressFill.style.strokeDashoffset = offset;
            requestAnimationFrame(updateProgress);
        } else {
            // Set final value
            const offset = circumference - (targetPercentage / 100) * circumference;
            progressFill.style.strokeDashoffset = offset;
        }
    }
    
    requestAnimationFrame(updateProgress);
}


    /* ==========================================================================
       DRIFT TIMELINE CONTROLLER - EXACT FRAMER REPLICATION (https://drift-timeline.framer.website/)
       ========================================================================== */
    function initDriftTimeline() {
        const wrap = document.getElementById('driftTimelineWrap');
        const viewport = document.getElementById('driftTimelineViewport');
        const track = document.getElementById('driftTimelineTrack');
        const prevBtn = document.getElementById('driftPrevBtn');
        const nextBtn = document.getElementById('driftNextBtn');
        if (!wrap || !viewport || !track) return;
        if (wrap.dataset.driftInit) return;
        wrap.dataset.driftInit = 'true';

        const slides = Array.from(track.querySelectorAll('.drift-timeline-slide'));
        const count = slides.length;
        if (count === 0) return;

        // Configuration matching Framer Drift Timeline exactly
        const BASE_CARD_WIDTH = 348; // Framer cardWidth: 348
        const GAP = 72;              // Framer gap: 72
        const STAGGER = 65;          // Framer stagger: 65ms
        const MOMENTUM = 0.3;        // Framer momentum: 0.3
        const OVERSHOOT = 0.4;       // Framer overshoot: 0.4
        const DRAG_SPEED = 1.5;      // Framer dragSpeed: 1.5
        const RETURN_DURATION = 1.27;// Framer lt = 1.27s

        // Framer spring lookup table for return phase settle (ct)
        const ct = [
            0, 0, 0.003, 0.006, 0.014, 0.024, 0.04, 0.057, 0.079, 0.107,
            0.141, 0.183, 0.234, 0.295, 0.369, 0.461, 0.577, 0.716, 0.861, 0.974,
            1.038, 1.083, 1.107, 1.115, 1.115, 1.107, 1.095, 1.08, 1.065, 1.049,
            1.038, 1.028, 1.018, 1.012, 1.008, 1.003, 1.002, 1, 1
        ];

        // Spring table interpolator (ut)
        function springEase(t) {
            const clamped = Math.min(Math.max(t, 0), 1) * (ct.length - 1);
            const n = Math.floor(clamped);
            const r = clamped - n;
            const i = ct[n];
            return i + (ct[Math.min(n + 1, ct.length - 1)] - i) * r;
        }

        // Cubic bezier solver for dt = [.39, .03, .16, .99]
        function solveBezier(p1x, p1y, p2x, p2y) {
            return function(t) {
                if (t <= 0) return 0;
                if (t >= 1) return 1;
                let s = t;
                for (let i = 0; i < 8; i++) {
                    const x = 3 * (1 - s) * (1 - s) * s * p1x + 3 * (1 - s) * s * s * p2x + s * s * s;
                    const dx = 3 * (1 - s) * (1 - s) * p1x + 6 * (1 - s) * s * (p2x - p1x) + 3 * s * s * (1 - p2x);
                    if (Math.abs(x - t) < 1e-5 || Math.abs(dx) < 1e-5) break;
                    s -= (x - t) / dx;
                }
                return 3 * (1 - s) * (1 - s) * s * p1y + 3 * (1 - s) * s * s * p2y + s * s * s;
            };
        }

        const glideEase = solveBezier(0.39, 0.03, 0.16, 0.99);

        function ft(e) {
            const t = 1 - Math.exp(-e);
            return n => (1 - Math.exp(-e * n)) / t;
        }

        function mt(e) {
            const t = e - 2, n = 3 - 2 * e;
            return r => ((t * r + n) * r + e) * r;
        }

        // Dynamic State variables
        let cardWidth = BASE_CARD_WIDTH;
        let gap = GAP;
        let stepDist = cardWidth + gap; // V
        let maxBound = Math.max(0, (count - 1) * stepDist); // He

        let currentX = 0; // R.current
        let activeIndex = 0; // z.current
        let refIndex = 0; // Ce.current - departed index for wave stagger
        let animState = 'idle'; // B.current: 'idle', 'drag', 'glide', 'return'
        let isSettled = true; // Se.current
        let lastActiveTime = 0; // xe.current
        let rafId = 0; // be.current

        const history = []; // ye.current: [{ t, x }]
        const renderedPositions = new Array(count).fill(null); // ve.current
        let activeAnimation = null; // we.current
        let preventClick = false; // Te.current

        const dragState = {
            active: false,
            moved: false,
            interrupted: false,
            startX: 0,
            startTrack: 0,
            pointerId: 0,
            scale: 1
        };

        const wheelState = {
            active: false,
            locked: false,
            raw: 0,
            lastT: 0,
            lastAbs: 0,
            peak: 0,
            falling: 0,
            timer: null
        };

        function updateGeometry() {
            const viewportWidth = viewport.clientWidth || window.innerWidth;
            cardWidth = Math.min(BASE_CARD_WIDTH, Math.max(240, viewportWidth - 48));
            gap = viewportWidth <= 768 ? 32 : GAP;
            stepDist = cardWidth + gap;
            maxBound = Math.max(0, (count - 1) * stepDist);

            // Center active slide: padding = calc(50% - cardWidth/2)
            track.style.paddingLeft = `calc(50% - ${cardWidth / 2}px)`;
            track.style.paddingRight = `calc(50% - ${cardWidth / 2}px)`;
            track.style.gap = `${gap}px`;

            slides.forEach(s => {
                s.style.width = `${cardWidth}px`;
                s.style.flex = `0 0 ${cardWidth}px`;
            });
        }

        // Rubberband constraint (Ue)
        function constrainBounds(x) {
            if (x < 0) return x * 0.35;
            if (x > maxBound) return maxBound + (x - maxBound) * 0.35;
            return x;
        }

        // Position history interpolator (Ye)
        function interpolateHistory(sampleTime) {
            if (history.length === 0) return currentX;
            if (sampleTime <= history[0].t) return history[0].x;
            for (let n = history.length - 1; n >= 0; n--) {
                if (history[n].t <= sampleTime) {
                    const r = history[n], i = history[n + 1];
                    if (!i) return r.x;
                    const a = (sampleTime - r.t) / Math.max(1, i.t - r.t);
                    return r.x + (i.x - r.x) * a;
                }
            }
            return history[history.length - 1].x;
        }

        // Velocity calculator (Xe)
        function calculateVelocity() {
            if (history.length < 2) return 0;
            const now = performance.now();
            const last = history[history.length - 1];
            if (now - last.t > 80) return 0;
            const r = Math.max(history[0].t, last.t - 80);
            const dt = last.t - r;
            return dt < 8 ? 0 : (last.x - interpolateHistory(r)) / dt * 1000;
        }

        // W(now): Apply staggered drift translation to all slides
        function updateSlideTransforms(now) {
            const targetX = currentX;
            while (history.length > 0 && now - history[0].t > 1500) {
                history.shift();
            }
            history.push({ t: now, x: targetX });

            let maxDiff = 0;

            for (let n = 0; n < count; n++) {
                // Stagger lag formula: clamp(n - refIndex + 1, 0, 8) * STAGGER
                const s = Math.min(Math.max(n - refIndex + 1, 0), 8) * STAGGER;
                const sampledX = s > 0 ? interpolateHistory(now - s) : targetX;
                const diff = Math.abs(sampledX - targetX);
                if (diff > maxDiff) maxDiff = diff;

                if (renderedPositions[n] !== sampledX) {
                    renderedPositions[n] = sampledX;
                    const slide = slides[n];
                    if (slide) {
                        slide.style.transform = `translate3d(${-sampledX.toFixed(2)}px, 0, 0)`;
                    }
                }
            }
            return maxDiff;
        }

        // RAF Loop (Ze & G)
        function rafTick() {
            rafId = 0;
            const now = performance.now();
            const maxDiff = updateSlideTransforms(now);
            if (animState === 'idle' && maxDiff < 0.02 && now - lastActiveTime > 350) {
                isSettled = true;
                return;
            }
            rafId = requestAnimationFrame(rafTick);
        }

        function wakeRAF() {
            isSettled = false;
            lastActiveTime = performance.now();
            if (!rafId) {
                rafId = requestAnimationFrame(rafTick);
            }
        }

        function setTrackPosition(x) {
            currentX = x;
            const now = performance.now();
            lastActiveTime = now;
            updateSlideTransforms(now);
            wakeRAF();
        }

        function stopAnimation() {
            if (activeAnimation) {
                activeAnimation.stop();
                activeAnimation = null;
            }
        }

        function setActiveSlide(newIdx) {
            activeIndex = Math.min(Math.max(newIdx, 0), count - 1);
            slides.forEach((s, i) => {
                const isActive = (i === activeIndex);
                s.classList.toggle('active', isActive);
                s.setAttribute('aria-current', isActive ? 'true' : 'false');
            });

            if (prevBtn) prevBtn.disabled = (activeIndex <= 0);
            if (nextBtn) nextBtn.disabled = (activeIndex >= count - 1);

            const navCount = document.getElementById('driftNavCount');
            if (navCount) {
                navCount.textContent = `0${activeIndex + 1} / 0${count}`;
            }
        }

        function animateValue(from, to, options) {
            const startTime = performance.now();
            const durationMs = (options.duration || 1) * 1000;
            const ease = options.ease || (t => t);
            let stopped = false;
            let localRaf = 0;

            function step(now) {
                if (stopped) return;
                const elapsed = now - startTime;
                const progress = Math.min(Math.max(elapsed / durationMs, 0), 1);
                const eased = ease(progress);
                const val = from + (to - from) * eased;
                if (options.onUpdate) options.onUpdate(val);

                if (progress >= 1) {
                    if (options.onComplete) options.onComplete();
                } else {
                    localRaf = requestAnimationFrame(step);
                }
            }

            localRaf = requestAnimationFrame(step);
            return {
                stop() {
                    stopped = true;
                    cancelAnimationFrame(localRaf);
                }
            };
        }

        // J(velocity, targetIndex): Two-phase Framer spring glide and return settle
        function jumpTo(velocity, target) {
            if (count === 0) return;
            stopAnimation();

            const n = currentX;
            const r = Math.max(0.05, MOMENTUM);
            const i = OVERSHOOT * stepDist;
            const isTargetSpecified = (target !== undefined);

            let o, s;
            if (isTargetSpecified) {
                o = Math.min(Math.max(target, 0), count - 1);
                s = Math.sign(o * stepDist - n) || 1;
            } else {
                const projected = n + velocity * r;
                o = Math.min(Math.max(Math.round(projected / stepDist), 0), count - 1);
                s = Math.abs(velocity) > 40 ? Math.sign(velocity) : (Math.sign(o * stepDist - n) || 1);
            }

            const c = o * stepDist;
            const l = Math.abs(velocity);
            const u = l * r;
            const d = (c - n) * s;
            let f;

            if (!isTargetSpecified && l < 80) {
                f = n;
            } else if (d > 0.5) {
                const e = d + (isTargetSpecified ? stepDist : u);
                f = c + s * Math.min(Math.max(i * Math.min(1, e / stepDist), Math.min(0.08 * stepDist, i)), i);
            } else {
                const e = Math.max(0, i - Math.abs(c - n));
                f = n + s * Math.min(u, e);
            }

            wakeRAF();

            const onCompleteAll = () => {
                activeAnimation = null;
                animState = 'idle';
                setActiveSlide(o);
                wakeRAF();
            };

            const returnPhase = () => {
                animState = 'return';
                setActiveSlide(o);
                const current = currentX;
                if (Math.abs(current - c) < 0.5) {
                    setTrackPosition(c);
                    onCompleteAll();
                    return;
                }
                activeAnimation = animateValue(current, c, {
                    duration: RETURN_DURATION,
                    ease: springEase,
                    onUpdate: setTrackPosition,
                    onComplete: onCompleteAll
                });
            };

            const dist = Math.abs(f - n);
            if (dist < 0.5) {
                returnPhase();
                return;
            }

            animState = 'glide';
            let duration, easeFunc;
            if (isTargetSpecified) {
                duration = Math.min(Math.max(0.85 + 0.25 * dist / stepDist, 1.1), 1.6);
                easeFunc = glideEase;
            } else if (l * 1.2 / dist <= 3) {
                duration = 1.2;
                easeFunc = mt(l * 1.2 / dist);
            } else if (u > dist * 1.02) {
                duration = Math.min(Math.max(-r * Math.log(1 - dist / u), 0.3), 1.8);
                easeFunc = ft(duration / r);
            } else {
                duration = Math.min(Math.max(3 * dist / l, 0.3), 1.2);
                easeFunc = mt(3);
            }

            activeAnimation = animateValue(n, f, {
                duration: duration,
                ease: easeFunc,
                onUpdate: setTrackPosition,
                onComplete: returnPhase
            });
        }

        function resetTo(index) {
            stopAnimation();
            animState = 'idle';
            if (wheelState.timer) clearTimeout(wheelState.timer);
            wheelState.active = false;
            wheelState.locked = false;
            dragState.active = false;
            history.length = 0;
            renderedPositions.fill(null);
            refIndex = index;
            currentX = index * stepDist;
            setActiveSlide(index);
            updateSlideTransforms(performance.now());
        }

        // Pointer event listeners (drag and swipe)
        viewport.addEventListener('pointerdown', (e) => {
            const isMouse = (e.pointerType === 'mouse');
            if (isMouse && e.button !== 0) return;
            const wasRunning = (animState !== 'idle');
            stopAnimation();
            animState = 'idle';

            dragState.active = true;
            dragState.moved = false;
            dragState.interrupted = wasRunning;
            dragState.startX = e.clientX;
            dragState.startTrack = currentX;
            dragState.pointerId = e.pointerId;
            dragState.scale = isMouse ? Math.max(0.2, DRAG_SPEED) : 1;

            if (isMouse) {
                e.preventDefault();
                viewport.focus({ preventScroll: true });
            }
        });

        window.addEventListener('pointermove', (e) => {
            if (!dragState.active) return;
            const dx = e.clientX - dragState.startX;
            if (!dragState.moved) {
                if (Math.abs(dx) < 4) return;
                dragState.moved = true;
                try { viewport.setPointerCapture(dragState.pointerId); } catch (err) {}
                refIndex = activeIndex;
                animState = 'drag';
                wakeRAF();
                viewport.classList.add('is-dragging');
            }
            setTrackPosition(constrainBounds(dragState.startTrack - dx * dragState.scale));
            e.preventDefault();
        });

        const onPointerUp = (e) => {
            if (!dragState.active) return;
            dragState.active = false;
            viewport.classList.remove('is-dragging');
            try { viewport.releasePointerCapture(e.pointerId); } catch (err) {}

            if (!dragState.moved) {
                if (dragState.interrupted) jumpTo(0);
                return;
            }

            preventClick = true;
            setTimeout(() => { preventClick = false; }, 60);
            const velocity = Math.min(Math.max(calculateVelocity(), -8000), 8000);
            jumpTo(velocity);
        };

        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerUp);

        // Mouse wheel / trackpad horizontal scrolling
        viewport.addEventListener('wheel', (e) => {
            if (!wheelState.active && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
            if (!wheelState.active && Math.abs(e.deltaX) < 1) return;

            const delta = e.deltaX * (e.deltaMode === 1 ? 16 : 1);
            e.preventDefault();

            if (!wheelState.active) {
                wheelState.active = true;
                wheelState.raw = currentX;
                refIndex = activeIndex;
                animState = 'drag';
                wakeRAF();
            }

            wheelState.raw += delta;
            setTrackPosition(constrainBounds(wheelState.raw));

            clearTimeout(wheelState.timer);
            wheelState.timer = setTimeout(() => {
                wheelState.active = false;
                const velocity = Math.min(Math.max(calculateVelocity(), -8000), 8000);
                jumpTo(velocity);
            }, 90);
        }, { passive: false });

        // Slide click selection
        slides.forEach((slide, i) => {
            slide.addEventListener('click', (e) => {
                if (preventClick) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                if (e.target.closest('a')) return;
                if (i !== activeIndex) {
                    if (isSettled) refIndex = activeIndex;
                    jumpTo(0, i);
                }
            });
        });

        // Navigation buttons
        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (activeIndex > 0) {
                    if (isSettled) refIndex = activeIndex;
                    jumpTo(0, activeIndex - 1);
                }
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (activeIndex < count - 1) {
                    if (isSettled) refIndex = activeIndex;
                    jumpTo(0, activeIndex + 1);
                }
            });
        }

        // Keyboard navigation
        viewport.addEventListener('keydown', (e) => {
            switch (e.key) {
                case 'ArrowRight':
                    e.preventDefault();
                    if (activeIndex < count - 1) {
                        if (isSettled) refIndex = activeIndex;
                        jumpTo(0, activeIndex + 1);
                    }
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    if (activeIndex > 0) {
                        if (isSettled) refIndex = activeIndex;
                        jumpTo(0, activeIndex - 1);
                    }
                    break;
                case 'Home':
                    e.preventDefault();
                    if (isSettled) refIndex = activeIndex;
                    jumpTo(0, 0);
                    break;
                case 'End':
                    e.preventDefault();
                    if (isSettled) refIndex = activeIndex;
                    jumpTo(0, count - 1);
                    break;
            }
        });

        // Resize handling
        window.addEventListener('resize', () => {
            updateGeometry();
            resetTo(activeIndex);
        }, { passive: true });

        // Initial setup
        updateGeometry();
        resetTo(0);
    }

            /* ==========================================================================
       CERTIFICATIONS APERTURE ACCORDION (https://framer.com/m/ApertureAccordion-GRWRFV.js@LRyStYxTn3OP0jOxFtLm)
       ========================================================================== */
    function initCertificationsAperture() {
        const wrap = document.getElementById('certApertureWrap');
        if (!wrap) return;

        if (wrap.dataset.initialized === 'true') {
            const activeCard = wrap.querySelector('.folio-card[data-open="true"]');
            if (activeCard && window.innerWidth > 820) {
                const viewport = document.getElementById('certApertureViewport');
                if (viewport) {
                    const scrollTarget = activeCard.offsetLeft - (viewport.clientWidth / 2) + (activeCard.offsetWidth / 2);
                    viewport.scrollTo({ left: Math.max(0, scrollTarget), behavior: 'smooth' });
                }
            }
            return;
        }
        wrap.dataset.initialized = 'true';

        const viewport = document.getElementById('certApertureViewport');
        const cards = Array.from(wrap.querySelectorAll('.folio-card'));
        const total = cards.length;

        if (total === 0) return;

        let activeIndex = cards.findIndex(c => c.getAttribute('data-open') === 'true');
        if (activeIndex === -1) activeIndex = 0;

        let hoverTimer = null;
        let lastHoverX = -9999;
        let lastHoverY = -9999;

        function cancelHover() {
            if (hoverTimer) {
                clearTimeout(hoverTimer);
                hoverTimer = null;
            }
        }

        function selectPanel(index, scroll = true) {
            cancelHover();
            if (index === activeIndex) return;
            activeIndex = index;

            cards.forEach((card, i) => {
                const isOpen = i === activeIndex;
                card.setAttribute('data-open', isOpen ? 'true' : 'false');
                card.classList.toggle('is-active', isOpen);

                const trigger = card.querySelector('.folio-trigger');
                if (trigger) {
                    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
                }

                const panel = card.querySelector('.folio-panel');
                if (panel) {
                    panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
                    panel.inert = !isOpen;
                }
            });

            if (scroll && viewport && window.innerWidth > 820 && activeIndex >= 0) {
                const targetCard = cards[activeIndex];
                if (targetCard) {
                    const cardLeft = targetCard.offsetLeft;
                    const cardWidth = targetCard.offsetWidth;
                    const viewWidth = viewport.clientWidth;
                    const scrollTarget = cardLeft - (viewWidth / 2) + (cardWidth / 2);
                    viewport.scrollTo({ left: Math.max(0, scrollTarget), behavior: 'smooth' });
                }
            }
        }

        cards.forEach((card, i) => {
            const trigger = card.querySelector('.folio-trigger');

            // Immediate click toggle
            if (trigger) {
                trigger.addEventListener('click', (e) => {
                    e.preventDefault();
                    if (activeIndex === i) {
                        selectPanel(-1); // Toggle closed if collapsible
                    } else {
                        selectPanel(i);
                    }
                });
            }

            // Hover-to-Open (120ms intent matching Framer source)
            card.addEventListener('pointerenter', (e) => {
                if (e.pointerType === 'touch' || !window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
                lastHoverX = e.clientX;
                lastHoverY = e.clientY;
                if (i === activeIndex) return;
                cancelHover();
                hoverTimer = setTimeout(() => {
                    selectPanel(i);
                }, 120);
            });

            card.addEventListener('pointermove', (e) => {
                if (e.pointerType === 'touch') return;
                if (Math.abs(e.clientX - lastHoverX) + Math.abs(e.clientY - lastHoverY) > 5) {
                    lastHoverX = e.clientX;
                    lastHoverY = e.clientY;
                    if (i !== activeIndex && !hoverTimer) {
                        hoverTimer = setTimeout(() => {
                            selectPanel(i);
                        }, 120);
                    }
                }
            });

            card.addEventListener('pointerleave', cancelHover);

            const panel = card.querySelector('.folio-panel');
            if (panel) {
                panel.inert = (i !== activeIndex);
            }

            // Touch/pen press feedback for Verify Credential arrow-fill button
            const ticket = card.querySelector('.folio-ticket');
            if (ticket) {
                const clearPressed = () => {
                    ticket.dataset.pressed = 'false';
                };
                ticket.addEventListener('pointerdown', (e) => {
                    if (e.pointerType !== 'mouse') {
                        ticket.dataset.pressed = 'true';
                    }
                });
                ticket.addEventListener('pointerup', clearPressed);
                ticket.addEventListener('pointercancel', clearPressed);
                ticket.addEventListener('pointerleave', clearPressed);
            }
        });

        // Viewport keyboard navigation
        wrap.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                selectPanel(((activeIndex + 1) % total));
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                selectPanel(((activeIndex - 1 + total) % total));
            }
        });

        // Touch swipe gestures
        let touchStartX = 0;
        wrap.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches.length === 1) {
                touchStartX = e.touches[0].clientX;
            }
        }, { passive: true });

        wrap.addEventListener('touchend', (e) => {
            if (e.changedTouches && e.changedTouches.length) {
                const diff = e.changedTouches[0].clientX - touchStartX;
                if (Math.abs(diff) > 45) {
                    if (diff < 0) {
                        selectPanel(((activeIndex + 1) % total));
                    } else {
                        selectPanel(((activeIndex - 1 + total) % total));
                    }
                }
            }
        }, { passive: true });

        // Initial panel state
        selectPanel(activeIndex, false);
    }

    window.initCertificationsAperture = initCertificationsAperture;
    window.initCertificationsChain = initCertificationsAperture;
    window.initCertificationsHaze = initCertificationsAperture;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCertificationsAperture);
    } else {
        initCertificationsAperture();
    }


// Portfolio Tab Functionality
// ==========================================================================
// Featured Articles — Framer Synced Deck Style (https://cultural-universe-619242.framer.app/deck)
// ==========================================================================
function initFeaturedArticlesDeck() {
    const wrap = document.getElementById('articlesDeckWrap');
    if (!wrap) return;

    const cards = Array.from(wrap.querySelectorAll('.deck-card'));
    const dots = Array.from(wrap.querySelectorAll('.deck-dot'));
    const titleEl = document.getElementById('deckActiveTitle');
    const counterEl = document.getElementById('deckActiveCounter');
    const prevBtn = document.getElementById('deckPrevBtn');
    const nextBtn = document.getElementById('deckNextBtn');
    const stage = document.getElementById('deckStage');

    if (!cards.length || !stage) return;

    const n = cards.length;
    let activeIndex = 0; // Starts at card 1 (index 0)

    // Framer Scatter constants
    const angles = [-6.3, 2.5, -3.5, 7.0, -4.9];
    const yOffsets = [6, -8, 10, -12, 4];

    function updateDeck() {
        const stageW = stage.clientWidth || window.innerWidth;
        const isMobile = stageW < 640;
        const cardW = isMobile ? 220 : 270;

        // Dynamic step and fan metrics
        const minStep = isMobile ? 26 : 75;
        const maxStep = isMobile ? 38 : 130;
        const step = Math.min(maxStep, Math.max(minStep, (stageW - cardW) / (n - 1)));
        const spreadOffset = isMobile ? 22 : 45;
        const activeLift = isMobile ? -12 : -18;
        const activeScale = isMobile ? 1.03 : 1.05;

        cards.forEach((card, i) => {
            const isActive = (i === activeIndex);
            const baseRot = angles[i % angles.length];
            const baseY = yOffsets[i % yOffsets.length];

            const baseX = (i - (n - 1) / 2) * step;

            let x = baseX;
            let y = baseY;
            let rot = baseRot;
            let scale = 1;
            let z = i + 1;

            if (isActive) {
                y = activeLift;
                rot = 0;
                scale = activeScale;
                z = 25;
            } else if (i < activeIndex) {
                x -= spreadOffset;
                scale = 0.96;
                z = i + 1;
            } else {
                x += spreadOffset;
                scale = 0.96;
                z = n - i + 1;
            }

            card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot}deg) scale(${scale})`;
            card.style.zIndex = z;
            card.classList.toggle('is-active', isActive);
        });

        // Update Dots
        dots.forEach((dot, i) => {
            const isDotActive = (i === activeIndex);
            dot.classList.toggle('active', isDotActive);
            dot.setAttribute('aria-selected', isDotActive ? 'true' : 'false');
        });

        // Update Synchronized Title & Counter
        const activeCard = cards[activeIndex];
        if (activeCard && titleEl) {
            const h4 = activeCard.querySelector('.deck-card-title');
            if (h4) {
                titleEl.style.opacity = '0';
                titleEl.style.transform = 'translateY(4px)';
                setTimeout(() => {
                    titleEl.textContent = h4.textContent;
                    titleEl.style.opacity = '1';
                    titleEl.style.transform = 'translateY(0)';
                }, 140);
            }
        }
        if (counterEl) {
            counterEl.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
        }
    }

    function setActive(idx) {
        activeIndex = (idx + n) % n;
        updateDeck();
    }

    window.updateFeaturedArticlesDeck = function() {
        requestAnimationFrame(() => {
            updateDeck();
        });
    };

    cards.forEach((card, i) => {
        card.addEventListener('click', (e) => {
            if (e.target.closest('a')) return;
            setActive(i);
        });

        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                if (e.target.closest('a')) return;
                e.preventDefault();
                setActive(i);
            }
        });
    });

    if (prevBtn) {
        prevBtn.addEventListener('click', () => setActive(activeIndex - 1));
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => setActive(activeIndex + 1));
    }

    dots.forEach((dot, i) => {
        dot.addEventListener('click', () => setActive(i));
    });

    // Keyboard Arrow navigation
    stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setActive(activeIndex - 1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setActive(activeIndex + 1);
        }
    });

    // Touch swipe gestures for mobile
    let touchStartX = 0;
    let touchStartY = 0;
    stage.addEventListener('touchstart', (e) => {
        if (!e.touches || !e.touches[0]) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    }, { passive: true });

    stage.addEventListener('touchend', (e) => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) {
                setActive(activeIndex + 1);
            } else {
                setActive(activeIndex - 1);
            }
        }
    }, { passive: true });

    window.addEventListener('resize', updateDeck);

    // Initial render
    updateDeck();
}
// Framer Origin Button Pro cursor tracking (https://fulfilled-opportunity-303929.framer.app)
function initFramerOriginButtons() {
    const btnSelector = '#portfolio .portfolio-tab, #portfolio .cert-chain-verify-btn, #portfolio .fc-btn-primary, #portfolio .fc-btn-secondary, #portfolio .deck-read-btn, #portfolio .vwg-imdb-btn, .vwg-modal-imdb-btn';

    function calcRadius(w, h, x, y) {
        return Math.ceil(2 * Math.max(
            Math.hypot(x, y),
            Math.hypot(w - x, y),
            Math.hypot(x, h - y),
            Math.hypot(w - x, h - y)
        ));
    }

    function updateOrigin(e, isOver) {
        const btn = e.target.closest(btnSelector);
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        btn.style.setProperty('--origin-x', `${x}px`);
        btn.style.setProperty('--origin-y', `${y}px`);
        if (isOver) {
            const size = calcRadius(rect.width, rect.height, x, y);
            btn.style.setProperty('--origin-size', `${size}px`);
        }
    }

    document.addEventListener('pointerover', (e) => updateOrigin(e, true), { passive: true });
    document.addEventListener('pointermove', (e) => updateOrigin(e, false), { passive: true });
}
if (document.readyState !== 'loading') {
    initFramerOriginButtons();
} else {
    document.addEventListener('DOMContentLoaded', initFramerOriginButtons);
}

function initPortfolioTabs() {
    const tabs = document.querySelectorAll('.portfolio-tab');
    const tabContents = document.querySelectorAll('.tab-content');
    const portfolioContent = document.querySelector('.portfolio-content');
    
    // Hide all content except the selected one
    function showTabContent(selectedTab) {
        portfolioContent.classList.remove('show-all');
        tabContents.forEach(content => {
            content.style.display = 'none';
            content.classList.remove('active');
        });
        
        const targetContent = document.getElementById(selectedTab + '-content');
        if (targetContent) {
            targetContent.style.display = 'block';
            targetContent.classList.add('active');
            if (selectedTab === 'certifications' && typeof initCertificationsChain === 'function') {
                initCertificationsChain();
            }
            if (selectedTab === 'articles' && typeof window.updateFeaturedArticlesDeck === 'function') {
                window.updateFeaturedArticlesDeck();
            }
            if ((selectedTab === 'places' || selectedTab === 'research') && typeof initFloatingCards === 'function') {
                initFloatingCards();
            }
            if (selectedTab === 'achievements' && typeof initFlexibleAccordion === 'function') {
                initFlexibleAccordion();
            }
            if (selectedTab === 'photography' && typeof window.initMemoryAlbum === 'function') {
                window.initMemoryAlbum();
            }
            if (selectedTab === 'movies' && typeof initVideoWallGallery === 'function') {
                initVideoWallGallery();
            }
        }
    }
    
    // Add click event listeners to tabs
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            // Remove active class from all tabs
            tabs.forEach(t => t.classList.remove('active'));
            
            // Add active class to clicked tab
            this.classList.add('active');
            
            // Get the tab data attribute
            const tabType = this.getAttribute('data-tab');
            
            // Show appropriate content
            showTabContent(tabType);
        });
    });
    
    // Initialize with "Certification" tab active
    showTabContent('certifications');
}

// Initialize portfolio tabs when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initPortfolioTabs();
    initFramerOriginButtons();
    initFeaturedArticlesDeck();
    initProfileImageFlip();
});

// Accordion functionality — Framer Motion Cards Style (https://motioncards.framer.website)
document.addEventListener('DOMContentLoaded', function() {
    const accordionSection = document.querySelector('.accordion-section');
    if (!accordionSection) return;
    const items = Array.from(accordionSection.querySelectorAll('.accordion-item'));
    if (!items.length) return;

    function updateCardMorphStates() {
        const activeIdx = items.findIndex(item => item.classList.contains('active'));
        const n = items.length;

        items.forEach((item, i) => {
            const isActive = (i === activeIdx);
            let isTopRounded = false;
            let isBottomRounded = false;
            let hasGap = false;

            if (isActive) {
                isTopRounded = true;
                isBottomRounded = true;
                hasGap = (i < n - 1);
            } else {
                const prevIsActive = (i === 0) || (i - 1 === activeIdx);
                const nextIsActive = (i === n - 1) || (i + 1 === activeIdx);

                isTopRounded = prevIsActive;
                isBottomRounded = nextIsActive;
                hasGap = (nextIsActive && i < n - 1);
            }

            item.classList.toggle('card-top-rounded', isTopRounded);
            item.classList.toggle('card-bottom-rounded', isBottomRounded);
            item.classList.toggle('card-has-gap', hasGap);
        });
    }

    items.forEach(item => {
        const header = item.querySelector('.accordion-header');
        const content = item.querySelector('.accordion-content');
        if (!header || !content) return;

        // Make header accessible via keyboard
        header.setAttribute('tabindex', '0');
        header.setAttribute('role', 'button');
        header.setAttribute('aria-expanded', 'false');

        const toggleAccordion = () => {
            const isActive = item.classList.contains('active');

            // Close all accordion items
            items.forEach(otherItem => {
                const otherHeader = otherItem.querySelector('.accordion-header');
                const otherContent = otherItem.querySelector('.accordion-content');
                otherItem.classList.remove('active');
                if (otherHeader) otherHeader.setAttribute('aria-expanded', 'false');
                if (otherContent) otherContent.style.height = '0px';
            });

            // If it was closed, open it
            if (!isActive) {
                item.classList.add('active');
                header.setAttribute('aria-expanded', 'true');
                content.style.height = content.scrollHeight + 'px';
            }

            updateCardMorphStates();
        };

        item.addEventListener('click', function(e) {
            if (e.target.closest('a')) return;
            toggleAccordion();
        });

        header.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleAccordion();
            }
        });
    });

    // Initialize cards shape on page load
    updateCardMorphStates();

    // Handle responsive window resize to keep open accordion content properly sized
    window.addEventListener('resize', function() {
        const activeItem = document.querySelector('.accordion-item.active .accordion-content');
        if (activeItem) {
            activeItem.style.height = 'auto';
            const newHeight = activeItem.scrollHeight + 'px';
            activeItem.style.height = newHeight;
        }
    });
});

// Profile Image Switch with Smooth Layered Crossfade
function initProfileImageFlip() {
    const profileImage = document.getElementById('profileImage');
    const informalImage = document.getElementById('profileImageNext');
    const card = profileImage ? profileImage.closest('.card') : null;

    if (!profileImage || !informalImage || !card) {
        return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let switchTimer = null;
    let isCardVisible = false;
    let isHoverPaused = false;
    let isFocusPaused = false;
    let isShowingInformal = false;
    let cycleToken = 0;
    let readyPromise = null;

    function getDelayMs() {
        return window.innerWidth > 1024 ? 10000 : 7000;
    }

    // Ensure the target image is fully downloaded and decoded before transitioning
    function ensureImageReady(img) {
        if (!img) return Promise.resolve(false);
        if (img.complete) {
            if (img.naturalWidth === 0) return Promise.resolve(false);
            return typeof img.decode === 'function'
                ? img.decode().then(() => true, () => true)
                : Promise.resolve(true);
        }
        if (readyPromise) return readyPromise;

        readyPromise = new Promise((resolve) => {
            const finish = (ok) => {
                readyPromise = null;
                resolve(ok);
            };
            const onLoad = () => {
                if (typeof img.decode === 'function') {
                    img.decode().then(() => finish(true), () => finish(img.naturalWidth > 0));
                } else {
                    finish(img.naturalWidth > 0);
                }
            };
            img.addEventListener('load', onLoad, { once: true });
            img.addEventListener('error', () => finish(false), { once: true });
        });
        return readyPromise;
    }

    function setInformalState(showInformal, { instant = false } = {}) {
        isShowingInformal = showInformal;

        if (instant) {
            card.classList.add('no-image-transition');
            card.classList.toggle('is-informal', showInformal);
            void card.offsetWidth;
            card.classList.remove('no-image-transition');
        } else {
            card.classList.toggle('is-informal', showInformal);
        }

        profileImage.setAttribute('aria-hidden', showInformal ? 'true' : 'false');
        informalImage.setAttribute('aria-hidden', showInformal ? 'false' : 'true');
    }

    function clearSwitchTimer() {
        cycleToken += 1;
        if (switchTimer) {
            clearTimeout(switchTimer);
            switchTimer = null;
        }
    }

    function canAutoCycle() {
        return isCardVisible && !isHoverPaused && !isFocusPaused && !document.hidden && !prefersReducedMotion.matches;
    }

    function scheduleNextSwitch() {
        clearSwitchTimer();
        if (!canAutoCycle()) return;

        const token = cycleToken;
        switchTimer = setTimeout(async () => {
            switchTimer = null;
            if (token !== cycleToken || !canAutoCycle()) return;

            const nextInformal = !isShowingInformal;
            if (nextInformal) {
                const ready = await ensureImageReady(informalImage);
                if (!ready || token !== cycleToken || !canAutoCycle()) return;
            }

            setInformalState(nextInformal);
            scheduleNextSwitch();
        }, getDelayMs());
    }

    // Observe the card directly so it starts when visible and resets only when completely off-screen
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.intersectionRatio >= 0.35) {
                if (!isCardVisible) {
                    isCardVisible = true;
                    ensureImageReady(informalImage);
                    scheduleNextSwitch();
                }
            } else if (!entry.isIntersecting) {
                isCardVisible = false;
                clearSwitchTimer();
                if (isShowingInformal) {
                    setInformalState(false, { instant: true });
                }
            }
        });
    }, {
        threshold: [0, 0.35]
    });

    observer.observe(card);

    card.addEventListener('mouseenter', () => {
        isHoverPaused = true;
        clearSwitchTimer();
    });

    card.addEventListener('mouseleave', () => {
        isHoverPaused = false;
        scheduleNextSwitch();
    });

    card.addEventListener('focusin', () => {
        isFocusPaused = true;
        clearSwitchTimer();
    });

    card.addEventListener('focusout', (e) => {
        if (!card.contains(e.relatedTarget)) {
            isFocusPaused = false;
            scheduleNextSwitch();
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            clearSwitchTimer();
        } else {
            scheduleNextSwitch();
        }
    });

    if (typeof prefersReducedMotion.addEventListener === 'function') {
        prefersReducedMotion.addEventListener('change', () => {
            if (prefersReducedMotion.matches) {
                clearSwitchTimer();
                if (isShowingInformal) {
                    setInformalState(false, { instant: true });
                }
            } else {
                scheduleNextSwitch();
            }
        });
    }

    window.testImageSwitch = async function() {
        const nextInformal = !isShowingInformal;
        if (nextInformal) {
            const ready = await ensureImageReady(informalImage);
            if (!ready) return;
        }
        setInformalState(nextInformal);
        scheduleNextSwitch();
    };
}

// Mobile Toast Message
// NOTE: Mobile-only behavior. Show exactly 2 seconds after full page load,
// and keep visible for 5 seconds (the 5s countdown starts only after load).
window.addEventListener('load', function() {
    // Only show on mobile (max-width: 1024px)
    if (window.innerWidth > 1024) return;

    // Create toast message (re-using existing id/class patterns)
    const toast = document.createElement('div');
    toast.id = 'mobile-toast';
    toast.textContent = 'For the best experience, please view this portfolio on a desktop.';

    // Add CSS styles (scoped to mobile-toast element)
    const style = document.createElement('style');
    style.textContent = `
        #mobile-toast {
            position: fixed !important;
            bottom: 15px !important;
            left: 50% !important;
            transform: translateX(-50%) translateY(100%) !important;
            background: rgba(17, 24, 39, 0.95) !important;
            color: #ffffff !important;
            padding: 6px 160px !important;
            border-radius: 8px !important;
            font-size: 10.5px !important;
            font-weight: 500 !important;
            z-index: 10000 !important;
            box-shadow: none !important;
            backdrop-filter: blur(10px) !important;
            border: 1px solid rgba(139, 92, 246, 0.3) !important;
            max-width: 90% !important;
            text-align: center !important;
            white-space: nowrap !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            opacity: 0 !important;
            transition: all 0.3s ease-out !important;
        }

        #mobile-toast.show {
            transform: translateX(-50%) translateY(0) !important;
            opacity: 1 !important;
        }

        #mobile-toast.hide {
            transform: translateX(-50%) translateY(100%) !important;
            opacity: 0 !important;
        }
    `;
    document.head.appendChild(style);

    // Wait exactly 10 seconds after the page `load` event, then show the toast.
    setTimeout(function() {
        document.body.appendChild(toast);

        // Trigger show animation (tiny delay to allow insertion)
        setTimeout(function() {
            toast.classList.add('show');
        }, 10);

        // Auto-hide after ~5 seconds (count begins after the toast is shown)
        setTimeout(function() {
            toast.classList.remove('show');
            toast.classList.add('hide');
            setTimeout(function() {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 5000);
    }, 7000);

    // Hide on click
    toast.addEventListener('click', function() {
        toast.classList.remove('show');
        toast.classList.add('hide');
        setTimeout(function() {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    });
});

/* ==========================================================================
   Memory Album Timeline Controller
   Replicated from: https://memoryalbum.framer.website/
   ========================================================================== */
(function() {
    'use strict';

    const COVER_PHOTO = {
        src: 'assets/img/miscellaneous/book_cover.jpg',
        title: 'Life in Frames'
    };

    // Add each photo's date (e.g. '2026-11-30'). Dated items sort newest to oldest first, followed by undated items.
    const timelinePhotos = [
        { src: 'assets/img/portfolio/timeline/panchagarh_tour_with_colleagues_(05-11-26).jpg', caption: 'Panchagarh Tour', date: '2026-11-05', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/convocation_image_(31-10-26-1st).jpg', caption: '4th UITS Convocation', date: '2026-10-31', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/convocation_day_with_mother_(31-10-26-2nd).jpg', caption: 'Convocation With Mother', date: '2026-10-31', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/convocation_day_with_wife_(31-10-26-3rd).jpg', caption: 'Convocation With Wife', date: '2026-10-31', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/got_married.jpg', caption: 'We Chose Each Other', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/birthday_celebration_with_my_love.jpg', caption: 'Her Special Day', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/receiption_with_colleagues_[mousumi industries limited].jpg', caption: 'Cute Family Reception', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/my_name_in_her_heart.jpg', caption: 'Written in Her Heart', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/receiption_with_my_love.jpg', caption: 'Reception With My Love', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/last_day_hangout_with_bhai-brothers_of_uits.jpg', caption: 'Last Day at Varsity', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/moments_of_uits.jpg', caption: 'Moments of UITS', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/a_moment_with_my_favorite_sir.jpg', caption: 'With Shayokh Sir', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/last_picture_with_tanzir_sir_before_going_for_his_new_destination.jpg', caption: 'Farewell Tanzir Sir', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/celebration_with_our_chairman_sir_for_being_selected_as_chairman_of_the_asian_archery_association.jpg', caption: 'Asian Archery President', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/treat_for_getting_my_first_job.jpg', caption: 'First Job Celebration', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/36_july_[victory_2.0]_celebration.jpg', caption: '36 July Victory 2.0', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/my_boys.jpg', caption: 'My Boys', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/at_floating_market_barisal.jpg', caption: 'Floating Market Barisal', date: '', template: 'matted' },
        { src: "assets/img/portfolio/timeline/st. martin's_moments.jpg", caption: "St. Martin's Hammock", date: '', template: 'matted' },
        { src: "assets/img/portfolio/timeline/st. martin's_speedboat_thrill.jpg", caption: 'Speedboat Thrill', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/last_picture_of_the_chandpur_tour.jpg', caption: 'Chandpur Tour', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/childhood_village.jpg', caption: 'Childhood Village', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/shohel_bhai_&_i_at_the_early_age.jpg', caption: 'Shohel Bhai & Childhood', date: '', template: 'matted' },
        { src: 'assets/img/portfolio/timeline/last_class_of_the_school_life.jpg', caption: 'School Life Farewell', date: '', template: 'matted' }
    ];

    const PHOTO_MONTHS = {
        jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
        jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
    };

    function parsePhotoDate(value) {
        const text = String(value || '').trim();
        if (!text) return null;

        if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
            const ts = Date.parse(text);
            if (!Number.isNaN(ts)) return ts;
        }

        let m = text.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?(?:\s+(\d{1,2}):(\d{2}))?$/);
        if (m) {
            const year = Number(m[1]);
            const month = Number(m[2] || 1);
            const day = Number(m[3] || 1);
            const hour = Number(m[4] || 0);
            const minute = Number(m[5] || 0);
            if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour <= 23 && minute <= 59) {
                return Date.UTC(year, month - 1, day, hour, minute);
            }
            return null;
        }

        m = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
        if (m) {
            const first = Number(m[1]);
            const second = Number(m[2]);
            const year = Number(m[3]);
            const hour = Number(m[4] || 0);
            const minute = Number(m[5] || 0);
            const day = second > 12 ? second : first;
            const month = second > 12 ? first : second;
            if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour <= 23 && minute <= 59) {
                return Date.UTC(year, month - 1, day, hour, minute);
            }
            return null;
        }

        m = text.match(/^(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?([A-Za-z]+),?\s+(?:(\d{1,2})(?:st|nd|rd|th)?,?\s+)?(\d{4})$/);
        if (m) {
            const month = PHOTO_MONTHS[m[2].slice(0, 3).toLowerCase()];
            const day = Number(m[1] || m[3] || 1);
            const year = Number(m[4]);
            if (month && day >= 1 && day <= 31) {
                return Date.UTC(year, month - 1, day);
            }
        }

        return null;
    }

    function comparePhotosByDate(a, b) {
        const aTime = parsePhotoDate(a && a.date);
        const bTime = parsePhotoDate(b && b.date);
        if (aTime === null && bTime === null) return 0;
        if (aTime === null) return 1;
        if (bTime === null) return -1;
        return bTime - aTime;
    }

    const orderedPhotos = timelinePhotos.toSorted(comparePhotosByDate);

    const STRIP_COUNT = 12;
    const STRIP_WEIGHTS = Array.from({ length: STRIP_COUNT - 1 }, (_, idx) => Math.pow(idx + 1, 0.6));
    const STRIP_WEIGHT_SUM = STRIP_WEIGHTS.reduce((sum, w) => sum + w, 0);
    const STRIP_NORM = STRIP_WEIGHTS.map(w => w / STRIP_WEIGHT_SUM);

    // Build spread pairs: 0 (front cover), 1..11 (open spreads), 12 (back cover)
    const spreads = [{ left: null, right: { type: 'front-cover', ...COVER_PHOTO } }];
    if (orderedPhotos.length > 0) {
        spreads.push({
            left: { type: 'inside-front' },
            right: { type: 'photo', num: '01', ...orderedPhotos[0] }
        });
        for (let i = 1; i < orderedPhotos.length - 1; i += 2) {
            spreads.push({
                left: { type: 'photo', num: String(i + 1).padStart(2, '0'), ...orderedPhotos[i] },
                right: { type: 'photo', num: String(i + 2).padStart(2, '0'), ...orderedPhotos[i + 1] }
            });
        }
        if (orderedPhotos.length % 2 === 0) {
            const lastIdx = orderedPhotos.length - 1;
            spreads.push({
                left: { type: 'photo', num: String(lastIdx + 1).padStart(2, '0'), ...orderedPhotos[lastIdx] },
                right: { type: 'inside-back' }
            });
        } else {
            spreads.push({
                left: { type: 'blank' },
                right: { type: 'inside-back' }
            });
        }
    }
    spreads.push({ left: { type: 'back-cover' }, right: null });

    const MAX_SPREAD = spreads.length - 1;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
    const smoothstep = (edge0, edge1, x) => {
        const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
    };

    function escapeAttr(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function faceMarkup(face, side) {
        if (!face) return '';
        if (face.type === 'front-cover') {
            return `
                <img src="${encodeURI(face.src)}" alt="" loading="eager" decoding="sync" draggable="false" class="ma-media-img">
                <div class="ma-cover-vignette"></div>
                <div class="ma-cover-hinge--${side}"></div>
                <div class="ma-cover-title">${escapeAttr(face.title)}</div>
            `;
        }
        if (face.type === 'back-cover') {
            return `
                <div class="ma-cover-vignette"></div>
                <div class="ma-cover-hinge--${side}"></div>
            `;
        }
        if (face.type === 'inside-front' || face.type === 'inside-back') {
            return `
                <div class="ma-endpaper"></div>
                <div class="ma-gutter--${side}"></div>
            `;
        }
        if (face.type === 'blank') {
            return `<div class="ma-gutter--${side}"></div>`;
        }

        const safeSrc = encodeURI(face.src);
        const isMatted = face.template === 'matted';
        const mediaHtml = isMatted
            ? `<div class="ma-matted-frame"><img src="${safeSrc}" alt="${escapeAttr(face.caption)}" loading="eager" decoding="sync" draggable="false" class="ma-media-img"></div>`
            : `<img src="${safeSrc}" alt="${escapeAttr(face.caption)}" loading="eager" decoding="sync" draggable="false" class="ma-media-img"><div class="ma-fullbleed-scrim"></div>`;

        return `
            <div class="ma-face-content ma-face-content--${side} ma-template-${isMatted ? 'matted' : 'fullbleed'}">
                ${mediaHtml}
                <div class="ma-caption">${escapeAttr(face.caption)}</div>
                <button type="button" class="ma-details-btn" data-caption="${escapeAttr(face.caption)}" data-date="${escapeAttr(face.date || '')}" aria-expanded="false">Details</button>
                <div class="ma-page-num">${face.num}</div>
                <div class="ma-gutter--${side}"></div>
            </div>
        `;
    }

    function createStaticFace(face, side) {
        if (!face) return null;
        const isCover = face.type === 'front-cover' || face.type === 'back-cover' || face.type === 'inside-front' || face.type === 'inside-back';
        const wrap = document.createElement('div');
        wrap.className = `ma-face ma-face--${isCover ? 'cover' : 'paper'} ma-face--${side}`;
        wrap.innerHTML = `
            <div class="ma-face-inner ma-face-inner--${isCover ? 'cover' : 'paper'}">${faceMarkup(face, side)}</div>
            <div class="ma-face-shadow"></div>
        `;
        return { el: wrap, shadowEl: wrap.querySelector('.ma-face-shadow') };
    }

    function createCurlLeaf(leafIndex) {
        const frontFace = spreads[leafIndex].right;
        const backFace = spreads[leafIndex + 1].left;
        const isCover = leafIndex === 0 || leafIndex === MAX_SPREAD - 1;
        const matClass = isCover ? 'cover' : 'paper';

        const leaf = document.createElement('div');
        leaf.className = `ma-leaf ma-leaf--${matClass}`;

        const strips = [];
        const frontShades = [];
        const backShades = [];
        const frontHtml = faceMarkup(frontFace, 'right');
        const backHtml = faceMarkup(backFace, 'left');

        let parentEl = leaf;
        for (let i = 0; i < STRIP_COUNT; i++) {
            const strip = document.createElement('div');
            strip.className = `ma-strip ${i === 0 ? 'ma-strip--root' : 'ma-strip--child'}${i === STRIP_COUNT - 1 ? ' ma-strip--tip' : ''}`;

            const frontSlice = document.createElement('div');
            frontSlice.className = 'ma-slice ma-slice--front';
            const frontFull = document.createElement('div');
            frontFull.className = `ma-slice-full ma-slice-full--${matClass} ma-slice-full--front`;
            frontFull.style.left = `calc(var(--lw) * ${(-i / STRIP_COUNT).toFixed(5)})`;
            frontFull.innerHTML = frontHtml;
            const frontShade = document.createElement('div');
            frontShade.className = 'ma-slice-shade';
            frontSlice.appendChild(frontFull);
            frontSlice.appendChild(frontShade);

            const backSlice = document.createElement('div');
            backSlice.className = 'ma-slice ma-slice--back';
            const backFull = document.createElement('div');
            backFull.className = `ma-slice-full ma-slice-full--${matClass} ma-slice-full--back`;
            backFull.style.left = i < STRIP_COUNT - 1
                ? `calc(var(--lw) * ${(-(STRIP_COUNT - 1 - i) / STRIP_COUNT).toFixed(5)} + 1.6px)`
                : '0px';
            backFull.innerHTML = backHtml;
            const backShade = document.createElement('div');
            backShade.className = 'ma-slice-shade';
            backSlice.appendChild(backFull);
            backSlice.appendChild(backShade);

            strip.appendChild(frontSlice);
            strip.appendChild(backSlice);
            parentEl.appendChild(strip);

            strips.push(strip);
            frontShades.push(frontShade);
            backShades.push(backShade);
            parentEl = strip;
        }

        return { el: leaf, isCover, strips, frontShades, backShades };
    }

    /* Page-flip sound: played when a photo page is turned by clicking (never the book covers) */
    const PAGE_FLIP_SOUND_URL = 'assets/audio/page-flip.mp3';
    const playPageFlipSound = (function () {
        let audioCtx = null;
        let flipBuffer = null;
        let audioPool = null;
        let poolIdx = 0;

        function getAudioContext() {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            if (!audioCtx) audioCtx = new AudioCtx();
            if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
            return audioCtx;
        }

        fetch(PAGE_FLIP_SOUND_URL)
            .then(res => res.ok ? res.arrayBuffer() : Promise.reject(new Error('flip sound unavailable')))
            .then(buf => {
                const ctx = getAudioContext();
                if (!ctx) return;
                ctx.decodeAudioData(buf, decoded => { flipBuffer = decoded; }, () => {});
            })
            .catch(() => {});

        return function play() {
            try {
                const ctx = getAudioContext();
                if (ctx && flipBuffer) {
                    const src = ctx.createBufferSource();
                    src.buffer = flipBuffer;
                    src.connect(ctx.destination);
                    src.start(0);
                    return;
                }
                if (!audioPool) {
                    audioPool = Array.from({ length: 3 }, () => new Audio(PAGE_FLIP_SOUND_URL));
                }
                const audio = audioPool[poolIdx];
                poolIdx = (poolIdx + 1) % audioPool.length;
                audio.currentTime = 0;
                audio.play().catch(() => {});
            } catch (_) {}
        };
    })();

    function initMemoryAlbum() {
        const stage = document.getElementById('memoryAlbumStage');
        const pivot = document.getElementById('memoryAlbumPivot');
        if (!stage || !pivot || stage.dataset.bound === 'true') return;
        stage.dataset.bound = 'true';

        const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');
        const callout = document.createElement('div');
        callout.className = 'ma-callout';
        callout.setAttribute('role', 'status');
        if (supportsPopover) {
            callout.setAttribute('popover', 'auto');
        } else {
            callout.hidden = true;
        }
        callout.innerHTML = `
            <div class="ma-callout-body">
                <div class="ma-callout-caption"></div>
                <div class="ma-callout-date"></div>
            </div>
            <button type="button" class="ma-callout-close" aria-label="Close details">&times;</button>
        `;
        stage.appendChild(callout);

        const calloutCaptionEl = callout.querySelector('.ma-callout-caption');
        const calloutDateEl = callout.querySelector('.ma-callout-date');
        const calloutCloseBtn = callout.querySelector('.ma-callout-close');
        let activeDetailsBtn = null;

        function isCalloutOpen() {
            return supportsPopover ? callout.matches(':popover-open') : !callout.hidden;
        }

        function hideCallout(restoreFocus = false) {
            if (!isCalloutOpen()) return;
            if (supportsPopover) {
                try { callout.hidePopover(); } catch (_) {}
            } else {
                callout.hidden = true;
                callout.classList.remove('is-open');
            }
            if (activeDetailsBtn) {
                activeDetailsBtn.setAttribute('aria-expanded', 'false');
                if (restoreFocus) activeDetailsBtn.focus();
                activeDetailsBtn = null;
            }
        }

        function showCallout(btn) {
            const caption = btn.dataset.caption || '';
            const date = btn.dataset.date || '';
            if (activeDetailsBtn === btn && isCalloutOpen()) {
                hideCallout(true);
                return;
            }
            if (activeDetailsBtn) activeDetailsBtn.setAttribute('aria-expanded', 'false');
            activeDetailsBtn = btn;
            btn.setAttribute('aria-expanded', 'true');
            calloutCaptionEl.textContent = caption;
            calloutDateEl.textContent = date;
            calloutDateEl.hidden = !date;
            if (supportsPopover) {
                callout.showPopover();
            } else {
                callout.hidden = false;
                callout.classList.add('is-open');
            }
        }

        if (supportsPopover) {
            callout.addEventListener('toggle', (e) => {
                if (e.newState === 'closed' && activeDetailsBtn) {
                    activeDetailsBtn.setAttribute('aria-expanded', 'false');
                    activeDetailsBtn = null;
                }
            });
        }

        calloutCloseBtn.addEventListener('click', () => hideCallout(true));

        stage.addEventListener('click', (e) => {
            const btn = e.target.closest('.ma-face .ma-details-btn');
            if (!btn) return;
            e.stopPropagation();
            showCallout(btn);
        });

        // Preload timeline assets quietly in the background
        const preloaded = new Set();
        const curlLeafCache = new Map();
        function getCurlLeaf(leafIdx) {
            let cached = curlLeafCache.get(leafIdx);
            if (!cached) {
                cached = createCurlLeaf(leafIdx);
                curlLeafCache.set(leafIdx, cached);
            }
            return cached;
        }
        function preloadSpread(idx) {
            const s = spreads[idx];
            if (!s) return;
            [s.left, s.right].forEach(f => {
                if (f && f.src && !preloaded.has(f.src)) {
                    preloaded.add(f.src);
                    const img = new Image();
                    img.src = encodeURI(f.src);
                    if (typeof img.decode === 'function') {
                        img.decode().catch(() => {});
                    }
                }
            });
        }
        preloadSpread(0);
        preloadSpread(1);
        preloadSpread(2);

        let spreadIndex = 0;
        let pos = 0;
        let velPos = 0;
        let targetPos = 0;
        let tilt = 0;
        let velTilt = 0;
        let targetTilt = 0;

        let activeDir = 1;       // +1 turning right->left, -1 turning left->right
        let curlDir = 1;         // smoothed direction to avoid sudden mid-air flips
        let skewDir = 0;         // corner skew sign (-1, 0, +1)
        let isPeeking = false;
        let isPointerDown = false;
        let isDragging = false;
        let dragLeaf = 0;
        let dragStartX = 0;
        let dragStartY = 0;
        let dragMoved = false;
        let dragStartP = 0;
        let dragGrabSide = 0;    // +1 right page, -1 left page
        let dragCornerSign = 0;
        let lastDragX = 0;
        let lastDragTime = 0;
        let dragVelocityP = 0;
        let rafId = null;
        let lastFrameTime = 0;

        // Cached DOM scene state
        let sceneKey = '';
        let leftBoardEl = null;
        let rightBoardEl = null;
        let staticLeft = null;
        let staticRight = null;
        let curlLeaf = null;
        let lastOffStr = '';
        let lastTiltStr = '';

        function getMetrics() {
            const rect = stage.getBoundingClientRect();
            const ph = Math.min(460, 0.91633 * rect.height, 0.575 * rect.width);
            const pw = ph * 0.8;
            const rim = ph * 0.018;
            return { rect, ph, pw, rim, spineX: rect.left + rect.width * 0.5 + Number(pivot.style.getPropertyValue('--off') || 0) * pw };
        }

        let suppressNextRippleClick = false;

        function getBookBounds() {
            const { rect, ph, pw } = getMetrics();
            const off = pos <= 1 ? -0.5 * (1 - pos) : pos >= MAX_SPREAD - 1 ? 0.5 * (pos - (MAX_SPREAD - 1)) : 0;
            const spineX = rect.left + rect.width * 0.5 + off * pw;
            const bookTop = rect.top + rect.height * 0.5 - ph * 0.5;
            return { ph, pw, spineX, bookTop, bookBottom: bookTop + ph };
        }

        function isBookHit(clientX, clientY) {
            const { ph, pw, spineX, bookTop, bookBottom } = getBookBounds();
            if (clientY < bookTop || clientY > bookBottom || pw <= 0 || ph <= 0) return false;
            const dx = clientX - spineX;
            return (pos <= MAX_SPREAD - 0.5 && dx >= 0 && dx <= pw) || (pos >= 0.5 && dx <= 0 && dx >= -pw);
        }

        stage.isBookHit = (clientX, clientY, fromClick = false) => {
            if (fromClick && suppressNextRippleClick) {
                suppressNextRippleClick = false;
                return true;
            }
            return isBookHit(clientX, clientY);
        };

        function hitTest(clientX, clientY) {
            const { ph, pw, spineX, bookTop, bookBottom } = getBookBounds();

            if (clientY < bookTop || clientY > bookBottom || pw <= 0 || ph <= 0) {
                return { zone: 'outside', side: 0, cornerSign: 0 };
            }

            const fyTop = (clientY - bookTop) / ph;
            const fyBottom = (bookBottom - clientY) / ph;
            const isTopCorner = fyTop <= 0.25;
            const isBottomCorner = fyBottom <= 0.25;

            const dx = clientX - spineX;
            const canRight = spreadIndex < MAX_SPREAD && dx >= 0 && dx <= pw;
            const canLeft = spreadIndex > 0 && dx < 0 && dx >= -pw;

            if (canRight) {
                const fx = (pw - dx) / pw;
                if (fx <= 0.21 && (isTopCorner || isBottomCorner)) {
                    return { zone: 'corner', side: 1, cornerSign: isTopCorner ? -1 : 1 };
                }
                return { zone: 'page', side: 1, cornerSign: 0 };
            }
            if (canLeft) {
                const fx = (pw + dx) / pw;
                if (fx <= 0.21 && (isTopCorner || isBottomCorner)) {
                    return { zone: 'corner', side: -1, cornerSign: isTopCorner ? 1 : -1 };
                }
                return { zone: 'page', side: -1, cornerSign: 0 };
            }

            return { zone: 'outside', side: 0, cornerSign: 0 };
        }

        function syncSceneTopology(leafIdx, showLeaf) {
            const key = showLeaf ? `leaf:${leafIdx}` : `rest:${spreadIndex}`;
            if (key === sceneKey) return;
            sceneKey = key;

            pivot.replaceChildren();
            leftBoardEl = null;
            rightBoardEl = null;
            staticLeft = null;
            staticRight = null;
            curlLeaf = null;

            const leftFace = showLeaf ? spreads[leafIdx].left : spreads[spreadIndex].left;
            const rightFace = showLeaf ? spreads[leafIdx + 1].right : spreads[spreadIndex].right;

            if (leftFace) {
                leftBoardEl = document.createElement('div');
                leftBoardEl.className = 'ma-board ma-board--left';
                pivot.appendChild(leftBoardEl);
            }
            if (rightFace) {
                rightBoardEl = document.createElement('div');
                rightBoardEl.className = 'ma-board ma-board--right';
                pivot.appendChild(rightBoardEl);
            }

            if (leftFace) {
                staticLeft = createStaticFace(leftFace, 'left');
                pivot.appendChild(staticLeft.el);
            }
            if (rightFace) {
                staticRight = createStaticFace(rightFace, 'right');
                pivot.appendChild(staticRight.el);
            }
            if (showLeaf) {
                curlLeaf = getCurlLeaf(leafIdx);
                pivot.appendChild(curlLeaf.el);
            }
        }

        function applyRender() {
            const clampedPos = clamp(pos, 0, MAX_SPREAD);
            const rawLeaf = Math.floor(clampedPos);
            const settledAtTarget = !isDragging && !isPeeking
                && Math.abs(clampedPos - spreadIndex) < 0.002
                && Math.abs(targetPos - pos) < 0.002
                && Math.abs(velPos) < 0.01;
            const showLeaf = !settledAtTarget;

            let leafIdx = rawLeaf;
            if (isDragging) {
                leafIdx = dragLeaf;
            } else if (leafIdx >= MAX_SPREAD) {
                leafIdx = MAX_SPREAD - 1;
            }
            const p = showLeaf ? clamp(clampedPos - leafIdx, 0, 1) : 0;

            syncSceneTopology(leafIdx, showLeaf);

            // Book offset & board visibility
            const off = clampedPos <= 1
                ? -0.5 * (1 - clampedPos)
                : clampedPos >= MAX_SPREAD - 1
                    ? 0.5 * (clampedPos - (MAX_SPREAD - 1))
                    : 0;
            const lx = clampedPos >= 1 ? 1 : smoothstep(0.5, 0.95, clampedPos);
            const rx = clampedPos <= MAX_SPREAD - 1 ? 1 : smoothstep(0.5, 0.95, MAX_SPREAD - clampedPos);

            const offStr = off.toFixed(4);
            const lxStr = lx.toFixed(4);
            const rxStr = rx.toFixed(4);
            const tiltStr = `${tilt.toFixed(3)}deg`;

            if (offStr !== lastOffStr) {
                lastOffStr = offStr;
                pivot.style.setProperty('--off', offStr);
            }
            if (tiltStr !== lastTiltStr) {
                lastTiltStr = tiltStr;
                pivot.style.setProperty('--tilt', tiltStr);
            }
            if (leftBoardEl && leftBoardEl.style.opacity !== lxStr) {
                leftBoardEl.style.opacity = lxStr;
            }
            if (rightBoardEl && rightBoardEl.style.opacity !== rxStr) {
                rightBoardEl.style.opacity = rxStr;
            }

            if (staticLeft) staticLeft.shadowEl.style.background = 'none';
            if (staticRight) staticRight.shadowEl.style.background = 'none';

            if (!curlLeaf || !showLeaf) {
                curlDir = activeDir;
                return;
            }

            // Compute 12-strip page curl geometry
            const bend = Math.sin(Math.PI * p);
            const dir = curlDir;
            const maxCurl = curlLeaf.isCover ? -11 * dir : -90.7 * dir;
            const hingeOffset = curlLeaf.isCover ? 5.5 * dir : 38.8 * dir;
            const flexTotal = maxCurl * bend;
            const strip0Angle = -180 * p + hingeOffset * bend;

            const zLift = (0.95 + 2.45 * bend).toFixed(2);
            const skewDeg = (skewDir * 4.5 * bend).toFixed(3);
            curlLeaf.el.style.transform = `translateZ(${zLift}px) skewY(${skewDeg}deg)`;

            let cumDeg = strip0Angle;
            let tipX = 0;

            const stripRads = [0];
            for (let i = 0; i < STRIP_COUNT; i++) {
                const angle = i === 0 ? strip0Angle : flexTotal * STRIP_NORM[i - 1];
                if (i > 0) cumDeg += angle;
                else cumDeg = strip0Angle;
                curlLeaf.strips[i].style.transform = `rotateY(${angle.toFixed(3)}deg)`;

                const rad = (cumDeg * Math.PI) / 180;
                stripRads[i] = rad;
                tipX += Math.cos(rad) / STRIP_COUNT;
            }

            const frontShadeAt = (r) => clamp((1 - Math.cos(r)) * 0.11 + Math.max(0, -Math.sin(r)) * 0.14, 0, 0.30);
            const frontSpecAt = (r) => clamp(Math.pow(Math.max(0, Math.sin(-r)), 2.4) * 0.09, 0, 0.09);
            const backShadeAt = (r) => clamp((1 + Math.cos(r)) * 0.11 + Math.max(0, -Math.sin(r)) * 0.12, 0, 0.28);
            const backSpecAt = (r) => clamp(Math.pow(Math.max(0, Math.sin(-r)), 2.4) * 0.08, 0, 0.08);
            const backTint = curlLeaf.isCover ? '' : ', linear-gradient(rgba(96, 80, 56, 0.08), rgba(96, 80, 56, 0.08))';

            for (let i = 0; i < STRIP_COUNT; i++) {
                const r0 = i === 0 ? stripRads[0] * 0.85 : (stripRads[i - 1] + stripRads[i]) * 0.5;
                const r1 = i === STRIP_COUNT - 1 ? stripRads[i] : (stripRads[i] + stripRads[i + 1]) * 0.5;

                const fs0 = frontShadeAt(r0).toFixed(3);
                const fs1 = frontShadeAt(r1).toFixed(3);
                const fp0 = frontSpecAt(r0).toFixed(3);
                const fp1 = frontSpecAt(r1).toFixed(3);
                curlLeaf.frontShades[i].style.background =
                    `linear-gradient(90deg, rgba(0, 0, 0, ${fs0}), rgba(0, 0, 0, ${fs1})), ` +
                    `linear-gradient(90deg, rgba(255, 255, 255, ${fp0}), rgba(255, 255, 255, ${fp1}))`;

                // Note: back slice is rotated 180deg around Y, so its horizontal gradient direction is reversed
                const bs0 = backShadeAt(r1).toFixed(3);
                const bs1 = backShadeAt(r0).toFixed(3);
                const bp0 = backSpecAt(r1).toFixed(3);
                const bp1 = backSpecAt(r0).toFixed(3);
                curlLeaf.backShades[i].style.background =
                    `linear-gradient(90deg, rgba(0, 0, 0, ${bs0}), rgba(0, 0, 0, ${bs1})), ` +
                    `linear-gradient(90deg, rgba(255, 255, 255, ${bp0}), rgba(255, 255, 255, ${bp1}))${backTint}`;
            }

            // Dynamic cast shadow on the underlying static face
            const shadowAlpha = clamp(bend * 0.30, 0, 0.30);
            if (tipX > 0.01 && staticRight && shadowAlpha > 0.008) {
                const u = clamp(tipX * 100, 2, 99);
                const aPeak = (shadowAlpha * (tipX > 0.88 ? 0.55 : 1)).toFixed(3);
                staticRight.shadowEl.style.background =
                    `linear-gradient(90deg, rgba(0, 0, 0, 0) ${Math.max(0, u - 2.5).toFixed(2)}%, rgba(0, 0, 0, ${aPeak}) ${u.toFixed(2)}%, rgba(0, 0, 0, 0) ${Math.min(100, u + 2.2).toFixed(2)}%)`;
            } else if (tipX < -0.01 && staticLeft && shadowAlpha > 0.008) {
                const u = clamp((1 + tipX) * 100, 1, 98);
                const aPeak = (shadowAlpha * (tipX < -0.88 ? 0.55 : 1)).toFixed(3);
                staticLeft.shadowEl.style.background =
                    `linear-gradient(90deg, rgba(0, 0, 0, 0) ${Math.max(0, u - 21).toFixed(2)}%, rgba(0, 0, 0, ${aPeak}) ${u.toFixed(2)}%, rgba(0, 0, 0, 0) ${Math.min(100, u + 1.5).toFixed(2)}%)`;
            }
        }

        function tick(now) {
            const dt = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.05) : (1 / 60);
            lastFrameTime = now;

            let moving = false;

            if (prefersReducedMotion.matches) {
                if (!isDragging) {
                    pos = targetPos;
                    velPos = 0;
                }
                tilt = 0;
                velTilt = 0;
            } else {
                const subSteps = dt > 0.02 ? 2 : 1;
                const stepDt = dt / subSteps;

                for (let s = 0; s < subSteps; s++) {
                    if (!isDragging) {
                        const stiff = isPeeking ? 240 : 250;
                        const damp = isPeeking ? 31 : 31.6;
                        const prevDiff = targetPos - pos;
                        const force = prevDiff * stiff;
                        velPos = (velPos + force * stepDt) * Math.exp(-damp * stepDt);
                        pos += velPos * stepDt;

                        // Prevent overshoot across spread boundaries
                        if ((prevDiff > 0 && pos >= targetPos) || (prevDiff < 0 && pos <= targetPos)) {
                            pos = targetPos;
                            velPos = 0;
                        }
                    }

                    const tiltForce = (targetTilt - tilt) * 140;
                    velTilt = (velTilt + tiltForce * stepDt) * Math.exp(-22 * stepDt);
                    tilt += velTilt * stepDt;
                }

                if (!isDragging) {
                    if (Math.abs(targetPos - pos) < 0.002 && Math.abs(velPos) < 0.015) {
                        pos = targetPos;
                        velPos = 0;
                    } else {
                        moving = true;
                    }
                }

                if (Math.abs(targetTilt - tilt) < 0.002 && Math.abs(velTilt) < 0.01) {
                    tilt = targetTilt;
                    velTilt = 0;
                } else {
                    moving = true;
                }

                if (Math.abs(activeDir - curlDir) > 0.01) {
                    curlDir += (activeDir - curlDir) * Math.min(1, dt * 14);
                    moving = true;
                } else {
                    curlDir = activeDir;
                }
            }

            applyRender();

            if (moving || isDragging) {
                rafId = requestAnimationFrame(tick);
            } else {
                rafId = null;
                lastFrameTime = 0;
                if (spreadIndex < MAX_SPREAD) getCurlLeaf(spreadIndex);
            }
        }

        function startLoop() {
            if (!rafId) {
                lastFrameTime = 0;
                rafId = requestAnimationFrame(tick);
            }
        }

        function goToSpread(nextSpread, withZeroSkew = true, forcedDir = 0) {
            hideCallout();
            const clamped = clamp(Math.round(nextSpread), 0, MAX_SPREAD);
            if (clamped === spreadIndex && Math.abs(pos - clamped) < 0.0005 && Math.abs(targetPos - clamped) < 0.0005 && !isPeeking && !isDragging) {
                return;
            }
            const wasAtRest = Math.abs(pos - Math.round(pos)) < 0.01;
            isPeeking = false;
            activeDir = forcedDir !== 0 ? forcedDir : (clamped >= pos ? 1 : -1);
            if (forcedDir !== 0 || wasAtRest) curlDir = activeDir;
            if (withZeroSkew) skewDir = 0;
            spreadIndex = clamped;
            targetPos = clamped;
            preloadSpread(spreadIndex);
            preloadSpread(spreadIndex + 1);
            preloadSpread(spreadIndex + 2);
            preloadSpread(spreadIndex - 1);
            startLoop();
        }

        stage.addEventListener('pointermove', (e) => {
            const { rect, pw } = getMetrics();
            if (rect.height > 0) {
                const relY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
                const nextTilt = (0.5 - relY) * 7.2;
                if (Math.abs(nextTilt - targetTilt) > 0.01) {
                    targetTilt = nextTilt;
                    startLoop();
                }
            }

            if (isPointerDown) {
                const dx = e.clientX - dragStartX;
                const dy = e.clientY - dragStartY;
                if (!dragMoved && Math.hypot(dx, dy) >= 6) {
                    dragMoved = true;
                    isDragging = true;
                    isPeeking = false;
                    activeDir = dragGrabSide;
                    curlDir = dragGrabSide;
                    skewDir = dragCornerSign;
                    dragStartP = dragGrabSide > 0 ? Math.max(0.002, pos - dragLeaf) : Math.min(0.998, pos - dragLeaf);
                    stage.style.cursor = 'grabbing';
                }
                if (isDragging && pw > 0) {
                    const now = performance.now();
                    const dt = Math.max(0.008, (now - lastDragTime) / 1000);
                    const deltaP = -(e.clientX - lastDragX) / (pw * 1.45);
                    dragVelocityP = deltaP / dt;
                    lastDragX = e.clientX;
                    lastDragTime = now;

                    const rawP = dragStartP - (e.clientX - dragStartX) / (pw * 1.45);
                    const p = clamp(rawP, 0.002, 0.998);
                    pos = dragLeaf + p;
                    targetPos = pos;
                    startLoop();
                }
                return;
            }

            const hit = hitTest(e.clientX, e.clientY);
            stage.classList.toggle('is-hover-interactive', hit.zone !== 'outside');

            if (hit.zone === 'corner' || hit.zone === 'page') {
                stage.style.cursor = hit.zone === 'corner' ? 'grab' : 'pointer';
                if (isPeeking) {
                    isPeeking = false;
                    targetPos = spreadIndex;
                    startLoop();
                }
            } else {
                stage.style.cursor = 'default';
                if (isPeeking) {
                    isPeeking = false;
                    targetPos = spreadIndex;
                    startLoop();
                }
            }
        });

        stage.addEventListener('pointerleave', () => {
            targetTilt = 0;
            stage.classList.remove('is-hover-interactive');
            if (!isDragging) {
                stage.style.cursor = 'default';
                if (isPeeking) {
                    isPeeking = false;
                    targetPos = spreadIndex;
                }
            }
            startLoop();
        });

        stage.addEventListener('pointerdown', (e) => {
            suppressNextRippleClick = false;
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            if (e.target.closest('.ma-details-btn, .ma-callout')) return;
            const hit = hitTest(e.clientX, e.clientY);
            if (hit.zone === 'outside') return;

            stage.focus({ preventScroll: true });
            isPointerDown = true;
            dragMoved = false;
            dragGrabSide = hit.side;
            dragCornerSign = hit.cornerSign;
            dragLeaf = hit.side > 0 ? spreadIndex : spreadIndex - 1;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            lastDragX = e.clientX;
            lastDragTime = performance.now();
            dragVelocityP = 0;

            try { stage.setPointerCapture(e.pointerId); } catch (_) {}
        });

        function finishPointer(e) {
            if (!isPointerDown) return;
            const wasDragging = isDragging;
            isPointerDown = false;
            isDragging = false;
            try { stage.releasePointerCapture(e.pointerId); } catch (_) {}

            if (!wasDragging) {
                const clickLeaf = dragGrabSide > 0 ? spreadIndex : spreadIndex - 1;
                const nextSpread = clamp(spreadIndex + dragGrabSide, 0, MAX_SPREAD);
                if (nextSpread !== spreadIndex && clickLeaf > 0 && clickLeaf < MAX_SPREAD - 1) {
                    playPageFlipSound();
                }
                goToSpread(spreadIndex + dragGrabSide, true);
            } else {
                const p = clamp(pos - dragLeaf, 0, 1);
                const commitForward = dragGrabSide > 0
                    ? (p >= 0.5 || dragVelocityP > 1.1)
                    : !(p <= 0.5 || dragVelocityP < -1.1);
                const next = commitForward ? dragLeaf + 1 : dragLeaf;
                skewDir = dragCornerSign;
                goToSpread(next, false, dragGrabSide);
            }
            suppressNextRippleClick = true;
            setTimeout(() => { suppressNextRippleClick = false; }, 0);

            const hit = hitTest(e.clientX, e.clientY);
            stage.classList.toggle('is-hover-interactive', hit.zone !== 'outside');
            stage.style.cursor = hit.zone === 'corner' ? 'grab' : hit.zone === 'page' ? 'pointer' : 'default';
        }

        stage.addEventListener('pointerup', finishPointer);
        stage.addEventListener('pointercancel', finishPointer);

        // Keyboard navigation (ArrowLeft / ArrowRight / Home / End)
        stage.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                goToSpread(spreadIndex + 1, true);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goToSpread(spreadIndex - 1, true);
            } else if (e.key === 'Home') {
                e.preventDefault();
                pos = Math.min(pos, 1);
                goToSpread(0, true);
            } else if (e.key === 'End') {
                e.preventDefault();
                pos = Math.max(pos, MAX_SPREAD - 1);
                goToSpread(MAX_SPREAD, true);
            }
        });

        // Allow ArrowLeft/ArrowRight when Timeline tab is active and no form input has focus
        window.addEventListener('keydown', (e) => {
            if (e.target.closest('input, textarea, select') || e.target === stage) return;
            const photoContent = document.getElementById('photography-content');
            if (!photoContent || !photoContent.classList.contains('active')) return;
            if (e.key === 'ArrowRight') {
                goToSpread(spreadIndex + 1, true);
            } else if (e.key === 'ArrowLeft') {
                goToSpread(spreadIndex - 1, true);
            }
        });

        applyRender();
        if (MAX_SPREAD > 0) getCurlLeaf(0);
    }

    window.initMemoryAlbum = initMemoryAlbum;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMemoryAlbum);
    } else {
        initMemoryAlbum();
    }

    document.addEventListener('click', (e) => {
        if (e.target.closest('[data-tab="photography"]')) {
            setTimeout(initMemoryAlbum, 60);
        }
    });
})();


/* ==========================================================================
   Shader Card Stories (Auto-Playing Visual Slides & WebGL Liquid Shader)
   Exact match to: https://www.framer.com/marketplace/components/shader-card-stories/
   ========================================================================== */
(function() {
    function initShaderCardStories() {
        const cardEl = document.getElementById('shaderCardStories');
        const canvas = document.getElementById('shaderCardCanvas');
        if (!cardEl || !canvas) return;

        const STORIES = [
            {
                seed: 318.0,
                colors: [
                    [11/255, 31/255, 58/255],
                    [29/255, 70/255, 120/255],
                    [57/255, 116/255, 181/255],
                    [120/255, 163/255, 207/255]
                ]
            },
            {
                seed: 573.0,
                // Refined calm emerald spruce green (matches Framer live site)
                colors: [
                    [10/255, 36/255, 30/255],
                    [22/255, 68/255, 54/255],
                    [42/255, 108/255, 84/255],
                    [95/255, 158/255, 134/255]
                ]
            },
            {
                seed: 745.0,
                // Refined dusty plum/wine (matches Framer live site)
                colors: [
                    [36/255, 12/255, 18/255],
                    [78/255, 24/255, 36/255],
                    [138/255, 48/255, 64/255],
                    [186/255, 96/255, 110/255]
                ]
            }
        ];

        let gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
        if (!gl) {
            console.warn('WebGL2 not supported, fallback to WebGL1');
            gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
            if (!gl) return;
        }

        const vsSource = `#version 300 es
        in vec2 position;
        out vec2 v_uv;
        void main() {
            v_uv = (position + 1.0) * 0.5;
            gl_Position = vec4(position, 0.0, 1.0);
        }`;

        const fsSource = `#version 300 es
        precision highp float;
        in vec2 v_uv;
        out vec4 fragColor;

        uniform vec2 u_resolution;
        uniform float u_time;
        uniform float u_seedA;
        uniform float u_seedB;
        uniform float u_transition;
        uniform vec3 u_colorsA[4];
        uniform vec3 u_colorsB[4];
        uniform float u_speed;
        uniform float u_turbAmp;
        uniform float u_turbFreq;
        uniform float u_turbIter;
        uniform float u_waveFreq;
        uniform float u_scale;
        uniform float u_contrast;
        uniform float u_saturation;
        uniform vec2 u_mouse;
        uniform float u_mouseHover;

        const float GOLDEN_ANGLE = 2.3999632;
        const float TAU = 6.28318530;

        uvec3 hash3(uvec3 v) {
            v = v * 1664525u + 1013904223u;
            v.x += v.y * v.z;
            v.y += v.z * v.x;
            v.z += v.x * v.y;
            v ^= v >> 16u;
            v.x += v.y * v.z;
            v.y += v.z * v.x;
            v.z += v.x * v.y;
            return v;
        }

        vec3 seedRandom(float seedVal) {
            uvec3 s = uvec3(
                floatBitsToUint(seedVal),
                floatBitsToUint(seedVal * 1.5 + 7.31),
                floatBitsToUint(seedVal * 2.7 + 13.37)
            );
            return vec3(hash3(s)) / float(0xFFFFFFFFu);
        }

        vec3 toLinear(vec3 c) {
            return pow(c, vec3(2.2));
        }

        vec3 toSrgb(vec3 c) {
            return pow(clamp(c, 0.0, 1.0), vec3(0.4545));
        }

        vec3 linearToOklab(vec3 c) {
            float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
            float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
            float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
            l = pow(max(l, 0.0), 1.0/3.0);
            m = pow(max(m, 0.0), 1.0/3.0);
            s = pow(max(s, 0.0), 1.0/3.0);
            return vec3(
                0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
                1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
                0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
            );
        }

        vec3 oklabToLinear(vec3 c) {
            float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
            float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
            float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
            l = l * l * l;
            m = m * m * m;
            s = s * s * s;
            return vec3(
                +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
            );
        }

        vec3 oklabToLch(vec3 lab) {
            return vec3(lab.x, length(lab.yz), atan(lab.z, lab.y));
        }

        vec3 lchToOklab(vec3 lch) {
            return vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z));
        }

        vec3 mixLch(vec3 lab0, vec3 lab1, float t) {
            vec3 lch0 = oklabToLch(lab0);
            vec3 lch1 = oklabToLch(lab1);
            if (lch0.y < 0.05) lch0.z = lch1.z;
            if (lch1.y < 0.05) lch1.z = lch0.z;
            float dh = lch1.z - lch0.z;
            if (dh > 3.14159265) dh -= 6.28318530;
            if (dh < -3.14159265) dh += 6.28318530;
            return lchToOklab(vec3(
                mix(lch0.x, lch1.x, t),
                mix(lch0.y, lch1.y, t),
                lch0.z + dh * t
            ));
        }

        vec3 samplePalette(float t, vec3 colors[4]) {
            t = clamp(t, 0.0, 1.0);
            float segment = 1.0 / 3.0;
            int idx = min(int(floor(t / segment)), 2);
            float localT = clamp((t - float(idx) * segment) / segment, 0.0, 1.0);
            
            vec3 c0 = colors[0];
            vec3 c1 = colors[1];
            if (idx == 1) { c0 = colors[1]; c1 = colors[2]; }
            else if (idx == 2) { c0 = colors[2]; c1 = colors[3]; }
            
            vec3 lab0 = linearToOklab(toLinear(c0));
            vec3 lab1 = linearToOklab(toLinear(c1));
            return oklabToLinear(mixLch(lab0, lab1, localT));
        }

        float IGN(vec2 uv) {
            return fract(52.9829189 * fract(dot(uv, vec2(0.06711056, 0.00583715))));
        }

        float evalFluid(vec2 p, float seed, float time) {
            float t = time * 0.3;
            vec3 seedOffset = seedRandom(seed);
            vec3 seedOffset2 = seedRandom(seed + 100.0);
            float seedAngle = seed * GOLDEN_ANGLE;
            vec2 seedPhase = (seedOffset2.xy - 0.5) * TAU;
            
            float cs = cos(seedAngle);
            float sn = sin(seedAngle);
            mat2 rot = mat2(cs, -sn, sn, cs);
            vec2 rp = rot * p;

            float totalVal = 0.0;
            float totalWeight = 0.0;
            int turbIter = int(u_turbIter);
            float freq = 1.0 / max(u_turbFreq, 0.01);
            
            for (float i = 0.0; i < 4.0; i++) {
                float eph = i / 4.0;
                vec2 q = rp * u_scale;
                float a = seedPhase.x;
                float d = seedPhase.y;
                
                for (int j = 2; j < 11; j++) {
                    if (j >= turbIter) break;
                    float fj = float(j);
                    float t1 = t * u_speed;
                    q += u_turbAmp * sin(q.yx / freq * fj + t1 + vec2(a, d) + seedOffset.xy * fj) / fj;
                    a += cos(fj + d * 1.2 + q.x * 2.0 - t1 + seedOffset2.z);
                    d += sin(fj * q.y + a + seedOffset.z + t1 + seedOffset2.y);
                }
                
                float v = 0.5 + 0.5 * sin(length(q.yx + vec2(a, d) * 0.2) * u_waveFreq + i * i + seedOffset.x);
                float weight = smoothstep(0.0, 0.5, eph) * smoothstep(1.0, 0.5, eph);
                totalVal += v * weight;
                totalWeight += weight;
            }
            
            float val = totalVal / max(totalWeight, 0.001);
            return clamp((val - 0.3) / 0.4, 0.0, 1.0);
        }

        void main() {
            vec2 fragCoord = v_uv * u_resolution;
            vec2 r = u_resolution;
            vec2 p = (fragCoord * 2.0 - r) / r.y;

            // Interactive cursor push displacement
            vec2 mouseOffset = (v_uv - u_mouse) * vec2(r.x / r.y, 1.0);
            float mouseDist = length(mouseOffset);
            float pushInfluence = exp(-mouseDist * 3.5) * u_mouseHover;
            p -= mouseOffset * (pushInfluence * 0.3);

            // Evaluate state A
            float valA = evalFluid(p, u_seedA, u_time);
            vec3 colA = samplePalette(valA, u_colorsA);

            // If transitioning, evaluate state B and blend seamlessly
            vec3 col = colA;
            if (u_transition > 0.001) {
                float valB = evalFluid(p, u_seedB, u_time);
                vec3 colB = samplePalette(valB, u_colorsB);
                float easeT = smoothstep(0.0, 1.0, u_transition);
                col = mix(colA, colB, easeT);
            }

            // Apply gentle contrast and saturation
            vec3 lab = linearToOklab(col);
            float C = length(lab.yz) * u_saturation;
            float h = atan(lab.z, lab.y);
            lab.x = clamp((lab.x - 0.5) * u_contrast + 0.5, 0.0, 1.0);
            lab.y = C * cos(h);
            lab.z = C * sin(h);
            col = oklabToLinear(lab);

            // Subtle grain dither
            float dither = IGN(floor(fragCoord));
            col = clamp(col + (dither - 0.5) * 0.02, 0.0, 1.0);

            fragColor = vec4(toSrgb(col), 1.0);
        }`;

        function compileShader(type, src) {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                console.error('Shader compilation error:', gl.getShaderInfoLog(s));
                gl.deleteShader(s);
                return null;
            }
            return s;
        }

        const vs = compileShader(gl.VERTEX_SHADER, vsSource);
        const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
        if (!vs || !fs) return;

        const program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('Program link error:', gl.getProgramInfoLog(program));
            return;
        }

        const quadBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            -1, -1,  1, -1, -1,  1,
            -1,  1,  1, -1,  1,  1
        ]), gl.STATIC_DRAW);

        const posLoc = gl.getAttribLocation(program, 'position');
        const uResLoc = gl.getUniformLocation(program, 'u_resolution');
        const uTimeLoc = gl.getUniformLocation(program, 'u_time');
        const uSeedALoc = gl.getUniformLocation(program, 'u_seedA');
        const uSeedBLoc = gl.getUniformLocation(program, 'u_seedB');
        const uTransLoc = gl.getUniformLocation(program, 'u_transition');
        const uColorsALoc = gl.getUniformLocation(program, 'u_colorsA');
        const uColorsBLoc = gl.getUniformLocation(program, 'u_colorsB');
        const uSpeedLoc = gl.getUniformLocation(program, 'u_speed');
        const uTurbAmpLoc = gl.getUniformLocation(program, 'u_turbAmp');
        const uTurbFreqLoc = gl.getUniformLocation(program, 'u_turbFreq');
        const uTurbIterLoc = gl.getUniformLocation(program, 'u_turbIter');
        const uWaveFreqLoc = gl.getUniformLocation(program, 'u_waveFreq');
        const uScaleLoc = gl.getUniformLocation(program, 'u_scale');
        const uContrastLoc = gl.getUniformLocation(program, 'u_contrast');
        const uSaturationLoc = gl.getUniformLocation(program, 'u_saturation');
        const uMouseLoc = gl.getUniformLocation(program, 'u_mouse');
        const uMouseHoverLoc = gl.getUniformLocation(program, 'u_mouseHover');

        let currentStoryIdx = 0;
        let prevStoryIdx = 0;
        let transitionProgress = 1.0;
        const TRANSITION_DURATION = 900; // ms for crossfade
        let storyProgress = 0;
        const STORY_DURATION = 10000;
        let lastTime = performance.now();
        let isPaused = false;
        let isVisible = false;

        let targetMouse = [0.5, 0.5];
        let currentMouse = [0.5, 0.5];
        let mouseHover = 0.0;
        let targetHover = 0.0;

        cardEl.addEventListener('pointerenter', () => {
            isPaused = true;
            targetHover = 1.0;
        });

        cardEl.addEventListener('pointerleave', () => {
            isPaused = false;
            targetHover = 0.0;
        });

        cardEl.addEventListener('pointermove', (e) => {
            const rect = cardEl.getBoundingClientRect();
            targetMouse[0] = (e.clientX - rect.left) / rect.width;
            targetMouse[1] = 1.0 - (e.clientY - rect.top) / rect.height;
        });

        function setStory(nextIdx) {
            if (nextIdx === currentStoryIdx && transitionProgress >= 1.0) return;
            prevStoryIdx = currentStoryIdx;
            currentStoryIdx = nextIdx;
            transitionProgress = 0.0;
            storyProgress = 0;

            const slides = cardEl.querySelectorAll('.shader-story-slide');
            slides.forEach((s) => {
                const sIdx = parseInt(s.getAttribute('data-story'), 10);
                if (sIdx === currentStoryIdx) {
                    s.classList.remove('exit-up');
                    s.classList.add('active');
                } else if (sIdx === prevStoryIdx) {
                    s.classList.remove('active');
                    s.classList.add('exit-up');
                } else {
                    s.classList.remove('active', 'exit-up');
                }
            });
        }

        window.setShaderStory = setStory;

        const segments = cardEl.querySelectorAll('.shader-progress-segment');
        segments.forEach((seg, i) => {
            seg.addEventListener('click', (e) => {
                e.stopPropagation();
                setStory(i);
            });
        });

        cardEl.addEventListener('click', (e) => {
            if (e.target.closest('.shader-card-action-btn') || e.target.closest('.shader-progress-segment')) return;
            const rect = cardEl.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            if (clickX < rect.width * 0.35) {
                setStory((currentStoryIdx - 1 + STORIES.length) % STORIES.length);
            } else {
                setStory((currentStoryIdx + 1) % STORIES.length);
            }
        });

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = cardEl.clientWidth;
            const h = cardEl.clientHeight;
            if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
                canvas.width = Math.round(w * dpr);
                canvas.height = Math.round(h * dpr);
                gl.viewport(0, 0, canvas.width, canvas.height);
            }
        }

        let storyRaf = 0;
        function render(now) {
            storyRaf = 0;
            if (!isVisible) return;

            const dt = Math.min(now - lastTime, 100);
            lastTime = now;

            if (!isPaused) {
                storyProgress += dt;
                if (storyProgress >= STORY_DURATION) {
                    setStory((currentStoryIdx + 1) % STORIES.length);
                }
            }

            if (transitionProgress < 1.0) {
                transitionProgress = Math.min(1.0, transitionProgress + dt / TRANSITION_DURATION);
            }

            const segments = cardEl.querySelectorAll('.shader-progress-segment');
            segments.forEach((seg, i) => {
                const fill = seg.querySelector('.shader-progress-fill');
                if (!fill) return;
                if (i < currentStoryIdx) {
                    fill.style.width = '100%';
                } else if (i === currentStoryIdx) {
                    const pct = Math.min((storyProgress / STORY_DURATION) * 100, 100);
                    fill.style.width = pct + '%';
                } else {
                    fill.style.width = '0%';
                }
            });

            currentMouse[0] += (targetMouse[0] - currentMouse[0]) * 0.08;
            currentMouse[1] += (targetMouse[1] - currentMouse[1]) * 0.08;
            mouseHover += (targetHover - mouseHover) * 0.08;

            resize();

            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

            gl.uniform2f(uResLoc, canvas.width, canvas.height);
            gl.uniform1f(uTimeLoc, now * 0.001);
            gl.uniform1f(uSeedALoc, STORIES[prevStoryIdx].seed);
            gl.uniform1f(uSeedBLoc, STORIES[currentStoryIdx].seed);
            gl.uniform1f(uTransLoc, transitionProgress);
            gl.uniform3fv(uColorsALoc, new Float32Array(STORIES[prevStoryIdx].colors.flat()));
            gl.uniform3fv(uColorsBLoc, new Float32Array(STORIES[currentStoryIdx].colors.flat()));

            // Calibrated calm speed & subdued elegant saturation
            gl.uniform1f(uSpeedLoc, 0.10);
            gl.uniform1f(uTurbAmpLoc, 0.38);
            gl.uniform1f(uTurbFreqLoc, 0.1);
            gl.uniform1f(uTurbIterLoc, 7.0);
            gl.uniform1f(uWaveFreqLoc, 3.6);
            gl.uniform1f(uScaleLoc, 0.48);
            gl.uniform1f(uContrastLoc, 1.0);
            gl.uniform1f(uSaturationLoc, 0.88);
            gl.uniform2f(uMouseLoc, currentMouse[0], currentMouse[1]);
            gl.uniform1f(uMouseHoverLoc, mouseHover);

            gl.drawArrays(gl.TRIANGLES, 0, 6);
            storyRaf = requestAnimationFrame(render);
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                isVisible = entry.isIntersecting;
                if (isVisible) {
                    lastTime = performance.now();
                    if (!storyRaf) storyRaf = requestAnimationFrame(render);
                } else if (storyRaf) {
                    cancelAnimationFrame(storyRaf);
                    storyRaf = 0;
                }
            });
        }, { threshold: 0.1 });

        observer.observe(cardEl);
        if (isVisible) storyRaf = requestAnimationFrame(render);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initShaderCardStories);
    } else {
        initShaderCardStories();
    }
})();

/* ==========================================================================
   Shader Button (https://framer.com/m/Shader-Button-v12VJe.js@PhehsfTqnG7o5bWDuNUT)
   Liquid Gradient Shader on WebGL2
   ========================================================================== */
/* Pixel Effect Button Engine (Cloned from https://rich-updates-104845.framer.app) */
(function() {
    class Pixel {
        constructor(canvas, ctx, x, y, color, speedMultiplier, delay, maxSizeInteger = 2) {
            this.width = canvas.width;
            this.height = canvas.height;
            this.ctx = ctx;
            this.x = x;
            this.y = y;
            this.color = color;
            this.speed = (Math.random() * 0.8 + 0.1) * speedMultiplier;
            this.size = 0;
            this.sizeStep = Math.random() * 0.4;
            this.minSize = 0.5;
            this.maxSizeInteger = maxSizeInteger;
            this.maxSize = Math.random() * (this.maxSizeInteger - this.minSize) + this.minSize;
            this.delay = delay;
            this.counter = 0;
            this.counterStep = Math.random() * 4 + (this.width + this.height) * 0.01;
            this.isIdle = false;
            this.isReverse = false;
            this.isShimmer = false;
        }

        reset() {
            this.size = 0;
            this.counter = 0;
            this.isIdle = false;
            this.isReverse = false;
            this.isShimmer = false;
        }

        shimmer() {
            if (this.size >= this.maxSize) this.isReverse = true;
            else if (this.size <= this.minSize) this.isReverse = false;
            if (this.isReverse) this.size -= this.speed;
            else this.size += this.speed;
        }

        draw(rippleStart, ripplePos, duration, scale, enableRipple, now, globalAlpha = 1) {
            let rippleBoost = 0;
            if (enableRipple && rippleStart > 0) {
                let elapsed = now - rippleStart;
                let maxDist = duration * 1000;
                if (elapsed <= maxDist + 200) {
                    let travel = elapsed * (Math.max(this.width, this.height) / maxDist);
                    let dx = this.x - ripplePos.x;
                    let dy = this.y - ripplePos.y;
                    let dist = Math.sqrt(dx * dx + dy * dy);
                    let diff = Math.abs(dist - travel);
                    if (diff < 50) {
                        let factor = 1 - diff / 50;
                        let norm = Math.max(0, this.size / this.maxSize);
                        rippleBoost = scale * (factor * factor) * norm;
                    }
                }
            }

            let s = (this.size + rippleBoost) * globalAlpha;
            if (s < 0.1) return;
            let offset = this.maxSizeInteger * 0.5 - s * 0.5;
            this.ctx.fillStyle = this.color;
            this.ctx.fillRect(this.x + offset, this.y + offset, s, s);
        }

        appear(rippleStart, ripplePos, duration, scale, enableRipple, now, globalAlpha = 1) {
            this.isIdle = false;
            if (this.size === 0 && this.counter <= this.delay) {
                this.counter += this.counterStep;
                return;
            }
            if (this.size >= this.maxSize) {
                this.isShimmer = true;
            }
            if (this.isShimmer) {
                this.shimmer();
            } else {
                this.size += this.sizeStep;
            }
            this.draw(rippleStart, ripplePos, duration, scale, enableRipple, now, globalAlpha);
        }

        disappear(rippleStart, ripplePos, duration, scale, enableRipple, now, globalAlpha = 1) {
            this.isShimmer = false;
            this.counter = 0;
            if (this.size <= 0.01) {
                this.isIdle = true;
                this.size = 0;
                return;
            }
            this.size *= 0.92;
            this.draw(rippleStart, ripplePos, duration, scale, enableRipple, now, globalAlpha);
        }
    }

    function initPixelButton() {
        const btn = document.querySelector('.btn-cv-download');
        if (!btn) return;
        const canvas = btn.querySelector('.btn-shader-canvas');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Settings from Framer Component
        const pixelColors = ['#3b82f6', '#60a5fa', '#93c5fd'];
        const pixelSize = 2;
        const pixelGap = 5;
        const speedMultiplier = 35 * 0.001;
        const rippleSettings = { brightness: 1.5, scale: 3, duration: 0.6 };
        const beamSpeedSeconds = 3;

        let pixels = [];
        let isHovered = false;
        let animState = 'idle';
        let animFrame = null;
        let fadeFrame = null;
        let fadeAlpha = 1;
        let lastFrameTime = performance.now();
        let rippleStartTime = 0;
        let ripplePos = { x: 0, y: 0 };
        let rippleTimeout = null;

        let beamAngle = 0;
        let currentSpread = 5;
        let targetSpread = 5;
        let currentOffset = 0;
        let targetOffset = 0;

        function calcDistance(x, y, w, h) {
            let dx = x - w / 2;
            let dy = y - h / 2;
            return Math.sqrt(dx * dx + dy * dy);
        }

        function initPixels() {
            const rect = btn.getBoundingClientRect();
            const w = Math.floor(rect.width);
            const h = Math.floor(rect.height);
            if (w === 0 || h === 0) return;

            canvas.width = w;
            canvas.height = h;
            pixels = [];

            for (let x = 0; x < w; x += pixelGap) {
                for (let y = 0; y < h; y += pixelGap) {
                    const color = pixelColors[Math.floor(Math.random() * pixelColors.length)];
                    const delay = calcDistance(x, y, w, h);
                    pixels.push(new Pixel(canvas, ctx, x, y, color, speedMultiplier, delay, pixelSize));
                }
            }
        }

        function cancelFade() {
            if (fadeFrame) {
                cancelAnimationFrame(fadeFrame);
                fadeFrame = null;
            }
        }

        function renderPixels() {
            const now = performance.now();
            const delta = now - lastFrameTime;
            const targetDelta = 1000 / 60;

            if (delta < targetDelta) {
                animFrame = requestAnimationFrame(renderPixels);
                return;
            }
            lastFrameTime = now - (delta % targetDelta);

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            for (let i = 0; i < pixels.length; i++) {
                if (animState === 'appear') {
                    pixels[i].appear(rippleStartTime, ripplePos, rippleSettings.duration, rippleSettings.scale, true, now, fadeAlpha);
                } else {
                    pixels[i].disappear(rippleStartTime, ripplePos, rippleSettings.duration, rippleSettings.scale, true, now, fadeAlpha);
                }
            }

            const isRippling = rippleStartTime > 0 && (now - rippleStartTime < rippleSettings.duration * 1000 + 200);
            const allIdle = pixels.every(p => p.isIdle);

            if (animState === 'appear' || isRippling || !allIdle || fadeFrame) {
                animFrame = requestAnimationFrame(renderPixels);
            } else {
                animFrame = null;
                animState = 'idle';
            }
        }

        function setAnimState(newState) {
            if (newState === 'appear') {
                cancelFade();
                fadeAlpha = 1;
                animState = 'appear';
                pixels.forEach(p => { if (p.isIdle) p.reset(); });
            } else if (newState === 'disappear') {
                cancelFade();
                animState = 'disappear';
                const fadeStart = performance.now();
                const startAlpha = fadeAlpha;
                function fadeStep(rNow) {
                    const progress = Math.min((rNow - fadeStart) / 250, 1);
                    fadeAlpha = startAlpha * (1 - (1 - Math.pow(1 - progress, 3)));
                    if (progress < 1) {
                        fadeFrame = requestAnimationFrame(fadeStep);
                    } else {
                        fadeAlpha = 0;
                        fadeFrame = null;
                    }
                }
                fadeFrame = requestAnimationFrame(fadeStep);
            }

            if (!animFrame) {
                animFrame = requestAnimationFrame(renderPixels);
            }
        }

        let lastBeamTime = performance.now();
        function animateBeam(time) {
            const delta = (time - lastBeamTime) * 0.001;
            lastBeamTime = time;

            const speed = isHovered ? 0.5 : 1.0;
            const step = (360 / beamSpeedSeconds) * delta * speed;
            beamAngle = (beamAngle + step) % 360;

            currentSpread += (targetSpread - currentSpread) * 0.15;
            currentOffset += (targetOffset - currentOffset) * 0.15;

            btn.style.setProperty('--beam-angle', beamAngle.toFixed(2) + 'deg');
            btn.style.setProperty('--beam-spread', currentSpread.toFixed(2) + '%');
            btn.style.setProperty('--beam-offset', currentOffset.toFixed(2) + 'deg');

            requestAnimationFrame(animateBeam);
        }
        requestAnimationFrame(animateBeam);

        const resizeObserver = new ResizeObserver(() => {
            initPixels();
        });
        resizeObserver.observe(btn);
        initPixels();

        btn.addEventListener('mouseenter', () => {
            isHovered = true;
            targetSpread = 20;
            targetOffset = 95;
            setAnimState('appear');
        });

        btn.addEventListener('mouseleave', () => {
            isHovered = false;
            targetSpread = 5;
            targetOffset = 0;
            btn.classList.remove('is-rippling');
            setAnimState('disappear');
        });

        btn.addEventListener('pointerdown', (e) => {
            const rect = btn.getBoundingClientRect();
            ripplePos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
            rippleStartTime = performance.now();
            btn.classList.add('is-rippling');

            if (rippleTimeout) clearTimeout(rippleTimeout);
            rippleTimeout = setTimeout(() => {
                btn.classList.remove('is-rippling');
                rippleStartTime = 0;
            }, rippleSettings.duration * 1000 + 300);
        });

        btn.addEventListener('pointerup', () => {
            btn.classList.remove('is-rippling');
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPixelButton);
    } else {
        initPixelButton();
    }
})();


/* ==========================================================================
   Cancap Text Animation Engine (Section, Subsection & Description)
   Cloned from: https://cancap-text-pack.framer.website/
   (Extracted & merged directly from Framer script_main.BvODmsfE.mjs into JS/CSS)
   ========================================================================== */
(function() {
    function initNextTaxonomyVisuals() {
        // Cancap Text Animation Pack Engine (Section, Subsection & Description)
        // Cloned from: https://cancap-text-pack.framer.website/
        const sectionConfig = [
            { id: 'about', num: '01', sub: 'Executive Summary', title: 'Professional Summary', highlight: 'Summary' },
            { id: 'experience', num: '02', sub: 'Work Experience', title: 'Work Experience', highlight: 'Experience' },
            { id: 'education', num: '03', sub: 'Formal Education', title: 'Academic Education', highlight: 'Education' },
            { id: 'skills', num: '04', sub: 'Technical Stack', title: 'Technical Skills', highlight: 'Skills' },
            { id: 'other-skills', num: '05', sub: 'Key Capabilities', title: 'Applied Competencies', highlight: 'Competencies' },
            { id: 'language-proficiency', num: '06', sub: 'Global Communication', title: 'Language Proficiency', highlight: 'Proficiency' },
            { id: 'core-competencies', num: '07', sub: 'Infrastructure Pillars', title: 'Core Competencies', highlight: 'Competencies' },
            { id: 'projects', num: '08', sub: 'Featured Showcase', title: 'Featured Projects', highlight: 'Projects' },
            { id: 'portfolio', num: '09', sub: 'Beyond the Resume', title: 'Beyond the Resume', highlight: 'Resume' },
            { id: 'about-myself', num: '10', sub: 'Personal Background', title: 'About Myself', highlight: 'Myself' },
            { id: 'clients', num: '11', sub: 'Client Reviews', title: 'From People I’ve Worked With', highlight: 'Worked' },
            { id: 'quote', num: '12', sub: 'Words of Inspiration', title: 'Favorite Quotes', highlight: 'Quotes' }
        ];

        // 1. Setup Section, Subsection and Split Reveal words
        sectionConfig.forEach(item => {
            const section = document.getElementById(item.id);
            if (!section) return;

            let titleEl = section.querySelector('.section-title');
            if (!titleEl && item.id === 'contact') {
                titleEl = section.querySelector('.contact-info h3');
                if (titleEl) {
                    titleEl.classList.add('section-title');
                }
            }
            if (!titleEl) return;

            // Remove legacy taxonomy badge if exists
            const legacyBadge = section.querySelector('.taxonomy-section-badge');
            if (legacyBadge) legacyBadge.remove();

            // Inject Cancap section number eyebrow
            let headerBlock = section.querySelector('.cancap-section-header');
            if (!headerBlock) {
                headerBlock = document.createElement('div');
                headerBlock.className = 'cancap-section-header';
                headerBlock.setAttribute('aria-hidden', 'true');
                titleEl.parentNode.insertBefore(headerBlock, titleEl);
            }
            headerBlock.innerHTML = `
                <div class="cancap-eyebrow">${item.num} / 12</div>
            `;

            // Apply Cancap Split Reveal markup
            const words = item.title.split(' ');
            let wordIdx = 0;
            titleEl.innerHTML = words.map(w => {
                const cleanWord = w.replace(/[^\w]/g, '').toLowerCase();
                const isHighlight = item.highlight && cleanWord === item.highlight.toLowerCase();
                return `
                    <span class="cancap-word-wrap">
                        <span class="cancap-word-mask">
                            <span class="cancap-word${isHighlight ? ' cancap-highlight' : ''}" style="--w-idx: ${wordIdx++};">${w}</span>
                        </span>
                    </span>
                `;
            }).join(' ');

            // Prepare section description for Cancap scroll reveal
            let descEl = section.querySelector('.section-description, .experience-description, .education-description, .skills-description, .other-skills-description, .language-proficiency-description, .core-competencies-description');
            if (!descEl && item.id === 'contact') {
                descEl = section.querySelector('.contact-info > p');
            }

            if (descEl) {
                descEl.classList.add('cancap-description');
            }

            // Hide old redundant badge in clients if present
            if (item.id === 'clients') {
                const oldLoomBadge = section.querySelector('.loom-badge');
                if (oldLoomBadge) oldLoomBadge.style.display = 'none';
            }
        });

        // 2. Wrap any other section-titles
        document.querySelectorAll('.section-title').forEach(title => {
            if (title.offsetParent === null && title.style.display === 'none') return;
            if (!title.querySelector('.cancap-word')) {
                const text = title.textContent.trim();
                if (!text) return;
                const words = text.split(' ');
                let idx = 0;
                title.innerHTML = words.map((w, i) => {
                    const isHighlight = i === words.length - 1;
                    return `
                    <span class="cancap-word-wrap">
                        <span class="cancap-word-mask">
                            <span class="cancap-word${isHighlight ? ' cancap-highlight' : ''}" style="--w-idx: ${idx++};">${w}</span>
                        </span>
                    </span>
                `;
                }).join(' ');
            }
        });

        // 3. Direct IntersectionObserver for Cancap scroll reveal
        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const section = entry.target.closest('section') || entry.target.parentElement;
                const words = entry.target.querySelectorAll('.cancap-word');
                const desc = section ? section.querySelector('.cancap-description, .section-description, .experience-description, .education-description, .skills-description, .other-skills-description, .language-proficiency-description, .core-competencies-description') : null;

                if (entry.isIntersecting) {
                    if (section) section.classList.add('cancap-inview');
                    entry.target.classList.add('cancap-inview');
                    words.forEach(w => w.classList.add('revealed'));
                    if (desc) desc.classList.add('revealed');
                } else {
                    const rect = entry.target.getBoundingClientRect();
                    if (rect.top > window.innerHeight) {
                        if (section) section.classList.remove('cancap-inview');
                        entry.target.classList.remove('cancap-inview');
                        words.forEach(w => w.classList.remove('revealed'));
                        if (desc) desc.classList.remove('revealed');
                    }
                }
            });
        }, {
            threshold: 0.12,
            rootMargin: '0px 0px -6% 0px'
        });

        // Directly observe every section-title
        document.querySelectorAll('.section-title').forEach(title => {
            revealObserver.observe(title);

            // Immediate reveal check if visible on load
            const r = title.getBoundingClientRect();
            if (r.top < window.innerHeight * 0.9 && r.bottom > 0) {
                const sec = title.closest('section') || title.parentElement;
                if (sec) sec.classList.add('cancap-inview');
                title.classList.add('cancap-inview');
                title.querySelectorAll('.cancap-word').forEach(w => w.classList.add('revealed'));
                const desc = sec ? sec.querySelector('.cancap-description, .section-description, .experience-description, .education-description, .skills-description, .other-skills-description, .language-proficiency-description, .core-competencies-description') : null;
                if (desc) desc.classList.add('revealed');
            }
        });

        // Click to explore scroll indicator smoothly jumps to about
        const scrollExplore = document.querySelector('.hero-section .scroll-indicator');
        if (scrollExplore && !scrollExplore.dataset.bound) {
            scrollExplore.dataset.bound = 'true';
            scrollExplore.addEventListener('click', () => {
                scrollToSection('about');
            });
        }
    }

    /* ==========================================================================
       Hero Social App Icons & Mascot Click Sound Effects
       ========================================================================== */
    let globalAudioCtx = null;
    let socialClickBuffer = null;
    let socialAudioPool = null;
    let socialAudioPoolIdx = 0;
    const socialSoundUrl = 'assets/audio/social_media-click.mp3';

    let mascotClickBuffer = null;
    let mascotAudioPool = null;
    let mascotAudioPoolIdx = 0;
    const mascotSoundUrl = 'assets/audio/muscot-click.mp3';

    function getSharedAudioContext() {
        if (!globalAudioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) globalAudioCtx = new AudioCtx();
        }
        if (globalAudioCtx && globalAudioCtx.state === 'suspended') {
            globalAudioCtx.resume().catch(() => {});
        }
        return globalAudioCtx;
    }

    function playSocialClickSound() {
        try {
            const ctx = getSharedAudioContext();
            if (ctx && socialClickBuffer) {
                const src = ctx.createBufferSource();
                src.buffer = socialClickBuffer;
                src.connect(ctx.destination);
                src.start(0);
                return;
            }

            if (!socialAudioPool) {
                socialAudioPool = Array.from({ length: 4 }, () => new Audio(socialSoundUrl));
            }
            const audio = socialAudioPool[socialAudioPoolIdx];
            socialAudioPoolIdx = (socialAudioPoolIdx + 1) % socialAudioPool.length;
            audio.currentTime = 0;
            audio.play().catch(() => {});
        } catch (err) {}
    }

    function playMascotClickSound() {
        try {
            const ctx = getSharedAudioContext();
            if (ctx && mascotClickBuffer) {
                const src = ctx.createBufferSource();
                src.buffer = mascotClickBuffer;
                src.connect(ctx.destination);
                src.start(0);
                return;
            }

            if (!mascotAudioPool) {
                mascotAudioPool = Array.from({ length: 4 }, () => new Audio(mascotSoundUrl));
            }
            const audio = mascotAudioPool[mascotAudioPoolIdx];
            mascotAudioPoolIdx = (mascotAudioPoolIdx + 1) % mascotAudioPool.length;
            audio.currentTime = 0;
            audio.play().catch(() => {});
        } catch (err) {}
    }

    // Export globally for mascot or other components (backwards-compatible alias included)
    window.playMascotClickSound = playMascotClickSound;
    window.playRecentClickSound = playMascotClickSound;

    function initHeroSocialClickSound() {
        // Preload social audio buffer
        fetch(socialSoundUrl)
            .then(res => res.arrayBuffer())
            .then(arrayBuf => {
                const ctx = getSharedAudioContext();
                if (ctx) {
                    ctx.decodeAudioData(arrayBuf, decoded => {
                        socialClickBuffer = decoded;
                    });
                }
            })
            .catch(() => {
                if (!socialAudioPool) {
                    socialAudioPool = Array.from({ length: 4 }, () => new Audio(socialSoundUrl));
                }
            });

        // Preload mascot audio buffer
        fetch(mascotSoundUrl)
            .then(res => res.arrayBuffer())
            .then(arrayBuf => {
                const ctx = getSharedAudioContext();
                if (ctx) {
                    ctx.decodeAudioData(arrayBuf, decoded => {
                        mascotClickBuffer = decoded;
                    });
                }
            })
            .catch(() => {
                if (!mascotAudioPool) {
                    mascotAudioPool = Array.from({ length: 4 }, () => new Audio(mascotSoundUrl));
                }
            });

        const icons = document.querySelectorAll('.hero-app-icon');
        icons.forEach(icon => {
            if (icon.dataset.clickSoundBound) return;
            icon.dataset.clickSoundBound = 'true';
            icon.addEventListener('pointerdown', (e) => {
                if (e.button === 0) playSocialClickSound();
            });
            icon.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') playSocialClickSound();
            });
        });
    }

    /* ==========================================================================
       Hero CTA Buttons ("Know More" & "Hire Me"): Sound-On-Click
       ========================================================================== */
    function initHeroButtonsClickSound() {
        const soundUrl = 'assets/audio/hero_button-click.mp3';
        let audioCtx = null;
        let clickBuffer = null;

        function getAudioContext() {
            if (!audioCtx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) audioCtx = new AudioCtx();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            return audioCtx;
        }

        fetch(soundUrl)
            .then(res => res.arrayBuffer())
            .then(buf => {
                const ctx = getAudioContext();
                if (ctx) {
                    ctx.decodeAudioData(buf, decoded => {
                        clickBuffer = decoded;
                    });
                }
            })
            .catch(() => {});

        let audioPool = null;
        let poolIdx = 0;

        function playFramerClick() {
            try {
                const ctx = getAudioContext();
                if (ctx && clickBuffer) {
                    const src = ctx.createBufferSource();
                    src.buffer = clickBuffer;
                    src.connect(ctx.destination);
                    src.start(0);
                } else {
                    if (!audioPool) {
                        audioPool = Array.from({ length: 4 }, () => new Audio(soundUrl));
                    }
                    const audio = audioPool[poolIdx];
                    poolIdx = (poolIdx + 1) % audioPool.length;
                    audio.currentTime = 0;
                    audio.play().catch(() => {});
                }
            } catch (e) {}
        }

        const buttons = document.querySelectorAll('.hero-btn-know-more, .hero-btn-hire-me');
        buttons.forEach(btn => {
            if (btn.dataset.clickSoundBound) return;
            btn.dataset.clickSoundBound = 'true';
            btn.addEventListener('pointerdown', (e) => {
                if (e.button === 0) playFramerClick();
            });
            btn.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') playFramerClick();
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initNextTaxonomyVisuals();
            initHeroSocialClickSound();
            initHeroButtonsClickSound();
        });
    } else {
        initNextTaxonomyVisuals();
        initHeroSocialClickSound();
        initHeroButtonsClickSound();
    }
})();

/* ==========================================================================
   About Myself Section: Framer "Hex Glass" Shader Background (Ribs Style)
   Reference: https://omnium-labs-hex-glass.framer.website/
   ========================================================================== */
function initAboutMyselfColorBendBg() {
    const canvas = document.getElementById('aboutMyselfBgCanvas');
    const section = document.getElementById('about-myself');
    if (!canvas || !section) return;
    if (section.dataset.hexGlassInitialized) return;
    section.dataset.hexGlassInitialized = 'true';

    const gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        powerPreference: 'high-performance'
    });
    if (!gl) return;

    const vsSource = `
        attribute vec2 aPosition;
        void main() {
            gl_Position = vec4(aPosition, 0.0, 1.0);
        }
    `;

    const fsSource = `
        precision highp float;
        uniform vec2 uRes;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uDensity, uRefract, uBevel, uGrain, uShape, uMouseAmt, uSeam, uShine, uVignette, uIrreg, uWarp, uLight;
        uniform vec3 uC0, uC1, uC2, uC3;

        float hash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }

        float g(vec2 p, vec2 c, float r) {
            vec2 d = p - c;
            return exp(-dot(d, d) / (r * r));
        }

        // Lava lamp fluid behind the glass: 6 undulating blobs
        vec3 field(vec2 p) {
            float a = uRes.x / uRes.y, t = uTime;
            vec2 c = vec2(a * 0.5, 0.5), q = p - c;
            float amp = uWarp * 0.02 + uWarp * uWarp * 0.22;
            for (int i = 1; i <= 5; i++) {
                float fi = float(i);
                q = mat2(0.809, 0.588, -0.588, 0.809) * q;
                q.x += amp * cos(fi * 2.2 * q.y + t * 0.35 + fi);
                q.y += amp * sin(fi * 2.2 * q.x - t * 0.3 + fi * 1.7);
            }
            p = c - q;
            float v = 0.0;
            for (int i = 0; i < 6; i++) {
                float fi = float(i);
                float h1 = fract(sin(fi * 12.9898) * 43758.5);
                float h2 = fract(sin(fi * 78.233) * 43758.5);
                vec2 b = vec2(a * (0.12 + 0.76 * h1 + 0.06 * sin(t * 0.11 + fi)), 0.5 + 0.48 * sin(t * (0.09 + 0.05 * h2) + fi * 2.1));
                v += 0.55 * g(p, b, 0.13 + 0.09 * h2 + 0.03 * sin(t * 0.2 + fi * 3.0));
            }
            v += uMouseAmt * 0.6 * g(p, uMouse, 0.2);
            vec3 col = mix(uC0, uC1, smoothstep(0.0, 0.5, v));
            col = mix(col, uC2, smoothstep(0.25, 0.9, v));
            return mix(col, uC3, smoothstep(0.7, 1.6, v));
        }

        void main() {
            vec2 frag = gl_FragCoord.xy;
            vec2 uv = frag / uRes.y;
            vec2 q = uv * uDensity;
            q += uIrreg * 0.35 * vec2(sin(q.y * 0.7 + sin(q.x * 0.4) * 1.3), cos(q.x * 0.6 + sin(q.y * 0.5) * 1.1));

            vec2 gv, dir, push;
            float e;
            if (uShape < 0.5) {
                vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
                vec2 A = mod(q, r) - h, B = mod(q - h, r) - h;
                gv = dot(A, A) < dot(B, B) ? A : B;
                vec2 ap = abs(gv);
                e = max(dot(ap, vec2(0.5, 0.8660254)), ap.x) * 2.0;
                dir = gv / max(length(gv), 1e-4);
                push = dir * pow(e, 1.8);
            } else if (uShape < 1.5) {
                gv = fract(q) - 0.5;
                e = max(abs(gv.x), abs(gv.y)) * 2.0;
                dir = abs(gv.x) > abs(gv.y) ? vec2(sign(gv.x), 0.0) : vec2(0.0, sign(gv.y));
                push = sign(gv) * pow(abs(gv) * 2.0, vec2(1.8));
            } else {
                // Shape: Ribs (vertical fluted glass)
                gv = vec2(fract(q.x) - 0.5, 0.0);
                e = abs(gv.x) * 2.0;
                dir = vec2(sign(gv.x), 0.0);
                push = vec2(sign(gv.x) * pow(abs(gv.x) * 2.0, 1.8), 0.0);
            }
            vec2 id = q - gv;

            // Glass refraction
            float rnd = hash(id);
            vec2 sp = uv + (push * uRefract * 1.7 * (0.8 + 0.4 * rnd) + (vec2(rnd, hash(id + 7.0)) - 0.5) * uIrreg * 0.3) / uDensity;
            vec3 col = field(sp);

            // Bevel lighting and specular shine
            float s = smoothstep(1.0 - uBevel, 1.0, e);
            vec3 N = normalize(vec3(dir * s * 0.7 + gv * 0.35, 1.0));
            float a = uRes.x / uRes.y;
            vec3 L = normalize(vec3(-0.45 + (uMouse.x / a - 0.5) * 0.8 * uMouseAmt, 0.55 + (uMouse.y - 0.5) * 0.8 * uMouseAmt, 0.7));
            float sh = dot(N, L) - L.z;
            col *= 1.0 + uLight * sh * (sh < 0.0 ? 0.35 : 1.0);
            float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * s * s;
            col += uC3 * spec * uShine;
            col *= mix(1.0, 1.0 - uSeam, smoothstep(0.975, 1.0, e));

            // Vignette and subtle grain
            vec2 vg = frag / uRes - 0.5;
            col *= 1.0 - dot(vg, vg) * uVignette * 1.5;
            col += (hash(frag + fract(uTime) * 100.0) - 0.5) * uGrain * 0.15;

            gl_FragColor = vec4(col, 1.0);
        }
    `;

    function compileShader(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(s));
            gl.deleteShader(s);
            return null;
        }
        return s;
    }

    const vs = compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(prog));
        return;
    }
    gl.useProgram(prog);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(prog, 'aPosition');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const getU = name => gl.getUniformLocation(prog, name);
    const uniforms = {
        res: getU('uRes'),
        time: getU('uTime'),
        mouse: getU('uMouse'),
        density: getU('uDensity'),
        refract: getU('uRefract'),
        bevel: getU('uBevel'),
        grain: getU('uGrain'),
        shape: getU('uShape'),
        mouseAmt: getU('uMouseAmt'),
        seam: getU('uSeam'),
        shine: getU('uShine'),
        vignette: getU('uVignette'),
        irreg: getU('uIrreg'),
        warp: getU('uWarp'),
        light: getU('uLight'),
        c0: getU('uC0'),
        c1: getU('uC1'),
        c2: getU('uC2'),
        c3: getU('uC3')
    };

    // Preset matching Framer Hex Glass "Ribs" style
    const settings = {
        shape: 2.0,            // 2 = Ribs
        background: '#0C0602', // Warm deep dark bronze/obsidian
        glow: '#FF8A2A',       // Amber / orange glow
        cellSize: 56,          // Ribs flute width
        strength: 1.0,         // Glow strength
        refraction: 0.35,      // Glass refraction
        glowShape: 0.45,       // Fluid warp
        bevel: 0.25,           // Bevel rim width
        light: 0.06,           // Cell surface lighting
        shine: 0.05,           // Specular highlight
        irregular: 0.0,        // Even flutes
        speed: 1.0,            // Motion speed
        mouse: 0.6,            // Mouse follow intensity
        grain: 0.22,           // Film grain
        vignette: 0.55,        // Vignette
        seam: 0.0              // Seam thickness
    };

    function parseColor(hex) {
        if (!hex || typeof hex !== 'string') return [0, 0, 0];
        hex = hex.trim().replace(/^#/, '');
        if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        if (hex.length >= 6) {
            return [
                parseInt(hex.slice(0, 2), 16) / 255,
                parseInt(hex.slice(2, 4), 16) / 255,
                parseInt(hex.slice(4, 6), 16) / 255
            ];
        }
        return [0, 0, 0];
    }

    let targetMouseX = -1;
    let targetMouseY = 0.5;
    let mouseX = -1;
    let mouseY = 0.5;
    let simTime = 20.0;
    let lastTime = performance.now();
    let animId = null;
    let isVisible = true;

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = section.offsetWidth || window.innerWidth;
        const h = section.offsetHeight || 600;
        const rw = Math.max(1, Math.round(w * dpr));
        const rh = Math.max(1, Math.round(h * dpr));
        if (canvas.width !== rw || canvas.height !== rh) {
            canvas.width = rw;
            canvas.height = rh;
            gl.viewport(0, 0, rw, rh);
        }
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    function onPointerMove(e) {
        const rect = section.getBoundingClientRect();
        if (rect.height > 0) {
            targetMouseX = (e.clientX - rect.left) / rect.height;
            targetMouseY = 1.0 - (e.clientY - rect.top) / rect.height;
        }
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    function render(now) {
        if (!isVisible) {
            animId = null;
            return;
        }

        const dt = Math.min((now - (lastTime || now)) / 1000, 0.1);
        lastTime = now;
        simTime += dt * settings.speed;

        const aspect = canvas.width / Math.max(1, canvas.height);
        if (mouseX < 0) {
            mouseX = targetMouseX = aspect * 0.5;
            mouseY = targetMouseY = 0.5;
        }
        mouseX += (targetMouseX - mouseX) * 0.05;
        mouseY += (targetMouseY - mouseY) * 0.05;

        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const baseBg = isLight ? [0.98, 0.97, 0.95] : parseColor(settings.background);
        const baseGlow = isLight ? [0.90, 0.52, 0.18] : parseColor(settings.glow);
        const strength = isLight ? 0.35 : settings.strength;

        const s = 0.35 + 0.65 * strength;
        const c3 = baseGlow.map(v => v * s);
        const c0 = baseBg;
        const c1 = c0.map((v, i) => v + (c3[i] - v) * 0.23);
        const c2 = c0.map((v, i) => v + (c3[i] - v) * 0.56);

        const density = (section.clientHeight || 600) / Math.max(8, settings.cellSize);

        gl.uniform2f(uniforms.res, canvas.width, canvas.height);
        gl.uniform1f(uniforms.time, simTime);
        gl.uniform2f(uniforms.mouse, mouseX, mouseY);
        gl.uniform1f(uniforms.density, density);
        gl.uniform1f(uniforms.refract, settings.refraction);
        gl.uniform1f(uniforms.bevel, settings.bevel);
        gl.uniform1f(uniforms.grain, settings.grain);
        gl.uniform1f(uniforms.shape, settings.shape);
        gl.uniform1f(uniforms.mouseAmt, prefersReduced ? 0.0 : settings.mouse);
        gl.uniform1f(uniforms.seam, settings.seam);
        gl.uniform1f(uniforms.shine, settings.shine);
        gl.uniform1f(uniforms.vignette, settings.vignette);
        gl.uniform1f(uniforms.irreg, settings.irregular);
        gl.uniform1f(uniforms.warp, settings.glowShape);
        gl.uniform1f(uniforms.light, settings.light);

        gl.uniform3fv(uniforms.c0, new Float32Array(c0));
        gl.uniform3fv(uniforms.c1, new Float32Array(c1));
        gl.uniform3fv(uniforms.c2, new Float32Array(c2));
        gl.uniform3fv(uniforms.c3, new Float32Array(c3));

        gl.drawArrays(gl.TRIANGLES, 0, 3);

        animId = requestAnimationFrame(render);
    }

    // Optimization: Pause when out of view (Framer Hex Glass feature)
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            isVisible = entry.isIntersecting;
            if (isVisible && !animId) {
                lastTime = performance.now();
                animId = requestAnimationFrame(render);
            }
        });
    }, { threshold: 0.05 });
    observer.observe(section);

    animId = requestAnimationFrame(render);
}
// Alias for backward compatibility
const initAboutMyselfHexGlassBg = initAboutMyselfColorBendBg;

/* ==========================================================================
   About Myself Text Animate Component (blurInUp word-by-word reveal)
   Reference: https://text-animate.framer.website/showcase
   ========================================================================== */
function initAboutMyselfTextAnimate() {
    const section = document.getElementById('about-myself');
    if (!section) return;
    const content = section.querySelector('.about-myself__content');
    if (!content || content.dataset.textAnimateInit) return;
    content.dataset.textAnimateInit = 'true';

    // Wrap plain words with Text Animate blurInUp markup and sequential stagger indexes
    function wrapParagraphWords(pEl, startIndex, { openQuote = false, closeQuote = false } = {}) {
        if (!pEl) return startIndex;
        const text = pEl.textContent.trim().replace(/\s+/g, ' ');
        if (!text) return startIndex;
        const words = text.split(' ');
        pEl.innerHTML = words.map((w, i) => {
            let word = w;
            if (openQuote && i === 0) {
                word = '<span class="nr-quote-mark nr-quote-mark--open" aria-hidden="true">&ldquo;</span>' + word.replace(/^["“]+/, '');
            }
            if (closeQuote && i === words.length - 1) {
                word = word.replace(/["”]+$/, '') + '<span class="nr-quote-mark nr-quote-mark--close" aria-hidden="true">&rdquo;</span>';
            }
            return `<span class="ta-word" style="--w-idx: ${startIndex + i};">${word}</span>`;
        }).join(' ');
        return startIndex + words.length;
    }

    // Wrap desktop paragraph
    const desktopP = content.querySelector('p.desktop-only');
    if (desktopP) {
        wrapParagraphWords(desktopP, 0, { openQuote: true, closeQuote: true });
    }

    // Wrap mobile paragraphs in a continuous sequence
    const mobileP1 = content.querySelector('p.mobile-only1');
    const mobileP2 = content.querySelector('p.mobile-only2');
    const mobilePs = mobileP1
        ? [mobileP1, mobileP2].filter(Boolean)
        : [...content.querySelectorAll('p:not(.desktop-only)')];
    let nextIdx = 0;
    mobilePs.forEach((p, idx) => {
        nextIdx = wrapParagraphWords(p, nextIdx, {
            openQuote: idx === 0,
            closeQuote: idx === mobilePs.length - 1
        });
    });

    // Viewport intersection observer to trigger the blurInUp animation
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                content.classList.add('ta-inview');
            } else {
                const rect = entry.target.getBoundingClientRect();
                if (rect.top > window.innerHeight) {
                    content.classList.remove('ta-inview');
                }
            }
        });
    }, {
        threshold: 0.15,
        rootMargin: '0px 0px -5% 0px'
    });

    observer.observe(section);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initAboutMyselfColorBendBg();
        initAboutMyselfTextAnimate();
    });
} else {
    initAboutMyselfColorBendBg();
    initAboutMyselfTextAnimate();
}


/* ==========================================================================
   Testimonial Swipe Projects Deck Engine
   Reference: https://testimonialswipe.framer.website/
   ========================================================================== */
(function() {
    function initProjectsSwipeDeck() {
        const stage = document.getElementById('projectDeckStage');
        const deckCol = document.getElementById('tsDeckCol');
        if (!stage || !deckCol || stage.dataset.initialized) return;
        stage.dataset.initialized = 'true';

        const currIdxEl = document.getElementById('tsCurrIdx');
        const totalCountEl = document.getElementById('tsTotalCount');
        const headlineEl = document.getElementById('tsHeadline');
        const quoteEl = document.getElementById('tsQuote');
        const authorNameEl = document.getElementById('tsAuthorName');
        const authorRoleEl = document.getElementById('tsAuthorRole');
        const linkEl = document.getElementById('tsLink');
        const prevBtn = document.getElementById('tsPrevBtn');
        const nextBtn = document.getElementById('tsNextBtn');
        const ringFill = document.getElementById('tsRingFill');

        const PROJECTS = [
            {
                badge: "Network Architecture",
                title: "Enterprise Core Network Redesign",
                tag: "Cisco IOS · VLAN Routing · Firewalls",
                headline: "Enterprise Core Network Redesign & Zero-Downtime Deployment",
                quote: "“Complete overhaul of corporate routing, switching, and firewall architecture with multi-VLAN segmentation and redundant gateway failover.”",
                author: "Robin Hossain",
                role: "Network Architecture & Infrastructure Lead",
                link: "#",
                image: "https://images.pexels.com/photos/1181675/pexels-photo-1181675.jpeg?w=800&h=1000&fit=crop"
            },
            {
                badge: "Cybersecurity",
                title: "Full-Spectrum Vulnerability Audit",
                tag: "Pen Testing · ISO 27001 · Threat Hunting",
                headline: "Full-Spectrum Vulnerability Audit & Defense Hardening",
                quote: "“End-to-end security audit and penetration testing across organizational IT infrastructure, remediating critical attack vectors and ensuring policy compliance.”",
                author: "Robin Hossain",
                role: "Cybersecurity Analyst & Penetration Tester",
                link: "#",
                image: "https://images.pexels.com/photos/60504/security-protection-anti-virus-software-60504.jpeg?w=800&h=1000&fit=crop"
            },
            {
                badge: "Operations & DevOps",
                title: "Automated Data Center Monitoring",
                tag: "Prometheus · Grafana · Telemetry",
                headline: "Automated Data Center Monitoring & Incident Alerting",
                quote: "“Engineered a unified real-time observability pipeline tracking temperature, power efficiency, and rack server health with zero missed anomalies.”",
                author: "Robin Hossain",
                role: "Systems Administrator & DevOps Engineer",
                link: "#",
                image: "https://images.pexels.com/photos/325229/pexels-photo-325229.jpeg?w=800&h=1000&fit=crop"
            },
            {
                badge: "Cloud Infrastructure",
                title: "Hybrid Cloud Migration & Containers",
                tag: "Docker · VMware · Hybrid Cloud",
                headline: "Hybrid Cloud Migration & Containerized Workloads",
                quote: "“Transitioned legacy on-premise application servers into a scalable hybrid cloud architecture, cutting provisioning overhead by 65%.”",
                author: "Robin Hossain",
                role: "Cloud Solutions & Systems Architect",
                link: "#",
                image: "https://images.pexels.com/photos/1181354/pexels-photo-1181354.jpeg?w=800&h=1000&fit=crop"
            },
            {
                badge: "Security & Access",
                title: "Zero-Trust Remote Workforce VPN",
                tag: "Zero-Trust · IPsec VPN · MFA Security",
                headline: "Zero-Trust Remote Workforce & IPsec Mesh VPN",
                quote: "“Architected encrypted zero-trust gateways with multi-factor authentication, ensuring seamless and protected connectivity for distributed operations.”",
                author: "Robin Hossain",
                role: "Information Security Specialist",
                link: "#",
                image: "https://images.pexels.com/photos/3861969/pexels-photo-3861969.jpeg?w=800&h=1000&fit=crop"
            }
        ];

        const count = PROJECTS.length;
        if (totalCountEl) totalCountEl.textContent = `/ 0${count}`;

        let order = Array.from({ length: count }, (_, i) => i);
        let isFlying = false;
        let isPaused = false;
        let isIntersecting = false;
        let autoplayTimer = null;
        let animStart = null;
        const AUTOPLAY_DURATION = 6000;
        const CIRCLE_CIRCUMFERENCE = 295.3;

        function getStackTransform(depthIndex) {
            if (depthIndex <= 0) return { x: 0, y: 0, r: 0, s: 1, o: 1 };
            const tilt = 5;
            const spread = 28;
            const maxDepth = 3;
            const side = depthIndex % 2 === 1 ? 1 : -1;
            const tier = Math.ceil(depthIndex / 2);
            return {
                x: side * spread * tier,
                y: spread * 0.22 * tier,
                r: side * tilt * tier,
                s: 1 - 0.045 * depthIndex,
                o: depthIndex <= maxDepth ? 1 : 0
            };
        }

        deckCol.innerHTML = '';
        const cardElements = PROJECTS.map((p, idx) => {
            const card = document.createElement('div');
            card.className = 'ts-card';
            card.dataset.index = idx;
            card.innerHTML = `
                <div class="ts-card-inner">
                    <img class="ts-card-img" src="${p.image}" alt="${p.title}" draggable="false" loading="lazy" />
                    <div class="ts-card-scrim"></div>
                    <div class="ts-card-badge">${p.badge}</div>
                    <div class="ts-card-footer">
                        <div class="ts-card-title">${p.title}</div>
                        <div class="ts-card-tag">${p.tag}</div>
                    </div>
                </div>
            `;
            deckCol.appendChild(card);
            return card;
        });

        function updateDeck(immediate = false) {
            const topIdx = order[0];
            const project = PROJECTS[topIdx];

            if (currIdxEl) currIdxEl.textContent = `0${topIdx + 1}`;
            
            [headlineEl, quoteEl].forEach(el => {
                if (el) {
                    el.classList.remove('ts-rise');
                    void el.offsetWidth;
                    el.classList.add('ts-rise');
                }
            });

            if (headlineEl) headlineEl.textContent = project.headline;
            if (quoteEl) quoteEl.textContent = project.quote;
            if (authorNameEl) authorNameEl.textContent = project.author;
            if (authorRoleEl) authorRoleEl.textContent = project.role;
            if (linkEl) linkEl.href = project.link;

            order.forEach((projIdx, depth) => {
                const card = cardElements[projIdx];
                const stack = getStackTransform(depth);

                card.style.transition = immediate ? 'none' : 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease';
                card.style.transform = `translate3d(${stack.x}px, ${stack.y}px, 0) rotate(${stack.r}deg) scale(${stack.s})`;
                card.style.opacity = stack.o;
                card.style.zIndex = 100 - depth;
                card.style.pointerEvents = depth === 0 ? 'auto' : 'none';
            });
        }

        function launch(dir = -1) {
            if (isFlying || order.length < 2) return;
            isFlying = true;
            resetAutoplayRing();

            const topIdx = order[0];
            const topCard = cardElements[topIdx];
            const flightDuration = 550;

            topCard.style.transition = `transform ${flightDuration}ms cubic-bezier(0.32, 0.72, 0.24, 1), opacity ${flightDuration * 0.85}ms ease`;
            topCard.style.transform = `translate3d(${dir * 460}px, -24px, 0) rotate(${dir * 14}deg)`;
            topCard.style.opacity = '0';
            topCard.style.zIndex = '200';

            setTimeout(() => {
                const [first, ...rest] = order;
                order = [...rest, first];
                topCard.style.transition = 'none';
                topCard.style.transform = '';
                topCard.style.opacity = '';
                isFlying = false;
                updateDeck();
                startAutoplay();
            }, flightDuration + 50);
        }

        function advance() {
            if (isFlying || order.length < 2) return;
            resetAutoplayRing();
            const [first, ...rest] = order;
            order = [...rest, first];
            updateDeck();
            startAutoplay();
        }

        function rewind() {
            if (isFlying || order.length < 2) return;
            resetAutoplayRing();
            const last = order[order.length - 1];
            order = [last, ...order.slice(0, -1)];
            updateDeck();
            startAutoplay();
        }

        // Pointer drag gestures
        let drag = null;

        deckCol.addEventListener('pointerdown', (e) => {
            if (isFlying || e.button !== 0) return;
            const topIdx = order[0];
            const topCard = cardElements[topIdx];
            if (!topCard || !topCard.contains(e.target)) return;

            try { topCard.setPointerCapture(e.pointerId); } catch (_) {}
            topCard.classList.add('grabbing');
            drag = {
                card: topCard,
                id: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                dx: 0,
                dy: 0,
                lastX: e.clientX,
                lastT: performance.now(),
                vx: 0
            };
            topCard.style.transition = 'none';
            isPaused = true;
        });

        window.addEventListener('pointermove', (e) => {
            if (!drag || drag.id !== e.pointerId) return;
            const now = performance.now();
            const dt = Math.max(1, now - drag.lastT);
            drag.vx = drag.vx * 0.6 + ((e.clientX - drag.lastX) / dt) * 0.4;
            drag.lastX = e.clientX;
            drag.lastT = now;
            drag.dx = e.clientX - drag.startX;
            drag.dy = e.clientY - drag.startY;

            drag.card.style.transform = `translate3d(${drag.dx}px, ${drag.dy * 0.3}px, 0) rotate(${drag.dx * 0.045}deg)`;
        });

        const onPointerEnd = (e) => {
            if (!drag || drag.id !== e.pointerId) return;
            const { card, dx, vx } = drag;
            card.classList.remove('grabbing');
            drag = null;

            if (dx < -75 || (vx < -0.5 && dx < -20)) {
                advance();
            } else if (dx > 75 || (vx > 0.5 && dx > 20)) {
                rewind();
            } else {
                card.style.transition = 'transform 520ms cubic-bezier(0.34, 1.4, 0.5, 1)';
                card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
                isPaused = false;
            }
        };

        window.addEventListener('pointerup', onPointerEnd);
        window.addEventListener('pointercancel', onPointerEnd);

        if (nextBtn) nextBtn.addEventListener('click', () => advance());
        if (prevBtn) prevBtn.addEventListener('click', () => rewind());

        stage.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                advance();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                rewind();
            }
        });

        function resetAutoplayRing() {
            if (ringFill) ringFill.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;
            if (autoplayTimer) cancelAnimationFrame(autoplayTimer);
            animStart = null;
        }

        function tickAutoplay(timestamp) {
            if (!isIntersecting) return;
            if (isPaused) {
                autoplayTimer = requestAnimationFrame(tickAutoplay);
                return;
            }
            if (!animStart) animStart = timestamp;
            const progress = (timestamp - animStart) / AUTOPLAY_DURATION;

            if (progress >= 1) {
                resetAutoplayRing();
                advance();
            } else {
                const offset = CIRCLE_CIRCUMFERENCE * (1 - progress);
                if (ringFill) ringFill.style.strokeDashoffset = offset;
                autoplayTimer = requestAnimationFrame(tickAutoplay);
            }
        }

        function startAutoplay() {
            resetAutoplayRing();
            if (!isIntersecting) return;
            animStart = performance.now();
            autoplayTimer = requestAnimationFrame(tickAutoplay);
        }

        stage.addEventListener('pointerenter', () => { isPaused = true; });
        stage.addEventListener('pointerleave', () => { isPaused = false; });

        // Observe section intersection to conserve resources
        if (typeof IntersectionObserver !== 'undefined') {
            const obs = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    isIntersecting = entry.isIntersecting;
                    if (isIntersecting) {
                        startAutoplay();
                    } else {
                        resetAutoplayRing();
                    }
                });
            }, { threshold: 0.1 });
            obs.observe(stage);
        } else {
            isIntersecting = true;
            startAutoplay();
        }

        updateDeck(true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initProjectsSwipeDeck);
    } else {
        initProjectsSwipeDeck();
    }
})();


/* ==========================================================================
   ModernMilestones Timeline Engine
   Reference: https://modernmilestones.framer.website/
   ========================================================================== */
(function() {
    function initModernMilestones() {
        const container = document.getElementById('experienceMilestones');
        if (!container || container.dataset.initialized) return;
        container.dataset.initialized = 'true';

        const progressLine = document.getElementById('mmProgressLine');
        const dots = Array.from(container.querySelectorAll('.mm-node-dot'));
        const trackLine = container.querySelector('.mm-track-line');

        let mmRaf = 0;
        function updateProgress() {
            mmRaf = 0;
            const rect = container.getBoundingClientRect();
            const lineRect = trackLine ? trackLine.getBoundingClientRect() : null;
            const dotRects = trackLine ? dots.map(dot => dot.getBoundingClientRect()) : null;
            const windowHeight = window.innerHeight;
            
            // Start filling when container enters 75% down screen, finish when bottom reaches 35%
            const startY = windowHeight * 0.70;
            const endY = windowHeight * 0.30;
            
            const totalDist = rect.height + (startY - endY);
            const currentDist = startY - rect.top;
            
            let progress = currentDist / totalDist;
            progress = Math.max(0, Math.min(1, progress));

            if (progressLine) {
                progressLine.style.transform = `scaleY(${progress})`;
            }

            // Check each milestone dot against line progress
            if (lineRect && dotRects) {
                const currentLineY = lineRect.top + (lineRect.height * progress);
                dots.forEach((dot, i) => {
                    const dotCenterY = dotRects[i].top + dotRects[i].height / 2;
                    dot.classList.toggle('active', currentLineY >= dotCenterY - 4);
                });
            }
        }
        function scheduleProgress() {
            if (!mmRaf) mmRaf = requestAnimationFrame(updateProgress);
        }

        window.addEventListener('scroll', scheduleProgress, { passive: true });
        window.addEventListener('resize', scheduleProgress, { passive: true });
        // Initial check
        updateProgress();
        setTimeout(updateProgress, 300);
        setTimeout(updateProgress, 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initModernMilestones);
    } else {
        initModernMilestones();
    }
})();




(function() {
    /* ==========================================================================
       TESTIMONIAL LOOM CONTROLLER (Framer Testimonial Loom Architecture)
       ========================================================================== */
    function initTestimonialLoom() {
        const stage = document.getElementById('loomStage');
        if (!stage || stage.dataset.initialized) return;
        stage.dataset.initialized = 'true';

        const entries = [
            {
                quote: "Handoff used to be a week of back-and-forth. Now the file lands, the client scrolls it once, and we approve on the same call.",
                author: "Priya Raghunathan",
                role: "Studio Director, Northlight",
                initials: "PR",
                tint: "#FFD9B8",
                photo: "assets/img/clients/priya_raghunathan.png"
            },
            {
                quote: "Nothing broke when we swapped in real content. Long names, missing photos, quotes twice the length. It just held its shape.",
                author: "Tobias Renner",
                role: "Product Designer, Kelder",
                initials: "TR",
                tint: "#CFE3FF",
                photo: "assets/img/clients/tobias_renner.jpg"
            },
            {
                quote: "Marketing updates the section themselves now, and I never hear about it again. That alone was worth it.",
                author: "Amara Sowande",
                role: "Head of Marketing, Bluewick",
                initials: "AS",
                tint: "#D6F0D8",
                photo: "assets/img/clients/amara_sowande.jpg"
            },
            {
                quote: "Bought it on a Thursday, live by Monday. Most of that weekend went on choosing colours rather than fixing anything.",
                author: "Marcus Delaine",
                role: "Founder, Ridgeway Supply",
                initials: "MD",
                tint: "#F3D6F0",
                photo: "assets/img/clients/marcus_delaine.jpg"
            },
            {
                quote: "It is the small things, like how it settles and moves. Clients notice even when they cannot name it.",
                author: "Sofia Marchetti",
                role: "Art Director, Corvo Studio",
                initials: "SM",
                tint: "#FFF0B8",
                photo: "assets/img/clients/sofia_marchetti.jpg"
            }
        ];

        let activeIndex = 0;
        const total = entries.length;
        const holdTime = 7000;
        let autoTimer = null;
        let isHovered = false;

        const bubble = document.getElementById('loomBubble');
        const quoteEl = document.getElementById('loomQuote');
        const authorNameEl = document.getElementById('loomAuthorName');
        const authorRoleEl = document.getElementById('loomAuthorRole');
        const counterEl = document.getElementById('loomCounter');
        const metaEl = document.getElementById('loomMeta');
        const prevBtn = document.getElementById('loomPrevBtn');
        const nextBtn = document.getElementById('loomNextBtn');
        const personBtns = Array.from(stage.querySelectorAll('.loom-person'));
        const driftEls = personBtns.map(btn => btn.querySelector('.loom-drift'));

        // Framer Math Solver for Layout and Positions
        function clamp(v, min, max) {
            return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
        }

        function fo(e, t) {
            let n = Math.sin(e * 12.9898 + t * 78.233) * 43758.5453;
            return n - Math.floor(n);
        }

        function calculateLayout(stageW, stageH) {
            const breakpoint = 760;
            const narrow = stageW < breakpoint;
            const avatarSize = 64;
            const focusSize = 132;
            const s = focusSize * (narrow ? 0.72 : 1);
            const bubbleWidthSetting = 560;
            const c = Math.min(clamp(bubbleWidthSetting, 280, 900), narrow ? stageW - 32 : stageW * 0.62);
            const l = (stageW - (narrow ? c : s + 22 + c)) / 2;
            
            const u = narrow ? { x: stageW / 2, y: stageH * 0.26, s: s } : { x: l + s / 2, y: stageH / 2, s: s };
            const d = narrow ? (stageW - c) / 2 : l + s + 22;
            const f = narrow ? u.y + s / 2 + 18 : stageH / 2;

            const homes = [];
            for (let r = 0; r < total; r++) {
                let angle = (r + 0.5) / total * Math.PI * 2 - Math.PI / 2 + (fo(r, 1) - 0.5) * 0.35;
                let rx = stageW / 2 - avatarSize * 0.9;
                let ry = stageH / 2 - avatarSize * 0.9;
                let scale = 0.86 + fo(r, 2) * 0.14;
                let ux = stageW / 2 + Math.cos(angle) * rx * scale;
                let uy = stageH / 2 + Math.sin(angle) * ry * scale;
                let fSize = avatarSize * (narrow ? 0.72 + fo(r, 4) * 0.2 : 0.78 + fo(r, 4) * 0.4);

                if (narrow) {
                    let isOdd = r % 2;
                    let col = Math.floor(r / 2);
                    let numCols = isOdd ? Math.floor(total / 2) : Math.ceil(total / 2);
                    ux = (col + 0.5) / Math.max(1, numCols) * stageW;
                    uy = isOdd ? stageH - avatarSize * 0.75 - (col % 2) * avatarSize * 0.25 : avatarSize * 0.75 + (col % 2) * avatarSize * 0.25;
                }

                homes.push({
                    x: clamp(ux, fSize / 2 + 6, stageW - fSize / 2 - 6),
                    y: clamp(uy, fSize / 2 + 6, stageH - fSize / 2 - 6),
                    s: fSize
                });
            }

            return { narrow, focus: u, bubbleX: d, bubbleY: f, bubbleW: c, homes };
        }

        let currentLayout = null;

        function applyPositions(animate = true) {
            const stageW = stage.clientWidth || 1000;
            const stageH = stage.clientHeight || 580;
            currentLayout = calculateLayout(stageW, stageH);

            const S = currentLayout;

            // Apply positions to each person
            personBtns.forEach((btn, idx) => {
                const isActive = (idx === activeIndex);
                const target = isActive ? S.focus : S.homes[idx];

                if (!animate) {
                    btn.style.transition = 'none';
                } else {
                    btn.style.transition = 'transform 1s cubic-bezier(.2,.9,.2,1), width 1s cubic-bezier(.2,.9,.2,1), height 1s cubic-bezier(.2,.9,.2,1), opacity .5s ease';
                }

                btn.setAttribute('data-on', isActive ? '1' : '0');
                btn.setAttribute('aria-label', isActive ? `${entries[idx].author}, speaking now` : `Hear from ${entries[idx].author}`);
                btn.setAttribute('aria-current', isActive ? 'true' : 'false');
                btn.style.width = target.s.toFixed(1) + 'px';
                btn.style.height = target.s.toFixed(1) + 'px';
                btn.style.transform = `translate3d(${(target.x - target.s / 2).toFixed(1)}px, ${(target.y - target.s / 2).toFixed(1)}px, 0)`;
                btn.style.zIndex = isActive ? '5' : '2';

                // Manage SVG Countdown Ring on active avatar
                let ringSvg = btn.querySelector('.loom-ringsvg');
                if (isActive) {
                    if (!ringSvg) {
                        ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                        ringSvg.setAttribute('class', 'loom-ringsvg');
                        ringSvg.setAttribute('viewBox', '0 0 36 36');
                        ringSvg.setAttribute('aria-hidden', 'true');
                        ringSvg.innerHTML = '<circle cx="18" cy="18" r="16" fill="none" class="loom-ring-bg"></circle><circle class="loom-prog" cx="18" cy="18" r="16" fill="none" pathLength="100"></circle>';
                        btn.querySelector('.loom-drift').appendChild(ringSvg);
                    }
                    const prog = ringSvg.querySelector('.loom-prog');
                    if (prog) {
                        prog.style.animation = 'none';
                        void prog.offsetWidth;
                        prog.style.animation = '';
                    }
                } else {
                    if (ringSvg) {
                        ringSvg.remove();
                    }
                }
            });

            // Position Bubble Card
            bubble.setAttribute('data-narrow', S.narrow ? '1' : '0');
            bubble.style.left = S.bubbleX.toFixed(1) + 'px';
            bubble.style.top = S.bubbleY.toFixed(1) + 'px';
            bubble.style.width = S.bubbleW.toFixed(1) + 'px';
            bubble.style.setProperty('--ox', S.narrow ? '50%' : '0%');
            bubble.style.setProperty('--oy', S.narrow ? '0%' : '50%');
            bubble.style.transform = S.narrow ? 'none' : 'translateY(-50%)';
        }

        function escapeHtml(str) {
            return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function renderSlideContent(index, triggerPop = true) {
            const data = entries[index];

            // 1. Cascading word reveal
            const words = data.quote.split(' ');
            quoteEl.innerHTML = words.map((w, i) => `<span class="loom-w" style="--i: ${i};">${escapeHtml(w)}</span>`).join(' ');

            // 2. Author and Role
            authorNameEl.textContent = data.author;
            authorRoleEl.textContent = data.role;
            counterEl.textContent = `0${index + 1} / 0${total}`;

            // 3. Elastic Pop on Card
            if (triggerPop) {
                bubble.style.animation = 'none';
                void bubble.offsetWidth;
                bubble.style.animation = '';

                metaEl.style.animation = 'none';
                void metaEl.offsetWidth;
                metaEl.style.animation = '';
            }
        }

        function setSlide(newIndex) {
            if (newIndex === activeIndex) return;
            activeIndex = ((newIndex % total) + total) % total;

            applyPositions(true);
            renderSlideContent(activeIndex, true);
            resetAutoTimer();
        }

        // Automatic timer advance
        function resetAutoTimer() {
            clearTimeout(autoTimer);
            if (!isHovered) {
                autoTimer = setTimeout(() => {
                    setSlide(activeIndex + 1);
                }, holdTime);
            }
        }

        // Floating drift animation loop for inactive avatars
        let driftAnimId = 0;
        let driftStart = performance.now();

        function driftLoop(now) {
            driftAnimId = 0;
            const elapsed = (now - driftStart) / 1000;
            const driftAmount = 8;
            const driftSpeed = 0.5;
            const i = elapsed * driftSpeed;

            for (let r = 0; r < total; r++) {
                const driftEl = driftEls[r];
                if (!driftEl) continue;

                if (r === activeIndex) {
                    driftEl.style.transform = 'none';
                } else {
                    const angle1 = fo(r, 5) * Math.PI * 2;
                    const angle2 = fo(r, 6) * Math.PI * 2;
                    const ox = Math.sin(i * (0.7 + fo(r, 7) * 0.6) + angle1) * driftAmount;
                    const oy = Math.cos(i * (0.6 + fo(r, 8) * 0.5) + angle2) * driftAmount;
                    driftEl.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
                }
            }

            driftAnimId = requestAnimationFrame(driftLoop);
        }

        // Event Listeners
        personBtns.forEach((btn, idx) => {
            btn.addEventListener('click', () => {
                setSlide(idx);
            });
        });

        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.preventDefault();
                setSlide(activeIndex - 1);
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.preventDefault();
                setSlide(activeIndex + 1);
            });
        }

        // Pause countdown on hover
        stage.addEventListener('mouseenter', () => {
            isHovered = true;
            clearTimeout(autoTimer);
        });

        stage.addEventListener('mouseleave', () => {
            isHovered = false;
            resetAutoTimer();
        });

        // Keyboard arrow navigation
        stage.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                setSlide(activeIndex + 1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                setSlide(activeIndex - 1);
            }
        });

        // ResizeObserver
        if (window.ResizeObserver) {
            const ro = new ResizeObserver(() => {
                applyPositions(false);
            });
            ro.observe(stage);
        } else {
            window.addEventListener('resize', () => {
                applyPositions(false);
            });
        }

        // Initial setup
        applyPositions(false);
        renderSlideContent(0, false);
        resetAutoTimer();
        driftAnimId = requestAnimationFrame(driftLoop);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTestimonialLoom);
    } else {
        initTestimonialLoom();
    }
})();

// ==========================================================================
// Let's Work Together — Framer Reveal Footer Animation Style
// Source: https://framer.com/m/FooterAnimation-2nXF8s.js@dDuwh7azUF6193fTsD1j
// ==========================================================================
function initRevealFooterAnimation() {
    const contactSection = document.getElementById('contact');
    if (!contactSection) return;

    function reveal() {
        contactSection.classList.add('lf-inview');
        const descInner = contactSection.querySelector('.reveal-inner-desc');
        if (descInner) descInner.classList.add('revealed');
    }

    if (typeof IntersectionObserver === 'undefined') {
        reveal();
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                reveal();
                observer.disconnect();
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    observer.observe(contactSection);

    // Initial viewport check
    const rect = contactSection.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
        reveal();
    }
}

document.addEventListener('DOMContentLoaded', initRevealFooterAnimation);

// ==========================================================================
// Smart Contact Link (Email & Phone Popover & Clipboard)
// Adapted from https://smart-contact-link.framer.ai
// ==========================================================================
function initSmartContactLinks() {
    const wrappers = document.querySelectorAll('#contact .smart-contact-wrapper');
    if (!wrappers.length) return;

    function closeAll() {
        wrappers.forEach(w => {
            w.classList.remove('is-open');
            const trigger = w.querySelector('.smart-contact-trigger');
            const popup = w.querySelector('.smart-contact-popup');
            if (trigger) trigger.setAttribute('aria-expanded', 'false');
            if (popup) popup.setAttribute('aria-hidden', 'true');
        });
    }

    wrappers.forEach(wrapper => {
        const trigger = wrapper.querySelector('.smart-contact-trigger');
        const popup = wrapper.querySelector('.smart-contact-popup');
        const actionBtn = wrapper.querySelector('.smart-contact-action');
        const copyBtn = wrapper.querySelector('.smart-contact-copy');
        const val = wrapper.getAttribute('data-value') || '';
        let resetTimer = null;

        if (trigger) {
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = wrapper.classList.contains('is-open');
                closeAll();
                if (!isOpen) {
                    wrapper.classList.add('is-open');
                    trigger.setAttribute('aria-expanded', 'true');
                    if (popup) popup.setAttribute('aria-hidden', 'false');
                }
            });
        }

        if (actionBtn) {
            actionBtn.addEventListener('click', () => {
                setTimeout(closeAll, 150);
            });
        }

        if (copyBtn) {
            copyBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                try {
                    if (navigator.clipboard && window.isSecureContext) {
                        await navigator.clipboard.writeText(val);
                    } else {
                        const ta = document.createElement('textarea');
                        ta.value = val;
                        ta.setAttribute('readonly', '');
                        ta.style.position = 'fixed';
                        ta.style.opacity = '0';
                        document.body.appendChild(ta);
                        ta.select();
                        document.execCommand('copy');
                        document.body.removeChild(ta);
                    }
                } catch (err) {
                    console.error('Clipboard copy failed', err);
                }

                copyBtn.classList.add('is-copied');
                if (resetTimer) clearTimeout(resetTimer);
                resetTimer = setTimeout(() => {
                    closeAll();
                    setTimeout(() => {
                        copyBtn.classList.remove('is-copied');
                    }, 250);
                }, 1400);
            });
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#contact .smart-contact-wrapper')) {
            closeAll();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeAll();
        }
    });
}

document.addEventListener('DOMContentLoaded', initSmartContactLinks);


// ==========================================================================
// Showcase Card Interactive Toggle (Visited Places)
// Faithfully replicated from https://showcasecardpreview.framer.website/
// ==========================================================================
// ==========================================================================
// Floating Card 3D Tilt Interaction (Research & Visited Places)
// Faithfully replicated from https://flotingcard.framer.website/
// ==========================================================================
function initFloatingCards() {
    const heroBoxes = document.querySelectorAll('.fc-hero-box');
    heroBoxes.forEach(box => {
        if (box.dataset.tiltBound === 'true') return;
        box.dataset.tiltBound = 'true';

        const badge = box.querySelector('.fc-float-badge');
        if (!badge) return;

        box.addEventListener('mousemove', (e) => {
            const rect = box.getBoundingClientRect();
            const x = e.clientX - rect.left - (rect.width / 2);
            const y = e.clientY - rect.top - (rect.height / 2);
            
            const rotateX = (-y / rect.height) * 16;
            const rotateY = (x / rect.width) * 16;
            
            badge.style.transform = "perspective(1000px) rotateX(" + rotateX.toFixed(2) + "deg) rotateY(" + rotateY.toFixed(2) + "deg) translateY(-8px) scale(1.02)";
        });

        box.addEventListener('mouseleave', () => {
            badge.style.transform = '';
        });
    });

    const v2vCard = document.querySelector('#research-content .fc-bottom-card');
    if (v2vCard && v2vCard.dataset.circuitObserverBound !== 'true' && 'IntersectionObserver' in window) {
        v2vCard.dataset.circuitObserverBound = 'true';
        new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                v2vCard.classList.toggle('is-circuit-paused', !entry.isIntersecting);
            });
        }, { rootMargin: '150px' }).observe(v2vCard);
    }
}

function initShowcaseCard() {
    initFloatingCards();
}

document.addEventListener('DOMContentLoaded', initShowcaseCard);


// ==========================================================================
// Hero Intro: Liquid Glass Button Optical Tracking
// Faithfully replicated from https://liquid-glass-button.framer.website/
// ==========================================================================
function initLiquidGlassButton() {
    const btn = document.querySelector('.hero-intro.ml-optical-button');
    if (!btn || btn.dataset.liquidGlassBound === 'true') return;
    btn.dataset.liquidGlassBound = 'true';

    const reflection = btn.querySelector('.ml-optical-reflection');
    const edgeLight = btn.querySelector('.ml-optical-edge-light');
    const pointerLight = btn.querySelector('.ml-optical-pointer-light');

    btn.addEventListener('pointerenter', () => {
        btn.setAttribute('data-hover', 'true');
        if (edgeLight) edgeLight.style.opacity = '0.65';
        if (pointerLight) pointerLight.style.opacity = '0.55';
        if (reflection) reflection.style.opacity = '0.36';
    });

    btn.addEventListener('pointerleave', () => {
        btn.setAttribute('data-hover', 'false');
        if (edgeLight) edgeLight.style.opacity = '0';
        if (pointerLight) pointerLight.style.opacity = '0';
        if (reflection) {
            reflection.style.opacity = '0.18';
            reflection.style.transform = 'translateX(-20%)';
        }
    });

    btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const relX = x / rect.width;
        const relY = y / rect.height;

        if (edgeLight) {
            edgeLight.style.background = `radial-gradient(90px 48px at ${x}px ${y}px, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.65) 32%, rgba(255, 255, 255, 0) 82%)`;
        }
        if (pointerLight) {
            pointerLight.style.background = `radial-gradient(76px 44px at ${x}px ${y}px, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.08) 36%, rgba(255, 255, 255, 0) 78%)`;
        }
        if (reflection) {
            const shiftX = (relX - 0.5) * 32;
            const shiftY = (relY - 0.5) * 12;
            reflection.style.transform = `translateX(${shiftX}%) translateY(${shiftY}%)`;
        }
    });
}

document.addEventListener('DOMContentLoaded', initLiquidGlassButton);


/* ==========================================================================
   Confidential Dossier Component (Achievements Section)
   Matches animation and style of https://earlier-stack-529814.framer.app
   ========================================================================== */

function initAchievementsDossier() {
    const wrapper = document.getElementById("framerDossierWrapper");
    if (!wrapper) return;
    if (wrapper.dataset.initialized === "true") return;
    wrapper.dataset.initialized = "true";

    const cardRoot = document.getElementById("dossierCardRoot");
    if (!cardRoot) return;

    const tabBtns = wrapper.querySelectorAll(".dossier-tab-btn");
    const serialEl = document.getElementById("dossierSerial");
    const eyebrowEl = document.getElementById("dossierEyebrow");
    const tenureEl = document.getElementById("dossierTenure");
    const titleEl = document.getElementById("dossierTitle");
    const descEl = document.getElementById("dossierDesc");
    const primaryCta = document.getElementById("dossierPrimaryCta");
    const primaryLabel = document.getElementById("dossierPrimaryLabel");
    const secondaryCta = document.getElementById("dossierSecondaryCta");
    const secondaryLabel = document.getElementById("dossierSecondaryLabel");
    const recordBox = wrapper.querySelector(".dossier-record-data");

    const achievements = [
        {
            serial: "FILE // 01",
            eyebrow: "Monthly Recognition",
            tenure: "April 2023 - September 2023",
            title: "",
            desc: "As a proud ambassador of Think Bright, I had the privilege of promoting its mission to diverse audiences and collaborating with like-minded individuals and organizations. This experience strengthened my belief in the power of education to inspire growth and innovation. I was honored to be selected as the Campus Ambassador of the Month for my contributions to advancing educational and creative initiatives.",
            primaryLabel: "View Recognition",
            primaryLink: "https://www.facebook.com/photo/?fbid=610498537854751&set=a.404964108408196",
            secondaryLabel: "Organization",
            secondaryLink: "https://www.facebook.com/thinkbright.xyz"
        }
    ];

    let activeIndex = 0;
    let currentState = "closed"; // "closed" | "peeking" | "pulling" | "centering" | "open" | "closing"
    let isAnimating = false;

    function updateDossierData(newIndex) {
        if (newIndex < 0) newIndex = achievements.length - 1;
        if (newIndex >= achievements.length) newIndex = 0;
        activeIndex = newIndex;

        const item = achievements[activeIndex];

        tabBtns.forEach(function(btn, idx) {
            const isActive = idx === activeIndex;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-selected", isActive ? "true" : "false");
        });

        if (recordBox) {
            recordBox.style.opacity = "0.3";
            setTimeout(function() {
                if (serialEl) serialEl.textContent = item.serial;
                if (eyebrowEl) eyebrowEl.textContent = item.eyebrow;
                if (tenureEl && item.tenure) tenureEl.textContent = item.tenure;
                if (titleEl) { titleEl.textContent = item.title; titleEl.style.display = item.title ? "" : "none"; }
                if (descEl) descEl.textContent = item.desc;

                if (primaryCta) {
                    primaryCta.href = item.primaryLink;
                    if (primaryLabel) primaryLabel.textContent = item.primaryLabel;
                }
                if (secondaryCta) {
                    secondaryCta.href = item.secondaryLink;
                    if (secondaryLabel) secondaryLabel.textContent = item.secondaryLabel;
                }
                recordBox.style.opacity = "1";
            }, 180);
        } else {
            if (serialEl) serialEl.textContent = item.serial;
            if (eyebrowEl) eyebrowEl.textContent = item.eyebrow;
            if (tenureEl && item.tenure) tenureEl.textContent = item.tenure;
            if (titleEl) { titleEl.textContent = item.title; titleEl.style.display = item.title ? "" : "none"; }
            if (descEl) descEl.textContent = item.desc;
            if (primaryCta) {
                primaryCta.href = item.primaryLink;
                if (primaryLabel) primaryLabel.textContent = item.primaryLabel;
            }
            if (secondaryCta) {
                secondaryCta.href = item.secondaryLink;
                if (secondaryLabel) secondaryLabel.textContent = item.secondaryLabel;
            }
        }
    }

    function prefersReducedMotion() {
        return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    function openDossier() {
        if (isAnimating || currentState === "open") return;
        cardRoot.classList.remove("is-peeking");

        if (prefersReducedMotion()) {
            cardRoot.classList.add("is-open");
            currentState = "open";
            return;
        }

        isAnimating = true;
        cardRoot.classList.add("is-pulling");
        currentState = "pulling";

        // Step 1 -> Step 2 (after 200ms)
        setTimeout(function() {
            cardRoot.classList.remove("is-pulling");
            cardRoot.classList.add("is-centering");
            currentState = "centering";

            // Step 2 -> Step 3 (after 200ms)
            setTimeout(function() {
                cardRoot.classList.remove("is-centering");
                cardRoot.classList.add("is-open");
                currentState = "open";
                isAnimating = false;
            }, 200);
        }, 200);
    }

    function closeDossier() {
        if (isAnimating || currentState !== "open") return;

        if (prefersReducedMotion()) {
            cardRoot.classList.remove("is-open");
            currentState = "closed";
            return;
        }

        isAnimating = true;
        currentState = "closing";

        // Step 1: Unflip card in front of closed folder
        cardRoot.classList.remove("is-open");
        cardRoot.classList.add("is-closing-unflip");

        // Step 2: Open cover and slide card out to the right (after 450ms)
        setTimeout(function() {
            cardRoot.classList.remove("is-closing-unflip");
            cardRoot.classList.add("is-closing-slide");

            // Step 3: Insert card straight into folder behind open cover (after 450ms)
            setTimeout(function() {
                cardRoot.classList.remove("is-closing-slide");
                cardRoot.classList.add("is-closing-insert");

                // Step 4: Shut folder cover over inserted card (after 450ms)
                setTimeout(function() {
                    cardRoot.classList.remove("is-closing-insert");
                    cardRoot.classList.add("is-closing-shut");

                    // Finish closing once cover shuts (after 450ms)
                    setTimeout(function() {
                        cardRoot.classList.remove("is-closing-shut");
                        currentState = "closed";
                        isAnimating = false;
                    }, 450);
                }, 450);
            }, 450);
        }, 450);
    }

    // Hover Peek Behavior
    cardRoot.addEventListener("mouseenter", function() {
        if (currentState === "closed" && !isAnimating) {
            currentState = "peeking";
            cardRoot.classList.add("is-peeking");
        }
    });

    cardRoot.addEventListener("mouseleave", function() {
        if (currentState === "peeking" && !isAnimating) {
            currentState = "closed";
            cardRoot.classList.remove("is-peeking");
        }
    });

    // Click toggle Behavior
    cardRoot.addEventListener("click", function(e) {
        // Don't toggle dossier if user clicks action buttons/links inside
        if (e.target.closest("a")) return;

        if (currentState === "open") {
            closeDossier();
        } else if (currentState === "closed" || currentState === "peeking") {
            openDossier();
        }
    });

    // Keyboard Accessibility
    cardRoot.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
            if (e.target.closest("a")) return;
            e.preventDefault();
            if (currentState === "open") {
                closeDossier();
            } else {
                openDossier();
            }
        }
    });

    // Tabs navigation
    tabBtns.forEach(function(btn, idx) {
        btn.addEventListener("click", function(e) {
            e.preventDefault();
            updateDossierData(idx);
            if (currentState === "closed" || currentState === "peeking") {
                openDossier();
            }
        });
    });

    // Set initial data
    updateDossierData(0);
}

// Backward compatibility alias for portfolio tabs initialization
function initFlexibleAccordion() {
    initAchievementsDossier();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAchievementsDossier);
} else {
    initAchievementsDossier();
}

/* ==========================================================================
   Core Competencies - Snapshot Footer Pocket Interactivity
   Reference: https://snapshotfooter.framer.website/
   Provides touch-tap toggle and keyboard access for lifting cards from pocket.
   ========================================================================== */
function initSnapshotCompetencies() {
    const pile = document.getElementById('sfPhotoPile');
    if (!pile) return;

    const cards = pile.querySelectorAll('.sf-photo-container, .sf-note-container');
    if (!cards.length) return;

    cards.forEach(card => {
        card.addEventListener('click', function(e) {
            const alreadyLifted = this.classList.contains('is-lifted');
            cards.forEach(c => c.classList.remove('is-lifted'));
            if (!alreadyLifted) {
                this.classList.add('is-lifted');
            }
        });

        card.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const alreadyLifted = this.classList.contains('is-lifted');
                cards.forEach(c => c.classList.remove('is-lifted'));
                if (!alreadyLifted) {
                    this.classList.add('is-lifted');
                }
            }
        });
    });

    document.addEventListener('click', function(e) {
        if (!pile.contains(e.target)) {
            cards.forEach(c => c.classList.remove('is-lifted'));
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initSnapshotCompetencies();
        initInkBleedText();
    });
} else {
    initSnapshotCompetencies();
    initInkBleedText();
}

/* ==========================================================================
   Ink Bleed Text Animation for Core Competencies Headings
   Reference: https://framer.com/m/InkBleedComponent-DpjWv7.js
   Features: Organic ink absorption effect using dynamic SVG feTurbulence,
             feDisplacementMap, feGaussianBlur, and feComponentTransfer filters
             with 'soak' easing and pointer re-wetting bleed on hover.
   ========================================================================== */
function initInkBleedText() {
    const headings = document.querySelectorAll('.sf-addr-line1');
    if (!headings.length) return;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Ink Bleed parameters matching Framer component defaults
    const config = {
        spread: 12,        // Bleed amount
        roughness: 10,     // Paper fiber roughness
        grain: 1,          // Fiber size
        halo: 0.5,         // Wet edge intensity
        duration: 1.6,     // Seconds
        delay: 0.2,        // Initial delay
        stagger: 0.08,     // Stagger between letters (seconds)
        hoverStrength: 0.55
    };

    const easeSoak = (x) => 1 - Math.pow(1 - x, 3);
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

    headings.forEach((heading, hIdx) => {
        const text = (heading.getAttribute('data-kinetic-text') || heading.getAttribute('data-dual-fonts') || heading.textContent).trim();
        heading.setAttribute('aria-label', text);

        if (reducedMotion) {
            heading.textContent = text;
            return;
        }

        const letters = Array.from(text);
        const uid = `ib-${hIdx}`;

        // Create per-letter SVG filters inside the heading
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '0');
        svg.setAttribute('height', '0');
        svg.setAttribute('aria-hidden', 'true');
        svg.style.position = 'absolute';

        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

        letters.forEach((_, i) => {
            const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
            filter.id = `${uid}-f-${i}`;
            filter.setAttribute('x', '-40%');
            filter.setAttribute('y', '-60%');
            filter.setAttribute('width', '180%');
            filter.setAttribute('height', '220%');
            filter.setAttribute('color-interpolation-filters', 'sRGB');

            filter.innerHTML = `
                <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="${i * 7 + 3}" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" result="d" />
                <feGaussianBlur in="d" stdDeviation="0" result="b" />
                <feComponentTransfer in="b" result="halo">
                    <feFuncA data-k="halo" type="linear" slope="0" intercept="0" />
                </feComponentTransfer>
                <feComponentTransfer in="b" result="ink">
                    <feFuncA data-k="ink" type="linear" slope="1" intercept="0" />
                </feComponentTransfer>
                <feMerge>
                    <feMergeNode in="halo" />
                    <feMergeNode in="ink" />
                </feMerge>
            `;
            defs.appendChild(filter);
        });

        svg.appendChild(defs);
        heading.innerHTML = '';
        heading.appendChild(svg);

        // Build letter spans and unit metadata
        const units = letters.map((ch, i) => {
            const span = document.createElement('span');
            span.className = 'ib-letter';
            span.setAttribute('aria-hidden', 'true');
            span.textContent = ch;
            span.style.opacity = '0';
            heading.appendChild(span);

            const fid = `${uid}-f-${i}`;
            const f = defs.querySelector(`#${fid}`);
            return {
                el: span,
                fid: fid,
                turb: f.querySelector('feTurbulence'),
                disp: f.querySelector('feDisplacementMap'),
                blur: f.querySelector('feGaussianBlur'),
                ink: f.querySelector('[data-k="ink"]'),
                halo: f.querySelector('[data-k="halo"]'),
                done: false
            };
        });

        let t0 = null;
        let hovers = {};
        let rafId = null;

        const restart = () => {
            t0 = performance.now();
            hovers = {};
            units.forEach(u => {
                u.done = false;
                u.el.style.opacity = '0';
                u.el.style.filter = `url(#${u.fid})`;
            });
            if (!rafId) rafId = requestAnimationFrame(step);
        };

        const step = () => {
            if (t0 === null) return;
            const now = performance.now();
            const fsz = parseFloat(window.getComputedStyle(heading).fontSize) || 21;
            const elapsed = (now - t0) / 1000;
            let allDone = true;

            units.forEach((u, k) => {
                const local = elapsed - config.delay - k * config.stagger;
                let e = easeSoak(clamp(local / config.duration));

                const hs = hovers[k];
                if (hs !== undefined) {
                    const h = (now - hs) / 1100;
                    if (h >= 1) {
                        delete hovers[k];
                    } else {
                        const wet = config.hoverStrength * (h < 0.18 ? easeSoak(h / 0.18) : 1 - easeSoak((h - 0.18) / 0.82));
                        e = Math.min(e, 1 - wet);
                    }
                }

                if (e >= 1 && local > 0) {
                    if (!u.done) {
                        u.done = true;
                        u.el.style.filter = 'none';
                        u.el.style.opacity = '1';
                    }
                    return;
                }

                allDone = false;
                if (u.done) {
                    u.done = false;
                    u.el.style.filter = `url(#${u.fid})`;
                }

                const q = 1 - e;
                u.el.style.opacity = String(clamp(local / Math.max(0.05, config.duration * 0.12)));
                u.turb.setAttribute('baseFrequency', (9 * config.grain / fsz).toFixed(4));
                u.disp.setAttribute('scale', (q * config.roughness * fsz / 60).toFixed(2));
                u.blur.setAttribute('stdDeviation', (q * config.spread * fsz / 100).toFixed(2));
                u.ink.setAttribute('slope', (1 + q * 16).toFixed(3));
                u.ink.setAttribute('intercept', (-q * 6).toFixed(3));
                u.halo.setAttribute('slope', (q * config.halo * 1.1).toFixed(3));
            });

            if (!allDone || Object.keys(hovers).length > 0) {
                rafId = requestAnimationFrame(step);
            } else {
                rafId = null;
            }
        };

        // Hover re-bleed effect
        units.forEach((u, idx) => {
            u.el.addEventListener('pointerenter', () => {
                if (u.done && hovers[idx] === undefined) {
                    hovers[idx] = performance.now();
                    if (!rafId) rafId = requestAnimationFrame(step);
                }
            });
        });

        // Trigger ink soak on view
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) {
                    if (t0 === null) restart();
                }
            }, { threshold: 0.25 });
            observer.observe(heading);
        } else {
            restart();
        }
    });
}

/* ==========================================================================
   Personal Information — Interactive 3D Lanyard Badge
   Reference behavior: https://lanyard-interactive.framer.website/
   ========================================================================== */
async function initLanyardPass() {
    const stage = document.getElementById('lanyardStage');
    const canvas = document.getElementById('lanyardCanvas');
    const fallbackImg = stage ? stage.querySelector('.lanyard-card-img') : null;
    if (!stage || !canvas || !fallbackImg || stage.dataset.lanyardInit === 'true') return;
    stage.dataset.lanyardInit = 'true';

    let THREE;
    try {
        THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
    } catch (_) {
        stage.classList.add('is-fallback');
        return; // Keep static fallback visible if offline or module fails
    }

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (_) {
        stage.classList.add('is-fallback');
        return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 12);

    // Studio lighting matching clean even look on dark/light themes
    scene.add(new THREE.AmbientLight(0xffffff, 2.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(3, 6, 8);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xdce6ff, 0.45);
    fillLight.position.set(-4, -2, 6);
    scene.add(fillLight);

    // Load user\'s existing ID Card image and crop the card holder (preserving company identity)
    const cropX = 66, cropY = 268, cropW = 437, cropH = 722;
    // Origin-clean cropped front card fallback for file:// viewing where local <img> taints <canvas> in WebGL
    const embeddedFrontCardDataUri = 'data:image/webp;base64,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';

    async function decodeImage(imgSrc) {
        const image = new Image();
        image.src = imgSrc;
        try {
            await image.decode();
        } catch (_) {
            await new Promise((res, rej) => { image.onload = res; image.onerror = rej; }).catch(() => null);
        }
        return image.complete && image.naturalWidth ? image : null;
    }

    function buildFrontCanvas(sourceImg, isCropped) {
        const c = document.createElement('canvas');
        c.width = 874;
        c.height = 1444;
        const ctx = c.getContext('2d');
        if (isCropped) {
            ctx.drawImage(sourceImg, 0, 0, c.width, c.height);
        } else {
            const scaleX = (sourceImg.naturalWidth || sourceImg.width) / 572;
            const scaleY = (sourceImg.naturalHeight || sourceImg.height) / 1024;
            ctx.drawImage(
                sourceImg,
                cropX * scaleX,
                cropY * scaleY,
                cropW * scaleX,
                cropH * scaleY,
                0,
                0,
                c.width,
                c.height
            );
        }
        try {
            ctx.getImageData(0, 0, 1, 1);
            return c;
        } catch (_) {
            return null; // Tainted canvas cannot be uploaded to WebGL texImage2D
        }
    }

    let frontCanvas = null;
    if (window.location.protocol !== 'file:') {
        const liveImg = await decodeImage(fallbackImg.getAttribute('src') || 'assets/img/miscellaneous/id_card.jpg');
        if (liveImg) frontCanvas = buildFrontCanvas(liveImg, false);
    }
    if (!frontCanvas) {
        const cleanImg = await decodeImage(embeddedFrontCardDataUri);
        if (cleanImg) frontCanvas = buildFrontCanvas(cleanImg, true);
    }
    if (!frontCanvas) {
        stage.classList.add('is-fallback');
        return;
    }

    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Matching back face texture (brand navy with subtle Cute-style holder tone)
    const backCanvas = document.createElement('canvas');
    backCanvas.width = 512;
    backCanvas.height = 846;
    const bCtx = backCanvas.getContext('2d');
    bCtx.fillStyle = '#e8e5ec';
    bCtx.fillRect(0, 0, 512, 846);
    bCtx.fillStyle = '#183476';
    bCtx.beginPath();
    bCtx.roundRect(38, 96, 436, 706, 26);
    bCtx.fill();
    bCtx.fillStyle = 'rgba(255,255,255,0.14)';
    bCtx.fillRect(140, 405, 232, 36);
    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;

    // Woven royal-blue strap texture sampled from ID_Card.jpg strap color
    const strapCanvas = document.createElement('canvas');
    strapCanvas.width = 128;
    strapCanvas.height = 256;
    const sCtx = strapCanvas.getContext('2d');
    const strapGrad = sCtx.createLinearGradient(0, 0, 128, 0);
    strapGrad.addColorStop(0, '#072160');
    strapGrad.addColorStop(0.2, '#0e358f');
    strapGrad.addColorStop(0.5, '#1441a8');
    strapGrad.addColorStop(0.8, '#0e358f');
    strapGrad.addColorStop(1, '#072160');
    sCtx.fillStyle = strapGrad;
    sCtx.fillRect(0, 0, 128, 256);
    sCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let y = 0; y < 256; y += 6) {
        sCtx.fillRect(0, y, 128, 2);
    }
    const strapTex = new THREE.CanvasTexture(strapCanvas);
    strapTex.colorSpace = THREE.SRGBColorSpace;
    strapTex.wrapS = THREE.ClampToEdgeWrapping;
    strapTex.wrapT = THREE.RepeatWrapping;
    strapTex.repeat.set(1, 3);

    // Card dimensions in world units (~208px x 344px on desktop)
    const cardW = 2.75;
    const cardH = cardW * (cropH / cropW);
    const cardRadius = 0.25;
    const cardDepth = 0.045;

    function createRoundedRectShape(w, h, r) {
        const s = new THREE.Shape();
        const hw = w / 2, hh = h / 2;
        s.moveTo(-hw + r, -hh);
        s.lineTo(hw - r, -hh);
        s.quadraticCurveTo(hw, -hh, hw, -hh + r);
        s.lineTo(hw, hh - r);
        s.quadraticCurveTo(hw, hh, hw - r, hh);
        s.lineTo(-hw + r, hh);
        s.quadraticCurveTo(-hw, hh, -hw, hh - r);
        s.lineTo(-hw, -hh + r);
        s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
        return s;
    }

    function normalizeShapeUVs(geo, w, h) {
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
            uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
        }
        uv.needsUpdate = true;
    }

    const cardShape = createRoundedRectShape(cardW, cardH, cardRadius);
    const cardGroup = new THREE.Group();
    const cardPivot = new THREE.Group(); // Pivot at top center of card where clasp/ring attach
    cardPivot.add(cardGroup);
    cardGroup.position.set(0, -cardH / 2, 0);
    scene.add(cardPivot);

    // 3D extruded dark edge core
    const coreGeo = new THREE.ExtrudeGeometry(cardShape, { depth: cardDepth, bevelEnabled: false, curveSegments: 16 });
    coreGeo.translate(0, 0, -cardDepth / 2);
    const coreBaseColor = new THREE.Color(0x161a24);
    const coreHoverColor = new THREE.Color(0x28478a);
    const coreMat = new THREE.MeshStandardMaterial({ color: coreBaseColor.clone(), roughness: 0.55, metalness: 0.1 });
    cardGroup.add(new THREE.Mesh(coreGeo, coreMat));

    // Front face (user's exact company ID card) + invisible hit mesh
    const faceGeo = new THREE.ShapeGeometry(cardShape, 16);
    normalizeShapeUVs(faceGeo, cardW, cardH);
    const frontMesh = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({
        map: frontTex,
        transparent: true,
        alphaTest: 0.05,
        roughness: 0.35,
        metalness: 0.02
    }));
    frontMesh.position.z = cardDepth / 2 + 0.002;
    cardGroup.add(frontMesh);

    // Subtle pointer-tracked optical sheen matching the laminated badge sleeve
    const sheenCanvas = document.createElement('canvas');
    sheenCanvas.width = 256;
    sheenCanvas.height = 256;
    const shCtx = sheenCanvas.getContext('2d');
    shCtx.save();
    shCtx.translate(128, 128);
    shCtx.rotate(-0.42);
    shCtx.scale(1.25, 0.72);
    const shGrad = shCtx.createRadialGradient(0, 0, 0, 0, 0, 88);
    shGrad.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    shGrad.addColorStop(0.45, 'rgba(212, 217, 255, 0.28)');
    shGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    shCtx.fillStyle = shGrad;
    shCtx.beginPath();
    shCtx.arc(0, 0, 88, 0, Math.PI * 2);
    shCtx.fill();
    shCtx.restore();
    const sheenTex = new THREE.CanvasTexture(sheenCanvas);
    sheenTex.colorSpace = THREE.SRGBColorSpace;
    const sheenMat = new THREE.MeshBasicMaterial({
        map: sheenTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const sheenMesh = new THREE.Mesh(faceGeo, sheenMat);
    sheenMesh.position.z = cardDepth / 2 + 0.004;
    cardGroup.add(sheenMesh);

    // Back face
    const backMesh = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({
        map: backTex,
        roughness: 0.45,
        metalness: 0.05
    }));
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -cardDepth / 2 - 0.002;
    cardGroup.add(backMesh);

    // Metallic ring & crimp clasp at pivot (rotating with the card assembly)
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcfd4dc, metalness: 0.85, roughness: 0.22 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 14, 32), metalMat);
    ring.scale.set(0.85, 1.15, 1);
    ring.position.set(0, 0.04, 0.005);
    cardPivot.add(ring);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.085), metalMat);
    clasp.position.set(0, 0.21, 0);
    cardPivot.add(clasp);

    // Multi-segment flexible strap ribbon mesh
    const ribbonSegs = 28;
    const strapW = 0.45;
    const ribbonPos = new Float32Array((ribbonSegs + 1) * 2 * 3);
    const ribbonUV = new Float32Array((ribbonSegs + 1) * 2 * 2);
    const ribbonIndices = [];
    for (let i = 0; i <= ribbonSegs; i++) {
        const v = i / ribbonSegs;
        ribbonUV[i * 4] = 0;
        ribbonUV[i * 4 + 1] = 1 - v;
        ribbonUV[i * 4 + 2] = 1;
        ribbonUV[i * 4 + 3] = 1 - v;
        if (i < ribbonSegs) {
            const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
            ribbonIndices.push(a, b, c, b, d, c);
        }
    }
    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3));
    ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUV, 2));
    ribbonGeo.setIndex(ribbonIndices);
    const ribbonMesh = new THREE.Mesh(ribbonGeo, new THREE.MeshStandardMaterial({
        map: strapTex,
        side: THREE.DoubleSide,
        roughness: 0.72,
        metalness: 0.04
    }));
    scene.add(ribbonMesh);

    // Verlet rope nodes (12 nodes from top anchor down to clasp)
    const nodeCount = 12;
    const anchorY = 3.44;
    const ropeLength = 1.62;
    const segLen = ropeLength / (nodeCount - 1);
    const nodes = Array.from({ length: nodeCount }, (_, i) => {
        const y = anchorY - i * segLen;
        return { x: 0, y, z: 0, ox: 0, oy: y, oz: 0 };
    });

    // Rotational spring state for card Z-swing and Y-whip spin
    let cardRotZ = 0, cardVelZ = 0;
    let cardRotY = 0, cardVelY = 0;
    let cardRotX = 0, cardVelX = 0;
    let isDragging = false;
    let isHoveringCard = false;
    let hoverMix = 0;
    let targetHoverX = 0, targetHoverY = 0;
    let smoothHoverX = 0, smoothHoverY = 0;
    let lastPointerX = null, lastPointerY = null;
    let dragTargetX = 0, dragTargetY = anchorY - ropeLength;
    let dragOffsetX = 0, dragOffsetY = 0;
    let prevDragX = 0, prevDragY = 0;

    function updateSize() {
        const w = canvas.clientWidth || 560;
        const h = canvas.clientHeight || 530;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Scale camera distance slightly on narrow viewports so full card fits cleanly
        const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const desiredWidth = 4.6;
        const neededZ = desiredWidth / (2 * tanHalf * camera.aspect);
        camera.position.z = Math.max(12, neededZ);
        camera.updateProjectionMatrix();
    }
    updateSize();
    window.addEventListener('resize', updateSize);

    // Raycasting on ONLY the card meshes (never strap, clasp, or background)
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const dragPoint = new THREE.Vector3();
    const hoverLocalPt = new THREE.Vector3();
    const hitTargets = [frontMesh, backMesh];

    function setPointerCoords(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        return true;
    }

    function getCardHit(clientX, clientY) {
        if (!setPointerCoords(clientX, clientY)) return null;
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        return hits.length ? hits[0] : null;
    }

    function getWorldPoint(clientX, clientY) {
        setPointerCoords(clientX, clientY);
        raycaster.setFromCamera(pointerNDC, camera);
        raycaster.ray.intersectPlane(dragPlane, dragPoint);
        return dragPoint;
    }

    function setBodyCursor(mode) {
        document.body.style.cursor = mode;
    }

    function setHoverState(over, hit) {
        if (over && hit) {
            hoverLocalPt.copy(hit.point);
            cardGroup.worldToLocal(hoverLocalPt);
            targetHoverX = THREE.MathUtils.clamp(hoverLocalPt.x / (cardW * 0.5), -1, 1);
            targetHoverY = THREE.MathUtils.clamp(hoverLocalPt.y / (cardH * 0.5), -1, 1);
        } else {
            targetHoverX = 0;
            targetHoverY = 0;
        }
        if (over !== isHoveringCard) {
            isHoveringCard = over;
            stage.classList.toggle('is-hover-interactive', over);
            setBodyCursor(over ? 'grab' : '');
        }
    }

    window.addEventListener('pointermove', (e) => {
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        if (isDragging) {
            const pt = getWorldPoint(e.clientX, e.clientY);
            dragTargetX = pt.x - dragOffsetX;
            dragTargetY = pt.y - dragOffsetY;
            setBodyCursor('grabbing');
            return;
        }
        if (e.pointerType === 'touch') return;
        if (e.target.closest('a, button, input, select, textarea, dialog, .profile-image-container, #navbar')) {
            setHoverState(false, null);
            return;
        }
        const hit = getCardHit(e.clientX, e.clientY);
        setHoverState(Boolean(hit), hit);
    });

    window.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('a, button, input, select, textarea, dialog, .profile-image-container')) return;
        const hit = getCardHit(e.clientX, e.clientY);
        if (!hit) return;

        isDragging = true;
        setHoverState(true, hit);
        setBodyCursor('grabbing');
        const pt = getWorldPoint(e.clientX, e.clientY);
        const end = nodes[nodeCount - 1];
        dragOffsetX = pt.x - end.x;
        dragOffsetY = pt.y - end.y;
        dragTargetX = end.x;
        dragTargetY = end.y;
        prevDragX = end.x;
        prevDragY = end.y;
    });

    function releaseDrag(e) {
        if (!isDragging) {
            if (!e) setHoverState(false, null);
            return;
        }
        isDragging = false;
        if (e && e.pointerType !== 'touch' && typeof e.clientX === 'number') {
            const hit = getCardHit(e.clientX, e.clientY);
            setHoverState(Boolean(hit), hit);
        } else {
            setHoverState(false, null);
        }
    }

    window.addEventListener('pointerup', releaseDrag);
    window.addEventListener('pointercancel', releaseDrag);
    window.addEventListener('blur', () => releaseDrag(null));
    document.addEventListener('mouseleave', () => {
        if (!isDragging) setHoverState(false, null);
    });
    window.addEventListener('scroll', () => {
        if (isDragging || !isHoveringCard || lastPointerX === null) return;
        const hit = getCardHit(lastPointerX, lastPointerY);
        setHoverState(Boolean(hit), hit);
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
        if (isDragging) e.preventDefault();
    }, { passive: false });

    // Physics & render loop (starts calm and settled; moves only on user drag)
    const curvePoints = nodes.map(() => new THREE.Vector3());
    const curve = new THREE.CatmullRomCurve3(curvePoints);
    const zAxis = new THREE.Vector3(0, 0, 1);
    const tangentVec = new THREE.Vector3();
    const sideVec = new THREE.Vector3();
    const FIXED_DT = 1 / 60;

    function stepPhysics(dt) {
        const damping = reducedMotion ? 0.82 : 0.945;
        const gravity = 28;
        const dtSq = dt * dt;

        for (let i = 1; i < nodeCount; i++) {
            const n = nodes[i];
            const vx = (n.x - n.ox) * damping;
            const vy = (n.y - n.oy) * damping;
            const vz = (n.z - n.oz) * damping;
            n.ox = n.x;
            n.oy = n.y;
            n.oz = n.z;
            n.x += vx;
            n.y += vy - gravity * dtSq * (i === nodeCount - 1 ? 1.55 : 0.85);
            n.z += vz;
        }

        if (isDragging) {
            const end = nodes[nodeCount - 1];
            // Clamp max pull slightly beyond rest length so strap pulls taut realistically
            const dx = dragTargetX;
            let tx = dragTargetX;
            let ty = Math.min(anchorY - 0.28, dragTargetY);
            const dyClamped = ty - anchorY;
            const maxReach = ropeLength * 1.12;
            const dist = Math.hypot(dx, dyClamped);
            if (dist > maxReach && dist > 0.001) {
                const s = maxReach / dist;
                tx = dx * s;
                ty = anchorY + dyClamped * s;
            }
            // Smooth follow with inertia so rapid whips create strap lag & spin
            const follow = 0.42;
            end.x += (tx - end.x) * follow;
            end.y += (ty - end.y) * follow;
            end.z += (0 - end.z) * follow;

            const moveVx = end.x - prevDragX;
            const moveVy = end.y - prevDragY;
            prevDragX = end.x;
            prevDragY = end.y;

            if (!reducedMotion) {
                cardVelY += moveVx * 0.46;
                cardVelZ -= moveVx * 0.11;
                cardVelX += moveVy * 0.07;
            }
        }

        const hoverGoal = (isHoveringCard && !isDragging) ? 1 : 0;
        hoverMix += (hoverGoal - hoverMix) * 0.14;
        smoothHoverX += (targetHoverX - smoothHoverX) * 0.16;
        smoothHoverY += (targetHoverY - smoothHoverY) * 0.16;
        const motionHover = reducedMotion ? 0 : hoverMix;

        if (!isDragging && motionHover > 0.001) {
            nodes[nodeCount - 1].z += (motionHover * 0.14 - nodes[nodeCount - 1].z) * 0.12;
        }

        // Distance constraint relaxation (causes smooth J/U bow when pushed up, taut pull when stretched)
        const iterations = 16;
        for (let iter = 0; iter < iterations; iter++) {
            nodes[0].x = 0;
            nodes[0].y = anchorY;
            nodes[0].z = 0;

            for (let i = 0; i < nodeCount - 1; i++) {
                const a = nodes[i];
                const b = nodes[i + 1];
                let dx = b.x - a.x;
                let dy = b.y - a.y;
                let dz = b.z - a.z;
                let dist = Math.hypot(dx, dy, dz);
                if (dist < 0.0001) {
                    dx = 0.002;
                    dy = -segLen;
                    dist = segLen;
                }
                // Gentle outward bow bias when strap is compressed upward
                if (isDragging && dist < segLen * 0.92 && Math.abs(dx) < 0.03) {
                    b.x += (i % 2 === 0 ? 0.003 : 0.0015);
                    b.z += 0.004;
                }
                const diff = (dist - segLen) / dist;
                const wA = i === 0 ? 0 : 0.5;
                const wB = (isDragging && i + 1 === nodeCount - 1) ? 0.12 : (i === 0 ? 1 : 0.5);
                const wSum = wA + wB || 1;
                a.x += dx * diff * (wA / wSum);
                a.y += dy * diff * (wA / wSum);
                a.z += dz * diff * (wA / wSum);
                b.x -= dx * diff * (wB / wSum);
                b.y -= dy * diff * (wB / wSum);
                b.z -= dz * diff * (wB / wSum);
            }
        }

        // Card Z-tilt follows strap angle + hover tilt & whip inertia
        const pTop = nodes[nodeCount - 3];
        const pBot = nodes[nodeCount - 1];
        const strapAngleZ = Math.atan2(pBot.x - pTop.x, -(pBot.y - pTop.y));
        const targetZ = (isDragging ? strapAngleZ * 0.72 : strapAngleZ * 0.85) - motionHover * smoothHoverX * 0.035;
        const targetY = !isDragging ? motionHover * smoothHoverX * 0.24 : 0;
        const targetX = !isDragging ? motionHover * (-smoothHoverY) * 0.16 : 0;

        cardVelZ = (cardVelZ + (targetZ - cardRotZ) * 0.14) * (reducedMotion ? 0.75 : 0.88);
        cardRotZ += cardVelZ;

        const yStiff = (!isDragging && isHoveringCard) ? 0.11 : 0.055;
        const yDamp = (!isDragging && isHoveringCard) ? 0.80 : 0.91;
        cardVelY = (cardVelY + (targetY - cardRotY) * yStiff) * (reducedMotion ? 0.75 : yDamp);
        cardRotY = THREE.MathUtils.clamp(cardRotY + cardVelY, -1.38, 1.38);

        cardVelX = (cardVelX + (targetX - cardRotX) * 0.12) * 0.85;
        cardRotX = THREE.MathUtils.clamp(cardRotX + cardVelX, -0.35, 0.35);

        // Position card pivot just below clasp at rope end
        cardPivot.position.set(pBot.x, pBot.y - 0.21, pBot.z);
        cardPivot.rotation.set(cardRotX, cardRotY, cardRotZ);
        cardPivot.scale.setScalar(1 + motionHover * 0.032);

        sheenMat.opacity = hoverMix * 0.26;
        sheenTex.offset.set(-smoothHoverX * 0.34, -smoothHoverY * 0.34);
        coreMat.color.copy(coreBaseColor).lerp(coreHoverColor, hoverMix);
        keyLight.position.set(3 + smoothHoverX * 2.2 * hoverMix, 6 + smoothHoverY * 1.8 * hoverMix, 8);
    }

    function updateRibbonMesh() {
        for (let i = 0; i < nodeCount; i++) {
            curvePoints[i].set(nodes[i].x, nodes[i].y, nodes[i].z);
        }
        const posAttr = ribbonGeo.attributes.position;
        const arr = posAttr.array;

        for (let i = 0; i <= ribbonSegs; i++) {
            const t = i / ribbonSegs;
            const pt = curve.getPointAt(t);
            curve.getTangentAt(t, tangentVec);
            sideVec.crossVectors(tangentVec, zAxis).normalize();
            // Twist ribbon slightly near bottom to meet card Y-rotation cleanly
            const twist = cardRotY * Math.pow(t, 2.2) * 0.55;
            const hw = strapW * 0.5;
            const sx = sideVec.x * Math.cos(twist) * hw;
            const sy = sideVec.y * Math.cos(twist) * hw;
            const sz = Math.sin(twist) * hw;

            const idx = i * 6;
            arr[idx] = pt.x - sx;
            arr[idx + 1] = pt.y - sy;
            arr[idx + 2] = pt.z - sz;
            arr[idx + 3] = pt.x + sx;
            arr[idx + 4] = pt.y + sy;
            arr[idx + 5] = pt.z + sz;
        }
        posAttr.needsUpdate = true;
        ribbonGeo.computeVertexNormals();
    }

    // Pre-settle rope equilibrium and reveal WebGL canvas cleanly on first frame
    for (let i = 0; i < 120; i++) {
        stepPhysics(FIXED_DT);
    }
    updateRibbonMesh();
    renderer.render(scene, camera);
    stage.classList.add('is-webgl');
    canvas.classList.add('is-ready');

    let lastTime = performance.now();
    let accumulator = 0;

    function animate(now) {
        const frameDt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
        lastTime = now;
        accumulator += frameDt;
        while (accumulator >= FIXED_DT) {
            stepPhysics(FIXED_DT);
            accumulator -= FIXED_DT;
        }
        updateRibbonMesh();
        renderer.render(scene, camera);
        requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLanyardPass);
} else {
    initLanyardPass();
}

/* ==========================================================================
   Team Folio Pro Component Controller
   Reference: https://www.framer.com/marketplace/components/team-folio-pro
   ========================================================================== */
function initTeamFolioPro() {
    const section = document.getElementById('teamFolioSection');
    if (!section || section.dataset.initialized === 'true') return;
    section.dataset.initialized = 'true';

    const track = section.querySelector('.tfp-track');
    const cards = Array.from(section.querySelectorAll('.tfp-card'));
    const prevBtn = section.querySelector('.tfp-nav-prev');
    const nextBtn = section.querySelector('.tfp-nav-next');
    const counterCurrent = section.querySelector('.tfp-counter-current');
    const filterChips = Array.from(section.querySelectorAll('.tfp-chip'));

    if (!track || !cards.length) return;

    let activeIndex = 0;
    let isDragging = false;
    let startX = 0;
    let scrollLeftStart = 0;
    let hasMoved = false;

    function updateActiveState(index) {
        if (index < 0) index = 0;
        if (index >= cards.length) index = cards.length - 1;
        activeIndex = index;

        if (counterCurrent) {
            counterCurrent.textContent = String(activeIndex + 1).padStart(2, '0');
        }

        if (prevBtn) prevBtn.disabled = activeIndex === 0;
        if (nextBtn) nextBtn.disabled = activeIndex === cards.length - 1;
    }

    function scrollToCard(index) {
        if (index < 0 || index >= cards.length) return;
        const card = cards[index];
        const cardLeft = card.offsetLeft;
        const trackPaddingLeft = parseFloat(getComputedStyle(track).paddingLeft) || 0;
        track.scrollTo({
            left: cardLeft - trackPaddingLeft,
            behavior: 'smooth'
        });
        updateActiveState(index);
    }

    // Toggle card expansion
    cards.forEach((card, idx) => {
        const dotBtn = card.querySelector('.tfp-dot-btn');
        const portrait = card.querySelector('.tfp-portrait-wrap');

        function toggleCard(e) {
            if (hasMoved) return;
            if (e) e.stopPropagation();
            const isOpen = card.classList.contains('is-open');

            // Close other cards for clean accordion-style focus
            cards.forEach(c => {
                if (c !== card) {
                    c.classList.remove('is-open');
                    const b = c.querySelector('.tfp-dot-btn');
                    if (b) {
                        b.setAttribute('aria-expanded', 'false');
                        b.setAttribute('data-open', 'false');
                    }
                }
            });

            if (isOpen) {
                card.classList.remove('is-open');
                if (dotBtn) {
                    dotBtn.setAttribute('aria-expanded', 'false');
                    dotBtn.setAttribute('data-open', 'false');
                }
            } else {
                card.classList.add('is-open');
                if (dotBtn) {
                    dotBtn.setAttribute('aria-expanded', 'true');
                    dotBtn.setAttribute('data-open', 'true');
                }
                setTimeout(() => scrollToCard(idx), 80);
            }
        }

        if (dotBtn) dotBtn.addEventListener('click', toggleCard);
        if (portrait) portrait.addEventListener('click', toggleCard);
    });

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            scrollToCard(activeIndex - 1);
        });
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            scrollToCard(activeIndex + 1);
        });
    }

    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => {
                c.classList.remove('active');
                c.setAttribute('aria-selected', 'false');
            });
            chip.classList.add('active');
            chip.setAttribute('aria-selected', 'true');

            const filter = chip.dataset.filter;
            if (filter === 'all') {
                cards.forEach(c => {
                    c.style.display = '';
                    c.style.opacity = '1';
                });
                scrollToCard(0);
            } else {
                let firstMatchIdx = -1;
                cards.forEach((c, i) => {
                    if (c.dataset.category === filter) {
                        c.style.display = '';
                        c.style.opacity = '1';
                        if (firstMatchIdx === -1) firstMatchIdx = i;
                    } else {
                        c.style.opacity = '0.2';
                    }
                });
                if (firstMatchIdx !== -1) {
                    scrollToCard(firstMatchIdx);
                }
            }
        });
    });

    let scrollTimeout;
    track.addEventListener('scroll', () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            const trackCenter = track.scrollLeft + track.clientWidth / 2;
            let closestIdx = 0;
            let minDiff = Infinity;

            cards.forEach((card, i) => {
                const cardCenter = card.offsetLeft + card.offsetWidth / 2;
                const diff = Math.abs(trackCenter - cardCenter);
                if (diff < minDiff) {
                    minDiff = diff;
                    closestIdx = i;
                }
            });

            updateActiveState(closestIdx);
        }, 50);
    }, { passive: true });

    track.addEventListener('mousedown', (e) => {
        if (e.target.closest('button, a')) return;
        isDragging = true;
        hasMoved = false;
        startX = e.pageX - track.offsetLeft;
        scrollLeftStart = track.scrollLeft;
        track.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const x = e.pageX - track.offsetLeft;
        const walk = (x - startX) * 1.5;
        if (Math.abs(walk) > 4) hasMoved = true;
        track.scrollLeft = scrollLeftStart - walk;
    });

    window.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        track.style.cursor = 'grab';
    });

    updateActiveState(0);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTeamFolioPro);
} else {
    initTeamFolioPro();
}


/* ==========================================================================
   Video Wall Gallery (Movies I've Seen! Watchlist)
   Faithfully inspired by: https://videowallgallery.framer.website/
   ========================================================================== */
(function() {
    'use strict';

    const moviesData = [
        { id: 'tt0046250', title: 'Roman Holiday', year: 1953, rating: 8, runtime: '1h 58m', genres: ["Comedy", "Drama", "Romance"], director: 'William Wyler', stars: ["Gregory Peck", "Audrey Hepburn", "Eddie Albert", "Hartley Power"], plot: 'A bored and sheltered princess escapes her guardians and falls in love with an American newsman in Rome.' },
        { id: 'tt1483013', title: 'Oblivion', year: 2013, rating: 7, runtime: '2h 4m', genres: ["Action", "Adventure", "Sci-Fi"], director: 'Joseph Kosinski', stars: ["Tom Cruise", "Morgan Freeman", "Andrea Riseborough", "Olga Kurylenko"], plot: 'A stranger\'s arrival triggers one man\'s battle to save mankind.' },
        { id: 'tt0154506', title: 'Following', year: 1998, rating: 7.4, runtime: '1h 10m', genres: ["Crime", "Mystery", "Thriller"], director: 'Christopher Nolan', stars: ["Jeremy Theobald", "Alex Haw", "Lucy Russell", "John Nolan"], plot: 'A young writer who follows strangers for material meets a thief who takes him under his wing.' },
        { id: 'tt11286314', title: 'Don\'t Look Up', year: 2021, rating: 7.1, runtime: '2h 18m', genres: ["Comedy", "Drama", "Sci-Fi"], director: 'Adam McKay', stars: ["Leonardo DiCaprio", "Jennifer Lawrence", "Meryl Streep", "Cate Blanchett"], plot: 'Two low-level astronomers must go on a giant media tour to warn humankind of an approaching comet that will destroy planet Earth.' },
        { id: 'tt0180093', title: 'Requiem for a Dream', year: 2000, rating: 8.3, runtime: '1h 42m', genres: ["Drama"], director: 'Darren Aronofsky', stars: ["Ellen Burstyn", "Jared Leto", "Jennifer Connelly", "Marlon Wayans"], plot: 'Four Coney Island dreamers chase love, fame, and escape, but addiction and obsession begin to distort their hopes for a better life.' },
        { id: 'tt0420332', title: 'Veer Zaara', year: 2004, rating: 7.8, runtime: '3h 12m', genres: ["Drama", "Family", "Musical"], director: 'Yash Chopra', stars: ["Shah Rukh Khan", "Preity G Zinta", "Rani Mukerji", "Kirron Kher"], plot: 'An Indian Air Force pilot rescues a Pakistani girl stranded in India. Years later, a lawyer seeks to unravel the truth behind the pilot\'s mysterious imprisonment in Pakistan for over two decades, during which he remained silent.' },
        { id: 'tt0238936', title: 'Devdas', year: 2002, rating: 7.6, runtime: '3h 5m', genres: ["Drama", "Musical", "Romance"], director: 'Sanjay Leela Bhansali', stars: ["Shah Rukh Khan", "Aishwarya Rai Bachchan", "Madhuri Dixit", "Jackie Shroff"], plot: 'After his wealthy family prohibits him from marrying the woman he is in love with, Devdas Mukherjee\'s life spirals further and further out of control as he takes up alcohol and a life of vice to numb the pain.' },
        { id: 'tt1270797', title: 'Venom', year: 2018, rating: 6.6, runtime: '1h 52m', genres: ["Action", "Adventure", "Sci-Fi"], director: 'Ruben Fleischer', stars: ["Tom Hardy", "Michelle Williams", "Riz Ahmed", "Scott Haze"], plot: 'A failed reporter is bonded to an alien entity, one of many symbiotes who have invaded Earth. But the being takes a liking to Earth and decides to protect it.' },
        { id: 'tt4857264', title: 'The Invisible Guest', year: 2016, rating: 8, runtime: '1h 46m', genres: ["Crime", "Drama", "Mystery"], director: 'Oriol Paulo', stars: ["Mario Casas", "Ana Wagener", "Jose Coronado", "B\u251c\u00edrbara Lennie"], plot: 'A young businessman wakes up in a hotel room locked from the inside with the dead body of his lover next to him. He hires a prestigious lawyer, and over one night they work together to clarify what happened in a frenetic race against time.' },
        { id: 'tt1568346', title: 'The Girl with the Dragon Tattoo', year: 2011, rating: 7.8, runtime: '2h 38m', genres: ["Crime", "Drama", "Mystery"], director: 'David Fincher', stars: ["Daniel Craig", "Rooney Mara", "Christopher Plummer", "Stellan Skarsg\u251c\u00d1rd"], plot: 'Journalist Mikael Blomkvist is aided by eccentric hacker Lisbeth Salander in his search for a woman who has been missing for 40 years.' },
        { id: 'tt2582802', title: 'Whiplash', year: 2014, rating: 8.5, runtime: '1h 46m', genres: ["Drama", "Music"], director: 'Damien Chazelle', stars: ["Miles Teller", "J.K. Simmons", "Melissa Benoist", "Paul Reiser"], plot: 'A promising young drummer enrolls at a cut-throat music conservatory where his dreams of greatness are mentored by an instructor who will stop at nothing to realize a student\'s potential.' },
        { id: 'tt5580390', title: 'The Shape of Water', year: 2017, rating: 7.3, runtime: '2h 3m', genres: ["Drama", "Fantasy", "Romance"], director: 'Guillermo del Toro', stars: ["Sally Hawkins", "Octavia Spencer", "Michael Shannon", "Richard Jenkins"], plot: 'At a top secret research facility in the 1960s, a lonely janitor forms a unique relationship with an amphibious creature that is being held in captivity.' },
        { id: 'tt2674426', title: 'Me Before You', year: 2016, rating: 7.4, runtime: '1h 50m', genres: ["Drama", "Romance"], director: 'Thea Sharrock', stars: ["Emilia Clarke", "Sam Claflin", "Janet McTeer", "Vanessa Kirby"], plot: 'A girl in a small town forms an unlikely bond with a recently-paralyzed man she\'s taking care of.' },
        { id: 'tt1302006', title: 'The Irishman', year: 2019, rating: 7.8, runtime: '3h 29m', genres: ["Biography", "Crime", "Drama"], director: 'Martin Scorsese', stars: ["Robert De Niro", "Al Pacino", "Joe Pesci", "Harvey Keitel"], plot: 'An illustration of Frank Sheeran\'s life, from W.W.II veteran to hit-man for the Bufalino crime family and his alleged assassination of his close friend Jimmy Hoffa.' },
        { id: 'tt2980516', title: 'The Theory of Everything', year: 2014, rating: 7.7, runtime: '2h 3m', genres: ["Biography", "Drama", "Romance"], director: 'James Marsh', stars: ["Eddie Redmayne", "Felicity Jones", "Tom Prior", "Sophie Perry"], plot: 'Stephen Hawking gets unprecedented success in the field of physics despite being diagnosed with motor neuron disease at the age of 21. He defeats awful odds as his first wife Jane aids him loyally.' },
        { id: 'tt0087843', title: 'Once Upon a Time in America', year: 1984, rating: 8.3, runtime: '3h 49m', genres: ["Crime", "Drama"], director: 'Sergio Leone', stars: ["Robert De Niro", "James Woods", "Elizabeth McGovern", "Treat Williams"], plot: 'A former New York gangster returns after decades in exile, confronting the friendships, dreams, and regrets that shaped his rise from street kid to Prohibition-era mobster.' },
        { id: 'tt0097165', title: 'Dead Poets Society', year: 1989, rating: 8.1, runtime: '2h 8m', genres: ["Comedy", "Drama"], director: 'Peter Weir', stars: ["Robin Williams", "Robert Sean Leonard", "Ethan Hawke", "Josh Charles"], plot: 'A maverick teacher at a prestigious New England boys\' boarding school uses poetry to embolden his pupils to new heights of self-expression.' },
        { id: 'tt0106519', title: 'Carlito\'s Way', year: 1993, rating: 7.9, runtime: '2h 24m', genres: ["Crime", "Drama", "Thriller"], director: 'Brian De Palma', stars: ["Al Pacino", "Sean Penn", "Penelope Ann Miller", "John Leguizamo"], plot: 'A recently released convict, determined to avoid making the same mistakes as before, is drawn into a fresh web of crime and corruption.' },
        { id: 'tt0112384', title: 'Apollo 13', year: 1995, rating: 7.7, runtime: '2h 20m', genres: ["Adventure", "Drama", "History"], director: 'Ron Howard', stars: ["Tom Hanks", "Bill Paxton", "Kevin Bacon", "Gary Sinise"], plot: 'NASA must devise a strategy to return Apollo 13 to Earth safely after the spacecraft undergoes massive internal damage putting the lives of the three astronauts on board in jeopardy.' },
        { id: 'tt3062096', title: 'Inferno', year: 2016, rating: 6.2, runtime: '2h 1m', genres: ["Action", "Adventure", "Crime"], director: 'Ron Howard', stars: ["Tom Hanks", "Felicity Jones", "Irrfan Khan", "Omar Sy"], plot: 'Robert Langdon must stop a madman from unleashing a virus that could kill half of the population.' },
        { id: 'tt2119532', title: 'Hacksaw Ridge', year: 2016, rating: 8.1, runtime: '2h 19m', genres: ["Biography", "Drama", "History"], director: 'Mel Gibson', stars: ["Andrew Garfield", "Sam Worthington", "Luke Bracey", "Richard Pyros"], plot: 'World War II American Army Medic Desmond T. Doss, serving during the Battle of Okinawa, refuses to kill people and becomes the first man in American history to receive the Medal of Honor without firing a shot.' },
        { id: 'tt1645170', title: 'The Dictator', year: 2012, rating: 6.5, runtime: '1h 23m', genres: ["Comedy"], director: 'Larry Charles', stars: ["Sacha Baron Cohen", "Anna Faris", "John C. Reilly", "Sayed Badreya"], plot: 'The heroic story of a dictator who risked his life to ensure that democracy would never come to the country he so lovingly oppressed.' },
        { id: 'tt0120338', title: 'Titanic', year: 1997, rating: 8, runtime: '3h 14m', genres: ["Drama", "Romance"], director: 'James Cameron', stars: ["Leonardo DiCaprio", "Kate Winslet", "Billy Zane", "Kathy Bates"], plot: 'A young aristocrat falls in love with a poor artist aboard the luxurious, ill-fated RMS Titanic.' },
        { id: 'tt0499549', title: 'Avatar', year: 2009, rating: 7.9, runtime: '2h 42m', genres: ["Action", "Adventure", "Fantasy"], director: 'James Cameron', stars: ["Sam Worthington", "Zoe Salda\u251c\u2592a", "Sigourney Weaver", "Stephen Lang"], plot: 'A paraplegic Marine dispatched to the moon Pandora on a unique mission becomes torn between following his orders and protecting the world he feels is his home.' },
        { id: 'tt3659388', title: 'The Martian', year: 2015, rating: 8, runtime: '2h 24m', genres: ["Adventure", "Drama", "Sci-Fi"], director: 'Ridley Scott', stars: ["Matt Damon", "Jessica Chastain", "Kristen Wiig", "Jeff Daniels"], plot: 'An astronaut stranded on Mars must rely on his ingenuity to survive and arrange a potential rescue.' },
        { id: 'tt0099685', title: 'GoodFellas', year: 1990, rating: 8.7, runtime: '2h 25m', genres: ["Biography", "Crime", "Drama"], director: 'Martin Scorsese', stars: ["Robert De Niro", "Ray Liotta", "Joe Pesci", "Lorraine Bracco"], plot: 'The story of Henry Hill and his life in the mafia, covering his relationship with his wife Karen and his mob partners Jimmy Conway and Tommy DeVito.' },
        { id: 'tt1535109', title: 'Captain Phillips', year: 2013, rating: 7.8, runtime: '2h 14m', genres: ["Action", "Biography", "Crime"], director: 'Paul Greengrass', stars: ["Tom Hanks", "Barkhad Abdi", "Barkhad Abdirahman", "Catherine Keener"], plot: 'The true story of Captain Richard Phillips and the 2009 hijacking by Somali pirates of the U.S.-flagged MV Maersk Alabama, the first American cargo ship to be hijacked in two hundred years.' },
        { id: 'tt0914798', title: 'The Boy in the Striped Pajamas', year: 2008, rating: 7.7, runtime: '1h 34m', genres: ["Drama", "War"], director: 'Mark Herman', stars: ["Asa Butterfield", "David Thewlis", "Rupert Friend", "Zac Mattoon O'Brien"], plot: 'Through the innocent eyes of Bruno, the eight-year-old son of the commandant at a German concentration camp, a forbidden friendship with a Jewish boy on the other side of the camp fence has startling and unexpected consequences.' },
        { id: 'tt2084970', title: 'The Imitation Game', year: 2014, rating: 8, runtime: '1h 54m', genres: ["Biography", "Drama", "Thriller"], director: 'Morten Tyldum', stars: ["Benedict Cumberbatch", "Keira Knightley", "Matthew Goode", "Rory Kinnear"], plot: 'During World War II, the English mathematical genius Alan Turing tries to crack the German Enigma code with help from fellow mathematicians while attempting to come to terms with his troubled private life.' },
        { id: 'tt1343092', title: 'The Great Gatsby', year: 2013, rating: 7.2, runtime: '2h 23m', genres: ["Drama", "Romance"], director: 'Baz Luhrmann', stars: ["Leonardo DiCaprio", "Carey Mulligan", "Joel Edgerton", "Lisa Adam"], plot: 'A writer and wall street trader, Nick Carraway, finds himself drawn to the past and lifestyle of his mysterious millionaire neighbor, Jay Gatsby, amid the riotous parties of the Jazz Age.' },
        { id: 'tt7131622', title: 'Once Upon a Time in... Hollywood', year: 2019, rating: 7.6, runtime: '2h 41m', genres: ["Comedy", "Drama"], director: 'Quentin Tarantino', stars: ["Leonardo DiCaprio", "Brad Pitt", "Margot Robbie", "Emile Hirsch"], plot: 'As Hollywood\'s Golden Age is winding down, a television actor and his stunt double endeavor to achieve lasting success.' },
        { id: 'tt0060196', title: 'The Good, the Bad and the Ugly', year: 1966, rating: 8.8, runtime: '2h 58m', genres: ["Adventure", "Drama", "Western"], director: 'Sergio Leone', stars: ["Clint Eastwood", "Eli Wallach", "Lee Van Cleef", "Aldo Giuffr\u251c\u00bf"], plot: 'A bounty-hunting scam joins two men in an uneasy alliance against a third in a race to find a fortune in gold buried in a remote cemetery.' },
        { id: 'tt0871510', title: 'Chak De! India', year: 2007, rating: 8.1, runtime: '2h 33m', genres: ["Drama", "Family", "Sport"], director: 'Shimit Amin', stars: ["Shah Rukh Khan", "Vidya Malvade", "Sagarika Ghatge", "Shilpa Shukla"], plot: 'Kabir Khan, the coach of the Indian Women\'s National Hockey Team, dreams of making his all-girls team emerge victorious against all odds.' },
        { id: 'tt0278504', title: 'Insomnia', year: 2002, rating: 7.2, runtime: '1h 58m', genres: ["Drama", "Mystery", "Thriller"], director: 'Christopher Nolan', stars: ["Al Pacino", "Robin Williams", "Hilary Swank", "Martin Donovan"], plot: 'A Los Angeles detective chases a murder suspect in a remote Alaskan town.' },
        { id: 'tt0132477', title: 'October Sky', year: 1999, rating: 7.8, runtime: '1h 48m', genres: ["Biography", "Drama", "Family"], director: 'Joe Johnston', stars: ["Jake Gyllenhaal", "Chris Cooper", "Laura Dern", "Chris Owen"], plot: 'The true story of Homer Hickam, a coal miner\'s son who was inspired by the first Sputnik launch to take up rocketry against his father\'s wishes.' },
        { id: 'tt1285016', title: 'The Social Network', year: 2010, rating: 7.8, runtime: '2h 0m', genres: ["Biography", "Drama"], director: 'David Fincher', stars: ["Jesse Eisenberg", "Andrew Garfield", "Justin Timberlake", "Rooney Mara"], plot: 'As Harvard student Mark Zuckerberg creates the social networking site that would become known as Facebook, he is sued by the twins who claimed he stole their idea and by the co-founder who was later squeezed out of the business.' },
        { id: 'tt0118694', title: 'In the Mood for Love', year: 2000, rating: 8, runtime: '1h 38m', genres: ["Drama", "Romance"], director: 'Wong Kar-Wai', stars: ["Maggie Cheung", "Tony Leung Chiu-wai", "Ping-Lam Siu", "Tung Cho 'Joe' Cheung"], plot: 'Two neighbors form a strong bond after both suspect extramarital activities of their spouses. However, they agree to keep their bond platonic so as not to commit similar wrongs.' },
        { id: 'tt0892769', title: 'How to Train Your Dragon', year: 2010, rating: 8.1, runtime: '1h 38m', genres: ["Animation", "Action", "Adventure"], director: '', stars: ["Jay Baruchel", "Gerard Butler", "Christopher Mintz-Plasse", "Craig Ferguson"], plot: 'A hapless young Viking who aspires to hunt dragons becomes the unlikely friend of a young dragon himself, and learns there may be more to the creatures than he assumed.' },
        { id: 'tt0469494', title: 'There Will Be Blood', year: 2007, rating: 8.2, runtime: '2h 38m', genres: ["Drama"], director: 'Paul Thomas Anderson', stars: ["Daniel Day-Lewis", "Paul Dano", "Ciar\u251c\u00edn Hinds", "Martin Stringer"], plot: 'A story of family, religion, hatred, oil and madness, focusing on a turn-of-the-century prospector in the early days of the business.' },
        { id: 'tt1049413', title: 'Up', year: 2009, rating: 8.3, runtime: '1h 36m', genres: ["Animation", "Adventure", "Comedy"], director: '', stars: ["Edward Asner", "Jordan Nagai", "John Ratzenberger", "Christopher Plummer"], plot: 'A grumpy old man turns his house into an airship using balloons and flies off to South America with a young stowaway.' },
        { id: 'tt0338013', title: 'Eternal Sunshine of the Spotless Mind', year: 2004, rating: 8.3, runtime: '1h 48m', genres: ["Drama", "Romance", "Sci-Fi"], director: 'Michel Gondry', stars: ["Jim Carrey", "Kate Winslet", "Tom Wilkinson", "Gerry Robert Byrne"], plot: 'When their relationship turns sour, a couple undergoes a medical procedure to have each other erased from their memories forever.' },
        { id: 'tt1187043', title: '3 Idiots', year: 2009, rating: 8.4, runtime: '2h 50m', genres: ["Comedy", "Drama"], director: 'Rajkumar Hirani', stars: ["Aamir Khan", "Madhavan", "Mona Singh", "Sharman Joshi"], plot: 'Two friends search for a brilliant, free-spirited classmate whose unconventional approach to engineering school changed their lives and challenged a rigid education system.' },
        { id: 'tt7286456', title: 'Joker', year: 2019, rating: 8.3, runtime: '2h 2m', genres: ["Drama", "Thriller"], director: 'Todd Phillips', stars: ["Joaquin Phoenix", "Robert De Niro", "Zazie Beetz", "Frances Conroy"], plot: 'Arthur Fleck, a party clown and a failed stand-up comedian, leads an impoverished life with his ailing mother. However, when society shuns him and brands him as a freak, he decides to embrace the life of chaos in Gotham City.' },
        { id: 'tt0209144', title: 'Memento', year: 2000, rating: 8.4, runtime: '1h 53m', genres: ["Mystery", "Thriller"], director: 'Christopher Nolan', stars: ["Guy Pearce", "Carrie-Anne Moss", "Joe Pantoliano", "Mark Boone Junior"], plot: 'A former insurance investigator who now suffers from anterograde amnesia uses notes and tattoos to hunt down his wife\'s murderer.' },
        { id: 'tt6751668', title: 'Parasite', year: 2019, rating: 8.5, runtime: '2h 12m', genres: ["Drama", "Thriller"], director: 'Bong Joon Ho', stars: ["Song Kang-ho", "Lee Sun-kyun", "Cho Yeo-jeong", "Choi Woo-sik"], plot: 'Greed and class discrimination threaten the newly formed symbiotic relationship between the wealthy Park family and the destitute Kim clan.' },
        { id: 'tt0816692', title: 'Interstellar', year: 2014, rating: 8.7, runtime: '2h 49m', genres: ["Adventure", "Sci-Fi"], director: 'Christopher Nolan', stars: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain", "Ellen Burstyn"], plot: 'In a dystopian future where Earth has become near-uninhabitable, a team of astronauts embark on a mission to find a new home for humanity.' },
        { id: 'tt0245429', title: 'Spirited Away', year: 2001, rating: 8.6, runtime: '2h 4m', genres: ["Animation", "Adventure", "Family"], director: 'Hayao Miyazaki', stars: ["Miyu Irino", "Rumi Hiiragi", "Mari Natsuki", "Takashi Nait\u251c\u2524"], plot: 'During her family\'s move to the suburbs, a sullen 10-year-old girl wanders into a world ruled by gods, witches and spirits, and where humans are changed into beasts.' },
        { id: 'tt0317248', title: 'City of God', year: 2002, rating: 8.6, runtime: '2h 10m', genres: ["Crime", "Drama"], director: '', stars: ["Alexandre Rodrigues", "Leandro Firmino", "Matheus Nachtergaele", "Phellipe Haagensen"], plot: 'In the slums of Rio, two kids\' paths diverge as one struggles to become a photographer and the other a kingpin.' },
        { id: 'tt0109830', title: 'Forrest Gump', year: 1994, rating: 8.8, runtime: '2h 22m', genres: ["Drama", "Romance"], director: 'Robert Zemeckis', stars: ["Tom Hanks", "Robin Wright", "Gary Sinise", "Rebecca Williams"], plot: 'The history of the United States from the 1950s to the \'70s unfolds from the perspective of an Alabama man with an IQ of 75, who yearns to be reunited with his childhood sweetheart.' },
        { id: 'tt0110912', title: 'Pulp Fiction', year: 1994, rating: 8.8, runtime: '2h 34m', genres: ["Crime", "Drama"], director: 'Quentin Tarantino', stars: ["John Travolta", "Uma Thurman", "Samuel L. Jackson", "Tim Roth"], plot: 'The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption.' },
        { id: 'tt0111161', title: 'The Shawshank Redemption', year: 1994, rating: 9.3, runtime: '2h 22m', genres: ["Drama"], director: 'Frank Darabont', stars: ["Tim Robbins", "Morgan Freeman", "Bob Gunton", "William Sadler"], plot: 'After a banker is sentenced to life in Shawshank Prison, he forms an unlikely friendship with a seasoned inmate and clings to hope amid cruelty and corruption.' },
        { id: 'tt0110413', title: 'L├⌐on: The Professional', year: 1994, rating: 8.5, runtime: '1h 50m', genres: ["Action", "Crime", "Drama"], director: 'Luc Besson', stars: ["Jean Reno", "Gary Oldman", "Natalie Portman", "Danny Aiello"], plot: 'When her family is murdered by a group of corrupt officers led by the tyrannical Norman Stansfield, a young 12-year-old girl enlists the help of an Italian-American hitman to seek revenge.' },
        { id: 'tt6966692', title: 'Green Book', year: 2018, rating: 8.2, runtime: '2h 10m', genres: ["Biography", "Comedy", "Drama"], director: 'Peter Farrelly', stars: ["Viggo Mortensen", "Mahershala Ali", "Linda Cardellini", "Sebastian Maniscalco"], plot: 'A working-class Italian-American bouncer becomes the driver for an African-American classical pianist on a tour of venues through the 1960s American South.' },
        { id: 'tt0253474', title: 'The Pianist', year: 2002, rating: 8.5, runtime: '2h 30m', genres: ["Biography", "Drama", "Music"], director: 'Roman Polanski', stars: ["Adrien Brody", "Thomas Kretschmann", "Frank Finlay", "Emilia Fox"], plot: 'During WWII, acclaimed Polish musician Wladyslaw faces various struggles as he loses contact with his family. As the situation worsens, he hides in the ruins of Warsaw in order to survive.' },
        { id: 'tt0382625', title: 'The Da Vinci Code', year: 2006, rating: 6.7, runtime: '2h 29m', genres: ["Mystery", "Thriller"], director: 'Ron Howard', stars: ["Tom Hanks", "Audrey Tautou", "Jean Reno", "Ian McKellen"], plot: 'A murder and clues in paintings lead to the discovery of a closely guarded religious mystery.' },
        { id: 'tt0316654', title: 'Spider-Man 2', year: 2004, rating: 7.5, runtime: '2h 7m', genres: ["Action", "Adventure", "Sci-Fi"], director: 'Sam Raimi', stars: ["Tobey Maguire", "Kirsten Dunst", "Alfred Molina", "James Franco"], plot: 'Peter Parker is beset with troubles in his failing personal life as he battles a former brilliant scientist named Otto Octavius.' },
        { id: 'tt1022603', title: '500 Days of Summer', year: 2009, rating: 7.6, runtime: '1h 35m', genres: ["Comedy", "Drama", "Romance"], director: 'Marc Webb', stars: ["Zooey Deschanel", "Joseph Gordon-Levitt", "Geoffrey Arend", "Chlo\u251c\u00bd Grace Moretz"], plot: 'After being dumped by the girl he believes to be his soulmate, hopeless romantic Tom Hansen reflects on their relationship to try and figure out where things went wrong and how he can win her back.' },
        { id: 'tt6723592', title: 'Tenet', year: 2020, rating: 7.3, runtime: '2h 30m', genres: ["Action", "Sci-Fi", "Thriller"], director: 'Christopher Nolan', stars: ["John David Washington", "Robert Pattinson", "Elizabeth Debicki", "Juhan Ulfsak"], plot: 'Armed with only the word \"Tenet,\" and fighting for the survival of the entire world, CIA operative, The Protagonist, journeys through a twilight world of international espionage on a global mission that unfolds beyond real time.' },
        { id: 'tt0964517', title: 'The Fighter', year: 2010, rating: 7.8, runtime: '1h 56m', genres: ["Action", "Biography", "Drama"], director: 'David O. Russell', stars: ["Mark Wahlberg", "Christian Bale", "Amy Adams", "Melissa Leo"], plot: 'Based on the story of Micky Ward, a fledgling boxer who tries to escape the shadow of his more famous but troubled older boxing brother and get his own shot at greatness.' },
        { id: 'tt5013056', title: 'Dunkirk', year: 2017, rating: 7.8, runtime: '1h 46m', genres: ["Action", "Drama", "History"], director: 'Christopher Nolan', stars: ["Fionn Whitehead", "Barry Keoghan", "Mark Rylance", "Damien Bonnard"], plot: 'Allied soldiers from Belgium, the British Commonwealth and Empire, and France are surrounded by the German Army and evacuated during a fierce battle in World War II.' },
        { id: 'tt10272386', title: 'The Father', year: 2020, rating: 8.2, runtime: '1h 37m', genres: ["Drama", "Mystery"], director: 'Florian Zeller', stars: ["Anthony Hopkins", "Olivia Colman", "Mark Gatiss", "Olivia Williams"], plot: 'A man refuses all assistance from his daughter as he ages. When he tries to understand what is happening around him, he begins to doubt his loved ones, his own mind and even the fabric of his reality.' },
        { id: 'tt0062622', title: '2001: A Space Odyssey', year: 1968, rating: 8.3, runtime: '2h 29m', genres: ["Adventure", "Sci-Fi"], director: 'Stanley Kubrick', stars: ["Keir Dullea", "Gary Lockwood", "William Sylvester", "Daniel Richter"], plot: 'When a mysterious artifact is uncovered on the Moon, a spacecraft manned by two scientists and one supercomputer is dispatched to Jupiter to find its origins.' },
        { id: 'tt0105323', title: 'Scent of a Woman', year: 1992, rating: 8, runtime: '2h 36m', genres: ["Drama"], director: 'Martin Brest', stars: ["Al Pacino", "Chris O'Donnell", "James Rebhorn", "Gabrielle Anwar"], plot: 'A young prep student takes a job as an assistant to a blind, irritable, retired Army lieutenant colonel over Thanksgiving weekend.' },
        { id: 'tt0407887', title: 'The Departed', year: 2006, rating: 8.5, runtime: '2h 31m', genres: ["Crime", "Drama", "Thriller"], director: 'Martin Scorsese', stars: ["Leonardo DiCaprio", "Matt Damon", "Jack Nicholson", "Mark Wahlberg"], plot: 'An undercover cop and a mole in the police attempt to identify each other while infiltrating an Irish gang in South Boston.' },
        { id: 'tt0421715', title: 'The Curious Case of Benjamin Button', year: 2008, rating: 7.8, runtime: '2h 46m', genres: ["Drama", "Fantasy", "Romance"], director: 'David Fincher', stars: ["Brad Pitt", "Cate Blanchett", "Tilda Swinton", "Julia Ormond"], plot: 'Benjamin Button, born in 1918 with the physical state of an elderly man, ages in reverse. He experiences love and break-ups, ecstasy and sorrow, and timelessness by the time he dies in 2003 as a baby.' },
        { id: 'tt1954470', title: 'Gangs of Wasseypur', year: 2012, rating: 8.2, runtime: '5h 21m', genres: ["Action", "Comedy", "Crime"], director: 'Anurag Kashyap', stars: ["Manoj Bajpayee", "Nawazuddin Siddiqui", "Tigmanshu Dhulia", "Richa Chadha"], plot: 'A clash between Sultan and Shahid Khan leads to the expulsion of Khan from Wasseypur, and ignites a deadly blood feud spanning three generations.' },
        { id: 'tt1605783', title: 'Midnight in Paris', year: 2011, rating: 7.6, runtime: '1h 34m', genres: ["Comedy", "Fantasy", "Romance"], director: 'Woody Allen', stars: ["Owen Wilson", "Rachel McAdams", "Kathy Bates", "Kurt Fuller"], plot: 'While on a trip to Paris with his fianc├⌐e\'s family, a nostalgic screenwriter finds himself mysteriously going back to the 1920s every day at midnight.' },
        { id: 'tt6105098', title: 'The Lion King', year: 2019, rating: 6.8, runtime: '1h 58m', genres: ["Animation", "Adventure", "Drama"], director: 'Jon Favreau', stars: ["Donald Glover", "Beyonc\u251c\u2310", "Seth Rogen", "Chiwetel Ejiofor"], plot: 'After the murder of his father, a young lion prince flees his kingdom only to learn the true meaning of responsibility and bravery.' },
        { id: 'tt0213149', title: 'Pearl Harbor', year: 2001, rating: 6.3, runtime: '3h 3m', genres: ["Action", "Drama", "Romance"], director: 'Michael Bay', stars: ["Ben Affleck", "Kate Beckinsale", "Josh Hartnett", "William Lee Scott"], plot: 'Two lifelong friends and a beautiful nurse are caught up in the horror of an infamous Sunday morning in 1941.' },
        { id: 'tt2582846', title: 'The Fault in Our Stars', year: 2014, rating: 7.6, runtime: '2h 6m', genres: ["Drama", "Romance"], director: 'Josh Boone', stars: ["Shailene Woodley", "Ansel Elgort", "Nat Wolff", "Laura Dern"], plot: 'Hazel and Gus are teenagers who meet at a cancer support group and fall in love. They both share the same acerbic wit and a love of books, especially \"An Imperial Affliction\", so they embark on a journey to visit an author in Amsterdam.' },
        { id: 'tt1853728', title: 'Django Unchained', year: 2012, rating: 8.5, runtime: '2h 45m', genres: ["Drama", "Western"], director: 'Quentin Tarantino', stars: ["Jamie Foxx", "Christoph Waltz", "Leonardo DiCaprio", "Kerry Washington"], plot: 'With the help of a German bounty-hunter, a freed slave sets out to rescue his wife from a brutal plantation owner in Mississippi.' },
        { id: 'tt0450259', title: 'Blood Diamond', year: 2006, rating: 8, runtime: '2h 23m', genres: ["Adventure", "Drama", "Thriller"], director: 'Edward Zwick', stars: ["Leonardo DiCaprio", "Djimon Hounsou", "Jennifer Connelly", "Kagiso Kuypers"], plot: 'A fisherman, a smuggler, and a syndicate of businessmen match wits over the possession of a priceless diamond.' },
        { id: 'tt0119381', title: 'Inventing the Abbotts', year: 1997, rating: 6.4, runtime: '1h 50m', genres: ["Drama", "Romance"], director: 'Pat O\'Connor', stars: ["Liv Tyler", "Jennifer Connelly", "Joaquin Phoenix", "Billy Crudup"], plot: 'Two working class brothers court three wealthy and beautiful sisters in a small Illinois town.' },
        { id: 'tt3215824', title: 'Those Who Wish Me Dead', year: 2021, rating: 6, runtime: '1h 40m', genres: ["Action", "Thriller"], director: 'Taylor Sheridan', stars: ["Angelina Jolie", "Nicholas Hoult", "Finn Little", "Jon Bernthal"], plot: 'A teenage murder witness finds himself pursued by twin assassins in the Montana wilderness with a survival expert tasked with protecting him -- and a forest fire threatening to consume them all.' },
        { id: 'tt7598076', title: 'Curiosa', year: 2019, rating: 5.4, runtime: '1h 47m', genres: ["Biography", "Drama", "History"], director: 'Lou Jeunet', stars: ["No\u251c\u2310mie Merlant", "Niels Schneider", "Benjamin Lavernhe", "Cam\u251c\u2310lia Jordana"], plot: 'A passionate love story set against a backdrop of sexual freedom, loosely based on the relationship between 19th-century authors Pierre Lou├┐s and Marie de R├⌐gnier.' },
        { id: 'tt0443706', title: 'Zodiac', year: 2007, rating: 7.7, runtime: '2h 37m', genres: ["Crime", "Drama", "Mystery"], director: 'David Fincher', stars: ["Jake Gyllenhaal", "Robert Downey Jr.", "Mark Ruffalo", "Anthony Edwards"], plot: 'Between 1968 and 1983, a San Francisco cartoonist becomes an amateur detective obsessed with tracking down the Zodiac Killer, an unidentified individual who terrorizes Northern California with a killing spree.' },
        { id: 'tt1291465', title: 'Raajneeti', year: 2010, rating: 7.1, runtime: '2h 43m', genres: ["Drama", "Thriller"], director: '', stars: ["Ajay Devgn", "Ranbir Kapoor", "Nana Patekar", "Katrina Kaif"], plot: 'Samar, the son of a political family, has chosen to go to the USA to live with his girlfriend. However, the death of his father makes him put his plans on hold and enter the dirty world of politics.' },
        { id: 'tt0119217', title: 'Good Will Hunting', year: 1997, rating: 8.4, runtime: '2h 6m', genres: ["Drama", "Romance"], director: 'Gus Van Sant', stars: ["Robin Williams", "Matt Damon", "Ben Affleck", "Stellan Skarsg\u251c\u00d1rd"], plot: 'A therapist counsels Will Hunting, a janitor with a genius IQ.' },
        { id: 'tt7888964', title: 'Nobody', year: 2021, rating: 7.4, runtime: '1h 32m', genres: ["Action", "Crime", "Drama"], director: 'Ilya Naishuller', stars: ["Bob Odenkirk", "Aleksey Serebryakov", "Connie Nielsen", "Christopher Lloyd"], plot: 'A docile family man slowly reveals his true character after his house gets burgled by two petty thieves, which, coincidentally, leads him into a bloody war with a Russian crime boss.' },
        { id: 'tt1663202', title: 'The Revenant', year: 2015, rating: 8, runtime: '2h 36m', genres: ["Action", "Drama", "Western"], director: 'Alejandro G. I├▒├írritu', stars: ["Leonardo DiCaprio", "Tom Hardy", "Will Poulter", "Domhnall Gleeson"], plot: 'A frontiersman on a fur trading expedition in the 1820s fights for survival after being mauled by a bear and left for dead by members of his own hunting team.' },
        { id: 'tt0112471', title: 'Before Sunrise', year: 1995, rating: 8.1, runtime: '1h 41m', genres: ["Comedy", "Drama", "Romance"], director: 'Richard Linklater', stars: ["Ethan Hawke", "Julie Delpy", "Andrea Eckert", "Hanno P\u251c\u2562schl"], plot: 'A young man and woman meet on a train in Europe, and wind up spending one evening together in Vienna. Unfortunately, both know that this will probably be their only night together.' },
        { id: 'tt0381681', title: 'Before Sunset', year: 2004, rating: 8.1, runtime: '1h 20m', genres: ["Drama", "Romance"], director: 'Richard Linklater', stars: ["Ethan Hawke", "Julie Delpy", "Vernon Dobtcheff", "Louise Lemoine Torr\u251c\u00bfs"], plot: 'Nine years after Jesse and Celine first met, they encounter each other again on the French leg of Jesse\'s book tour.' },
        { id: 'tt2209418', title: 'Before Midnight', year: 2013, rating: 7.9, runtime: '1h 49m', genres: ["Drama", "Romance"], director: 'Richard Linklater', stars: ["Ethan Hawke", "Julie Delpy", "Seamus Davey-Fitzpatrick", "Jennifer Prior"], plot: 'We meet Jesse and Celine nine years on in Greece. Almost two decades have passed since their first meeting on that train bound for Vienna.' },
        { id: 'tt0434409', title: 'V for Vendetta', year: 2005, rating: 8.1, runtime: '2h 12m', genres: ["Action", "Drama", "Sci-Fi"], director: 'James McTeigue', stars: ["Hugo Weaving", "Natalie Portman", "Rupert Graves", "Stephen Rea"], plot: 'A young woman living in a dystopian society meets a shadowy freedom fighter who is plotting to overthrow their tyrannical government.' },
        { id: 'tt0075314', title: 'Taxi Driver', year: 1976, rating: 8.2, runtime: '1h 54m', genres: ["Crime", "Drama"], director: 'Martin Scorsese', stars: ["Robert De Niro", "Jodie Foster", "Cybill Shepherd", "Diahnne Abbott"], plot: 'A mentally unstable veteran works as a nighttime taxi driver in New York City, where the perceived decadence and sleaze fuels his urge for violent action.' },
        { id: 'tt0396171', title: 'Perfume: The Story of a Murderer', year: 2006, rating: 7.5, runtime: '2h 27m', genres: ["Crime", "Drama", "Fantasy"], director: 'Tom Tykwer', stars: ["Ben Whishaw", "Dustin Hoffman", "Alan Rickman", "Francesc Albiol"], plot: 'Jean-Baptiste Grenouille, born with a superior olfactory sense, creates the world\'s finest perfume. His work, however, takes a dark turn as he searches for the ultimate scent.' },
        { id: 'tt0118799', title: 'Life Is Beautiful', year: 1997, rating: 8.6, runtime: '1h 56m', genres: ["Comedy", "Drama", "Romance"], director: 'Roberto Benigni', stars: ["Roberto Benigni", "Nicoletta Braschi", "Giorgio Cantarini", "Giustino Durano"], plot: 'When an open-minded Jewish waiter and his son become victims of the Holocaust, he uses a perfect mixture of will, humor and imagination to protect his son from the dangers around their camp.' },
        { id: 'tt1832382', title: 'A Separation', year: 2011, rating: 8.3, runtime: '2h 3m', genres: ["Drama"], director: 'Asghar Farhadi', stars: ["Payman Maadi", "Leila Hatami", "Sareh Bayat", "Shahab Hosseini"], plot: 'A married couple have to decide whether to improve their daughter\'s life by moving abroad or to stay in Iran and look after a deteriorating parent with Alzheimer\'s disease.' },
        { id: 'tt0361862', title: 'The Machinist', year: 2004, rating: 7.6, runtime: '1h 41m', genres: ["Drama", "Thriller"], director: 'Brad Anderson', stars: ["Christian Bale", "Jennifer Jason Leigh", "Aitana S\u251c\u00ednchez-Gij\u251c\u2502n", "John Sharian"], plot: 'An industrial worker who hasn\'t slept in a year begins to doubt his own sanity.' },
        { id: 'tt0040522', title: 'Bicycle Thieves', year: 1948, rating: 8.2, runtime: '1h 29m', genres: ["Drama"], director: 'Vittorio De Sica', stars: ["Lamberto Maggiorani", "Enzo Staiola", "Lianella Carell", "Elena Altieri"], plot: 'In post-war Italy, a working-class man\'s bicycle is stolen, endangering his efforts to find work. He and his son set out to find it.' },
        { id: 'tt0114369', title: 'Seven', year: 1995, rating: 8.6, runtime: '2h 7m', genres: ["Crime", "Drama", "Mystery"], director: 'David Fincher', stars: ["Morgan Freeman", "Brad Pitt", "Kevin Spacey", "Andrew Kevin Walker"], plot: 'Two detectives try to track down a serial killer who chooses his victims based on the Seven Deadly Sins.' },
        { id: 'tt0045810', title: 'Gentlemen Prefer Blondes', year: 1953, rating: 7.1, runtime: '1h 31m', genres: ["Comedy", "Musical", "Romance"], director: 'Howard Hawks', stars: ["Jane Russell", "Marilyn Monroe", "Charles Coburn", "Elliott Reid"], plot: 'Showgirls Lorelei Lee and Dorothy Shaw travel to Paris, pursued by a private detective hired by the suspicious father of Lorelei\'s fianc├⌐, as well as a rich, enamored old man and many other doting admirers.' },
        { id: 'tt8613070', title: 'Portrait of a Lady on Fire', year: 2019, rating: 8, runtime: '2h 2m', genres: ["Drama", "Romance"], director: 'C├⌐line Sciamma', stars: ["No\u251c\u2310mie Merlant", "Ad\u251c\u00bfle Haenel", "Lu\u251c\u00e1na Bajrami", "Valeria Golino"], plot: 'On an isolated island in Brittany at the end of the eighteenth century, a female painter is obliged to paint a wedding portrait of a young woman.' },
        { id: 'tt0120586', title: 'American History X', year: 1998, rating: 8.5, runtime: '1h 59m', genres: ["Crime", "Drama"], director: 'Tony Kaye', stars: ["Edward Norton", "Edward Furlong", "Beverly D'Angelo", "Jennifer Lien"], plot: 'A neo-Nazi is released from prison a changed man and hopes to prevent his younger brother from following in his footsteps.' },
        { id: 'tt1517451', title: 'A Star Is Born', year: 2018, rating: 7.6, runtime: '2h 16m', genres: ["Drama", "Music", "Romance"], director: 'Bradley Cooper', stars: ["Lady Gaga", "Bradley Cooper", "Sam Elliott", "Andrew Dice Clay"], plot: 'A hard-drinking country music star falls in love with a singer whose career quickly takes off.' },
        { id: 'tt0118849', title: 'Children of Heaven', year: 1997, rating: 8.2, runtime: '1h 29m', genres: ["Drama", "Family", "Sport"], director: 'Majid Majidi', stars: ["Reza Naji", "Amir Farrokh Hashemian", "Bahare Seddiqi", "Nafise Jafar-Mohammadi"], plot: 'After a boy loses his sister\'s pair of shoes, he goes on a series of adventures in order to find them. When he can\'t, he tries a new way to \"win\" a new pair.' },
        { id: 'tt0993846', title: 'The Wolf of Wall Street', year: 2013, rating: 8.2, runtime: '3h 0m', genres: ["Biography", "Comedy", "Crime"], director: 'Martin Scorsese', stars: ["Leonardo DiCaprio", "Jonah Hill", "Margot Robbie", "Matthew McConaughey"], plot: 'Based on the true story of Jordan Belfort, from his rise to a wealthy stock-broker living the high life to his fall involving crime, corruption and the federal government.' },
        { id: 'tt1130884', title: 'Shutter Island', year: 2010, rating: 8.2, runtime: '2h 18m', genres: ["Mystery", "Thriller"], director: 'Martin Scorsese', stars: ["Leonardo DiCaprio", "Emily Mortimer", "Mark Ruffalo", "Ben Kingsley"], plot: 'Two US Marshals are sent to a mental institution on an inhospitable island to investigate the disappearance of a patient.' },
        { id: 'tt1798709', title: 'Her', year: 2013, rating: 7.9, runtime: '2h 6m', genres: ["Drama", "Romance", "Sci-Fi"], director: 'Spike Jonze', stars: ["Joaquin Phoenix", "Amy Adams", "Scarlett Johansson", "Lynn Adrianna Freedman"], plot: 'In the near future, a lonely writer develops an unlikely relationship with an operating system designed to meet his every need.' },
        { id: 'tt0095327', title: 'Grave of the Fireflies', year: 1988, rating: 8.5, runtime: '1h 28m', genres: ["Animation", "Drama", "War"], director: 'Isao Takahata', stars: ["Tsutomu Tatsumi", "Ayano Shiraishi", "Akemi Yamaguchi", "Yoshiko Shinohara"], plot: 'A young boy and his little sister struggle to survive in Japan during World War II.' },
        { id: 'tt0086250', title: 'Scarface', year: 1983, rating: 8.3, runtime: '2h 50m', genres: ["Crime", "Drama"], director: 'Brian De Palma', stars: ["Al Pacino", "Michelle Pfeiffer", "Steven Bauer", "Mary Elizabeth Mastrantonio"], plot: 'In the 1980s, a determined criminal-minded Cuban immigrant becomes the biggest drug smuggler in Miami, and is eventually undone by his own drug addiction.' },
        { id: 'tt3682448', title: 'Bridge of Spies', year: 2015, rating: 7.6, runtime: '2h 22m', genres: ["Drama", "History", "Thriller"], director: 'Steven Spielberg', stars: ["Tom Hanks", "Mark Rylance", "Alan Alda", "Domenick Lombardozzi"], plot: 'During the Cold War, an American lawyer is recruited to defend an arrested Soviet spy in court, and then help the CIA facilitate an exchange of the spy for the Soviet captured American U2 spy plane pilot, Francis Gary Powers.' },
        { id: 'tt0050083', title: '12 Angry Men', year: 1957, rating: 9, runtime: '1h 36m', genres: ["Crime", "Drama"], director: 'Sidney Lumet', stars: ["Henry Fonda", "Lee J. Cobb", "Martin Balsam", "John Fiedler"], plot: 'The jury in a New York City murder trial is frustrated by a single member whose skeptical caution forces them to more carefully consider the evidence before jumping to a hasty verdict.' },
        { id: 'tt0268978', title: 'A Beautiful Mind', year: 2001, rating: 8.2, runtime: '2h 15m', genres: ["Biography", "Drama", "Mystery"], director: 'Ron Howard', stars: ["Russell Crowe", "Ed Harris", "Jennifer Connelly", "Christopher Plummer"], plot: 'A mathematical genius, John Nash made an astonishing discovery early in his career and stood on the brink of international acclaim. But Nash soon found himself on a harrowing journey of self-discovery.' },
        { id: 'tt0162222', title: 'Cast Away', year: 2000, rating: 7.8, runtime: '2h 23m', genres: ["Adventure", "Drama", "Romance"], director: 'Robert Zemeckis', stars: ["Tom Hanks", "Helen Hunt", "Paul Sanchez", "Lari White"], plot: 'A FedEx executive undergoes a physical and emotional transformation after crash landing on a deserted island.' },
        { id: 'tt1515091', title: 'Sherlock Holmes: A Game of Shadows', year: 2011, rating: 7.4, runtime: '2h 9m', genres: ["Action", "Adventure", "Mystery"], director: 'Guy Ritchie', stars: ["Robert Downey Jr.", "Jude Law", "Jared Harris", "Noomi Rapace"], plot: 'Detective Sherlock Holmes is on the trail of criminal mastermind Professor Moriarty, who is carrying out a string of random crimes across Europe.' },
        { id: 'tt0988045', title: 'Sherlock Holmes', year: 2009, rating: 7.5, runtime: '2h 8m', genres: ["Action", "Adventure", "Mystery"], director: 'Guy Ritchie', stars: ["Robert Downey Jr.", "Jude Law", "Rachel McAdams", "Mark Strong"], plot: 'Detective Sherlock Holmes and his stalwart partner Watson engage in a battle of wits and brawn with a nemesis whose plot is a threat to all of England.' },
        { id: 'tt0477348', title: 'No Country for Old Men', year: 2007, rating: 8.2, runtime: '2h 2m', genres: ["Crime", "Drama", "Thriller"], director: '', stars: ["Tommy Lee Jones", "Javier Bardem", "Josh Brolin", "Woody Harrelson"], plot: 'Violence and mayhem ensue after a hunter stumbles upon the aftermath of a drug deal gone wrong and over two million dollars in cash near the Rio Grande.' },
        { id: 'tt0482571', title: 'The Prestige', year: 2006, rating: 8.5, runtime: '2h 10m', genres: ["Drama", "Mystery", "Sci-Fi"], director: 'Christopher Nolan', stars: ["Christian Bale", "Hugh Jackman", "Scarlett Johansson", "Michael Caine"], plot: 'Two magicians dismantle their lives to outmaneuver each other following a shared tragedy. They chase the ultimate illusion across Victorian London, sacrificing sanity and safety to master a teleportation feat that defies all logic.' },
        { id: 'tt1375666', title: 'Inception', year: 2010, rating: 8.8, runtime: '2h 28m', genres: ["Adventure", "Sci-Fi", "Thriller"], director: 'Christopher Nolan', stars: ["Leonardo DiCaprio", "Joseph Gordon-Levitt", "Elliot Page", "Tom Hardy"], plot: 'A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a CEO, but his tragic past may doom the project and his team to disaster.' },
        { id: 'tt0372784', title: 'Batman Begins', year: 2005, rating: 8.2, runtime: '2h 20m', genres: ["Crime"], director: 'Christopher Nolan', stars: ["Christian Bale", "Michael Caine", "Ken Watanabe", "Liam Neeson"], plot: 'After witnessing his parents\' death, billionaire Bruce Wayne learns the art of fighting to confront injustice. When he returns to Gotham as Batman, he must stop a secret society that intends to destroy the city.' },
        { id: 'tt0468569', title: 'The Dark Knight', year: 2008, rating: 9.1, runtime: '2h 32m', genres: ["Crime", "Thriller"], director: 'Christopher Nolan', stars: ["Christian Bale", "Heath Ledger", "Aaron Eckhart", "Michael Caine"], plot: 'When a menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman, James Gordon and Harvey Dent must work together to put an end to the madness.' },
        { id: 'tt1345836', title: 'The Dark Knight Rises', year: 2012, rating: 8.4, runtime: '2h 44m', genres: ["Crime", "Thriller"], director: 'Christopher Nolan', stars: ["Christian Bale", "Tom Hardy", "Anne Hathaway", "Gary Oldman"], plot: 'Bane, an imposing terrorist, attacks Gotham City and disrupts its eight-year-long period of peace. This forces Bruce Wayne to come out of hiding and don the cape and cowl of Batman again.' },
        { id: 'tt3783958', title: 'La La Land', year: 2016, rating: 8, runtime: '2h 8m', genres: ["Comedy", "Drama", "Music"], director: 'Damien Chazelle', stars: ["Ryan Gosling", "Emma Stone", "Rosemarie DeWitt", "Amiee Conn"], plot: 'When Sebastian, a pianist, and Mia, an actress, follow their passion and achieve success in their respective fields, they find themselves torn between their love for each other and their careers.' },
        { id: 'tt0362227', title: 'The Terminal', year: 2004, rating: 7.4, runtime: '2h 8m', genres: ["Comedy", "Drama", "Romance"], director: 'Steven Spielberg', stars: ["Tom Hanks", "Catherine Zeta-Jones", "Chi McBride", "Stanley Tucci"], plot: 'An Eastern European tourist unexpectedly finds himself stranded at JFK airport and must take up temporary residence there.' },
        { id: 'tt0264464', title: 'Catch Me If You Can', year: 2002, rating: 8.1, runtime: '2h 21m', genres: ["Biography", "Crime", "Drama"], director: 'Steven Spielberg', stars: ["Leonardo DiCaprio", "Tom Hanks", "Christopher Walken", "Martin Sheen"], plot: 'A runaway teenager lives an exciting life by forging checks and impersonating several professions, but his fraudulent activities soon attract the attention of the FBI.' },
        { id: 'tt0332452', title: 'Troy', year: 2004, rating: 7.3, runtime: '2h 43m', genres: ["Action", "Adventure"], director: 'Wolfgang Petersen', stars: ["Brad Pitt", "Eric Bana", "Orlando Bloom", "Julian Glover"], plot: 'An adaptation of Homer\'s great epic, the film follows the assault on Troy by the united Greek forces.' },
        { id: 'tt0120815', title: 'Saving Private Ryan', year: 1998, rating: 8.6, runtime: '2h 49m', genres: ["Drama", "War"], director: 'Steven Spielberg', stars: ["Tom Hanks", "Matt Damon", "Tom Sizemore", "Edward Burns"], plot: 'Following the Normandy Landings, a group of U.S. soldiers go behind enemy lines to retrieve a paratrooper whose brothers have been killed in action.' },
        { id: 'tt1950186', title: 'Ford v Ferrari', year: 2019, rating: 8.1, runtime: '2h 32m', genres: ["Action", "Biography", "Drama"], director: 'James Mangold', stars: ["Matt Damon", "Christian Bale", "Jon Bernthal", "Caitr\u251c\u00a1ona Balfe"], plot: 'American car designer Carroll Shelby and driver Ken Miles battle corporate interference and the laws of physics to build a revolutionary race car for Ford in order to defeat Ferrari at the 24 Hours of Le Mans in 1966.' },
        { id: 'tt6468322', title: 'Money Heist', year: 2017, rating: 8.2, runtime: '1h 0m', genres: ["Action", "Crime", "Drama"], director: '', stars: ["\u251c\u00dcrsula Corber\u251c\u2502", "\u251c\u00fclvaro Morte", "Itziar Itu\u251c\u2592o", "Pedro Alonso"], plot: 'An unusual group of robbers attempts to carry out the most perfect robbery in Spanish history: stealing 2.4 billion euros from the Royal Mint of Spain.' },
        { id: 'tt0455275', title: 'Prison Break', year: 2005, rating: 8.3, runtime: '0h 44m', genres: ["Action", "Crime", "Drama"], director: '', stars: ["Dominic Purcell", "Wentworth Miller", "Amaury Nolasco", "Robert Knepper"], plot: 'A structural engineer installs himself in a prison his company helped design, to save his falsely accused brother from a death sentence by breaking both of them out from the inside.' },
        { id: 'tt0903747', title: 'Breaking Bad', year: 2008, rating: 9.5, runtime: '0h 48m', genres: ["Crime", "Drama", "Thriller"], director: '', stars: ["Bryan Cranston", "Aaron Paul", "Anna Gunn", "Dean Norris"], plot: 'A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student to secure his family\'s future.' },
        { id: 'tt2707408', title: 'Narcos', year: 2015, rating: 8.7, runtime: '0h 50m', genres: ["Biography", "Crime", "Drama"], director: '', stars: ["Pedro Pascal", "Wagner Moura", "Boyd Holbrook", "Alberto Ammann"], plot: 'A chronicled look at the criminal exploits of Colombian drug lord Pablo Escobar, as well as the many other drug kingpins who plagued the country through the years.' },
        { id: 'tt5753856', title: 'Dark', year: 2017, rating: 8.7, runtime: '1h 0m', genres: ["Crime", "Drama", "Mystery"], director: '', stars: ["Louis Hofmann", "Karoline Eichhorn", "Lisa Vicari", "Maja Sch\u251c\u2562ne"], plot: 'A family saga with a supernatural twist, set in a German town where the disappearance of two young children exposes the relationships among four families.' },
        { id: 'tt0108052', title: 'Schindler\'s List', year: 1993, rating: 9, runtime: '3h 16m', genres: ["Biography", "Drama", "History"], director: 'Steven Spielberg', stars: ["Liam Neeson", "Ralph Fiennes", "Ben Kingsley", "Caroline Goodall"], plot: 'In German-occupied Poland during World War II, industrialist Oskar Schindler gradually becomes concerned for his Jewish workforce after witnessing their persecution by the Nazis.' },
        { id: 'tt0137523', title: 'Fight Club', year: 1999, rating: 8.8, runtime: '2h 19m', genres: ["Crime", "Drama", "Thriller"], director: 'David Fincher', stars: ["Brad Pitt", "Edward Norton", "Meat Loaf", "Zach Grenier"], plot: 'An insomniac office worker and a devil-may-care soap maker form an underground fight club that evolves into much more.' },
        { id: 'tt1355644', title: 'Passengers', year: 2016, rating: 7, runtime: '1h 56m', genres: ["Drama", "Romance", "Sci-Fi"], director: 'Morten Tyldum', stars: ["Jennifer Lawrence", "Chris Pratt", "Michael Sheen", "Laurence Fishburne"], plot: 'A malfunction in a sleeping pod on a spacecraft traveling to a distant colony planet wakes one passenger 90 years early.' },
        { id: 'tt2267998', title: 'Gone Girl', year: 2014, rating: 8.1, runtime: '2h 29m', genres: ["Drama", "Mystery", "Thriller"], director: 'David Fincher', stars: ["Ben Affleck", "Rosamund Pike", "Neil Patrick Harris", "Tyler Perry"], plot: 'The husband of a missing woman becomes the main suspect in her disappearance.' },
        { id: 'tt0120689', title: 'The Green Mile', year: 1999, rating: 8.6, runtime: '3h 9m', genres: ["Crime", "Drama", "Fantasy"], director: 'Frank Darabont', stars: ["Tom Hanks", "Michael Clarke Duncan", "David Morse", "Bonnie Hunt"], plot: 'A death row guard learns that a gentle giant in his charge possesses a mysterious gift.' },
        { id: 'tt0068646', title: 'The Godfather', year: 1972, rating: 9.2, runtime: '2h 55m', genres: ["Crime", "Drama"], director: 'Francis Ford Coppola', stars: ["Marlon Brando", "Al Pacino", "James Caan", "Richard S. Castellano"], plot: 'The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.' },
        { id: 'tt0071562', title: 'The Godfather Part II', year: 1974, rating: 9, runtime: '3h 22m', genres: ["Crime", "Drama"], director: 'Francis Ford Coppola', stars: ["Al Pacino", "Robert De Niro", "Robert Duvall", "Diane Keaton"], plot: 'The early life and career of Vito Corleone in 1920s New York City is portrayed, while his son, Michael, expands and tightens his grip on the family crime syndicate.' },
        { id: 'tt0099674', title: 'The Godfather Part III', year: 1990, rating: 7.5, runtime: '2h 42m', genres: ["Crime", "Drama"], director: 'Francis Ford Coppola', stars: ["Al Pacino", "Diane Keaton", "Andy Garcia", "Talia Shire"], plot: 'Follows Michael Corleone, now in his 60s, as he seeks to free his family from crime and find a suitable successor to his empire.' },
        { id: 'tt8936646', title: 'Extraction', year: 2020, rating: 6.8, runtime: '1h 56m', genres: ["Action", "Crime", "Thriller"], director: 'Sam Hargrave', stars: ["Chris Hemsworth", "Bryon Lerum", "Ryder Lerum", "Rudhraksh Jaiswal"], plot: 'Tyler Rake, a fearless black market mercenary, embarks on the most deadly extraction of his career when he\'s enlisted to rescue the kidnapped son of an imprisoned international crime lord.' },
        { id: 'tt8108198', title: 'Andhadhun', year: 2018, rating: 8.2, runtime: '2h 19m', genres: ["Comedy", "Crime", "Mystery"], director: 'Sriram Raghavan', stars: ["Ayushmann Khurrana", "Tabu", "Radhika Apte", "Anil Dhawan"], plot: 'A series of mysterious events change the life of a blind pianist, who must now report a crime that he should technically know nothing of.' },
        { id: 'tt8665746', title: 'RX 100', year: 2018, rating: 6.9, runtime: '2h 33m', genres: ["Action"], director: 'Ajay Bhupathi', stars: ["Kartikeya Gummakonda", "Payal Rajput", "Ramki", "Rao Ramesh"], plot: 'Shiva, a village youth, falls in love with city-bred girl Indu, but things don\'t go as planned. Indu marries and leaves for the USA, but Shiva waits three years for her. One day, she returns to their village, but does Shiva get her back?' },
        { id: 'tt1514446', title: 'Third Person Singular Number', year: 2009, rating: 7.1, runtime: '2h 4m', genres: ["Drama"], director: 'Mostofa Sarwar Farooki', stars: ["Nusrat Imrose Tisha", "Mosharraf Karim", "Rashed Uddin Ahmed Topu", "Abul Hayat"], plot: 'A woman breaks with traditional Muslim culture by living with her boyfriend before getting married, but when the relationship ends, she must face the harsh consequences of being an outcast in her community.' },
        { id: 'tt1621830', title: 'Monpura', year: 2009, rating: 8.7, runtime: '2h 16m', genres: ["Crime", "Drama", "Musical"], director: '', stars: ["Chanchal Chowdhury", "Farhana Mili", "Shirin Alam", "Mohiuddin Bahar"], plot: 'A housemaid is killed by a local landlord\'s son. His servant takes the blame for the murder, to save the landlord\'s mentally ill son and is marooned in an island named Monpura. There the servant comes across a fisherman\'s daughter.' },
        { id: 'tt5510934', title: 'The Unnamed', year: 2016, rating: 8.9, runtime: '1h 40m', genres: ["Drama"], director: 'Tauquir Ahmed', stars: ["Shahiduzzaman Selim", "Ashraful Tushar", "Mosharraf Karim", "Nipun"], plot: 'The coffin of an expatriate worker with manipulated identity intense the identity crisis when another person\'s corpse is found inside.' },
        { id: 'tt3982254', title: 'Mad_e in Bangladesh', year: 2007, rating: 8.2, runtime: '1h 46m', genres: ["Comedy", "Drama"], director: 'Mostofa Sarwar Farooki', stars: ["Zahid Hasan", "Shahiduzzaman Selim", "Tariq Anam Khan", "Masud Ali Khan"], plot: 'An apparently passive young man, Khorshed (Zahid Hasan), comes to Dhaka from a rural area looking for a job and a better life. He gets to stay with an uncle (Ahsanul Haq Minu) who literally robs him off every penny he has. A beautiful, flirtatious married woman next door (Rosey Siddiqui) is like a breath of fresh air in this hellhole. Khorshed is soon seen walking into a government bungalow, threatening an unsuspecting DC (Tariq Anam Khan) of Ratanpur and his PA (Shahiduzzaman Selim) that he is armed with a bomb (in a briefcase) and is not afraid to detonate it. Holding the government officials at gunpoint, he asks them to call up influential individuals of the region, including the SP (Masud Ali Khan) and ASP (Hasan Masood), leader of a youth organisation (Marzuk Russell), a leading cultural activist (Fazlur Rahman Babu), political leaders belonging to rival parties (Jayanto Chattopadhyay and Saleh Ahmed) and educationists (Amirul Haque Chowdhury and Tania Ahmed). After they all arrive, thinking they have been called upon to attend an urgent meeting with the DC, Khorshed makes his intentions clear. He reads out an eight-point demand and wants the parliament to pass new legislation to put an end to corruption.' },
        { id: 'tt5354160', title: 'Mirror Game', year: 2016, rating: 8.8, runtime: '2h 27m', genres: ["Crime", "Mystery", "Thriller"], director: 'Amitabh Reza Chowdhury', stars: ["Chanchal Chowdhury", "Masuma Rahman Nabila", "Partha Barua", "Lutfur Rahman George"], plot: 'A struggling actor becomes a professional impostor, hired to impersonate people for financial gain, but as he delves deeper into his work he becomes embroiled in trouble that threatens to unravel his life.' },
        { id: 'tt10928202', title: 'Hawa', year: 2022, rating: 7.6, runtime: '2h 11m', genres: ["Drama", "Mystery"], director: 'Mejbaur Rahman Sumon', stars: ["Chanchal Chowdhury", "Nazifa Tushi", "Rizvi Rizu", "Nasir Uddin Khan"], plot: 'Story of a group of seasoned fishermen who discover a beautiful young woman caught in their net. Her presence in the boat causes tensions among the crew and seems to be connected to a shortage of fish.' },
        { id: 'tt7838252', title: 'K.G.F: Chapter 1', year: 2018, rating: 8.1, runtime: '2h 34m', genres: ["Action", "Crime", "Drama"], director: 'Prashanth Neel', stars: ["Yash", "Srinidhi Shetty", "Garuda Ram", "Archana Jois"], plot: 'In the 1970s, a gangster named Rocky goes undercover as a slave to assassinate the owner of a notorious gold mine known as the Kolar Gold Fields.' },
        { id: 'tt1528100', title: 'Exodus: Gods and Kings', year: 2014, rating: 6, runtime: '2h 30m', genres: ["Action", "Adventure", "Drama"], director: 'Ridley Scott', stars: ["Christian Bale", "Joel Edgerton", "Ben Kingsley", "John Turturro"], plot: 'The defiant leader Moses rises up against Egyptian Pharaoh Ramses II, setting six hundred thousand slaves on a monumental journey of escape from Egypt and its terrifying cycle of deadly plagues.' },
        { id: 'tt0289879', title: 'The Butterfly Effect', year: 2004, rating: 7.6, runtime: '1h 53m', genres: ["Drama", "Sci-Fi", "Thriller"], director: '', stars: ["Ashton Kutcher", "Amy Smart", "Melora Walters", "Elden Henson"], plot: 'A boy suffers blackouts during traumatic events, but in college he finds a way to travel back in time to those moments and alter the course of his life.' },
        { id: 'tt2911666', title: 'John Wick', year: 2014, rating: 7.5, runtime: '1h 41m', genres: ["Action", "Crime", "Thriller"], director: 'Chad Stahelski', stars: ["Keanu Reeves", "Michael Nyqvist", "Alfie Allen", "Willem Dafoe"], plot: 'John Wick is a former hitman grieving the loss of his true love. When his home is broken into, robbed, and his dog killed, he is forced to return to action to exact revenge.' },
        { id: 'tt11912196', title: 'Asur: Welcome to Your Dark Side', year: 2020, rating: 8.4, runtime: '0h 43m', genres: ["Crime", "Drama", "Mystery"], director: '', stars: ["Arshad Warsi", "Barun Sobti", "Anupriya Goenka", "Ridhi Dogra"], plot: 'Shubh returns for revenge and this season he takes the challenge to a whole new level. With the heroes fallen apart, will a desolate Dhananjay Rajpoot and a torn Nikhil Nair be able to stop him?' },
        { id: 'tt0290673', title: 'Irreversible', year: 2002, rating: 7.3, runtime: '1h 37m', genres: ["Crime", "Drama", "Mystery"], director: 'Gaspar No├⌐', stars: ["Monica Bellucci", "Vincent Cassel", "Albert Dupontel", "Philippe Nahon"], plot: 'Events over the course of one traumatic night in Paris unfold in reverse-chronological order.' },
        { id: 'tt0947798', title: 'Black Swan', year: 2010, rating: 8, runtime: '1h 48m', genres: ["Drama", "Thriller"], director: 'Darren Aronofsky', stars: ["Natalie Portman", "Mila Kunis", "Vincent Cassel", "Barbara Hershey"], plot: 'An insecure ballerina finally gets the role she has always dreamed of, but as the pressures mount her line between reality and illusion starts to blur.' },
        { id: 'tt0454876', title: 'Life of Pi', year: 2012, rating: 7.9, runtime: '2h 7m', genres: ["Adventure", "Drama", "Family"], director: 'Ang Lee', stars: ["Suraj Sharma", "Irrfan Khan", "Ayush Tandon", "Gautam Belur"], plot: 'A young man who survives a disaster at sea is hurtled into an epic journey of adventure and discovery. While cast away, he forms an unexpected connection with another survivor: a fearsome Bengal tiger.' },
        { id: 'tt0242519', title: 'Hera Pheri', year: 2000, rating: 8.2, runtime: '2h 36m', genres: ["Action", "Comedy", "Crime"], director: 'Priyadarshan', stars: ["Akshay Kumar", "Suniel Shetty", "Paresh Rawal", "Tabu"], plot: 'Two tenants and a landlord look for answers to all their money problems - but when their opportunity arrives, will they know what to do with it?' },
        { id: 'tt0419058', title: 'Phir Hera Pheri', year: 2006, rating: 7.4, runtime: '2h 33m', genres: ["Comedy", "Crime"], director: 'Neeraj Vora', stars: ["Akshay Kumar", "Suniel Shetty", "Paresh Rawal", "Bipasha Basu"], plot: 'A twist of fate changes the lives of Raju, Shyam and Baburao when they get cheated by a fraudster. They must now find a way to repay a loan taken from a dreaded gangster.' },
        { id: 'tt6452574', title: 'Sanju', year: 2018, rating: 7.6, runtime: '2h 35m', genres: ["Biography", "Comedy", "Drama"], director: 'Rajkumar Hirani', stars: ["Ranbir Kapoor", "Paresh Rawal", "Manisha Koirala", "Vicky Kaushal"], plot: 'Follows Bollywood star Sanjay Dutt\'s turbulent journey through fame, personal struggles, and legal troubles that led to his imprisonment.' },
        { id: 'tt2356180', title: 'Bhaag Milkha Bhaag', year: 2013, rating: 8.2, runtime: '3h 6m', genres: ["Biography", "Drama", "Sport"], director: 'Rakeysh Omprakash Mehra', stars: ["Farhan Akhtar", "Kousi Orfahli", "Deepak Singh Rawat", "Japtej Singh"], plot: 'The truth behind the ascension of Milkha Singh, who was scarred by of the India-Pakistan partition.' },
        { id: 'tt4169250', title: 'M.S. Dhoni: The Untold Story', year: 2016, rating: 8, runtime: '3h 4m', genres: ["Biography", "Drama", "Sport"], director: 'Neeraj Pandey', stars: ["Sushant Singh Rajput", "Kiara Advani", "Disha Patani", "Anupam Kher"], plot: 'The untold story of Mahendra Singh Dhoni\'s journey from ticket collector to trophy collector - the world-cup-winning captain of the Indian Cricket Team.' },
        { id: 'tt0120382', title: 'The Truman Show', year: 1998, rating: 8.2, runtime: '1h 43m', genres: ["Comedy", "Drama"], director: 'Peter Weir', stars: ["Jim Carrey", "Ed Harris", "Laura Linney", "Noah Emmerich"], plot: 'An insurance salesman begins to suspect that his whole life is actually some sort of reality TV show.' },
        { id: 'tt3405236', title: 'Raees', year: 2017, rating: 6.6, runtime: '2h 23m', genres: ["Action", "Crime", "Drama"], director: 'Rahul Dholakia', stars: ["Shah Rukh Khan", "Jaideep Ahlawat", "Sunny Leone", "Mahira Khan"], plot: 'A bootlegger sets out to improve his community as a promising leader but falls in a political trap.' },
        { id: 'tt1188996', title: 'My Name Is Khan', year: 2010, rating: 7.9, runtime: '2h 45m', genres: ["Drama", "Romance"], director: 'Karan Johar', stars: ["Shah Rukh Khan", "Kajol", "Sheetal Menon", "Katie Amanda Keane"], plot: 'Rizwan Khan is a Muslim immigrant to the US with Asperger\'s syndrome. After his family falls apart in the aftermath of 9/11, he begins an epic quest across the country to speak to the President of the United States and clear his name.' },
        { id: 'tt3495026', title: 'Fan', year: 2016, rating: 6.8, runtime: '2h 22m', genres: ["Action", "Drama", "Thriller"], director: 'Maneesh Sharma', stars: ["Shah Rukh Khan", "Shriya Pilgaonkar", "Sayani Gupta", "Waluscha De Sousa"], plot: 'A man named Gaurav is obsessed with Bollywood superstar Aryan Khanna, who he bears a striking resemblance to. However, when his hero rejects him, he decides to seek revenge.' },
        { id: 'tt1182937', title: 'Rab Ne Bana Di Jodi', year: 2008, rating: 7.2, runtime: '2h 47m', genres: ["Comedy", "Drama", "Music"], director: 'Aditya Chopra', stars: ["Shah Rukh Khan", "Anushka Sharma", "Vinay Pathak", "M.K. Raina"], plot: 'A boring, reserved husband secretly becomes a lively, confident stranger to woo his own unaware wife only to make her fall head over heels for his dashing alter ego.' },
        { id: 'tt4535650', title: 'Dilwale', year: 2015, rating: 5.1, runtime: '2h 38m', genres: ["Action", "Comedy", "Drama"], director: 'Rohit Shetty', stars: ["Shah Rukh Khan", "Kajol", "Varun Dhawan", "Kriti Sanon"], plot: 'The younger siblings of two estranged lovers fall for each other, unaware of the violent past that drove the elder ones apart.' },
        { id: 'tt1562871', title: 'Ra.One', year: 2011, rating: 5, runtime: '2h 36m', genres: ["Action", "Sci-Fi", "Thriller"], director: 'Anubhav Sinha', stars: ["Shah Rukh Khan", "Kareena Kapoor", "Arjun Rampal", "Armaan Verma"], plot: 'When a gaming AI villain named Ra.One breaks into the real world, a timid boy teams up with his late father\'s heroic digital avatar to battle an unstoppable digital god bent on total destruction.' },
        { id: 'tt0461936', title: 'Don', year: 2006, rating: 7.2, runtime: '2h 51m', genres: ["Action", "Crime", "Thriller"], director: 'Farhan Akhtar', stars: ["Shah Rukh Khan", "Priyanka Chopra Jonas", "Arjun Rampal", "Isha Koppikar"], plot: 'Vijay is recruited by a police officer to masquerade as his lookalike Don, the leader of an international gang of smugglers. Things go wrong when the officer is killed and Vijay is left to fend for himself.' },
        { id: 'tt1024943', title: 'Om Shanti Om', year: 2007, rating: 6.9, runtime: '2h 42m', genres: ["Action", "Comedy", "Drama"], director: 'Farah Khan', stars: ["Shah Rukh Khan", "Deepika Padukone", "Arjun Rampal", "Kirron Kher"], plot: 'A struggling junior artist dies trying to save his dream girl, only to be reborn as a superstar. 30 years later, he returns with style, stardom, and revenge to expose the killer.' },
        { id: 'tt0367110', title: 'Swades', year: 2004, rating: 8.2, runtime: '3h 9m', genres: ["Drama", "Musical"], director: 'Ashutosh Gowariker', stars: ["Shah Rukh Khan", "Gayatri Joshi", "Kishori Ballal", "Smith Seth"], plot: 'A successful Indian scientist returns to an Indian village to take his nanny to America with him and in the process rediscovers his roots.' },
        { id: 'tt0347473', title: 'Main Hoon Na', year: 2004, rating: 7.1, runtime: '3h 2m', genres: ["Action", "Comedy", "Drama"], director: 'Farah Khan', stars: ["Shah Rukh Khan", "Sushmita Sen", "Suniel Shetty", "Zayed Khan"], plot: 'An army major goes undercover as a college student. His mission is both professional and personal: to protect his general\'s daughter from a radical militant, and to find his estranged half-brother.' },
        { id: 'tt0213890', title: 'Mohabbatein', year: 2000, rating: 7.1, runtime: '3h 36m', genres: ["Drama", "Musical", "Romance"], director: 'Aditya Chopra', stars: ["Amitabh Bachchan", "Shah Rukh Khan", "Aishwarya Rai Bachchan", "Jimmy Shergill"], plot: 'A film about the battle between love and fear, between two stubborn men and their opposing beliefs and the outcome of the love stories of 3 couples.' },
        { id: 'tt4832640', title: 'Sultan', year: 2016, rating: 7.1, runtime: '2h 50m', genres: ["Action", "Drama", "Romance"], director: 'Ali Abbas Zafar', stars: ["Salman Khan", "Anushka Sharma", "Randeep Hooda", "Amit Sadh"], plot: 'A small-town wrestler chases Olympic glory, falls for a fierce female champion, builds a life around her dreams as much as his own, then watches it collapse; years later, he fights his way back from ruin.' },
        { id: 'tt3863552', title: 'Bajrangi Bhaijaan', year: 2015, rating: 8.1, runtime: '2h 43m', genres: ["Adventure", "Comedy", "Drama"], director: 'Kabir Khan', stars: ["Salman Khan", "Harshaali Malhotra", "Nawazuddin Siddiqui", "Kareena Kapoor"], plot: 'An Indian man with a magnanimous heart takes a young mute Pakistani girl back to her homeland to reunite her with her family.' },
        { id: 'tt2372222', title: 'Kick', year: 2014, rating: 5.9, runtime: '2h 26m', genres: ["Action", "Comedy", "Crime"], director: '', stars: ["Salman Khan", "Jacqueline Fernandez", "Nawazuddin Siddiqui", "Randeep Hooda"], plot: 'An adrenaline junkie walks away from a whirlwind romance and embraces a new life as a thief, though he soon finds himself pursued by veteran police officer and engaged in a turf war with a local gangster.' },
        { id: 'tt1620719', title: 'Dabangg', year: 2010, rating: 6.3, runtime: '2h 6m', genres: ["Action", "Comedy", "Crime"], director: 'Abhinav Kashyap', stars: ["Salman Khan", "Sonakshi Sinha", "Sonu Sood", "Arbaaz Khan"], plot: 'A corrupt police officer faces challenges from his family, gangsters and politicians.' },
        { id: 'tt0807758', title: 'Partner', year: 2007, rating: 5.9, runtime: '2h 35m', genres: ["Comedy", "Drama", "Romance"], director: 'David Dhawan', stars: ["Salman Khan", "Govinda", "Lara Dutta", "Katrina Kaif"], plot: 'Prem, a love guru who shares tips on dating women, helps his client, Bhaskar, woo his boss. However, he later falls for a single mother and tries to hide his profession.' },
        { id: 'tt0374271', title: 'In Your Name', year: 2003, rating: 7.2, runtime: '2h 12m', genres: ["Action", "Drama", "Romance"], director: 'Satish Kaushik', stars: ["Salman Khan", "Bhoomika Chawla", "Sachin Khedekar", "Savita Prabhune"], plot: 'A graduate jobless rowdy falls deeply in love with a simple, innocent girl. after their fiery clashes turn into fierce attraction. Just as she reciprocates his love, a savage attack leaves him mentally shattered.' },
        { id: 'tt12844910', title: 'Pathaan', year: 2023, rating: 5.8, runtime: '2h 26m', genres: ["Action", "Adventure", "Thriller"], director: 'Siddharth Anand', stars: ["Shah Rukh Khan", "Deepika Padukone", "John Abraham", "Dimple Kapadia"], plot: 'An Indian agent races against a doomsday clock as a ruthless mercenary, with a bitter vendetta, mounts an apocalyptic attack against the country.' },
        { id: 'tt0787524', title: 'The Man Who Knew Infinity', year: 2015, rating: 7.2, runtime: '1h 48m', genres: ["Biography", "Drama"], director: 'Matt Brown', stars: ["Dev Patel", "Jeremy Irons", "Malcolm Sinclair", "Raghuvir Joshi"], plot: 'The story of the life and academic career of the pioneer Indian mathematician, Srinivasa Ramanujan, and his friendship with his mentor, Professor G.H. Hardy.' },
        { id: 'tt1469304', title: 'Baywatch', year: 2017, rating: 5.5, runtime: '1h 56m', genres: ["Action", "Comedy", "Crime"], director: 'Seth Gordon', stars: ["Dwayne Johnson", "Zac Efron", "Alexandra Daddario", "Priyanka Chopra Jonas"], plot: 'Devoted lifeguard Mitch Buchannon butts heads with a brash new recruit, as they uncover a criminal plot that threatens the future of the bay.' },
        { id: 'tt1390411', title: 'In the Heart of the Sea', year: 2015, rating: 6.9, runtime: '2h 2m', genres: ["Action", "Adventure", "Biography"], director: 'Ron Howard', stars: ["Chris Hemsworth", "Cillian Murphy", "Brendan Gleeson", "Benjamin Walker"], plot: 'A recounting of a New England whaling ship\'s sinking by a giant whale in 1820, an experience that later inspired the great novel Moby-Dick.' },
        { id: 'tt5700672', title: 'Train to Busan', year: 2016, rating: 7.6, runtime: '1h 58m', genres: ["Action", "Horror", "Thriller"], director: 'Yeon Sang-ho', stars: ["Gong Yoo", "Jung Yu-mi", "Ma Dong-seok", "Kim Su-an"], plot: 'While a zombie virus breaks out in South Korea, passengers struggle to survive on the train from Seoul to Busan.' },
        { id: 'tt0144084', title: 'American Psycho', year: 2000, rating: 7.6, runtime: '1h 42m', genres: ["Crime", "Drama", "Horror"], director: 'Mary Harron', stars: ["Christian Bale", "Justin Theroux", "Josh Lucas", "Bill Sage"], plot: 'A wealthy New York City investment banking executive, Patrick Bateman, hides his alternate psychopathic ego from his co-workers and friends as he delves deeper into his violent, hedonistic fantasies.' },
        { id: 'tt0259324', title: 'Ghost Rider', year: 2007, rating: 5.3, runtime: '1h 50m', genres: ["Action", "Fantasy", "Thriller"], director: 'Mark Steven Johnson', stars: ["Nicolas Cage", "Eva Mendes", "Sam Elliott", "Matt Long"], plot: 'A motorcycle stuntman who sold his soul becomes a supernatural agent of vengeance.' },
        { id: 'tt2322441', title: 'Fifty Shades of Grey', year: 2015, rating: 4.2, runtime: '2h 5m', genres: ["Drama", "Romance", "Thriller"], director: 'Sam Taylor-Johnson', stars: ["Dakota Johnson", "Jamie Dornan", "Jennifer Ehle", "Eloise Mumford"], plot: 'Literature student Anastasia Steele\'s life changes forever when she meets handsome, yet tormented, billionaire Christian Grey.' },
        { id: 'tt4465564', title: 'Fifty Shades Darker', year: 2017, rating: 4.6, runtime: '1h 58m', genres: ["Drama", "Mystery", "Romance"], director: 'James Foley', stars: ["Dakota Johnson", "Jamie Dornan", "Eric Johnson", "Eloise Mumford"], plot: 'While Christian wrestles with his inner demons, Anastasia must confront the anger and envy of the women who came before her.' },
        { id: 'tt4477536', title: 'Fifty Shades Freed', year: 2018, rating: 4.6, runtime: '1h 45m', genres: ["Drama", "Mystery", "Romance"], director: 'James Foley', stars: ["Dakota Johnson", "Jamie Dornan", "Eric Johnson", "Eloise Mumford"], plot: 'Anastasia and Christian get married, but Jack Hyde continues to threaten their relationship.' },
        { id: 'tt1690953', title: 'Despicable Me 2', year: 2013, rating: 7.3, runtime: '1h 38m', genres: ["Animation", "Adventure", "Comedy"], director: '', stars: ["Steve Carell", "Kristen Wiig", "Benjamin Bratt", "Miranda Cosgrove"], plot: 'When a new criminal comes to town, the Anti-Villain League decides to hire Gru in order to fight him off. While Gru initially refuses, he eventually agrees after his aide goes back to his evil ways.' },
        { id: 'tt9243946', title: 'El Camino', year: 2019, rating: 7.3, runtime: '2h 2m', genres: ["Crime", "Drama", "Thriller"], director: 'Vince Gilligan', stars: ["Aaron Paul", "Jonathan Banks", "Matt Jones", "Charles Baker"], plot: 'Fugitive Jesse Pinkman runs from his captors, the law, and his past.' },
        { id: 'tt7713068', title: 'Birds of Prey and the Fantabulous Emancipation of One Harley Quinn', year: 2020, rating: 6, runtime: '1h 49m', genres: ["Action", "Comedy", "Crime"], director: 'Cathy Yan', stars: ["Margot Robbie", "Rosie Perez", "Mary Elizabeth Winstead", "Jurnee Smollett"], plot: 'After splitting with the Joker, Harley Quinn joins superheroines Black Canary, Huntress, and Renee Montoya to save a young girl from an evil crime lord.' },
        { id: 'tt1727824', title: 'Bohemian Rhapsody', year: 2018, rating: 7.9, runtime: '2h 14m', genres: ["Biography", "Drama", "Music"], director: 'Bryan Singer', stars: ["Rami Malek", "Lucy Boynton", "Gwilym Lee", "Ben Hardy"], plot: 'With his impeccable vocal abilities, Freddie Mercury and his rock band, Queen, achieve superstardom. However, amidst his skyrocketing success, he grapples with his ego, sexuality and a fatal illness.' },
        { id: 'tt0332280', title: 'The Notebook', year: 2004, rating: 7.8, runtime: '2h 3m', genres: ["Drama", "Romance"], director: 'Nick Cassavetes', stars: ["Gena Rowlands", "James Garner", "Rachel McAdams", "Ryan Gosling"], plot: 'An elderly man reads to a woman with dementia the story of two young lovers whose romance is threatened by the difference in their respective social classes.' },
        { id: 'tt2659414', title: 'Miracle in Cell No. 7', year: 2013, rating: 8.1, runtime: '2h 7m', genres: ["Comedy", "Drama"], director: 'Lee Hwan-kyung', stars: ["Ryu Seung-ryong", "Kal So-won", "Oh Dal-su", "Jeong Man-sik"], plot: 'A story about the love between a mentally-ill father and his lovingly adorable daughter.' },
        { id: 'tt5074352', title: 'Dangal', year: 2016, rating: 8.3, runtime: '2h 41m', genres: ["Action", "Biography", "Drama"], director: 'Nitesh Tiwari', stars: ["Aamir Khan", "Sakshi Tanwar", "Fatima Sana Shaikh", "Sanya Malhotra"], plot: 'Mahavir Singh Phogat, a former wrestler, decides to fulfill his dream of winning a gold medal for his country by training his daughters for the Commonwealth Games despite the existing social stigmas.' },
        { id: 'tt7218518', title: 'Pad Man', year: 2018, rating: 7.8, runtime: '2h 20m', genres: ["Comedy", "Drama"], director: 'R Balki', stars: ["Akshay Kumar", "Radhika Apte", "Sonam Kapoor", "Jyoti Subhash"], plot: 'Upon realizing the extent to which women are affected by their menses, a man sets out to create a sanitary pad machine and to provide inexpensive sanitary pads to the women of rural India.' },
        { id: 'tt6826438', title: 'Parmanu: The Story of Pokhran', year: 2018, rating: 7.6, runtime: '2h 9m', genres: ["Drama", "History", "Thriller"], director: 'Abhishek Sharma', stars: ["John Abraham", "Boman Irani", "Diana Penty", "Anuja Sathe"], plot: 'Ashwat Raina and his teammates arrive in Pokhran to re-conduct a confidential nuclear test, where they face challenges from the American Lacrosse satellite and local spies.' },
        { id: 'tt0320661', title: 'Kingdom of Heaven', year: 2005, rating: 7.3, runtime: '2h 24m', genres: ["Action", "Adventure", "Drama"], director: 'Ridley Scott', stars: ["Orlando Bloom", "Eva Green", "Liam Neeson", "Martin Hancock"], plot: 'Balian of Ibelin travels to Jerusalem during the Crusades of the 12th century, and there he finds himself as the defender of the city and its people.' },
        { id: 'tt11378946', title: 'Michael', year: 2026, rating: 7.3, runtime: '2h 7m', genres: ["Biography", "Drama", "History"], director: 'Antoine Fuqua', stars: ["Jaafar Jackson", "Nia Long", "Colman Domingo", "Juliano Valdi"], plot: 'The early life of musician Michael Jackson, from the discovery of his talent as the lead of the Jackson Five to the artist whose creative ambition fueled a pursuit to become the biggest entertainer in the world.' },
    ];


    let isVwgBuilt = false;
    let rafId = null;
    let activeGenre = 'all';
    let searchQuery = '';

    const rowsConfig = [
        { baseSpeed: -0.55, currentSpeed: -0.55, targetSpeed: -0.55, x: 0, dragVelocity: 0, singleSetWidth: 0, isHovered: false, isDragging: false },
        { baseSpeed: 0.42,  currentSpeed: 0.42,  targetSpeed: 0.42,  x: 0, dragVelocity: 0, singleSetWidth: 0, isHovered: false, isDragging: false },
        { baseSpeed: -0.50, currentSpeed: -0.50, targetSpeed: -0.50, x: 0, dragVelocity: 0, singleSetWidth: 0, isHovered: false, isDragging: false }
    ];

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function buildCardHtml(m) {
        const titleSafe = escapeHtml(m.title);
        const ratingHtml = m.rating 
            ? `<div class="vwg-rating" aria-label="Rating ${m.rating} out of 10">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="#f5c518" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                <span>${m.rating}</span>
               </div>`
            : '';
        const genresStr = (m.genres && m.genres.length) ? m.genres.slice(0, 1).join(', ') : '';
        const metaStr = [m.year, genresStr].filter(Boolean).join(' • ');

        return `
            <div class="vwg-card" data-id="${m.id}" role="button" tabindex="0" aria-label="${titleSafe}">
                <div class="vwg-media">
                    <img class="vwg-poster" src="assets/img/movies/${m.id}.webp" alt="${titleSafe}" loading="lazy" width="184" height="275" draggable="false">
                </div>
                <div class="vwg-glyph" aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
                    </svg>
                </div>
                ${ratingHtml}
                <div class="vwg-card-info">
                    <div class="vwg-card-title">${titleSafe}</div>
                    <div class="vwg-card-meta">${metaStr}</div>
                </div>
            </div>
        `;
    }

    function initVideoWallGallery() {
        const wrap = document.getElementById('vwgWrapper');
        if (!wrap) return;

        const rowEls = [
            document.getElementById('vwgRow0'),
            document.getElementById('vwgRow1'),
            document.getElementById('vwgRow2')
        ];
        const trackEls = [
            document.getElementById('vwgTrack0'),
            document.getElementById('vwgTrack1'),
            document.getElementById('vwgTrack2')
        ];

        if (!trackEls[0] || !trackEls[1] || !trackEls[2]) return;

        if (!isVwgBuilt) {
            isVwgBuilt = true;

            // Partition movies into 3 rows
            const partitioned = [[], [], []];
            moviesData.forEach((m, idx) => {
                partitioned[idx % 3].push(m);
            });

            // Build rows (double elements for seamless infinite marquee loop)
            partitioned.forEach((rowList, rIdx) => {
                const singleHtml = rowList.map(buildCardHtml).join('');
                trackEls[rIdx].innerHTML = singleHtml + singleHtml;
            });

            setupInteractions(rowEls, trackEls);
            setupFilterAndSearch();
            setupModal();
        }

        // Recalculate dimensions
        measureRows(trackEls);

        // Start animation loop if not already running
        if (!rafId) {
            rafId = requestAnimationFrame(animateLoop);
        }
    }

    function measureRows(trackEls) {
        trackEls.forEach((track, rIdx) => {
            if (!track) return;
            const fullW = track.scrollWidth;
            rowsConfig[rIdx].singleSetWidth = fullW / 2;
            // Stagger starting offsets
            if (rowsConfig[rIdx].x === 0) {
                if (rIdx === 1) {
                    rowsConfig[rIdx].x = -rowsConfig[rIdx].singleSetWidth / 2;
                } else if (rIdx === 2) {
                    rowsConfig[rIdx].x = -rowsConfig[rIdx].singleSetWidth / 4;
                }
            }
        });
    }

    function animateLoop() {
        const moviesContent = document.getElementById('movies-content');
        const isVisible = moviesContent && (moviesContent.style.display !== 'none') && moviesContent.classList.contains('active');

        if (isVisible) {
            const trackEls = [
                document.getElementById('vwgTrack0'),
                document.getElementById('vwgTrack1'),
                document.getElementById('vwgTrack2')
            ];

            rowsConfig.forEach((cfg, rIdx) => {
                const track = trackEls[rIdx];
                if (!track || !cfg.singleSetWidth) return;

                // Smooth speed lerp
                cfg.currentSpeed += (cfg.targetSpeed - cfg.currentSpeed) * 0.08;

                if (!cfg.isDragging) {
                    cfg.x += cfg.currentSpeed + cfg.dragVelocity;
                    cfg.dragVelocity *= 0.94; // Momentum decay
                }

                // Seamless loop wrap
                const half = cfg.singleSetWidth;
                if (cfg.x <= -half) {
                    cfg.x += half;
                } else if (cfg.x >= 0) {
                    cfg.x -= half;
                }

                track.style.transform = `translate3d(${cfg.x.toFixed(2)}px, 0, 0)`;
            });
        }

        rafId = requestAnimationFrame(animateLoop);
    }

    function setupInteractions(rowEls, trackEls) {
        rowEls.forEach((row, rIdx) => {
            if (!row) return;
            const cfg = rowsConfig[rIdx];

            // Hover pause/slowdown
            row.addEventListener('mouseenter', () => {
                cfg.isHovered = true;
                cfg.targetSpeed = 0;
            });

            row.addEventListener('mouseleave', () => {
                cfg.isHovered = false;
                cfg.targetSpeed = cfg.baseSpeed;
                if (cfg.isDragging) {
                    cfg.isDragging = false;
                    row.classList.remove('is-dragging');
                }
            });

            // Pointer drag with momentum
            let startX = 0;
            let prevX = 0;
            let hasMoved = false;

            row.addEventListener('pointerdown', (e) => {
                if (e.target.closest('button, a')) return;
                cfg.isDragging = true;
                hasMoved = false;
                startX = e.clientX;
                prevX = e.clientX;
                cfg.dragVelocity = 0;
                row.classList.add('is-dragging');
                try { row.setPointerCapture(e.pointerId); } catch (_) {}
            });

            row.addEventListener('pointermove', (e) => {
                if (!cfg.isDragging) return;
                const deltaX = e.clientX - prevX;
                cfg.x += deltaX;
                cfg.dragVelocity = deltaX * 0.8;
                prevX = e.clientX;
                if (Math.abs(e.clientX - startX) > 6) {
                    hasMoved = true;
                }
            });

            const endDrag = (e) => {
                if (!cfg.isDragging) return;
                cfg.isDragging = false;
                row.classList.remove('is-dragging');
                try { row.releasePointerCapture(e.pointerId); } catch (_) {}
                // Resume target speed if not hovering
                if (!cfg.isHovered) {
                    cfg.targetSpeed = cfg.baseSpeed;
                }
            };

            row.addEventListener('pointerup', endDrag);
            row.addEventListener('pointercancel', endDrag);

            // Card click listener with drag threshold protection
            row.addEventListener('click', (e) => {
                if (hasMoved) return;
                const card = e.target.closest('.vwg-card');
                if (card && card.dataset.id) {
                    openMovieModal(card.dataset.id);
                }
            });

            // Keyboard accessibility for cards
            row.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    const card = e.target.closest('.vwg-card');
                    if (card && card.dataset.id) {
                        e.preventDefault();
                        openMovieModal(card.dataset.id);
                    }
                }
            });
        });

        window.addEventListener('resize', () => {
            measureRows(trackEls);
        });
    }

    function setupFilterAndSearch() {
        const genresBar = document.getElementById('vwgGenresBar');
        const searchInput = document.getElementById('vwgSearchInput');
        const searchClear = document.getElementById('vwgSearchClear');

        if (genresBar) {
            genresBar.addEventListener('click', (e) => {
                const btn = e.target.closest('.vwg-genre-pill');
                if (!btn) return;

                genresBar.querySelectorAll('.vwg-genre-pill').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                activeGenre = btn.getAttribute('data-genre') || 'all';
                applyFilterAndSearch();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                searchQuery = (searchInput.value || '').trim().toLowerCase();
                if (searchClear) {
                    searchClear.style.display = searchQuery ? 'flex' : 'none';
                }
                applyFilterAndSearch();
            });
        }

        if (searchClear && searchInput) {
            searchClear.addEventListener('click', () => {
                searchInput.value = '';
                searchQuery = '';
                searchClear.style.display = 'none';
                searchInput.focus();
                applyFilterAndSearch();
            });
        }
    }

    function applyFilterAndSearch() {
        const allCards = document.querySelectorAll('.vwg-card');
        const moviesMap = new Map();
        moviesData.forEach(m => moviesMap.set(m.id, m));

        allCards.forEach(card => {
            const mid = card.getAttribute('data-id');
            const m = moviesMap.get(mid);
            if (!m) return;

            // Genre check
            const matchesGenre = (activeGenre === 'all') || (m.genres && m.genres.some(g => g.toLowerCase() === activeGenre.toLowerCase()));

            // Search check
            let matchesSearch = true;
            if (searchQuery) {
                const inTitle = m.title.toLowerCase().includes(searchQuery);
                const inDirector = m.director && m.director.toLowerCase().includes(searchQuery);
                const inStars = m.stars && m.stars.some(s => s.toLowerCase().includes(searchQuery));
                const inYear = m.year && String(m.year).includes(searchQuery);
                matchesSearch = inTitle || inDirector || inStars || inYear;
            }

            const isMatch = matchesGenre && matchesSearch;

            if (isMatch) {
                card.classList.remove('dimmed');
                if (searchQuery) {
                    card.classList.add('highlighted');
                } else {
                    card.classList.remove('highlighted');
                }
            } else {
                card.classList.add('dimmed');
                card.classList.remove('highlighted');
            }
        });
    }

    function openMovieModal(mid) {
        const m = moviesData.find(item => item.id === mid);
        if (!m) return;

        const modal = document.getElementById('vwgModal');
        const poster = document.getElementById('vwgModalPoster');
        const title = document.getElementById('vwgModalTitle');
        const rating = document.getElementById('vwgModalRating');
        const year = document.getElementById('vwgModalYear');
        const runtime = document.getElementById('vwgModalRuntime');
        const genresWrap = document.getElementById('vwgModalGenres');
        const plot = document.getElementById('vwgModalPlot');
        const dir = document.getElementById('vwgModalDirector');
        const dirWrap = document.getElementById('vwgCreditDirectorWrap');
        const stars = document.getElementById('vwgModalStars');
        const starsWrap = document.getElementById('vwgCreditStarsWrap');
        const imdbLink = document.getElementById('vwgModalImdbLink');

        if (!modal) return;

        if (poster) {
            poster.src = `assets/img/movies/${m.id}.webp`;
            poster.alt = m.title;
        }
        if (title) title.textContent = m.title;
        if (year) {
            year.textContent = m.year || '';
            year.style.display = m.year ? 'inline-block' : 'none';
        }
        if (runtime) {
            runtime.textContent = m.runtime || '';
            runtime.style.display = m.runtime ? 'inline-block' : 'none';
        }
        if (rating) {
            if (m.rating) {
                rating.innerHTML = `<i class="fas fa-star" aria-hidden="true"></i> <span>${m.rating} / 10</span>`;
                rating.style.display = 'inline-flex';
            } else {
                rating.style.display = 'none';
            }
        }
        if (genresWrap) {
            genresWrap.innerHTML = (m.genres || []).map(g => `<span class="vwg-modal-genre-tag">${escapeHtml(g)}</span>`).join('');
        }
        if (plot) {
            plot.textContent = m.plot || 'A featured title in Robin Hossain\'s movie watchlist.';
        }
        if (dir && dirWrap) {
            if (m.director) {
                dir.textContent = m.director;
                dirWrap.style.display = 'block';
            } else {
                dirWrap.style.display = 'none';
            }
        }
        if (stars && starsWrap) {
            if (m.stars && m.stars.length) {
                stars.textContent = m.stars.join(', ');
                starsWrap.style.display = 'block';
            } else {
                starsWrap.style.display = 'none';
            }
        }
        if (imdbLink) {
            imdbLink.href = `https://www.imdb.com/title/${m.id}/`;
        }

        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeMovieModal() {
        const modal = document.getElementById('vwgModal');
        if (!modal) return;
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function setupModal() {
        const modal = document.getElementById('vwgModal');
        const closeBtn = document.getElementById('vwgModalClose');
        if (!modal) return;

        if (closeBtn) {
            closeBtn.addEventListener('click', closeMovieModal);
        }

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeMovieModal();
            }
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('is-open')) {
                closeMovieModal();
            }
        });
    }

    // Export globally for tab invocation
    window.initVideoWallGallery = initVideoWallGallery;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            // Pre-measure if already visible
            const moviesContent = document.getElementById('movies-content');
            if (moviesContent && moviesContent.classList.contains('active')) {
                initVideoWallGallery();
            }
        });
    } else {
        const moviesContent = document.getElementById('movies-content');
        if (moviesContent && moviesContent.classList.contains('active')) {
            initVideoWallGallery();
        }
    }
})();


/* ==========================================================================
   MUSIC PLAYER
   ==========================================================================
   Consolidated Music Player Suite
   Merged files:
     1. assets/api/now-playing-data.js (Default / Initial Now Playing Track Data)
     2. assets/api/framer_widget.js    (Framer Music Widget Module Reference)
     3. assets/api/framer_full.js      (Framer Component Specs, Property Controls & Controls Metadata)
     4. Core Music Player Runtime Engine (Vanilla JS, Live PC Media Sync, Audio Preview, UI)
   --------------------------------------------------------------------------
   Search Keyword to find this feature: "Music Player"
   ========================================================================== */

/* --------------------------------------------------------------------------
   [Music Player] PART 1: Default / Initial Track Data
   Merged from: assets/api/now-playing-data.js
   -------------------------------------------------------------------------- */
if (typeof window.__NOW_PLAYING__ === "undefined") {
    window.__NOW_PLAYING__ = null;
}

/* --------------------------------------------------------------------------
   [Music Player] PART 2: Framer Widget Specification & Controls Metadata
   Merged from: assets/api/framer_widget.js & assets/api/framer_full.js
   Original Framer Component: https://framer.com/m/MusicWidget-Y6s4YL.js@b3GXUd0pt09aac8s0J1U
   Framer Module: https://framerusercontent.com/modules/nPxuPRSSaAz5BrQfbCeX/b3GXUd0pt09aac8s0J1U/MusicWidget.js
   -------------------------------------------------------------------------- */
window.FRAMER_MUSIC_WIDGET_CONFIG = {
    sourceUrl: "https://framer.com/m/MusicWidget-Y6s4YL.js@b3GXUd0pt09aac8s0J1U",
    moduleUrl: "https://framerusercontent.com/modules/nPxuPRSSaAz5BrQfbCeX/b3GXUd0pt09aac8s0J1U/MusicWidget.js",
    framerContractVersion: "1",
    defaultProps: {
        username: "",
        apiKey: "",
        accentColor: "#1DB954",
        refreshInterval: 30,
        vinylSpeed: 4,
        marqueeSpeed: 8
    },
    propertyControls: {
        username: { type: "String", title: "Last.fm Username", placeholder: "your_username", description: "Your Last.fm profile username" },
        apiKey: { type: "String", title: "API Key", placeholder: "paste api key here", description: "From last.fm/api/account/create", obscured: true },
        accentColor: { type: "Color", title: "Color", defaultValue: "#1DB954", description: "Color of the outer border glow & EQ bars" },
        refreshInterval: { type: "Number", title: "Refresh (s)", min: 10, max: 300, step: 5, defaultValue: 30, description: "How often to poll Last.fm (seconds)" },
        vinylSpeed: { type: "Number", title: "Vinyl Speed (s)", min: 0.5, max: 20, step: 0.5, defaultValue: 4, description: "Seconds per full rotation. Lower = faster." },
        marqueeSpeed: { type: "Number", title: "Marquee Speed (s)", min: 2, max: 30, step: 1, defaultValue: 8, description: "Seconds to scroll across once. Lower = faster." }
    }
};

/* --------------------------------------------------------------------------
   [Music Player] PART 3: Runtime Player Engine Implementation
   - Live PC Media Sync with Spotify / YouTube Music / Windows Media
   - Audio preview resolver (iTunes & Deezer JSONP, Last.fm)
   - Synchronized scrubber, live waveform / equalizer, vinyl animation, album art glow
   - Configuration modal & localStorage persistence
   -------------------------------------------------------------------------- */
(function () {
    'use strict';

    // ------------------------------------------------------------------------
    // [Music Player] PART 3A: Backend & Feature Configuration
    // Merged from: assets/api/music-config.js
    //
    // Single source of truth for the player: API credentials, accent theme,
    // playback engine speeds and custom track overrides. Edit them here, or use
    // the private in-page panel: index.html#music-settings
    // ------------------------------------------------------------------------
    window.MUSIC_WIDGET_CONFIG = window.MUSIC_WIDGET_CONFIG || {
        // 1. Last.fm credentials (automatic real-time PC playback sync)
        username: "robinhossain",                   // Last.fm profile username
        apiKey: "b25b959554ed76058ac220b7b2e0a026", // Free Last.fm API key

        // 2. Visual accent & color theme
        // "#1DB954" Spotify Green | "#FF0000" YouTube Red | "#8B5CF6" Royal Purple
        // "#06B6D4" Cyber Cyan    | "#F59E0B" Warm Amber
        accentColor: "#1DB954",

        // 3. Playback engine speeds & refresh rate
        refreshInterval: 3,     // Seconds between real-time Last.fm scrobble checks
        vinylSpeed: 4,          // Seconds per full vinyl record rotation
        marqueeSpeed: 8,        // Seconds for one song-title scroll pass

        // 4. Custom song overrides (leave blank to let PC media sync take over)
        customTitle: "",        // e.g. "To Be Loved"
        customArtist: "",       // e.g. "Adele"
        customAudio: ""         // direct MP3 URL
    };

    // Default Fallback track (Synced with Robin's Last.fm profile)
    const DEFAULT_TRACK = {
        title: "Tu Hai Ki Nahi",
        artist: "Ankit Tiwari",
        albumArt: "https://is1-ssl.mzstatic.com/image/thumb/Music71/v4/57/4b/c8/574bc856-007c-8cc6-9f35-72e0d77beb25/8903431614278_cover.jpg/600x600bb.jpg",
        isNowPlaying: false,
        playbackStatus: "Paused",
        url: "https://music.youtube.com/search?q=Ankit+Tiwari+Tu+Hai+Ki+Nahi",
        durationSec: 334,
        previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/0d/ec/ed/0deced67-2fc5-b0f3-e870-b1d934fecd8e/mzaf_7799576668144869829.plus.aac.p.m4a",
        youtubeId: "_Ufd60sTMK8",
        trackId: "Ankit Tiwari__Tu Hai Ki Nahi"
    };

    // Storage Keys
    const STORAGE_KEY_USER = "fmw_lastfm_user";
    const STORAGE_KEY_KEY = "fmw_lastfm_key";
    const STORAGE_KEY_COLOR = "fmw_accent_color";
    const STORAGE_KEY_CUSTOM_TITLE = "fmw_custom_title";
    const STORAGE_KEY_CUSTOM_ARTIST = "fmw_custom_artist";
    const STORAGE_KEY_CUSTOM_AUDIO = "fmw_custom_audio";

    // Initialize track from window.__NOW_PLAYING__ if available from script tag
    function getInitialTrack() {
        if (typeof window.__NOW_PLAYING__ === "object" && window.__NOW_PLAYING__ && window.__NOW_PLAYING__.title) {
            const p = window.__NOW_PLAYING__;
            return {
                title: p.title,
                artist: p.artist || "Unknown Artist",
                albumArt: p.albumArt || DEFAULT_TRACK.albumArt,
                isNowPlaying: !!p.isNowPlaying,
                playbackStatus: p.playbackStatus || (p.isNowPlaying ? "Playing" : "Paused"),
                url: p.url || `https://music.youtube.com/search?q=${encodeURIComponent((p.artist ? p.artist + ' ' : '') + p.title)}`,
                durationSec: (typeof p.durationSec === "number" && p.durationSec > 0) ? p.durationSec : DEFAULT_TRACK.durationSec,
                previewUrl: p.previewUrl || DEFAULT_TRACK.previewUrl,
                youtubeId: p.youtubeId || DEFAULT_TRACK.youtubeId,
                trackId: `${p.artist}__${p.title}`
            };
        }
        return Object.assign({}, DEFAULT_TRACK);
    }

    // Internal State
    let currentTrack = getInitialTrack();
    let elapsedSec = (typeof window.__NOW_PLAYING__?.positionSec === "number") ? window.__NOW_PLAYING__.positionSec : 0;
    let timerInterval = null;
    let pollInterval = null;
    let lastTrackId = "";
    let durationSec = currentTrack.durationSec || DEFAULT_TRACK.durationSec;
    let isFetching = false;
    const artCache = new Map();
    let audioElement = null;
    let isAudioPlaying = false;
    let isScrubbing = false;

    // YouTube Streaming Player State
    let ytPlayer = null;
    let isYtReady = false;
    let activeYtVideoId = "";

    // Real-Time PC Media Sync State
    let isPcSyncActive = false;
    let lastPcPosition = elapsedSec;
    let lastPcSyncTime = Date.now();
    let isPcCurrentlyPlaying = false;
    const isLocalHost = window.location.hostname === "localhost" ||
                        window.location.hostname === "127.0.0.1" ||
                        window.location.protocol === "file:";

    // Convert hex or rgb/rgba color string to rgba with given opacity
    function toRgba(color, alpha) {
        if (!color) return `rgba(29, 185, 84, ${alpha})`;
        const rgbMatch = color.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/);
        if (rgbMatch) {
            return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
        }
        const h = color.replace("#", "");
        const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
        const r = parseInt(full.substring(0, 2), 16);
        const g = parseInt(full.substring(2, 4), 16);
        const b = parseInt(full.substring(4, 6), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) return `rgba(29, 185, 84, ${alpha})`;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // Format seconds -> "mm:ss" or "h:mm:ss"
    function fmtTime(sec) {
        if (typeof sec !== "number" || isNaN(sec) || !isFinite(sec)) return "00:00";
        const s = Math.max(0, Math.floor(sec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const r = s % 60;
        if (h > 0) {
            return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
        }
        return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    }

    // Clean strings for search queries
    function cleanQuery(str) {
        return (str || "").replace(/[^\w\s]/g, " ").trim();
    }

    // Enhanced search string cleaners tailored for titles
    function cleanTitleForSearch(title) {
        if (!title) return "";
        let clean = title;
        // Strip common labels like "(Official Music Video)", "[Official Audio]", "(Lyric Video)", etc.
        clean = clean.replace(/\((?:official|music|video|audio|lyrics?|visualizer|hd|4k|remastered|explicit|clean|live|version|edit)[^)]*\)/gi, " ");
        clean = clean.replace(/\[(?:official|music|video|audio|lyrics?|visualizer|hd|4k|remastered|explicit|clean|live|version|edit)[^\]]*\]/gi, " ");
        // Strip feat / ft artist suffixes for broader search matching
        clean = clean.replace(/\s*(?:feat\.?|ft\.?)\s+.*$/gi, " ");
        clean = clean.replace(/[^\w\s'-]/g, " ").replace(/\s+/g, " ").trim();
        return clean;
    }

    function cleanArtistForSearch(artist) {
        if (!artist) return "";
        let clean = artist;
        // Take primary artist if multiple listed (e.g. "Artist A, Artist B" or "Artist A & Artist B")
        clean = clean.replace(/\s*(?:&|feat\.?|ft\.?|x|,)\s+.*$/i, "");
        clean = clean.replace(/[^\w\s'-]/g, " ").replace(/\s+/g, " ").trim();
        return clean;
    }

    // Check if an artwork URL is empty or the generic Last.fm placeholder
    function isInvalidArt(url) {
        if (!url || typeof url !== "string") return true;
        const trimmed = url.trim();
        if (!trimmed) return true;
        if (trimmed.includes("2a96cbd8b46e442fc41c2b86b821562f")) return true;
        return false;
    }

    // Cross-origin JSONP requester (Immune to Brave Shields, adblockers, and CORS restrictions)
    function fetchJsonp(url, timeoutMs = 4000) {
        return new Promise((resolve, reject) => {
            const callbackName = "fmw_jsonp_" + Math.random().toString(36).substring(2) + "_" + Date.now();
            const script = document.createElement("script");
            let timer = null;

            window[callbackName] = function (data) {
                cleanup();
                resolve(data);
            };

            function cleanup() {
                if (timer) clearTimeout(timer);
                delete window[callbackName];
                if (script.parentNode) script.remove();
            }

            timer = setTimeout(() => {
                cleanup();
                reject(new Error("JSONP request timed out: " + url));
            }, timeoutMs);

            script.onerror = function () {
                cleanup();
                reject(new Error("JSONP script error: " + url));
            };

            const sep = url.includes("?") ? "&" : "?";
            script.src = `${url}${sep}callback=${callbackName}`;
            document.head.appendChild(script);
        });
    }

    // High-resolution real album art & full audio streaming resolver with multi-provider fallbacks
    async function fetchRealArtwork(artist, title, album, apiKey) {
        const cleanTitle = cleanTitleForSearch(title) || cleanQuery(title);
        const cleanArtist = cleanArtistForSearch(artist) || cleanQuery(artist);

        let resolvedYtId = "";
        let resolvedDur = 0;
        let resolvedArt = "";

        // 1. Invidious search for YouTube video ID & length (searches audio/lyric for 100% embeddable full streams)
        const ytPromise = (async () => {
            try {
                const ytQuery = encodeURIComponent(`${cleanArtist} ${cleanTitle} audio`);
                const invUrl = `https://yt.chocolatemoo53.com/api/v1/search?q=${ytQuery}&type=video`;
                const ctrl = new AbortController();
                const tId = setTimeout(() => ctrl.abort(), 2000);
                const invRes = await fetch(invUrl, { signal: ctrl.signal });
                clearTimeout(tId);
                if (invRes.ok) {
                    const invData = await invRes.json();
                    const matched = Array.isArray(invData) ? invData.find(item => item && item.videoId) : null;
                    if (matched) {
                        return {
                            videoId: matched.videoId,
                            duration: matched.lengthSeconds || 0,
                            art: matched.videoThumbnails?.find(t => t.quality === "maxres" || t.quality === "high")?.url || ""
                        };
                    }
                }
            } catch (_) {}
            return null;
        })();

        // 2. iTunes Search API via JSONP & fetch for high-res art & accurate full duration
        const itunesPromise = (async () => {
            try {
                const query1 = encodeURIComponent(`${cleanArtist} ${cleanTitle}`);
                const itunesUrl1 = `https://itunes.apple.com/search?term=${query1}&entity=song&limit=3`;
                const data1 = await fetchJsonp(itunesUrl1, 3000);
                const item = data1?.results?.find(r => r.artworkUrl100 || r.trackTimeMillis);
                if (item) {
                    return {
                        art: item.artworkUrl100 ? item.artworkUrl100.replace("100x100bb", "600x600bb") : "",
                        duration: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 0,
                        previewUrl: item.previewUrl || ""
                    };
                }
            } catch (_) {}
            try {
                const query1 = encodeURIComponent(`${cleanArtist} ${cleanTitle}`);
                const res1 = await fetch(`https://itunes.apple.com/search?term=${query1}&entity=song&limit=3`);
                if (res1.ok) {
                    const data1 = await res1.json();
                    const item = data1?.results?.find(r => r.artworkUrl100 || r.trackTimeMillis);
                    if (item) {
                        return {
                            art: item.artworkUrl100 ? item.artworkUrl100.replace("100x100bb", "600x600bb") : "",
                            duration: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 0,
                            previewUrl: item.previewUrl || ""
                        };
                    }
                }
            } catch (_) {}
            return null;
        })();

        const [ytResult, itunesResult] = await Promise.all([ytPromise, itunesPromise]);

        if (ytResult) {
            resolvedYtId = ytResult.videoId || "";
            resolvedDur = ytResult.duration || 0;
            resolvedArt = ytResult.art || "";
        }

        let previewUrl = (itunesResult && itunesResult.previewUrl) ? itunesResult.previewUrl : "";

        if (itunesResult) {
            if (itunesResult.art && (!resolvedArt || resolvedArt.includes("hqdefault.jpg"))) resolvedArt = itunesResult.art;
            if (itunesResult.duration > 0 && resolvedDur <= 0) resolvedDur = itunesResult.duration;
        }

        if (!resolvedArt && resolvedYtId) {
            resolvedArt = `https://i.ytimg.com/vi/${resolvedYtId}/hqdefault.jpg`;
        }

        // Deezer fallback if duration, art, or preview audio still missing
        if (!resolvedDur || !resolvedArt || !previewUrl) {
            try {
                const queryDz = encodeURIComponent(`${cleanArtist} ${cleanTitle}`);
                const dzUrl = `https://api.deezer.com/search?q=${queryDz}&output=jsonp`;
                const dzData = await fetchJsonp(dzUrl, 2500);
                const dzItem = dzData?.data?.[0];
                if (dzItem) {
                    if (!resolvedArt) resolvedArt = dzItem.album?.cover_big || dzItem.album?.cover_medium || "";
                    if (!resolvedDur && dzItem.duration) resolvedDur = dzItem.duration;
                    if (!previewUrl && dzItem.preview) previewUrl = dzItem.preview;
                }
            } catch (_) {}
        }

        // Last.fm track.getInfo API for album art fallback
        if ((!resolvedArt || isInvalidArt(resolvedArt)) && apiKey) {
            try {
                const lfmUrl = `https://ws.audioscrobbler.com/2.0/?method=track.getInfo` +
                    `&api_key=${encodeURIComponent(apiKey)}` +
                    `&artist=${encodeURIComponent(artist)}` +
                    `&track=${encodeURIComponent(title)}` +
                    `&format=json`;
                const resLfm = await fetch(lfmUrl);
                if (resLfm.ok) {
                    const lfmData = await resLfm.json();
                    const imgs = lfmData?.track?.album?.image || [];
                    const found = imgs.find(i => i.size === "extralarge")?.["#text"] ||
                        imgs.find(i => i.size === "large")?.["#text"];
                    if (found && !isInvalidArt(found)) {
                        resolvedArt = found.replace("/300x300/", "/600x600/");
                    }
                }
            } catch (_) {}
        }

        return {
            albumArt: resolvedArt,
            durationSec: resolvedDur > 0 ? resolvedDur : 220,
            previewUrl,
            youtubeId: resolvedYtId
        };
    }

    // Fetch track duration from MusicBrainz fallback
    async function fetchMusicBrainzDuration(artist, title) {
        try {
            const cleanTitle = cleanQuery(title);
            const cleanArtist = cleanQuery(artist);
            const q = encodeURIComponent(`recording:"${cleanTitle}" AND artist:"${cleanArtist}"`);
            const res = await fetch(`https://musicbrainz.org/ws/2/recording?query=${q}&limit=5&fmt=json`, {
                headers: { "User-Agent": "MusicWidget/1.0 (portfolio-component)" }
            });
            if (!res.ok) return 0;
            const data = await res.json();
            const match = data?.recordings?.find(r => r.length && r.length > 0);
            return match ? Math.round(match.length / 1000) : 0;
        } catch {
            return 0;
        }
    }

    // Get active credentials from localStorage or global backend config
    function getCredentials() {
        const storedUser = (localStorage.getItem(STORAGE_KEY_USER) || "").trim();
        const storedKey = (localStorage.getItem(STORAGE_KEY_KEY) || "").trim();
        const customTitle = (localStorage.getItem(STORAGE_KEY_CUSTOM_TITLE) || "").trim();
        const customArtist = (localStorage.getItem(STORAGE_KEY_CUSTOM_ARTIST) || "").trim();
        const customAudio = (localStorage.getItem(STORAGE_KEY_CUSTOM_AUDIO) || "").trim();
        const cfg = window.MUSIC_WIDGET_CONFIG || {};
        const username = storedUser || cfg.username || "robinhossain";
        const apiKey = storedKey || cfg.apiKey || "b25b959554ed76058ac220b7b2e0a026";
        const accent = localStorage.getItem(STORAGE_KEY_COLOR) || cfg.accentColor || "#1DB954";
        const finalTitle = customTitle || cfg.customTitle || "";
        const finalArtist = customArtist || cfg.customArtist || "";
        const finalAudio = customAudio || cfg.customAudio || "";
        return { username, apiKey, accent, customTitle: finalTitle, customArtist: finalArtist, customAudio: finalAudio };
    }

    // Helper to safely check if audio element is already pointing to the target source
    function isSameAudioSrc(audioEl, src) {
        if (!audioEl || !src) return false;
        if (audioEl.src === src) return true;
        if (audioEl.src.endsWith("/" + src) || audioEl.src.endsWith(src)) return true;
        try {
            const absolute = new URL(src, window.location.href).href;
            return audioEl.src === absolute;
        } catch (_) {
            return false;
        }
    }

    // YouTube Full-Song Streaming Engine via YouTube IFrame API
    window.__initFmwYoutube = function () {
        initYouTubePlayer();
    };
    function ensureYouTubePlayer() {
        if (ytPlayer) return;
        if (window.YT && typeof window.YT.Player === "function") {
            initYouTubePlayer();
        } else {
            setTimeout(ensureYouTubePlayer, 300);
        }
    }
    ensureYouTubePlayer();
    if (window.YT && window.YT.Player) {
        initYouTubePlayer();
    } else {
        const prevYt = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () {
            if (typeof prevYt === "function") prevYt();
            initYouTubePlayer();
        };
    }

    function initYouTubePlayer() {
        const container = document.getElementById("fmwYoutubePlayer");
        if (!container || ytPlayer) return;
        if (!window.YT || typeof window.YT.Player !== "function") {
            setTimeout(initYouTubePlayer, 250);
            return;
        }
        try {
            ytPlayer = new YT.Player("fmwYoutubePlayer", {
                height: "150",
                width: "200",
                videoId: currentTrack.youtubeId || DEFAULT_TRACK.youtubeId || "_Ufd60sTMK8",
                playerVars: {
                    autoplay: 0,
                    controls: 0,
                    disablekb: 1,
                    fs: 0,
                    modestbranding: 1,
                    playsinline: 1,
                    rel: 0,
                    enablejsapi: 1
                },
                events: {
                    onReady: (event) => {
                        isYtReady = true;
                        try {
                            event.target.setVolume(100);
                            event.target.unMute();
                        } catch (_) {}
                    },
                    onStateChange: onYtStateChange,
                    onError: (err) => {
                        console.warn("[MusicWidget] YouTube stream notice, falling back to direct audio:", err);
                        isYtReady = false;
                        if (isAudioPlaying && audioElement && currentTrack.previewUrl) {
                            if (!isSameAudioSrc(audioElement, currentTrack.previewUrl)) {
                                audioElement.src = currentTrack.previewUrl;
                            }
                            audioElement.play().catch(() => {});
                        }
                    }
                }
            });
        } catch (e) {
            console.warn("[MusicWidget] Error initializing YouTube player:", e);
        }
    }

    function notifyMascotDance(playing) {
        if (typeof window.setRibeeDancing === "function") {
            window.setRibeeDancing(playing);
        }
    }

    function onYtStateChange(event) {
        const widget = document.getElementById("framerMusicWidget");
        const playIcon = document.getElementById("fmwPlayIcon");
        const statusEl = document.getElementById("fmwStatus");

        if (event.data === 1) { // PLAYING
            isAudioPlaying = true;
            if (audioElement && !audioElement.paused) {
                try { audioElement.pause(); } catch (_) {}
            }
            if (widget) widget.classList.add("is-audio-playing", "is-playing");
            if (playIcon) playIcon.className = "fa-solid fa-pause";
            if (statusEl) statusEl.textContent = "Now playing";
            startProgressTimer();
            notifyMascotDance(true);
        } else if (event.data === 2) { // PAUSED
            if (!audioElement || audioElement.paused) {
                isAudioPlaying = false;
                if (widget) widget.classList.remove("is-audio-playing");
                if (playIcon) playIcon.className = "fa-solid fa-play";
                if (statusEl) statusEl.textContent = "Paused";
                if (!currentTrack.isNowPlaying && timerInterval) {
                    clearInterval(timerInterval);
                }
                notifyMascotDance(false);
            }
        } else if (event.data === 0) { // ENDED
            isAudioPlaying = false;
            if (widget) widget.classList.remove("is-audio-playing");
            if (playIcon) playIcon.className = "fa-solid fa-play";
            if (statusEl) statusEl.textContent = "Last played";
            elapsedSec = 0;
            updateProgress();
            if (timerInterval) clearInterval(timerInterval);
            notifyMascotDance(false);
        }
    }

    // Audio Playback Controller & Interactive Scrubber
    function initAudio() {
        if (!audioElement) {
            audioElement = document.getElementById("fmwAudio");
            if (!audioElement) {
                audioElement = document.createElement("audio");
                audioElement.id = "fmwAudio";
                audioElement.preload = "auto";
                document.body.appendChild(audioElement);
            }
        }
        audioElement.loop = true; // Seamless continuous streaming throughout the entire full duration of the track

        const initialSrc = currentTrack.previewUrl || DEFAULT_TRACK.previewUrl;
        if (initialSrc && !isSameAudioSrc(audioElement, initialSrc)) {
            audioElement.src = initialSrc;
            audioElement.preload = "auto";
        }

        audioElement.onplay = () => {
            isAudioPlaying = true;
            const widget = document.getElementById("framerMusicWidget");
            const playIcon = document.getElementById("fmwPlayIcon");
            const statusEl = document.getElementById("fmwStatus");
            if (widget) widget.classList.add("is-audio-playing", "is-playing");
            if (playIcon) playIcon.className = "fa-solid fa-pause";
            if (statusEl) statusEl.textContent = "Now playing";
            startProgressTimer();
            notifyMascotDance(true);
        };

        audioElement.onpause = () => {
            if (!isAudioPlaying) return;
            isAudioPlaying = false;
            const widget = document.getElementById("framerMusicWidget");
            const playIcon = document.getElementById("fmwPlayIcon");
            const statusEl = document.getElementById("fmwStatus");
            if (widget) widget.classList.remove("is-audio-playing");
            if (playIcon) playIcon.className = "fa-solid fa-play";
            if (statusEl) statusEl.textContent = "Paused";
            if (!currentTrack.isNowPlaying && timerInterval) {
                clearInterval(timerInterval);
            }
            notifyMascotDance(false);
        };

        audioElement.onended = () => {
            const total = currentTrack.durationSec > 0 ? currentTrack.durationSec : durationSec;
            if (isAudioPlaying && total > 0 && elapsedSec < total) {
                audioElement.currentTime = 0;
                audioElement.play().catch(() => {});
                return;
            }
            isAudioPlaying = false;
            elapsedSec = 0;
            const widget = document.getElementById("framerMusicWidget");
            const playIcon = document.getElementById("fmwPlayIcon");
            const statusEl = document.getElementById("fmwStatus");
            if (widget) widget.classList.remove("is-audio-playing");
            if (playIcon) playIcon.className = "fa-solid fa-play";
            if (statusEl) statusEl.textContent = "Last played";
            updateProgress();
            if (timerInterval) clearInterval(timerInterval);
            notifyMascotDance(false);
        };

        if (window.YT && window.YT.Player) {
            initYouTubePlayer();
        }

        setupControls();
    }

    let controlsBound = false;
    function setupControls() {
        if (controlsBound) return;
        controlsBound = true;

        const playBtn = document.getElementById("fmwPlayBtn");
        const coverWrap = document.getElementById("fmwCoverWrap");
        const progressTrack = document.querySelector(".fmw-progress-track");

        if (playBtn) {
            playBtn.addEventListener("click", (e) => {
                togglePlayback(e);
            });
        }
        if (coverWrap) {
            coverWrap.addEventListener("click", (e) => {
                if (!e.target.closest(".fmw-settings-btn") && !e.target.closest("#fmwPlayBtn")) {
                    togglePlayback(e);
                }
            });
        }

        // Full Interactive Mouse & Touch Scrubbing
        if (progressTrack) {
            progressTrack.style.cursor = "pointer";

            function handleScrub(e) {
                const rect = progressTrack.getBoundingClientRect();
                if (rect.width <= 0) return 0;
                const clientX = e.touches && e.touches.length > 0 ? e.touches[0].clientX : e.clientX;
                const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
                const total = currentTrack.durationSec > 0 ? currentTrack.durationSec : (durationSec > 0 ? durationSec : 221);
                const targetSec = Math.round(ratio * total);

                elapsedSec = targetSec;
                progressTrack.classList.add("is-scrubbing");

                const fillWrap = document.getElementById("fmwProgressFillWrap");
                const elapsedEl = document.getElementById("fmwTimeElapsed");
                if (fillWrap) {
                    fillWrap.style.width = `${(ratio * 100).toFixed(2)}%`;
                }
                if (elapsedEl) {
                    elapsedEl.textContent = fmtTime(targetSec);
                }
                return targetSec;
            }

            function commitScrub(targetSec) {
                const total = currentTrack.durationSec > 0 ? currentTrack.durationSec : (durationSec > 0 ? durationSec : 221);
                elapsedSec = Math.max(0, Math.min(total, targetSec));
                progressTrack.classList.remove("is-scrubbing");

                // 1. Seek YouTube streaming player
                if (ytPlayer && isYtReady && typeof ytPlayer.seekTo === "function") {
                    try {
                        ytPlayer.seekTo(elapsedSec, true);
                    } catch (_) {}
                }

                // 2. Seek in-browser audio if available
                if (audioElement && audioElement.src) {
                    try {
                        const aDur = audioElement.duration || 30;
                        audioElement.currentTime = aDur > 45 ? elapsedSec : (elapsedSec % aDur);
                    } catch (_) {}
                }

                // 3. Seek Spotify on PC if PC sync is active (local environment only)
                if (isLocalHost && isPcSyncActive) {
                    lastPcPosition = elapsedSec;
                    lastPcSyncTime = Date.now();
                    try {
                        fetch(`http://127.0.0.1:28934/seek?pos=${elapsedSec}`).catch(() => {});
                    } catch (_) {}
                }

                updateProgress();
            }

            // Mouse scrubbing
            progressTrack.addEventListener("mousedown", (e) => {
                isScrubbing = true;
                const targetSec = handleScrub(e);

                function onMouseMove(moveEvent) {
                    if (isScrubbing) {
                        handleScrub(moveEvent);
                    }
                }

                function onMouseUp(upEvent) {
                    if (isScrubbing) {
                        isScrubbing = false;
                        const finalSec = handleScrub(upEvent);
                        commitScrub(finalSec);
                    }
                    window.removeEventListener("mousemove", onMouseMove);
                    window.removeEventListener("mouseup", onMouseUp);
                }

                window.addEventListener("mousemove", onMouseMove);
                window.addEventListener("mouseup", onMouseUp);
            });

            // Touch scrubbing
            progressTrack.addEventListener("touchstart", (e) => {
                isScrubbing = true;
                handleScrub(e);
            }, { passive: true });

            progressTrack.addEventListener("touchmove", (e) => {
                if (isScrubbing) {
                    handleScrub(e);
                }
            }, { passive: true });

            progressTrack.addEventListener("touchend", () => {
                if (isScrubbing) {
                    isScrubbing = false;
                    commitScrub(elapsedSec);
                }
            });
        }
    }

    // Toggle Play/Pause for the currently displayed song
    function togglePlayback(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }

        if (isAudioPlaying) {
            pausePlayback();
        } else {
            startPlayback();
        }
    }

    function pausePlayback() {
        isAudioPlaying = false;
        if (audioElement && !audioElement.paused) {
            try { audioElement.pause(); } catch (_) {}
        }
        if (ytPlayer && isYtReady && typeof ytPlayer.pauseVideo === "function") {
            try { ytPlayer.pauseVideo(); } catch (_) {}
        }
        if (isLocalHost && isPcSyncActive && isPcCurrentlyPlaying) {
            fetch("http://127.0.0.1:28934/pause").catch(() => {});
        }

        const widget = document.getElementById("framerMusicWidget");
        const playIcon = document.getElementById("fmwPlayIcon");
        const statusEl = document.getElementById("fmwStatus");
        if (widget) widget.classList.remove("is-audio-playing");
        if (playIcon) playIcon.className = "fa-solid fa-play";
        if (statusEl) {
            statusEl.textContent = currentTrack.isNowPlaying ? "Now playing" : "Last played";
        }
        if (timerInterval) clearInterval(timerInterval);
        notifyMascotDance(false);
    }

    function startPlayback() {
        if (!audioElement) {
            initAudio();
        }

        const targetVid = currentTrack.youtubeId || "";
        let targetSrc = currentTrack.previewUrl || DEFAULT_TRACK.previewUrl;

        const { customAudio } = getCredentials();
        if (customAudio) {
            targetSrc = customAudio;
            currentTrack.previewUrl = targetSrc;
        }

        if (isLocalHost && isPcSyncActive && !isPcCurrentlyPlaying) {
            fetch("http://127.0.0.1:28934/play").catch(() => {});
        }

        // 1. Immediately play audio via browser audio element (guarantees instant audible sound on click)
        if (targetSrc) {
            if (!isSameAudioSrc(audioElement, targetSrc)) {
                audioElement.src = targetSrc;
                audioElement.load();
            }
            if (elapsedSec > 0) {
                const aDur = audioElement.duration || 30;
                audioElement.currentTime = aDur > 45 ? Math.min(elapsedSec, Math.max(0, aDur - 0.5)) : (elapsedSec % aDur);
            }
            const playPromise = audioElement.play();
            if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(err => {
                    console.warn("[MusicWidget] Audio playback note:", err);
                });
            }
        }

        // 2. If YouTube streaming player is ready, attempt to stream full YouTube audio
        if (ytPlayer && isYtReady && typeof ytPlayer.playVideo === "function" && targetVid) {
            try {
                if (activeYtVideoId !== targetVid) {
                    activeYtVideoId = targetVid;
                    ytPlayer.loadVideoById({ videoId: targetVid, startSeconds: Math.max(0, elapsedSec) });
                } else {
                    ytPlayer.playVideo();
                }
            } catch (err) {
                console.warn("[MusicWidget] YouTube stream notice, relying on audio stream:", err);
            }
        }

        // 3. Resolve metadata in background if missing
        if ((!targetVid || !currentTrack.albumArt || isInvalidArt(currentTrack.albumArt)) && currentTrack.title && currentTrack.artist) {
            fetchRealArtwork(currentTrack.artist, currentTrack.title, "", getCredentials().apiKey).then(meta => {
                if (meta) {
                    if (meta.youtubeId && !currentTrack.youtubeId) currentTrack.youtubeId = meta.youtubeId;
                    if (meta.previewUrl && !currentTrack.previewUrl) {
                        currentTrack.previewUrl = meta.previewUrl;
                        if (audioElement && !audioElement.src) {
                            audioElement.src = meta.previewUrl;
                            if (isAudioPlaying) audioElement.play().catch(() => {});
                        }
                    }
                    if (meta.durationSec > 0) {
                        currentTrack.durationSec = meta.durationSec;
                        durationSec = meta.durationSec;
                    }
                    if (meta.albumArt && (!currentTrack.albumArt || isInvalidArt(currentTrack.albumArt))) {
                        currentTrack.albumArt = meta.albumArt;
                    }
                    render();
                }
            }).catch(() => {});
        }

        // 4. Immediately update UI to playing state
        isAudioPlaying = true;
        const widget = document.getElementById("framerMusicWidget");
        const playIcon = document.getElementById("fmwPlayIcon");
        const statusEl = document.getElementById("fmwStatus");
        if (widget) widget.classList.add("is-audio-playing", "is-playing");
        if (playIcon) playIcon.className = "fa-solid fa-pause";
        if (statusEl) statusEl.textContent = "Now playing";
        startProgressTimer();
        notifyMascotDance(true);
    }

    // Update DOM visualization with current track state
    function render() {
        const widget = document.getElementById("framerMusicWidget");
        if (!widget) return;

        const { accent } = getCredentials();

        // Apply accent color & marquee speed CSS variables
        widget.style.setProperty("--fmw-accent", accent);
        widget.style.setProperty("--fmw-marquee-speed", `${Math.max(2, window.MUSIC_WIDGET_CONFIG.marqueeSpeed || 8)}s`);
        widget.style.background = "transparent";

        // Sync Audio Player source if not currently playing
        const activeSrc = currentTrack.previewUrl || DEFAULT_TRACK.previewUrl;
        if (audioElement && activeSrc && !isAudioPlaying && !isSameAudioSrc(audioElement, activeSrc)) {
            audioElement.src = activeSrc;
        }

        // Ambient Art
        const ambientArt = document.getElementById("fmwAmbientArt");
        const art = currentTrack.albumArt && !currentTrack.albumArt.includes("2a96cbd8b46e442fc41c2b86b821562f") ? currentTrack.albumArt : "";
        if (ambientArt) {
            if (art) {
                ambientArt.style.backgroundImage = `url("${art}")`;
                ambientArt.style.opacity = "0.08";
            } else {
                ambientArt.style.backgroundImage = "none";
                ambientArt.style.opacity = "0";
            }
        }

        // Album Cover Art
        const coverImg = document.getElementById("fmwCoverImg");
        const coverFallback = document.getElementById("fmwCoverFallback");
        if (coverImg && coverFallback) {
            if (art) {
                coverImg.src = art;
                coverImg.alt = `${currentTrack.title} - ${currentTrack.artist}`;
                coverImg.style.display = "block";
                coverFallback.style.display = "none";
                coverImg.onerror = function () {
                    coverImg.style.display = "none";
                    coverFallback.style.display = "flex";
                };
            } else {
                coverImg.style.display = "none";
                coverFallback.style.display = "flex";
            }
        }

        // Status: Now playing vs Paused vs Last played
        const statusEl = document.getElementById("fmwStatus");
        if (statusEl) {
            if (isPcSyncActive && currentTrack.playbackStatus === "Paused") {
                statusEl.textContent = "Paused";
            } else if (currentTrack.isNowPlaying || isAudioPlaying) {
                statusEl.textContent = "Now playing";
            } else {
                statusEl.textContent = "Last played";
            }
        }

        // Playing State toggles
        if ((currentTrack.isNowPlaying && (!isPcSyncActive || currentTrack.playbackStatus !== "Paused")) || isAudioPlaying) {
            widget.classList.add("is-playing");
        } else {
            widget.classList.remove("is-playing");
        }

        // Title and Marquee
        const trackTitle = document.getElementById("fmwTrackTitle");
        const trackTitleDup = document.getElementById("fmwTrackTitleDup");
        const trackLink = document.getElementById("fmwTrackLink");
        const titleText = currentTrack.title || "Unknown Track";

        if (trackTitle) trackTitle.textContent = titleText;
        if (trackTitleDup) trackTitleDup.textContent = titleText;

        if (trackLink) {
            trackLink.href = currentTrack.url || `https://music.youtube.com/search?q=${encodeURIComponent((currentTrack.artist || '') + ' ' + titleText)}`;
            trackLink.title = `Listen to ${titleText} on YouTube Music`;
            trackLink.classList.add("has-marquee");
        }

        // Artist
        const artistEl = document.getElementById("fmwArtist");
        if (artistEl) {
            artistEl.textContent = currentTrack.artist || "Unknown Artist";
        }

        // Cover Wrap & Play Button titles
        const playBtn = document.getElementById("fmwPlayBtn");
        const coverWrap = document.getElementById("fmwCoverWrap");
        const playTitle = isPcSyncActive
            ? (isPcCurrentlyPlaying ? `Pause: ${titleText}` : `Play on PC: ${titleText}`)
            : (isAudioPlaying ? `Pause: ${titleText}` : `Play: ${titleText}`);
        if (playBtn) playBtn.title = playTitle;
        if (coverWrap) coverWrap.title = playTitle;

        // Progress & Times
        updateProgress();
    }

    // Update Progress bar & elapsed timers
    function updateProgress() {
        if (isScrubbing) return;
        const total = currentTrack.durationSec > 0 ? currentTrack.durationSec : (durationSec > 0 ? durationSec : 0);
        const progress = total > 0 ? Math.min(Math.max(0, elapsedSec / total), 1) : 0;

        const fillWrap = document.getElementById("fmwProgressFillWrap");
        const elapsedEl = document.getElementById("fmwTimeElapsed");
        const totalEl = document.getElementById("fmwTimeTotal");

        if (fillWrap) {
            fillWrap.style.width = `${(progress * 100).toFixed(2)}%`;
        }
        if (elapsedEl) {
            elapsedEl.textContent = fmtTime(elapsedSec);
        }
        if (totalEl) {
            totalEl.textContent = total > 0 ? fmtTime(total) : "--:--";
        }
    }

    // Start live elapsed timer tick (runs smoothly every 500ms)
    function startProgressTimer() {
        if (timerInterval) clearInterval(timerInterval);
        if (!currentTrack.isNowPlaying && !isAudioPlaying && !isPcSyncActive) return;

        timerInterval = setInterval(() => {
            if (isScrubbing) return;
            const total = currentTrack.durationSec > 0 ? currentTrack.durationSec : durationSec;

            // Priority 1: Full-length YouTube Streaming Player live time (if playing audio via YouTube)
            if (ytPlayer && isYtReady && typeof ytPlayer.getCurrentTime === "function" && isAudioPlaying && (!audioElement || audioElement.paused)) {
                const ytCur = ytPlayer.getCurrentTime();
                const ytDur = ytPlayer.getDuration();
                if (typeof ytCur === "number" && !isNaN(ytCur) && ytCur >= 0) {
                    elapsedSec = ytCur;
                }
                if (typeof ytDur === "number" && !isNaN(ytDur) && ytDur > 0) {
                    durationSec = Math.round(ytDur);
                    currentTrack.durationSec = durationSec;
                }
            } else if (isAudioPlaying && audioElement && !audioElement.paused) {
                if (audioElement.duration && !isNaN(audioElement.duration) && audioElement.duration > 45) {
                    elapsedSec = audioElement.currentTime;
                    durationSec = Math.round(audioElement.duration);
                    currentTrack.durationSec = durationSec;
                } else {
                    // Continuous streaming across the entire full duration of the track
                    elapsedSec += 0.5;
                    if (total > 0 && elapsedSec >= total) {
                        elapsedSec = total;
                        pausePlayback();
                        elapsedSec = 0;
                        updateProgress();
                        return;
                    }
                }
            } else if (isPcSyncActive) {
                if (isPcCurrentlyPlaying) {
                    const elapsedSinceSync = Math.max(0, (Date.now() - lastPcSyncTime) / 1000);
                    elapsedSec = lastPcPosition + elapsedSinceSync;
                    if (total > 0 && elapsedSec >= total) {
                        elapsedSec = total;
                    }
                } else {
                    elapsedSec = lastPcPosition;
                }
            } else if (currentTrack.isNowPlaying) {
                elapsedSec += 0.5;
                if (total > 0 && elapsedSec >= total) {
                    elapsedSec = 0;
                }
            }

            updateProgress();
        }, 500);
    }

    // Fetch latest scrobbled track from Last.fm API (syncs real-time from both PC and Mobile)
    async function fetchTrack() {
        const { username, apiKey, customTitle, customArtist, customAudio } = getCredentials();

        // 1. If user set a custom recent track in the settings modal
        if (customTitle) {
            const trackId = `${customArtist || ''}__${customTitle}`;
            if (trackId !== lastTrackId) {
                let art = "";
                let previewUrl = "";
                let youtubeId = "";
                if (artCache.has(trackId)) {
                    const cached = artCache.get(trackId);
                    art = cached.albumArt || "";
                    previewUrl = cached.previewUrl || "";
                    youtubeId = cached.youtubeId || "";
                    durationSec = cached.durationSec || 220;
                } else {
                    const meta = await fetchRealArtwork(customArtist || "", customTitle, "", apiKey);
                    art = meta.albumArt || "";
                    previewUrl = meta.previewUrl || "";
                    youtubeId = meta.youtubeId || "";
                    durationSec = meta.durationSec > 0 ? meta.durationSec : 220;
                    artCache.set(trackId, { albumArt: art, previewUrl, durationSec, youtubeId });
                }

                if (customAudio) {
                    previewUrl = customAudio;
                }

                elapsedSec = 0;
                lastTrackId = trackId;
                currentTrack = {
                    title: customTitle,
                    artist: customArtist || "Unknown Artist",
                    albumArt: art,
                    isNowPlaying: true,
                    playbackStatus: "Playing",
                    url: `https://music.youtube.com/search?q=${encodeURIComponent((customArtist || '') + ' ' + customTitle)}`,
                    durationSec,
                    previewUrl,
                    youtubeId,
                    trackId
                };
                if (audioElement && !isAudioPlaying && currentTrack.previewUrl && !isSameAudioSrc(audioElement, currentTrack.previewUrl)) {
                    audioElement.src = currentTrack.previewUrl;
                }
                render();
                startProgressTimer();
            }
            return;
        }

        // If credentials are not entered yet, maintain current track
        if (!username || !apiKey) {
            render();
            startProgressTimer();
            return;
        }

        if (isFetching) return;
        isFetching = true;

        try {
            // Real-time query to Last.fm API (Universal source of truth for both PC and Mobile scrobbles)
            const lfmUrl = `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks` +
                `&user=${encodeURIComponent(username)}` +
                `&api_key=${encodeURIComponent(apiKey)}` +
                `&format=json&limit=2&_t=${Date.now()}`;

            const res = await fetch(lfmUrl);
            if (!res.ok) throw new Error(`Last.fm API status ${res.status}`);

            const data = await res.json();
            const tracks = data?.recenttracks?.track;
            const item = Array.isArray(tracks) ? tracks[0] : tracks;

            if (!item) {
                isFetching = false;
                return;
            }

            const isNowPlaying = !!(item["@attr"] && (item["@attr"].nowplaying === "true" || item["@attr"].nowplaying === true));
            const title = (item.name || "").trim() || "Unknown Track";
            const artist = (item.artist ? (item.artist["#text"] || item.artist.name || "") : "").trim() || "Unknown Artist";
            const albumName = (item.album ? (item.album["#text"] || item.album.title || "") : "").trim();
            const trackId = `${artist}__${title}`;
            const isNewTrack = (trackId !== lastTrackId);

            // Optional local PC sync: if running locally and PC media matches this track, sync positionSec
            let pcData = null;
            if (isLocalHost) {
                try {
                    const ctrl = new AbortController();
                    const tId = setTimeout(() => ctrl.abort(), 600);
                    const pcRes = await fetch("http://127.0.0.1:28934/now-playing", { signal: ctrl.signal });
                    clearTimeout(tId);
                    if (pcRes.ok) {
                        const parsed = await pcRes.json();
                        if (parsed && parsed.title && parsed.title.toLowerCase() === title.toLowerCase()) {
                            pcData = parsed;
                        }
                    }
                } catch (_) {}
            }

            if (pcData && pcData.playbackStatus === "Playing") {
                isPcSyncActive = true;
                isPcCurrentlyPlaying = true;
                lastPcPosition = pcData.positionSec || 0;
                lastPcSyncTime = Date.now();
            } else {
                isPcSyncActive = false;
                isPcCurrentlyPlaying = false;
            }

            if (isNewTrack) {
                lastTrackId = trackId;
                elapsedSec = (pcData && typeof pcData.positionSec === "number") ? pcData.positionSec : 0;

                let art = "";
                const images = item.image ?? [];
                art = images.find(i => i.size === "extralarge")?.["#text"] ||
                      images.find(i => i.size === "large")?.["#text"] || "";
                if (art && isInvalidArt(art)) art = "";

                const cached = artCache.get(trackId);
                const currentArt = (art && !isInvalidArt(art)) ? art : (cached?.albumArt || currentTrack.albumArt || DEFAULT_TRACK.albumArt);
                const currentDur = cached?.durationSec || (parseInt(item.duration ?? "0", 10) || 0);
                const currentYt = cached?.youtubeId || "";
                const currentPreview = cached?.previewUrl || currentTrack.previewUrl || DEFAULT_TRACK.previewUrl;

                if (currentDur > 0) {
                    durationSec = currentDur;
                }

                currentTrack = {
                    title,
                    artist,
                    albumArt: currentArt,
                    isNowPlaying,
                    playbackStatus: isNowPlaying ? "Playing" : "Stopped",
                    url: `https://music.youtube.com/search?q=${encodeURIComponent(artist + ' ' + title)}`,
                    durationSec: currentDur > 0 ? currentDur : (durationSec > 0 ? durationSec : 220),
                    previewUrl: currentPreview,
                    youtubeId: currentYt,
                    trackId
                };

                // 1. INSTANT UI UPDATE: changed song immediately appears in the player without lag!
                render();
                startProgressTimer();

                // 2. INSTANT PLAYBACK SWITCH: if already listening on website, switch immediately (no pause required!)
                if (isAudioPlaying) {
                    if (ytPlayer && isYtReady) {
                        if (currentYt) {
                            activeYtVideoId = currentYt;
                            ytPlayer.loadVideoById({ videoId: currentYt, startSeconds: 0 });
                        } else if (typeof ytPlayer.loadPlaylist === "function") {
                            activeYtVideoId = "search_" + trackId;
                            ytPlayer.loadPlaylist({ listType: "search", list: `${artist} ${title} audio`, index: 0, startSeconds: 0 });
                        }
                    } else if (audioElement && currentPreview) {
                        audioElement.src = currentPreview;
                        audioElement.currentTime = 0;
                        audioElement.play().catch(() => {});
                    }
                } else if (audioElement && currentPreview && !isSameAudioSrc(audioElement, currentPreview)) {
                    audioElement.src = currentPreview;
                }

                // 3. ASYNC BACKGROUND RESOLUTION: fetch high-res cover, full duration & YouTube video ID
                if (!cached || !cached.youtubeId || !cached.albumArt) {
                    fetchRealArtwork(artist, title, albumName, apiKey).then(meta => {
                        if (lastTrackId !== trackId) return; // Song changed again in the meantime
                        if (meta) {
                            if (meta.albumArt && (!currentTrack.albumArt || isInvalidArt(currentTrack.albumArt) || currentTrack.albumArt === DEFAULT_TRACK.albumArt)) {
                                currentTrack.albumArt = meta.albumArt;
                            }
                            if (meta.durationSec > 0) {
                                currentTrack.durationSec = meta.durationSec;
                                durationSec = meta.durationSec;
                            }
                            if (meta.youtubeId) {
                                currentTrack.youtubeId = meta.youtubeId;
                                if (isAudioPlaying && ytPlayer && isYtReady && activeYtVideoId !== meta.youtubeId) {
                                    activeYtVideoId = meta.youtubeId;
                                    ytPlayer.loadVideoById({ videoId: meta.youtubeId, startSeconds: Math.max(0, elapsedSec) });
                                }
                            }
                            if (meta.previewUrl) {
                                currentTrack.previewUrl = meta.previewUrl;
                                if (audioElement && !isSameAudioSrc(audioElement, meta.previewUrl)) {
                                    const prevPos = isAudioPlaying ? audioElement.currentTime : 0;
                                    audioElement.src = meta.previewUrl;
                                    if (isAudioPlaying) {
                                        audioElement.currentTime = prevPos;
                                        audioElement.play().catch(() => {});
                                    }
                                }
                            }
                            artCache.set(trackId, {
                                albumArt: currentTrack.albumArt,
                                durationSec,
                                previewUrl: currentTrack.previewUrl,
                                youtubeId: currentTrack.youtubeId
                            });
                            render();
                        }
                    }).catch(() => {});
                }
            } else {
                // Same track: smoothly update live nowPlaying status in real time
                const statusChanged = (currentTrack.isNowPlaying !== isNowPlaying);
                currentTrack.isNowPlaying = isNowPlaying;
                currentTrack.playbackStatus = isNowPlaying ? "Playing" : "Stopped";
                if (statusChanged) {
                    render();
                    startProgressTimer();
                }
            }
        } catch (err) {
            console.warn("[MusicWidget] Fetch notice:", err.message);
        } finally {
            isFetching = false;
        }
    }

    // Start background polling loop
    function startPolling() {
        if (pollInterval) clearInterval(pollInterval);
        fetchTrack();
        const intervalSec = 3; // 3-second live sync interval for real-time PC & Mobile scrobbles
        pollInterval = setInterval(fetchTrack, intervalSec * 1000);
    }

    // Modal controls for configuring Last.fm credentials & colors
    function initModal() {
        const modal = document.getElementById("fmwModal");
        const openBtn = document.getElementById("fmwSettingsBtn");
        const badgeBtn = document.getElementById("fmwBadge");
        const closeBtn = document.getElementById("fmwModalClose");
        const demoBtn = document.getElementById("fmwModalDemo");
        const form = document.getElementById("fmwConfigForm");
        const songInput = document.getElementById("fmwInputSong");
        const artistInput = document.getElementById("fmwInputArtist");
        const audioInput = document.getElementById("fmwInputAudio");
        const userInput = document.getElementById("fmwInputUser");
        const keyInput = document.getElementById("fmwInputKey");
        const colorBtns = document.querySelectorAll(".fmw-color-btn");

        const statusEl = document.getElementById("fmwStatus");

        if (!modal) return;

        function openModal() {
            const { username, apiKey, accent, customTitle, customArtist, customAudio } = getCredentials();
            if (songInput) songInput.value = customTitle || "";
            if (artistInput) artistInput.value = customArtist || "";
            if (audioInput) audioInput.value = customAudio || "";
            if (userInput) userInput.value = username;
            if (keyInput) keyInput.value = apiKey;

            colorBtns.forEach(btn => {
                if (btn.getAttribute("data-color") === accent) {
                    btn.classList.add("active");
                } else {
                    btn.classList.remove("active");
                }
            });

            modal.style.display = "flex";
            modal.setAttribute("aria-hidden", "false");
            document.body.classList.add("modal-open");
        }

        function closeModal() {
            modal.style.display = "none";
            modal.setAttribute("aria-hidden", "true");
            document.body.classList.remove("modal-open");
        }

        if (openBtn) openBtn.addEventListener("click", openModal);
        if (badgeBtn) badgeBtn.addEventListener("click", openModal);
        if (statusEl) {
            statusEl.style.cursor = "pointer";
            statusEl.title = "Click to configure Music Player";
            statusEl.addEventListener("click", openModal);
        }
        if (closeBtn) closeBtn.addEventListener("click", closeModal);

        modal.addEventListener("click", (e) => {
            if (e.target === modal) closeModal();
        });

        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && modal.style.display === "flex") {
                closeModal();
            }
        });

        colorBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                colorBtns.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
            });
        });

        if (form) {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const songVal = (songInput ? songInput.value : "").trim();
                const artistVal = (artistInput ? artistInput.value : "").trim();
                const userVal = (userInput ? userInput.value : "").trim();
                const keyVal = (keyInput ? keyInput.value : "").trim();
                const activeColorBtn = document.querySelector(".fmw-color-btn.active");
                const colorVal = activeColorBtn ? activeColorBtn.getAttribute("data-color") : "#1DB954";

                const audioVal = (audioInput ? audioInput.value : "").trim();

                if (songVal) {
                    localStorage.setItem(STORAGE_KEY_CUSTOM_TITLE, songVal);
                    localStorage.setItem(STORAGE_KEY_CUSTOM_ARTIST, artistVal);
                } else {
                    localStorage.removeItem(STORAGE_KEY_CUSTOM_TITLE);
                    localStorage.removeItem(STORAGE_KEY_CUSTOM_ARTIST);
                }

                if (audioVal) {
                    localStorage.setItem(STORAGE_KEY_CUSTOM_AUDIO, audioVal);
                } else {
                    localStorage.removeItem(STORAGE_KEY_CUSTOM_AUDIO);
                }

                localStorage.setItem(STORAGE_KEY_USER, userVal);
                localStorage.setItem(STORAGE_KEY_KEY, keyVal);
                localStorage.setItem(STORAGE_KEY_COLOR, colorVal);

                window.MUSIC_WIDGET_CONFIG.username = userVal;
                window.MUSIC_WIDGET_CONFIG.apiKey = keyVal;
                window.MUSIC_WIDGET_CONFIG.accentColor = colorVal;

                closeModal();
                lastTrackId = ""; // force re-fetch
                fetchTrack();
            });
        }

        if (demoBtn) {
            demoBtn.addEventListener("click", () => {
                localStorage.removeItem(STORAGE_KEY_USER);
                localStorage.removeItem(STORAGE_KEY_KEY);
                localStorage.removeItem(STORAGE_KEY_CUSTOM_TITLE);
                localStorage.removeItem(STORAGE_KEY_CUSTOM_ARTIST);
                localStorage.removeItem(STORAGE_KEY_CUSTOM_AUDIO);
                currentTrack = Object.assign({}, DEFAULT_TRACK);
                elapsedSec = 0;
                durationSec = DEFAULT_TRACK.durationSec;
                lastTrackId = "";
                if (audioElement) {
                    audioElement.pause();
                    audioElement.src = DEFAULT_TRACK.previewUrl;
                }
                closeModal();
                fetchTrack();
            });
        }
    }

    // Initialization
    function init() {
        const { accent } = getCredentials();
        window.MUSIC_WIDGET_CONFIG.accentColor = accent;

        initAudio();
        render();
        startProgressTimer();
        startPolling();
        initModal();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    // Global hook for programmatic updates
    window.refreshMusicWidget = fetchTrack;
    window.pauseMusicPlayer = pausePlayback;
})();

/* ==========================================================================
   END OF MUSIC PLAYER
   ========================================================================== */

/* ==========================================================================
   Muscot - Ribee (Start)
   ========================================================================== */
/*
 * Ribee - 3D Interactive Mascot
 * Adapted faithfully from Framer Mochi (https://framer.com/m/Mochi-vxZWVA.js@tE6XK2vYxvNE0Qarunfv)
 * Pure vanilla WebGL2 implementation with spring physics, customizer panel, and transitions.
 */
(function() {
    "use strict";

    function _define_property(obj, key, value) {
        if (key in obj) {
            Object.defineProperty(obj, key, { value: value, enumerable: true, configurable: true, writable: true });
        } else {
            obj[key] = value;
        }
        return obj;
    }

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const SHAPES = ["cube", "pill", "hex", "sphere"];

    // ------------------------------------------------------------------ WebGL Core Engine
const SHAPE_P={cube:{k:3.2,z:.62,bottom:.92,half:.92,face:[.98,.98]},pill:{k:2.5,z:.5,bottom:.64,half:1.02,face:[1.06,.7]},hex:{k:3.4,z:.6,bottom:.98,half:.9,face:[.94,.98]},sphere:{k:2,z:1,bottom:1,half:1,face:[1,1]}};// eyes in body units (the figure is 2 units wide): half width, half height, corner, tilt
const EYE_P={capsule:[.07,.165,.07,0],dot:[.1,.1,.1,0],square:[.1,.1,.034,0],slant:[.072,.15,.072,.3]};const MATERIALS=["matte","satin","gloss"];// the figure box in figure sizes; the middle of the figure sits BOX_C below the top of the box (shadow, lean and hop
// need this room, measured; the wide shadow fades out in the outer 8 %)
const BOX_W=1.6;const BOX_H=1.35;const BOX_C=.68;const VERT=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;const FRAG=`#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale;
uniform int uA;
uniform int uB;
uniform float uM;
uniform float uK;
uniform float uZ;
uniform vec2 uTurn;
uniform vec2 uFace;
uniform vec2 uLean;
uniform float uRoll;
uniform vec2 uSquash;
uniform float uPivot;
uniform float uLift;
uniform vec3 uEye[6];
uniform vec4 uEyeShape;
uniform float uBlink;
uniform float uHappy;
uniform vec3 uBase;
uniform vec3 uEyeCol;
uniform float uDark;
uniform vec4 uMat;
uniform vec2 uMat2;
uniform vec4 uShadow;
uniform vec2 uShadowAmt;
uniform float uFade;
out vec4 o;

// rounded box distance after Inigo Quilez, iquilezles.org/articles/distfunctions2d
float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdArc(vec2 q, float ra, float th) {
    if (q.y >= 0.0) return abs(length(q) - ra) - th;
    return length(vec2(abs(q.x) - ra, q.y)) - th;
}
// shape fields: 1 at the edge, 0 in the middle, smooth everywhere (superellipses), so the light shows no creases
float fieldOf(int k, vec2 p) {
    if (k == 0) {
        vec2 a = abs(p) / 0.92;
        return pow(pow(a.x, 4.2) + pow(a.y, 4.2), 1.0 / 4.2);
    }
    if (k == 1) {
        vec2 a = abs(p) / vec2(1.02, 0.64);
        return pow(pow(a.x, 3.0) + pow(a.y, 3.0), 1.0 / 3.0);
    }
    if (k == 2) {
        float s = pow(abs(p.x) / 0.9, 13.0);
        s += pow(abs(dot(p, vec2(0.5, 0.8660254))) / 0.9, 13.0);
        s += pow(abs(dot(p, vec2(-0.5, 0.8660254))) / 0.9, 13.0);
        return pow(s, 1.0 / 13.0);
    }
    return length(p);
}
float fieldBody(vec2 p) { return mix(fieldOf(uA, p), fieldOf(uB, p), uM); }

float eyeSd(vec2 uv, float side, out vec2 local, out vec2 hs) {
    float a = uEyeShape.w * side * (1.0 - uHappy);
    float c = cos(a), s = sin(a);
    vec2 r0 = mat2(c, s, -s, c) * uv;
    hs = uEyeShape.xy;
    hs.y = max(hs.y * (1.0 - 0.9 * uBlink), 0.012);
    vec2 r1 = r0 + vec2(0.0, uBlink * uEyeShape.y * 0.32);
    local = r1;
    float d = sdRoundBox(r1, hs, min(uEyeShape.z, min(hs.x, hs.y)));
    if (uHappy > 0.0) {
        float ra = max(uEyeShape.x, uEyeShape.y * 0.62);
        float th = max(0.022, min(uEyeShape.x, uEyeShape.y) * 0.42);
        d = mix(d, sdArc(uv + vec2(0.0, ra * 0.35), ra, th), uHappy);
    }
    return d;
}

vec3 toSrgb(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

void main() {
    vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 pw = (frag - uCenter) / uScale;
    pw.y = -pw.y;
    float cr = cos(uRoll), sr = sin(uRoll);
    vec2 pb = pw - uLean - vec2(0.0, uLift);
    pb.y -= uPivot;
    pb = mat2(cr, -sr, sr, cr) * pb;
    pb /= uSquash;
    pb.y += uPivot;
    float f = fieldBody(pb);
    float fw = max(fwidth(f), 1e-4);
    float alpha = clamp(0.5 - (f - 1.0) / fw, 0.0, 1.0);
    vec3 col = vec3(0.0);
    if (alpha > 0.0) {
        vec2 e = vec2(0.002, 0.0);
        vec2 g = vec2(fieldBody(pb + e.xy) - fieldBody(pb - e.xy), fieldBody(pb + e.yx) - fieldBody(pb - e.yx)) / (2.0 * e.x);
        float fc = clamp(f, 0.0, 0.9995);
        float fk = pow(fc, uK);
        float slope = uZ * pow(fc, uK - 1.0) * pow(1.0 - fk, 1.0 / uK - 1.0);
        vec3 n = normalize(vec3(g * min(slope, 8.0), 1.0));
        n.xy = mat2(cr, sr, -sr, cr) * n.xy;
        float ty = uTurn.x, tp = uTurn.y;
        n = vec3(n.x, n.y * cos(tp) + n.z * sin(tp), -n.y * sin(tp) + n.z * cos(tp));
        n = vec3(n.x * cos(ty) + n.z * sin(ty), n.y, -n.x * sin(ty) + n.z * cos(ty));
        vec3 L = normalize(vec3(-0.42, 0.62, 0.66));
        vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
        float ndl = dot(n, L);
        float wrap = clamp((ndl + uMat2.x) / (1.0 + uMat2.x), 0.0, 1.0);
        float hemi = 0.5 + 0.5 * n.y;
        vec3 sky = mix(vec3(0.94, 0.95, 1.0), vec3(1.0), 0.5);
        vec3 ground = vec3(0.86, 0.8, 0.74);
        vec3 amb = mix(ground * 0.62, sky, hemi);
        float keyAmt = mix(0.66, 0.9, uDark);
        float ambAmt = mix(0.62, 0.42, uDark);
        col = uBase * (amb * ambAmt + wrap * wrap * keyAmt);
        float nh = max(dot(n, H), 0.0);
        float spec = pow(nh, uMat.y) * uMat.x;
        float sheen = pow(nh, 5.0) * uMat.z;
        float rim = pow(1.0 - max(n.z, 0.0), 3.0) * uMat.w * smoothstep(-0.2, 0.6, n.y + 0.3);
        vec3 rv = reflect(vec3(0.0, 0.0, -1.0), n);
        float win = smoothstep(0.86, 0.975, dot(rv, normalize(vec3(-0.36, 0.62, 0.7)))) * uMat2.y;
        float ao = 1.0 - 0.16 * smoothstep(0.1, 0.95, -n.y) * smoothstep(-0.1, -0.8, pb.y);
        col = col * ao + vec3(spec + sheen + win) + rim * sky;
        // the outline stays readable on white pages: in the outer pixels the brightest light softens
        float edgeBand = 1.0 - smoothstep(1.0, 5.0, (1.0 - f) / fw);
        float bright = smoothstep(0.7, 1.0, max(col.r, max(col.g, col.b)));
        col = mix(col, min(col, vec3(0.72)), edgeBand * bright);
        vec2 q = pb / uFace;
        float r2 = dot(q, q);
        if (r2 < 1.0) {
            vec3 nv = vec3(q, sqrt(1.0 - r2));
            for (int i = 0; i < 2; i++) {
                vec3 dir = uEye[i * 3];
                vec3 rt = uEye[i * 3 + 1];
                vec3 up = uEye[i * 3 + 2];
                float w = dot(nv, dir);
                if (w <= 0.0) continue;
                vec2 uv = vec2(dot(nv, rt) * uFace.x, dot(nv, up) * uFace.y);
                float side = i == 0 ? 1.0 : -1.0;
                vec2 local;
                vec2 hs;
                float sd = eyeSd(uv, side, local, hs);
                float ew = max(fwidth(sd), 1e-4);
                float facing = smoothstep(0.04, 0.3, w);
                float sock = (1.0 - smoothstep(0.0, 0.05, sd)) * step(0.0, sd) * 0.07 * facing;
                col *= 1.0 - sock;
                float m = clamp(0.5 - sd / ew, 0.0, 1.0) * facing;
                vec2 en = local / hs;
                float top = smoothstep(-0.3, 1.0, en.y) * (1.0 - uHappy);
                vec3 ec = uEyeCol * mix(1.0, mix(0.82, 0.55, uDark), top) + (1.0 - top) * mix(0.012, 0.0, uDark);
                vec2 gp = vec2(-0.32, 0.42) * hs;
                float gr = 0.3 * min(hs.x, hs.y);
                float gd = length(local - gp) - gr;
                float glint = clamp(0.5 - gd / ew, 0.0, 1.0) * (1.0 - smoothstep(0.2, 0.7, uBlink)) * (1.0 - uHappy) * mix(0.75, 0.35, uDark);
                ec = mix(ec, vec3(1.0), glint);
                col = mix(col, ec, m);
            }
        }
    }
    vec2 sp = (pw - uShadow.xy) / uShadow.zw;
    vec2 sp2 = sp * vec2(0.6, 0.4);
    float edge = min(min(frag.x, uRes.x - frag.x), min(frag.y, uRes.y - frag.y));
    float sh = (exp(-dot(sp, sp) * 2.6) * uShadowAmt.x + exp(-dot(sp2, sp2) * 2.2) * uShadowAmt.y) * smoothstep(0.0, uFade, edge);
    sh = clamp(sh, 0.0, 1.0);
    vec3 c = toSrgb(col);
    o = vec4(c * alpha, alpha) + vec4(0.0, 0.0, 0.0, sh) * (1.0 - alpha);
}`;const clampN=(v,a,b)=>Math.min(b,Math.max(a,v));const lerp=(a,b,t)=>a+(b-a)*t;const toLinear=c=>Math.pow(c,2.2);const rand=(a,b)=>a+Math.random()*(b-a);const nowMs=()=>performance.now();// squash and stretch together, softly limited: the body never leaves its box and never vanishes
const softSquash=x=>x<0?-.3*Math.tanh(-x/.3):.15*Math.tanh(x/.15);class Spring{step(target,w,z,dt){const a=-2*z*w*this.v-w*w*(this.x-target);this.v+=a*dt;this.x+=this.v*dt;}snap(target){this.x=target;this.v=0;}still(target,eps=4e-4){return Math.abs(this.x-target)<eps&&Math.abs(this.v)<eps*10;}constructor(x=0){_define_property(this,"x",void 0);_define_property(this,"v",0);this.x=x;}}const rot=(v,yaw,pitch)=>{const cp=Math.cos(pitch);const sp=Math.sin(pitch);const y1=v[1]*cp+v[2]*sp;const z1=-v[1]*sp+v[2]*cp;const cy=Math.cos(yaw);const sy=Math.sin(yaw);return[v[0]*cy+z1*sy,y1,-v[0]*sy+z1*cy];};/** the shape field in JS (as in the shader), for the hit test and the outline of the still picture */const fieldJs=(k,x,y)=>{if(k===0)return Math.pow(Math.pow(Math.abs(x)/.92,4.2)+Math.pow(Math.abs(y)/.92,4.2),1/4.2);if(k===1)return Math.pow(Math.pow(Math.abs(x)/1.02,3)+Math.pow(Math.abs(y)/.64,3),1/3);if(k===2){const s=Math.pow(Math.abs(x)/.9,13)+Math.pow(Math.abs(.5*x+.8660254*y)/.9,13)+Math.pow(Math.abs(-.5*x+.8660254*y)/.9,13);return Math.pow(s,1/13);}return Math.hypot(x,y);};let R=null;/** an expected reason the live figure cannot run (no WebGL2, a shader the device rejects); shown in the editor canvas */let renderFault="";// the context goes with the last figure, in the next microtask: a quick unmount and mount (StrictMode) keeps it
let releasePending=false;const UNIFORMS=["uRes","uCenter","uScale","uA","uB","uM","uK","uZ","uTurn","uFace","uLean","uRoll","uSquash","uPivot","uLift","uEye","uEyeShape","uBlink","uHappy","uBase","uEyeCol","uDark","uMat","uMat2","uShadow","uShadowAmt","uFade"];function setupProgram(gl){const compile=(type,src)=>{const s=gl.createShader(type);if(!s)return null;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){renderFault="the shader did not compile";return null;}return s;};const vs=compile(gl.VERTEX_SHADER,VERT);const fs=compile(gl.FRAGMENT_SHADER,FRAG);const prog=gl.createProgram();if(!vs||!fs||!prog)return null;gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){renderFault="the shader did not link";return null;}gl.useProgram(prog);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(prog,"a");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);const u={};for(const n of UNIFORMS)u[n]=gl.getUniformLocation(prog,n);return u;}function renderer(){releasePending=false;if(R)return R.lost?null:R;if(renderFault)return null;const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;const gl=canvas.getContext("webgl2",{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});if(!gl){renderFault="WebGL 2 is not available";return null;}const u=setupProgram(gl);if(!u)return null;const onLost=e=>{// without preventDefault the context never comes back
e.preventDefault();r.lost=true;figs.forEach(f=>f.show(false));};const onRestored=()=>{const nu=setupProgram(r.gl);if(!nu)return;r.u=nu;r.lost=false;figs.forEach(f=>{f.dirty=true;if(!f.live)f.drawNow();});wake();};const r={gl,canvas,u,lost:false,needW:0,needH:0,bigSince:0,release:()=>{canvas.removeEventListener("webglcontextlost",onLost);canvas.removeEventListener("webglcontextrestored",onRestored);gl.getExtension("WEBGL_lose_context")?.loseContext();}};R=r;canvas.addEventListener("webglcontextlost",onLost);canvas.addEventListener("webglcontextrestored",onRestored);return R;}/** the shared canvas grows in 64 px steps to the largest figure drawn */function glFit(r,w,h){r.needW=Math.max(r.needW,w);r.needH=Math.max(r.needH,h);const W=Math.max(r.canvas.width,Math.ceil(w/64)*64);const H=Math.max(r.canvas.height,Math.ceil(h/64)*64);if(W!==r.canvas.width||H!==r.canvas.height){r.canvas.width=W;r.canvas.height=H;}}/** after a frame: a canvas that has been at least one step too large for 2 s shrinks to what the figures need */function glTrim(r,t){const W=Math.ceil(r.needW/64)*64;const H=Math.ceil(r.needH/64)*64;const drew=r.needW>0;r.needW=0;r.needH=0;if(!drew)return;if(r.canvas.width<=W&&r.canvas.height<=H){r.bigSince=0;return;}if(!r.bigSince)r.bigSince=t;else if(t-r.bigSince>2e3){r.canvas.width=Math.min(r.canvas.width,W);r.canvas.height=Math.min(r.canvas.height,H);r.bigSince=0;}}const IN={pointer:null,lastInput:-1e9,activity:0,touchMode:false,away:false,awaySince:0,fingerDown:false,tap:null,scrollY:0,scrollT:0,scrollV:0,lastScroll:-1e9,// fast scrolling up: the strongest upward speed of the running swing (px/s, negative); the hop comes at its end
swingPeak:0,rectsDirty:true};/** happy eyes keep the loop running for their 880 ms; the frame time can lie a few ms before the tap (event time) */const happyFor=d=>d>-100&&d<880;/** a swing must have been at least this fast upwards (px/s) for a hop */const HOP_SPEED=1500;const figs=new Set;let raf=0;let timer=0;let last=0;let attached=false;let stillMq=null;const reduced=()=>!!stillMq&&stillMq.matches;let io=null;let ro=null;let pixelScale=1;function activity(){const t=nowMs();IN.activity=t;figs.forEach(f=>f.onActivity(t));}function goAway(){if(IN.away)return;IN.away=true;IN.awaySince=nowMs();figs.forEach(f=>f.glanceAt=0);wake();}// ------------------------------------------------------------------ one figure
class Fig{/** the figure box in the frame: S = min(width / 1.6, height / 1.35), the box centred */layout(){const fw=this.frame.clientWidth;const fh=this.frame.clientHeight;const S=Math.max(1,Math.min(fw/BOX_W,fh/BOX_H));this.S=S;this.boxW=BOX_W*S;this.boxH=BOX_H*S;const st=this.canvas.style;st.width=`${this.boxW}px`;st.height=`${this.boxH}px`;st.left=`${(fw-this.boxW)/2}px`;st.top=`${(fh-this.boxH)/2}px`;this.dirty=true;IN.rectsDirty=true;if(typeof updateCalloutPosition==="function")updateCalloutPosition(fw,fh,S,(fh-this.boxH)/2);}show(on){if(this.shown===on)return;this.shown=on;this.onShown(on);}center(){const r=this.rect;return{x:r.left+r.width/2,y:r.top+r.height*(BOX_C/BOX_H)};}/** the figure size on the page (a transform on a parent, like the visitor panel's, included) */screenSize(){return this.rect.width/BOX_W*clampN(this.o.scale,.4,1);}sz(){return this.S*clampN(this.o.scale,.4,1);}maxAngle(){return clampN(this.o.range,10,80)*Math.PI/180;}aim(p){const c=this.center();const D=this.screenSize()*1.5+220;const m=this.maxAngle();const yaw=Math.atan2(p.x-c.x,D);const pitch=Math.atan2(c.y-p.y,D)/.7;const a=Math.hypot(yaw,pitch);const k=a>1e-6?m*Math.tanh(a/m)/a:1;return{x:yaw*k,y:pitch*k*.7+.03};}jump(nx,ny,t){const dist=Math.hypot(nx-this.target.x,ny-this.target.y);if(dist>.35){if(Math.random()<.35)this.startBlink(t+20);if(!reduced())this.squash.v-=.25*dist*(.4+this.o.bounce/100);}this.target={x:nx,y:ny};}startBlink(t){if(!this.o.blink||reduced())return;if(t-this.blinkStart<300)return;this.blinkStart=t;}blinkValue(t){const d=t-this.blinkStart;if(d<0||d>270)return 0;if(d<70)return d/70*(d/70);if(d<110)return 1;const x=(d-110)/160;return(1-x)*(1-x);}happyValue(t){if(this.dancing)return .88+.12*Math.sin(t*.00628);const d=t-this.happyStart;if(d<0||d>880)return 0;if(d<120)return 1-Math.pow(1-d/120,3);if(d<700)return 1;const x=(d-700)/180;return 1-x*x*(3-2*x);}/** lids in sleep: they sink in 1.6 s and open in 160 ms on waking */lidValue(t){if(this.sleep==="falling"){const x=clampN((t-this.sleepFrom)/1600,0,1);return x*x*(3-2*x);}if(this.sleep==="asleep")return 1;if(this.sleep==="waking")return 1-clampN((t-this.sleepFrom)/160,0,1);return 0;}lift(t){if(this.dancing&&!reduced()){const b=Math.max(0,Math.sin(t*.00628*2));return b*b*.06;}const d=(t-this.hopFrom)/380;if(d<0||d>1)return 0;return .12*4*d*(1-d);}onActivity(t){if(this.sleep==="falling"||this.sleep==="asleep"){this.setSleepState("waking",t);this.sleepFrom=t;this.breathe(false);this.dirty=true;}}setSleepState(state,t){if(this.sleep===state)return;const prev=this.sleep;this.sleep=state;if(typeof onRibeeSleepStateChange==="function")onRibeeSleepStateChange(state,prev);}breathe(on){const st=this.canvas.style;if(on&&!reduced()){// around the point where the body rests, so the shadow stays on the ground
const groundY=BOX_C*this.S+SHAPE_P[SHAPES[this.shapeB]].bottom*this.sz()/2;st.transformOrigin=`50% ${groundY}px`;st.animation="mochi-breathe 4s ease-in-out infinite";st.animationPlayState=this.seen?"running":"paused";}else st.animation="";}hop(t){if(!this.o.scroll||reduced()||this.sleep!=="awake"||t-this.hopFrom<900)return false;this.hopFrom=t;this.landed=false;this.dirty=true;return true;}tapped(t){if(!this.o.tap||this.sleep!=="awake")return;if(typeof window.playRecentClickSound==="function")window.playRecentClickSound();this.happyStart=t;if(!reduced())this.squash.v-=1*(.5+this.o.bounce/100);this.startBlink(t);this.dirty=true;if(typeof onRibeeFigurePoke==="function")onRibeeFigurePoke();}hit(p,target){// decoration without a function: a listener on the own frame with a hit test, no element with a click handler
// (FP-2 exception agreed by Jan and Konsti, 27.10.2026)
if(!target||!(target instanceof Node)||!this.frame.contains(target))return false;const c=this.center();const half=this.screenSize()/2;if(half<=0)return false;return fieldJs(this.shapeB,(p.x-c.x)/half-this.leanX.x,-(p.y-c.y)/half)<=1;}/** one step; true while anything moves */update(t,dt){const red=reduced();const o=this.o;if(!this.dancing&&this.sleep==="awake"&&o.sleep>0&&t-IN.activity>o.sleep*1e3){this.setSleepState("falling",t);this.sleepFrom=t;}if(this.sleep==="falling"&&t-this.sleepFrom>=1600){this.setSleepState("asleep",t);this.breathe(true);}if(this.sleep==="waking"&&t-this.sleepFrom>=160){this.setSleepState("awake",t);if(!red){this.hopFrom=t;this.landed=false;}}if(o.sleep<=0&&this.sleep!=="awake"){this.setSleepState("awake",t);this.breathe(false);}const sleepy=this.sleep==="falling"||this.sleep==="asleep";const m=this.maxAngle();const scrolling=IN.touchMode&&o.scroll&&t-IN.lastScroll<300;const idleFor=IN.touchMode?1700:2200;const wanderNow=!red&&o.glances&&(IN.away?t-IN.awaySince>350:t-IN.lastInput>idleFor);const wander=wanderNow&&this.vis;if(sleepy){this.target={x:this.target.x*.4,y:red?.03:-.2};}else if(this.dancing&&!red){const beat=t*.00628;const sway=Math.sin(beat);const aim=IN.pointer?this.aim(IN.pointer):{x:0,y:.03};this.target={x:aim.x*.3+sway*.28,y:aim.y*.3-.05+Math.abs(Math.sin(beat*2))*.1};}else if(scrolling){// while the page moves, with or without a finger: look the way it scrolls (Safari on iPhone reports no
// finger movement while scrolling, so the direction comes from scrolling alone)
const k=.6*m*Math.min(1,Math.abs(IN.scrollV)/2500);this.target={x:0,y:(IN.scrollV>0?-k:k)+.03};}else if(IN.touchMode&&IN.fingerDown&&IN.pointer){this.target=this.aim(IN.pointer);}else if(wander){if(t>=this.glanceAt){if(Math.random()<.3)this.jump(rand(-.05,.05),.04,t);else{const a=rand(0,Math.PI*2);const r=rand(.35,.85)*m;this.jump(Math.cos(a)*r,Math.sin(a)*r*.6+.03,t);}this.glanceAt=t+rand(900,2700);}}else if(IN.away){this.target={x:0,y:.03};}else if(IN.pointer){this.target=this.aim(IN.pointer);this.glanceAt=0;}// hidden (visibility, display), not off screen: a glance that is due waits for the next turn, so the figure
// goes on living when it is shown again (the Look Player switches looks by visibility); after the branches,
// so none of them resets it
if(wanderNow&&!this.vis&&t>=this.glanceAt)this.glanceAt=t+rand(900,2700);if(o.blink&&!red&&!sleepy&&!this.vis&&t>=this.nextBlink)this.nextBlink=t+rand(2600,6400);if(o.blink&&!red&&!sleepy&&this.vis&&t>=this.nextBlink){this.startBlink(t);if(!this.doubleBlink&&Math.random()<.16){this.doubleBlink=true;this.nextBlink=t+300;}else{this.doubleBlink=false;this.nextBlink=t+rand(2600,6400);}}const f=o.follow/100;const bo=o.bounce/100;const wE=red?22:lerp(6,30,f);const zE=red?1:lerp(1,.55,bo);const wB=lerp(4,12,f);const zB=lerp(.95,.2,bo);const leanAmt=red?0:1;let rollT=-this.gazeX.x*.07*leanAmt;let leanT=this.gazeX.x*.05*leanAmt;const stretch=IN.touchMode&&o.scroll&&!red?Math.min(1,Math.abs(IN.scrollV)/2500)*.06:0;let sqT=(this.gazeY.x-.03)*.06*leanAmt+stretch-(sleepy&&!red?.035:0);if(this.dancing&&!red){const beat=t*.00628;const sway=Math.sin(beat);rollT=-sway*.16;leanT=sway*.24;sqT=Math.cos(beat*2)*.15;}let steps=Math.ceil(dt/(1/240));const h=dt/steps;const ep=EYE_P[o.eyes];const matI=MATERIALS.indexOf(o.material);while(steps-- >0){this.gazeX.step(this.target.x,wE,zE,h);this.gazeY.step(this.target.y,wE,zE,h);this.roll.step(rollT,wB,zB,h);this.leanX.step(leanT,wB,zB,h);this.squash.step(sqT,wB*1.25,zB*.9,h);this.eyeP.forEach((s,i)=>s.step(ep[i],16,.8,h));this.col.forEach((s,i)=>s.step(toLinear(o.fill[i]),14,1,h));this.mat.step(matI,14,1,h);}if(red){this.roll.snap(0);this.leanX.snap(0);this.squash.snap(0);}if(this.morph<1)this.morph=Math.min(1,(t-this.morphFrom)/420);if(!this.landed&&t-this.hopFrom>380){this.landed=true;this.squash.v-=.8*(.4+bo);}const blinking=this.blinkValue(t)>0||t-this.blinkStart<300;return this.dancing||!this.gazeX.still(this.target.x)||!this.gazeY.still(this.target.y)||!this.roll.still(rollT)||!this.leanX.still(leanT)||!this.squash.still(sqT)||this.eyeP.some((s,i)=>!s.still(ep[i],2e-4))||this.col.some((s,i)=>!s.still(toLinear(o.fill[i])))||!this.mat.still(matI)||this.morph<1||blinking||happyFor(t-this.happyStart)||t-this.hopFrom<400||!this.landed||this.sleep==="falling"||this.sleep==="waking"||scrolling||stretch>0;}/** the next moment this figure does something by itself */nextEvent(t){if(this.dancing)return t+16;const o=this.o;const red=reduced();const idleFor=IN.touchMode?1700:2200;// off screen nothing is planned (the IntersectionObserver wakes it); hidden figures keep their plan
const ev=[o.blink&&!red&&this.seen&&this.sleep==="awake"?this.nextBlink:Infinity];if(o.glances&&!red&&this.seen&&this.sleep==="awake"){const wander=IN.away?t-IN.awaySince>350:t-IN.lastInput>idleFor;ev.push(wander?this.glanceAt:IN.away?IN.awaySince+351:IN.lastInput+idleFor+1);}if(o.sleep>0&&this.sleep==="awake")ev.push(IN.activity+o.sleep*1e3+1);if(IN.touchMode&&o.scroll&&t-IN.lastScroll<301)ev.push(IN.lastScroll+301);const fut=ev.filter(x=>x>t-1);return fut.length?Math.min(...fut):Infinity;}/** the editor: the end state at once, no transitions */settle(){const o=this.o;this.shapeA=this.shapeB=SHAPES.indexOf(o.shape);this.morph=1;this.target={x:0,y:.03};this.gazeX.snap(0);this.gazeY.snap(.03);this.roll.snap(0);this.leanX.snap(0);this.squash.snap(0);EYE_P[o.eyes].forEach((x,i)=>this.eyeP[i].snap(x));o.fill.forEach((c,i)=>this.col[i].snap(toLinear(c)));this.mat.snap(MATERIALS.indexOf(o.material));}drawNow(){this.settle();this.rect=this.canvas.getBoundingClientRect();this.draw(nowMs());}draw(t){const r=renderer();const ctx=this.ctx;if(!r||!ctx||this.boxW<1||this.boxH<1)return;const gl=r.gl;const dpr=Math.min(2,window.devicePixelRatio||1)*pixelScale;const w=Math.max(1,Math.round(this.boxW*dpr));const hh=Math.max(1,Math.round(this.boxH*dpr));// the own canvas only when the box changed, right before the copy (a new canvas is empty until then)
if(w!==this.pxW||hh!==this.pxH){this.canvas.width=w;this.canvas.height=hh;this.pxW=w;this.pxH=hh;}glFit(r,w,hh);const o=this.o;const A=SHAPE_P[SHAPES[this.shapeA]];const B=SHAPE_P[SHAPES[this.shapeB]];const mE=this.morph<1?1-Math.pow(1-this.morph,3):1;const mix=(a,b)=>lerp(a,b,mE);const bottom=mix(A.bottom,B.bottom);const half=mix(A.half,B.half);const face=[mix(A.face[0],B.face[0]),mix(A.face[1],B.face[1])];const sep=.3*(1/face[0]);const eyeU=[];for(const side of[-1,1]){const yaw=this.gazeX.x+side*sep;const pitch=this.gazeY.x+.05;eyeU.push(...rot([0,0,1],yaw,pitch),...rot([1,0,0],yaw,pitch),...rot([0,1,0],yaw,pitch));}const sq=softSquash(this.squash.x);const sx=1/Math.sqrt(1+sq);const sy=1+sq;const lift=this.lift(t);const base=this.col.map(c=>clampN(c.x,0,1));const lum=.2126*base[0]+.7152*base[1]+.0722*base[2];const dark=clampN((.18-lum)/.16,0,1);const eyeCol=o.eyeColor?o.eyeColor.map(toLinear):dark>.5?[.86,.85,.83]:[.012,.012,.016];const eyeLum=.2126*eyeCol[0]+.7152*eyeCol[1]+.0722*eyeCol[2];// materials: Matte 0, Satin 1, Gloss 2, mixed softly
const mt=clampN(this.mat.x,0,2);const P3=(a,s,g)=>mt<=1?lerp(a,s,mt):lerp(s,g,mt-1);const turnW=clampN((mix(A.k,B.k)-2)/1.2,0,1)*.3;const u=r.u;gl.viewport(0,0,w,hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(u.uRes,w,hh);gl.uniform2f(u.uCenter,w/2,BOX_C*this.S*dpr);gl.uniform1f(u.uScale,this.sz()/2*dpr);gl.uniform1i(u.uA,this.shapeA);gl.uniform1i(u.uB,this.shapeB);gl.uniform1f(u.uM,mE);gl.uniform1f(u.uK,mix(A.k,B.k));gl.uniform1f(u.uZ,mix(A.z,B.z));gl.uniform2f(u.uTurn,this.roll.x*-3.9*turnW,(this.gazeY.x-.03)*turnW*.8);gl.uniform2f(u.uFace,face[0],face[1]);gl.uniform2f(u.uLean,this.leanX.x,0);gl.uniform1f(u.uRoll,this.roll.x);gl.uniform2f(u.uSquash,sx,sy);gl.uniform1f(u.uPivot,-bottom);gl.uniform1f(u.uLift,lift);gl.uniform3fv(u.uEye,new Float32Array(eyeU));gl.uniform4f(u.uEyeShape,this.eyeP[0].x,this.eyeP[1].x,this.eyeP[2].x,this.eyeP[3].x);gl.uniform1f(u.uBlink,Math.max(o.blink?this.blinkValue(t):0,this.lidValue(t)));gl.uniform1f(u.uHappy,this.happyValue(t));gl.uniform3f(u.uBase,base[0],base[1],base[2]);gl.uniform3f(u.uEyeCol,eyeCol[0],eyeCol[1],eyeCol[2]);// the eye shading follows the eye color: light eyes get the deeper lid shadow
gl.uniform1f(u.uDark,o.eyeColor?eyeLum>.3?Math.max(dark,.6):Math.min(dark,.4):dark);gl.uniform4f(u.uMat,P3(0,lerp(.16,.34,dark),lerp(.55,.8,dark)),P3(8,lerp(34,46,dark),170),P3(lerp(.01,.02,dark),lerp(.035,.06,dark),lerp(.05,.08,dark)),P3(lerp(.04,.09,dark),lerp(.1,.22,dark),lerp(.16,.3,dark)));gl.uniform2f(u.uMat2,P3(.68,.45,.4),P3(0,0,lerp(.16,.26,dark)));const shrink=1-Math.min(.5,lift*1.6);gl.uniform4f(u.uShadow,this.leanX.x+Math.sin(this.roll.x)*.3,-bottom-.035,half*.82*sx*shrink,.1*shrink);const fadeShadow=o.shadow?1-Math.min(.6,lift*3):0;gl.uniform2f(u.uShadowAmt,lerp(.2,.55,dark)*fadeShadow,lerp(.08,.2,dark)*fadeShadow);gl.uniform1f(u.uFade,.08*Math.min(w,hh));gl.drawArrays(gl.TRIANGLES,0,3);// copy at once, in the same task (no preserveDrawingBuffer); the part sits bottom left in GL
ctx.clearRect(0,0,w,hh);ctx.drawImage(r.canvas,0,r.canvas.height-hh,w,hh,0,0,w,hh);this.dirty=false;this.show(true);}constructor(frame,canvas,o,live,onShown){_define_property(this,"dancing",false);_define_property(this,"o",void 0);_define_property(this,"frame",void 0);_define_property(this,"canvas",void 0);_define_property(this,"ctx",void 0);_define_property(this,"live",void 0);_define_property(this,"onShown",void 0);_define_property(this,"gazeX",new Spring(0));_define_property(this,"gazeY",new Spring(.03));_define_property(this,"roll",new Spring(0));_define_property(this,"leanX",new Spring(0));_define_property(this,"squash",new Spring(0));_define_property(this,"eyeP",void 0);_define_property(this,"col",void 0);_define_property(this,"mat",void 0);_define_property(this,"shapeA",void 0);_define_property(this,"shapeB",void 0);_define_property(this,"morph",1);_define_property(this,"morphFrom",0);_define_property(this,"target",{x:0,y:.03});_define_property(this,"glanceAt",0);_define_property(this,"blinkStart",-1e9);_define_property(this,"nextBlink",nowMs()+rand(1200,3800));_define_property(this,"doubleBlink",false);_define_property(this,"happyStart",-1e9);_define_property(this,"sleep","awake");_define_property(this,"sleepFrom",0);_define_property(this,"hopFrom",-1e9);_define_property(this,"landed",true);_define_property(this,"seen",true);/** on screen and not hidden in the last frame: only then it blinks and glances by itself */_define_property(this,"vis",true);/** until then the position is read every frame (the layer glides aside for the visitor panel) */_define_property(this,"trackUntil",0);_define_property(this,"dirty",true);_define_property(this,"shown",false);_define_property(this,"rect",void 0);_define_property(this,"S",100);_define_property(this,"boxW",160);_define_property(this,"boxH",135);_define_property(this,"pxW",0);_define_property(this,"pxH",0);this.o={...o};this.frame=frame;this.canvas=canvas;this.live=live;this.onShown=onShown;this.ctx=canvas.getContext("2d");this.eyeP=EYE_P[o.eyes].map(x=>new Spring(x));this.col=o.fill.map(c=>new Spring(toLinear(c)));this.mat=new Spring(MATERIALS.indexOf(o.material));this.shapeA=SHAPES.indexOf(o.shape);this.shapeB=this.shapeA;this.rect=canvas.getBoundingClientRect();this.layout();}}// ------------------------------------------------------------------ frame loop
function tick(t){raf=0;const dt=Math.min(.05,last?(t-last)/1e3:1/60);last=t;if(t-IN.lastScroll>100)IN.scrollV*=Math.pow(.001,dt);if(Math.abs(IN.scrollV)<5)IN.scrollV=0;const live=[...figs].filter(f=>f.live);// the end of a fast swing upwards (120 ms without scrolling, or nearly still): the figures on screen hop. At the
// start of the swing a figure is often not there yet or flies past with the page (iPhone test, 27.10.2026)
const swingPending=IN.swingPeak<=-HOP_SPEED;if(swingPending&&(t-IN.lastScroll>120||IN.scrollV>-300)){IN.swingPeak=0;live.forEach(f=>{if(f.seen)f.hop(t);});}else if(!swingPending&&t-IN.lastScroll>120)IN.swingPeak=0;// read every position first, then draw (no forced layout per figure)
const gliding=live.some(f=>t<f.trackUntil);if(IN.rectsDirty||gliding){live.forEach(f=>f.rect=f.canvas.getBoundingClientRect());IN.rectsDirty=false;}// at most about 4 million pixels per frame for all figures together; beyond that every figure draws softer
const area=live.filter(f=>f.seen).reduce((s,f)=>s+f.boxW*f.boxH,0)*Math.pow(Math.min(2,window.devicePixelRatio||1),2);pixelScale=area>4e6?Math.sqrt(4e6/area):1;let moving=IN.swingPeak<=-HOP_SPEED||gliding;live.forEach(f=>{const visible=f.seen&&!document.hidden&&(typeof f.canvas.checkVisibility!=="function"||f.canvas.checkVisibility({visibilityProperty:true}));f.vis=visible;const m=f.update(t,dt);// visible figures draw while they move; hidden ones once when they come to rest, so their picture is never old
if(visible&&(m||f.dirty))f.draw(t);else if(!visible&&!m&&f.dirty)f.draw(t);else if(!visible&&m)f.dirty=true;if(m)moving=true;});if(R&&!R.lost)glTrim(R,t);if(moving){schedule();return;}last=0;const at=Math.min(...live.map(f=>f.nextEvent(t)));if(at<Infinity&&!document.hidden)timer=window.setTimeout(wake,Math.max(16,at-t));}function schedule(){if(!raf&&[...figs].some(f=>f.live))raf=requestAnimationFrame(tick);}function wake(){window.clearTimeout(timer);timer=0;schedule();}// ------------------------------------------------------------------ listeners
// Everything that happens on the figure itself (a tap, a click, keys inside the visitor panel) is heard on its own
// frame element. To follow the pointer and the finger across the page and to look along when it scrolls, a figure
// needs positions outside its own area, and it pauses in a hidden tab: one shared set of window and document
// listeners for all figures, only reading (passive, never preventDefault or stopPropagation), attached only while a
// figure is on screen and removed when none is. Mochi writes to no element outside its own frame (Framer code
// review, 28.10.2026, FP-16).
const onMove=e=>{if(e.pointerType==="touch")return;IN.touchMode=false;IN.away=false;IN.pointer={x:e.clientX,y:e.clientY};IN.lastInput=nowMs();// positions are read again in the next frame: the page may have moved without a scroll (resize, layout)
IN.rectsDirty=true;activity();wake();};const onOut=e=>{if(e.pointerType!=="touch"&&!e.relatedTarget)goAway();};// an Apple Pencil counts through pointer events only, otherwise twice
const fingers=e=>[...e.touches].filter(t=>t.touchType!=="stylus");const onTouchStart=e=>{const list=fingers(e);const f0=list[0];if(!f0)return;const t=nowMs();IN.touchMode=true;IN.away=false;IN.fingerDown=true;IN.pointer={x:f0.clientX,y:f0.clientY};IN.lastInput=t;IN.rectsDirty=true;if(IN.tap&&list.length>1)IN.tap.cancelled=true;activity();figs.forEach(f=>{if(f.live&&f.sleep==="awake"){const a=f.aim({x:f0.clientX,y:f0.clientY});f.jump(a.x,a.y,t);}});wake();};const onTouchMove=e=>{const f0=fingers(e)[0];if(!f0)return;IN.pointer={x:f0.clientX,y:f0.clientY};IN.lastInput=nowMs();if(IN.tap&&Math.hypot(f0.clientX-IN.tap.x,f0.clientY-IN.tap.y)>10)IN.tap.cancelled=true;activity();wake();};const onTouchEnd=e=>{if(fingers(e).length===0)IN.fingerDown=false;IN.lastInput=nowMs();activity();wake();};const onTouchCancel=()=>{IN.fingerDown=false;IN.tap=null;wake();};const onScroll=()=>{const t=nowMs();const y=window.scrollY;const dt=Math.max(1,t-IN.scrollT);if(t-IN.scrollT<200)IN.scrollV=lerp(IN.scrollV,(y-IN.scrollY)/dt*1e3,Math.min(1,dt/100));IN.scrollY=y;IN.scrollT=t;IN.lastScroll=t;IN.rectsDirty=true;if(IN.tap)IN.tap.cancelled=true;// remember the swing; the hop comes at its end (frame loop), on phones and desktops alike
if(IN.scrollV<IN.swingPeak)IN.swingPeak=IN.scrollV;activity();wake();};// a hidden tab: the eyes leave the old spot; back after longer than Sleep: asleep already
const onVis=()=>{if(document.hidden){goAway();return;}const t=nowMs();figs.forEach(f=>{if(f.live&&f.o.sleep>0&&t-IN.activity>f.o.sleep*1e3&&f.sleep==="awake"){f.setSleepState("asleep",t);f.sleepFrom=t;f.dirty=true;f.breathe(true);}});wake();};const onReduce=()=>{figs.forEach(f=>f.dirty=true);wake();};function attach(){if(attached)return;attached=true;IN.activity=nowMs();IN.scrollY=window.scrollY;IN.rectsDirty=true;window.addEventListener("pointermove",onMove,{passive:true});window.addEventListener("pointerout",onOut,{passive:true});window.addEventListener("blur",goAway,{passive:true});window.addEventListener("touchstart",onTouchStart,{passive:true});window.addEventListener("touchmove",onTouchMove,{passive:true});window.addEventListener("touchend",onTouchEnd,{passive:true});window.addEventListener("touchcancel",onTouchCancel,{passive:true});// capture: scrolling inside a container moves a figure too
document.addEventListener("scroll",onScroll,{passive:true,capture:true});document.addEventListener("visibilitychange",onVis,{passive:true});}function detach(){if(!attached)return;attached=false;window.removeEventListener("pointermove",onMove);window.removeEventListener("pointerout",onOut);window.removeEventListener("blur",goAway);window.removeEventListener("touchstart",onTouchStart);window.removeEventListener("touchmove",onTouchMove);window.removeEventListener("touchend",onTouchEnd);window.removeEventListener("touchcancel",onTouchCancel);document.removeEventListener("scroll",onScroll,{capture:true});document.removeEventListener("visibilitychange",onVis);IN.tap=null;IN.fingerDown=false;}/** the shared listeners only while a live figure is on screen */function listen(){if([...figs].some(f=>f.live&&f.seen))attach();else detach();}/** the figure's own listeners: taps and keys on its frame element */function ownListeners(f){const el=f.frame;const down=e=>{const t=nowMs();const p={x:e.clientX,y:e.clientY};// a figure that was asleep only wakes up; the press itself wakes it (the activity below)
const woke=f.sleep!=="awake";if(woke&&f.hit(p,e.target)&&typeof window.playRecentClickSound==="function")window.playRecentClickSound();if(e.pointerType==="touch"){// on phones a tap counts on release only: short, without a way, without scrolling
IN.tap={x:p.x,y:p.y,t,cancelled:false,woke:woke?new Set([f]):new Set,target:e.target};return;}IN.touchMode=false;IN.away=false;IN.pointer=p;IN.lastInput=t;activity();if(f.live&&!woke&&f.hit(p,e.target))f.tapped(t);wake();};const up=e=>{if(e.pointerType!=="touch")return;const tap=IN.tap;IN.tap=null;const t=nowMs();if(tap&&!tap.cancelled&&t-tap.t<=500&&!tap.woke.has(f)&&f.live&&f.hit({x:tap.x,y:tap.y},tap.target))f.tapped(t);wake();};const cancel=()=>{IN.tap=null;};const key=()=>{activity();wake();};el.addEventListener("pointerdown",down,{passive:true});el.addEventListener("pointerup",up,{passive:true});el.addEventListener("pointercancel",cancel,{passive:true});el.addEventListener("keydown",key,{passive:true});return()=>{el.removeEventListener("pointerdown",down);el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",cancel);el.removeEventListener("keydown",key);};}function observers(){if(!stillMq){stillMq=window.matchMedia("(prefers-reduced-motion: reduce)");stillMq.addEventListener("change",onReduce);}if(io&&ro)return;io=new IntersectionObserver(list=>{list.forEach(en=>{const f=[...figs].find(x=>x.canvas===en.target);if(!f)return;f.seen=en.isIntersecting;f.canvas.style.animationPlayState=f.seen?"running":"paused";if(f.seen)f.dirty=true;});listen();wake();});ro=new ResizeObserver(list=>{list.forEach(en=>{const f=[...figs].find(x=>x.frame===en.target);if(!f)return;f.layout();// in the editor: one new frame after a size change; until then the still picture shows
if(!f.live){f.show(false);f.drawNow();}});wake();});}/**
 * A figure in a frame element, drawn into the canvas given. live: follows pointer, finger and scrolling with the
 * shared loop and listeners; otherwise (editor canvas) one frame in its end state per call of set().
 */function createFig(frame,canvas,initial,live,onShown){if(!renderer())return null;observers();const f=new Fig(frame,canvas,initial,live,onShown);figs.add(f);const offOwn=live?ownListeners(f):null;io?.observe(canvas);ro?.observe(frame);if(live)wake();else f.drawNow();return{set(n){const t=nowMs();if(n.shape&&n.shape!==f.o.shape&&f.live){f.shapeA=f.morph<.5?f.shapeA:f.shapeB;f.shapeB=SHAPES.indexOf(n.shape);f.morph=0;f.morphFrom=t;if(!reduced())f.squash.v-=.9*(.4+f.o.bounce/100);}f.o={...f.o,...n};if(n.blink===true)f.nextBlink=t+600;if(n.sleep!==undefined&&f.sleep!=="awake"&&(n.sleep<=0||t-IN.activity<n.sleep*1e3)){f.setSleepState("awake",t);f.breathe(false);}f.dirty=true;if(!f.live){f.drawNow();return;}// draw at once: sliders report at most once per frame, so the figure moves in the same frame as the slider
window.clearTimeout(timer);timer=0;cancelAnimationFrame(raf);raf=0;tick(t);},moved(ms){if(!f.live)return;f.trackUntil=nowMs()+ms;IN.rectsDirty=true;wake();},destroy(){figs.delete(f);offOwn?.();io?.unobserve(canvas);ro?.unobserve(frame);f.breathe(false);listen();if(![...figs].some(x=>x.live)){cancelAnimationFrame(raf);raf=0;window.clearTimeout(timer);timer=0;}if(!figs.size){io?.disconnect();ro?.disconnect();io=null;ro=null;stillMq?.removeEventListener("change",onReduce);stillMq=null;releasePending=true;queueMicrotask(()=>{if(!releasePending||figs.size||!R)return;releasePending=false;R.release();R=null;});}},setDancing(on){f.dancing=!!on;if(f.dancing&&f.sleep!=="awake"){f.setSleepState("awake",nowMs());f.breathe(false);}f.dirty=true;wake();},setSleepState(state,t){f.setSleepState(state,t);},onActivity(t){f.onActivity(t);},tapped(t){f.tapped(t);},get sleep(){return f.sleep;},get dancing(){return f.dancing;}};}

    // ------------------------------------------------------------------ Helpers & Color Math
    const DEFAULT_FILL = "rgb(243, 241, 237)";

    function parseColor(input) {
        if (typeof input !== "string") return null;
        let s = input.trim();
        const v = s.match(/^var\(\s*--[^,]+,\s*(.+)\)$/i);
        if (v) s = v[1].trim();
        const hex = s.match(/^#([0-9a-f]{3,8})$/i);
        if (hex) {
            let h = hex[1];
            if (h.length === 3 || h.length === 4) h = h.split("").map(c => c + c).join("");
            if (h.length !== 6 && h.length !== 8) return null;
            if (h.length === 8 && parseInt(h.slice(6, 8), 16) === 0) return null;
            return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
        }
        const rgb = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\)/i);
        if (rgb) {
            if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null;
            return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255].map(x => clampN(Number.isFinite(x) ? x : 0, 0, 1));
        }
        return null;
    }

    const toHexStr = c => "#" + c.map(x => Math.round(clampN(x, 0, 1) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
    const lumOf = c => 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);

    function stageOf(c, key, theme) {
        const dark = theme === "auto" ? lumOf(c) < 0.04 : theme === "dark";
        if (dark) return { bg: "#101012", glow: "rgba(255, 255, 255, 0.055)" };
        if (key === "light" || lumOf(c) < 0.04) return { bg: "#E8E6E2", glow: "rgba(255, 255, 255, 0.7)" };
        const m = x => Math.round((x * 0.2 + 0.8) * 255);
        return { bg: `rgb(${m(c[0])}, ${m(c[1])}, ${m(c[2])})`, glow: "rgba(255, 255, 255, 0.55)" };
    }

    const FILLS = [
        { key: "light", name: "Light", hex: "#F3F1ED" },
        { key: "dark", name: "Dark", hex: "#1D1D20" },
        { key: "lilac", name: "Lilac", hex: "#A698F3" },
        { key: "coral", name: "Coral", hex: "#F2876B" },
        { key: "butter", name: "Butter", hex: "#F2D27A" },
        { key: "mint", name: "Mint", hex: "#8FD0B3" }
    ];

    const SHAPE_ICONS = {
        cube: "M8 4.5h8A3.5 3.5 0 0 1 19.5 8v8a3.5 3.5 0 0 1-3.5 3.5H8A3.5 3.5 0 0 1 4.5 16V8A3.5 3.5 0 0 1 8 4.5z",
        pill: "M8.5 7h7a5 5 0 0 1 0 10h-7a5 5 0 0 1 0-10z",
        hex: "M12 3.5l7.4 4.25v8.5L12 20.5l-7.4-4.25v-8.5z",
        sphere: "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16z"
    };

    const EYE_ICONS = {
        capsule: "M9 8.5v7M15 8.5v7",
        slant: "M9.6 9L8 15.2M14.4 9l1.6 6.2",
        dot: "M8.5 10.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6zM15.5 10.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z",
        square: "M7 10.2h3.4v3.6H7zM13.6 10.2H17v3.6h-3.4z"
    };

    const ICONS = {
        close: "M18 6 6 18M6 6l12 12",
        back: "m15 18-6-6 6-6",
        next: "m9 18 6-6-6-6",
        sliders: "M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3",
        reset: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5",
        check: "M20 6 9 17l-5-5"
    };

    const round2 = n => Math.round(n * 100) / 100;
    function outlinePath(shape) {
        const k = SHAPES.indexOf(shape);
        const pts = [];
        for (let i = 0; i < 120; i++) {
            const a = i / 120 * Math.PI * 2;
            const c = Math.cos(a);
            const s = Math.sin(a);
            const r = 1 / fieldJs(k, c, s);
            pts.push(`${round2(80 + 50 * r * c)} ${round2(68 - 50 * r * s)}`);
        }
        return `M${pts.join("L")}Z`;
    }

    const STILL_FIT = {
        cube: { matte: [[0, .24, .12, .4], [0, .24, .12, .1], [0, 0, .12, .1]], satin: [[.04, .24, .12, .7], [.04, .24, .12, .25], [0, 0, 0, .4]], gloss: [[.04, .24, .12, .7], [.04, .24, .12, .25], [.04, 0, 0, .55]] },
        pill: { matte: [[0, .24, .24, .7], [0, .24, .24, .1], [0, 0, .24, .1]], satin: [[0, .24, .24, .7], [.08, .12, .24, .4], [0, 0, .24, .4]], gloss: [[0, .24, .24, .7], [.08, .12, .24, .4], [.16, 0, 0, .55]] },
        hex: { matte: [[.04, .24, .12, .7], [.04, .24, .12, .1], [0, 0, .12, .1]], satin: [[0, .36, .12, .4], [.04, .24, .12, .25], [0, 0, 0, .4]], gloss: [[0, .36, .12, .25], [.08, .12, .24, .4], [.12, 0, 0, .55]] },
        sphere: { matte: [[.04, .36, .24, .7], [.16, .12, .24, .4], [0, .12, .24, .1]], satin: [[.04, .36, .24, .7], [.12, .24, .24, .4], [.16, 0, .24, .4]], gloss: [[.04, .36, .24, .7], [.12, .24, .24, .4], [.04, 0, .24, .4]] }
    };

    function renderStillSvg({ uid, fillRgb, eyeColor, shape, eyes, material, shadow = true, scale = 1, hidden = false }) {
        const P = SHAPE_P[shape] || SHAPE_P.pill;
        const dark = lumOf(fillRgb) < 0.04;
        const eyeFill = eyeColor ? toHexStr(eyeColor) : ((0.18 - lumOf(fillRgb)) / 0.16 > 0.5 ? "#EDECEA" : "#0F0F12");
        const [hw, hh, rr, tilt] = EYE_P[eyes] || EYE_P.capsule;
        const sep = 0.3 / P.face[0];
        const ex = 50 * P.face[0] * Math.sin(sep);
        const ey = 68 - 50 * P.face[1] * Math.sin(0.08);
        const ew = 100 * hw;
        const eh = 100 * hh;
        const deg = tilt * 180 / Math.PI;
        const lum = lumOf(fillRgb);
        const [dim, edgeShade, bottomShade, hi] = (STILL_FIT[shape] || STILL_FIT.pill)[material || "satin"][dark ? 2 : lum > 0.6 ? 0 : 1];
        const g = n => `${uid}${n}`;
        const s = clampN(scale, 0.4, 1);
        const shadowY = 68 + 50 * P.bottom * s + 1.75;
        const outline = outlinePath(shape);
        return `<svg viewBox="0 0 160 135" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" style="position:absolute;inset:0;width:100%;height:100%;display:block;opacity:${hidden ? 0 : 1};transition:opacity 200ms ease">
            <defs>
                <radialGradient id="${g("h")}" cx="0.34" cy="0.26" r="0.62">
                    <stop offset="0" stop-color="#fff" stop-opacity="${hi}"/>
                    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
                </radialGradient>
                <radialGradient id="${g("e")}" cx="0.42" cy="0.36" r="0.7">
                    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
                    <stop offset="1" stop-color="#000" stop-opacity="${edgeShade}"/>
                </radialGradient>
                <linearGradient id="${g("d")}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
                    <stop offset="1" stop-color="#000" stop-opacity="${bottomShade}"/>
                </linearGradient>
                <radialGradient id="${g("s")}" cx="0.5" cy="0.5" r="0.5">
                    <stop offset="0" stop-color="#000" stop-opacity="${shadow ? (dark ? 0.4 : 0.22) : 0}"/>
                    <stop offset="1" stop-color="#000" stop-opacity="0"/>
                </radialGradient>
            </defs>
            <ellipse cx="80" cy="${round2(shadowY)}" rx="${round2(50 * P.half * 0.95 * s)}" ry="${round2(9 * s)}" fill="url(#${g("s")})"/>
            <g transform="translate(80 68) scale(${s}) translate(-80 -68)">
                <path d="${outline}" style="fill:${toHexStr(fillRgb)};"/>
                ${dim ? `<path d="${outline}" fill="#000" fill-opacity="${dim}"/>` : ""}
                ${edgeShade ? `<path d="${outline}" fill="url(#${g("e")})"/>` : ""}
                ${bottomShade ? `<path d="${outline}" fill="url(#${g("d")})"/>` : ""}
                <path d="${outline}" fill="url(#${g("h")})"/>
                ${material === "gloss" ? `<ellipse cx="62" cy="40" rx="7" ry="4" fill="#fff" opacity="${dark ? 0.55 : 0.7}" transform="rotate(-24 62 40)"/>` : ""}
                ${[-1, 1].map(side => `
                    <g transform="translate(${round2(80 + side * ex)} ${round2(ey)}) rotate(${round2(-side * deg)})">
                        <rect x="${round2(-ew / 2)}" y="${round2(-eh / 2)}" width="${round2(ew)}" height="${round2(eh)}" rx="${round2(Math.min(100 * rr, ew / 2, eh / 2))}" fill="${eyeFill}"/>
                        <circle cx="${round2(-0.32 * ew * 0.5)}" cy="${round2(-0.42 * eh * 0.5)}" r="${round2(0.3 * Math.min(ew, eh) * 0.5)}" fill="#fff" opacity="${dark ? 0.35 : 0.75}"/>
                    </g>
                `).join("")}
            </g>
        </svg>`;
    }

    // ------------------------------------------------------------------ Ribee Application State & UI
    const DEFAULTS = {
        fill: "mint",
        custom: "#8FD0B3",
        shape: "cube",
        eyes: "slant",
        material: "satin",
        size: 100,
        follow: 60,
        bounce: 40,
        range: 45,
        glances: true,
        blink: true,
        sleep: 30
    };

    let state = { ...DEFAULTS };
    let fig = null;
    let panelOpen = false;
    let currentView = "main"; // "main" or "advanced"
    const uid = "ribeeMascot";

    function getFillHex() {
        if (state.fill === "custom") return state.custom;
        const item = FILLS.find(f => f.key === state.fill);
        return item ? item.hex : "#8FD0B3";
    }

    function getFillRgb() {
        return parseColor(getFillHex()) || [0.56, 0.815, 0.702];
    }

    function updateStageTheme() {
        const fillRgb = getFillRgb();
        
        if (typeof updateCalloutTheme === "function") {
            updateCalloutTheme();
        }

        // Update panel theme class based on darkness
        const panelEl = document.getElementById("ribeePanel");
        if (panelEl) {
            const isDark = lumOf(fillRgb) < 0.04;
            panelEl.classList.toggle("gq-theme-dark", isDark);
            panelEl.classList.toggle("gq-theme-light", !isDark);
        }
    }

    function updateMascotTransform() {
        const layer = document.getElementById("ribeeLayer");
        const stage = document.getElementById("ribeeStage");
        if (!layer || !stage) return;

        const W = stage.clientWidth;
        const H = stage.clientHeight;
        if (!W || !H) return;

        if (!panelOpen) {
            layer.style.transform = "none";
            if (fig) fig.moved(520);
            if (typeof updateCalloutPosition === "function") {
                updateCalloutPosition();
            }
            return;
        }

        let fx = W / 2;
        let fy = H / 2;
        let fw = W;
        let fh = H;
        const inset = W < 640 ? 8 : 12;

        if (W >= 680) {
            // Desktop: figure sits on the left side of the panel (panel is 330px)
            fw = W - (340 + 2 * inset);
            fx = fw / 2;
            const k = clampN(Math.min(fw / W, fh / H), 0.4, 1);
            layer.style.transform = `translate(${Math.round(fx - W * k / 2)}px, ${Math.round(fy - H * k / 2)}px) scale(${k.toFixed(4)})`;
        } else {
            // Vertical / Stacked: figure sits gracefully in the top portion above the card
            const panelEl = document.getElementById("ribeePanel");
            const panelH = panelEl ? panelEl.offsetHeight : 430;
            const availH = Math.max(160, H - panelH - 24);
            fy = availH / 2 + 10;
            fx = W / 2;
            
            // Ribee's natural height
            const S = Math.max(1, Math.min(W / BOX_W, H / BOX_H));
            const natH = BOX_H * S;
            const natCenter = H / 2;
            
            const targetH = Math.min(availH * 0.88, 220);
            const k = clampN(targetH / natH, 0.42, 0.95);
            
            const transY = Math.round(fy - natCenter * k);
            const transX = Math.round(fx - (W / 2) * k);
            layer.style.transform = `translate(${transX}px, ${transY}px) scale(${k.toFixed(4)})`;
        }
        if (fig) fig.moved(520);
        if (typeof updateCalloutPosition === "function") {
            updateCalloutPosition();
        }
    }

    function syncFig() {
        if (!fig) return;
        const fillRgb = getFillRgb();
        fig.set({
            fill: fillRgb,
            eyeColor: null,
            shape: state.shape,
            eyes: state.eyes,
            material: state.material,
            scale: state.size / 100,
            follow: state.follow,
            bounce: state.bounce,
            range: state.range,
            glances: state.glances,
            blink: state.blink,
            sleep: state.sleep
        });
        updateStageTheme();
    }

    // Build the Panel UI
    function renderPanelHtml() {
        const panelEl = document.getElementById("ribeePanel");
        if (!panelEl) return;

        panelEl.innerHTML = `
            <!-- Drag Handle / Grip -->
            <div class="gq-handle" id="ribeeDragHandle" aria-hidden="true"></div>

            <!-- View: Main -->
            <div class="gq-view-container ${currentView === 'main' ? 'is-active' : ''}" id="ribeeMainView">
                <!-- Header -->
                <div class="gq-header">
                    <span class="gq-title">Ribee</span>
                    <div class="gq-header-tools">
                        <button type="button" class="gq-btn-tool" id="ribeeResetBtn" aria-label="Reset">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                <path d="${ICONS.reset}"></path>
                            </svg>
                            <span class="gq-tip">Reset</span>
                        </button>
                        <button type="button" class="gq-btn-tool" id="ribeeCloseBtn" aria-label="Close">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                <path d="${ICONS.close}"></path>
                            </svg>
                            <span class="gq-tip">Close</span>
                        </button>
                    </div>
                </div>

                <!-- Swatches Row -->
                <div class="gq-swatches" role="radiogroup" aria-label="Fill color">
                    ${FILLS.map(f => `
                        <button type="button" role="radio" aria-checked="${state.fill === f.key}" class="gq-swatch ${state.fill === f.key ? 'is-selected' : ''}" data-fill="${f.key}" aria-label="${f.name}">
                            <span class="gq-ring"></span>
                            <span class="gq-dot" style="background: ${f.hex};"></span>
                        </button>
                    `).join("")}
                    <button type="button" role="radio" aria-checked="${state.fill === 'custom'}" class="gq-swatch gq-swatch-custom ${state.fill === 'custom' ? 'is-selected' : ''}" id="ribeeCustomColorBtn" aria-label="Custom color">
                        <span class="gq-ring"></span>
                        <span class="gq-dot gq-dot-conic" style="${state.fill === 'custom' ? `background: ${state.custom};` : ''}"></span>
                        <input type="color" id="ribeeColorInput" value="${state.custom}" style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;" aria-label="Pick color">
                    </button>
                </div>

                <!-- Shape Row -->
                <div class="gq-row">
                    <span class="gq-row-label">Shape</span>
                    <div class="gq-segments" role="radiogroup" id="ribeeShapeGroup">
                        <div class="gq-mark" id="ribeeShapeMark"></div>
                        ${SHAPES.map(s => `
                            <button type="button" role="radio" aria-checked="${state.shape === s}" class="gq-seg ${state.shape === s ? 'is-active' : ''}" data-shape="${s}" aria-label="${s}">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="${SHAPE_ICONS[s]}"></path>
                                </svg>
                            </button>
                        `).join("")}
                    </div>
                </div>

                <!-- Eyes Row -->
                <div class="gq-row">
                    <span class="gq-row-label">Eyes</span>
                    <div class="gq-segments" role="radiogroup" id="ribeeEyesGroup">
                        <div class="gq-mark" id="ribeeEyesMark"></div>
                        ${["capsule", "slant", "dot", "square"].map(e => `
                            <button type="button" role="radio" aria-checked="${state.eyes === e}" class="gq-seg ${state.eyes === e ? 'is-active' : ''}" data-eyes="${e}" aria-label="${e}">
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="${EYE_ICONS[e]}"></path>
                                </svg>
                            </button>
                        `).join("")}
                    </div>
                </div>

                <!-- Material Row -->
                <div class="gq-row">
                    <span class="gq-row-label">Material</span>
                    <div class="gq-segments" role="radiogroup" id="ribeeMaterialGroup">
                        <div class="gq-mark" id="ribeeMaterialMark"></div>
                        ${MATERIALS.map(m => `
                            <button type="button" role="radio" aria-checked="${state.material === m}" class="gq-seg ${state.material === m ? 'is-active' : ''}" data-material="${m}">
                                ${m.charAt(0).toUpperCase() + m.slice(1)}
                            </button>
                        `).join("")}
                    </div>
                </div>

                <!-- Size Slider -->
                <div class="gq-slider" id="ribeeSliderSize" role="slider" aria-label="Size" aria-valuemin="40" aria-valuemax="100" aria-valuenow="${state.size}">
                    <div class="gq-fill" style="transform: translateX(${((state.size - 40) / 60 - 1) * 100}%);"></div>
                    <div class="gq-slider-body">
                        <span class="gq-slider-label">Size</span>
                        <span class="gq-slider-value" id="ribeeSizeVal">${state.size}%</span>
                    </div>
                </div>

                <!-- Follow Slider -->
                <div class="gq-slider" id="ribeeSliderFollow" role="slider" aria-label="Follow" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${state.follow}">
                    <div class="gq-fill" style="transform: translateX(${(state.follow / 100 - 1) * 100}%);"></div>
                    <div class="gq-slider-body">
                        <span class="gq-slider-label">Follow</span>
                        <span class="gq-slider-value" id="ribeeFollowVal">${state.follow}</span>
                    </div>
                </div>

                <!-- Wobble Slider -->
                <div class="gq-slider" id="ribeeSliderBounce" role="slider" aria-label="Wobble" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${state.bounce}">
                    <div class="gq-fill" style="transform: translateX(${(state.bounce / 100 - 1) * 100}%);"></div>
                    <div class="gq-slider-body">
                        <span class="gq-slider-label">Wobble</span>
                        <span class="gq-slider-value" id="ribeeBounceVal">${state.bounce}</span>
                    </div>
                </div>

                <!-- Advanced Button Row -->
                <button type="button" class="gq-wide-btn" id="ribeeGotoAdvancedBtn">
                    <span>Advanced</span>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="${ICONS.next}"></path>
                    </svg>
                </button>
            </div>

            <!-- View: Advanced -->
            <div class="gq-view-container ${currentView === 'advanced' ? 'is-active' : ''}" id="ribeeAdvancedView">
                <!-- Header -->
                <div class="gq-header">
                    <button type="button" class="gq-btn-back" id="ribeeBackToMainBtn">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="${ICONS.back}"></path>
                        </svg>
                        <span>Advanced</span>
                    </button>
                    <div class="gq-header-tools">
                        <button type="button" class="gq-btn-tool" id="ribeeAdvResetBtn" aria-label="Reset">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                <path d="${ICONS.reset}"></path>
                            </svg>
                            <span class="gq-tip">Reset</span>
                        </button>
                        <button type="button" class="gq-btn-tool" id="ribeeAdvCloseBtn" aria-label="Close">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                <path d="${ICONS.close}"></path>
                            </svg>
                            <span class="gq-tip">Close</span>
                        </button>
                    </div>
                </div>

                <!-- Range Slider -->
                <div class="gq-slider" id="ribeeSliderRange" role="slider" aria-label="Range" aria-valuemin="10" aria-valuemax="80" aria-valuenow="${state.range}">
                    <div class="gq-fill" style="transform: translateX(${((state.range - 10) / 70 - 1) * 100}%);"></div>
                    <div class="gq-slider-body">
                        <span class="gq-slider-label">Range</span>
                        <span class="gq-slider-value" id="ribeeRangeVal">${state.range}°</span>
                    </div>
                </div>

                <!-- Glances Row -->
                <div class="gq-row">
                    <span class="gq-row-label">Glances</span>
                    <div class="gq-segments" role="radiogroup" id="ribeeGlancesGroup">
                        <div class="gq-mark" id="ribeeGlancesMark"></div>
                        <button type="button" role="radio" aria-checked="${state.glances}" class="gq-seg ${state.glances ? 'is-active' : ''}" data-val="on">On</button>
                        <button type="button" role="radio" aria-checked="${!state.glances}" class="gq-seg ${!state.glances ? 'is-active' : ''}" data-val="off">Off</button>
                    </div>
                </div>

                <!-- Blink Row -->
                <div class="gq-row">
                    <span class="gq-row-label">Blink</span>
                    <div class="gq-segments" role="radiogroup" id="ribeeBlinkGroup">
                        <div class="gq-mark" id="ribeeBlinkMark"></div>
                        <button type="button" role="radio" aria-checked="${state.blink}" class="gq-seg ${state.blink ? 'is-active' : ''}" data-val="on">On</button>
                        <button type="button" role="radio" aria-checked="${!state.blink}" class="gq-seg ${!state.blink ? 'is-active' : ''}" data-val="off">Off</button>
                    </div>
                </div>

                <!-- Sleep Row -->
                <div class="gq-row">
                    <span class="gq-row-label">Sleep</span>
                    <div class="gq-segments" role="radiogroup" id="ribeeSleepGroup">
                        <div class="gq-mark" id="ribeeSleepMark"></div>
                        <button type="button" role="radio" aria-checked="${state.sleep === 0}" class="gq-seg ${state.sleep === 0 ? 'is-active' : ''}" data-val="0">Off</button>
                        <button type="button" role="radio" aria-checked="${state.sleep === 10}" class="gq-seg ${state.sleep === 10 ? 'is-active' : ''}" data-val="10">10 s</button>
                        <button type="button" role="radio" aria-checked="${state.sleep === 30}" class="gq-seg ${state.sleep === 30 ? 'is-active' : ''}" data-val="30">30 s</button>
                        <button type="button" role="radio" aria-checked="${state.sleep === 60}" class="gq-seg ${state.sleep === 60 ? 'is-active' : ''}" data-val="60">60 s</button>
                    </div>
                </div>
            </div>
        `;

        updateSegmentMarks();
        attachPanelEvents();
    }

    function updateSegmentMarks() {
        const groups = [
            { id: "ribeeShapeGroup", markId: "ribeeShapeMark" },
            { id: "ribeeEyesGroup", markId: "ribeeEyesMark" },
            { id: "ribeeMaterialGroup", markId: "ribeeMaterialMark" },
            { id: "ribeeGlancesGroup", markId: "ribeeGlancesMark" },
            { id: "ribeeBlinkGroup", markId: "ribeeBlinkMark" },
            { id: "ribeeSleepGroup", markId: "ribeeSleepMark" }
        ];

        groups.forEach(g => {
            const groupEl = document.getElementById(g.id);
            const markEl = document.getElementById(g.markId);
            if (!groupEl || !markEl) return;
            const activeBtn = groupEl.querySelector(".gq-seg.is-active");
            if (!activeBtn) return;
            const groupRect = groupEl.getBoundingClientRect();
            const btnRect = activeBtn.getBoundingClientRect();
            if (groupRect.width === 0 || btnRect.width === 0) return;
            const left = btnRect.left - groupRect.left;
            markEl.style.width = `${btnRect.width}px`;
            markEl.style.transform = `translateX(${left}px)`;
        });
    }

    function setupSlider(sliderId, min, max, initialVal, formatFn, onUpdate) {
        const slider = document.getElementById(sliderId);
        if (!slider) return;
        const fill = slider.querySelector(".gq-fill");
        const valEl = slider.querySelector(".gq-slider-value");

        let dragging = false;

        function updateFromPointer(clientX) {
            const rect = slider.getBoundingClientRect();
            const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
            const val = Math.round(min + ratio * (max - min));
            if (fill) fill.style.transform = `translateX(${((ratio - 1) * 100).toFixed(2)}%)`;
            if (valEl) valEl.textContent = formatFn(val);
            slider.setAttribute("aria-valuenow", val);
            onUpdate(val);
        }

        slider.addEventListener("pointerdown", e => {
            dragging = true;
            slider.setPointerCapture(e.pointerId);
            slider.classList.add("is-dragging");
            updateFromPointer(e.clientX);
        });

        slider.addEventListener("pointermove", e => {
            if (!dragging) return;
            updateFromPointer(e.clientX);
        });

        const stopDrag = e => {
            if (dragging) {
                dragging = false;
                slider.classList.remove("is-dragging");
                try { slider.releasePointerCapture(e.pointerId); } catch (_) {}
            }
        };

        slider.addEventListener("pointerup", stopDrag);
        slider.addEventListener("pointercancel", stopDrag);
    }

    function attachPanelEvents() {
        // Swatches
        document.querySelectorAll(".gq-swatch:not(.gq-swatch-custom)").forEach(btn => {
            btn.addEventListener("click", () => {
                const fillKey = btn.dataset.fill;
                state.fill = fillKey;
                document.querySelectorAll(".gq-swatch").forEach(s => s.classList.remove("is-selected"));
                btn.classList.add("is-selected");
                syncFig();
            });
        });

        // Color input
        const colorInput = document.getElementById("ribeeColorInput");
        const customBtn = document.getElementById("ribeeCustomColorBtn");
        if (colorInput && customBtn) {
            colorInput.addEventListener("input", e => {
                state.fill = "custom";
                state.custom = e.target.value;
                document.querySelectorAll(".gq-swatch").forEach(s => s.classList.remove("is-selected"));
                customBtn.classList.add("is-selected");
                const dot = customBtn.querySelector(".gq-dot");
                if (dot) dot.style.background = state.custom;
                syncFig();
            });
        }

        // Shape Group
        const shapeGroup = document.getElementById("ribeeShapeGroup");
        if (shapeGroup) {
            shapeGroup.querySelectorAll(".gq-seg").forEach(btn => {
                btn.addEventListener("click", () => {
                    shapeGroup.querySelectorAll(".gq-seg").forEach(b => b.classList.remove("is-active"));
                    btn.classList.add("is-active");
                    state.shape = btn.dataset.shape;
                    updateSegmentMarks();
                    syncFig();
                });
            });
        }

        // Eyes Group
        const eyesGroup = document.getElementById("ribeeEyesGroup");
        if (eyesGroup) {
            eyesGroup.querySelectorAll(".gq-seg").forEach(btn => {
                btn.addEventListener("click", () => {
                    eyesGroup.querySelectorAll(".gq-seg").forEach(b => b.classList.remove("is-active"));
                    btn.classList.add("is-active");
                    state.eyes = btn.dataset.eyes;
                    updateSegmentMarks();
                    syncFig();
                });
            });
        }

        // Material Group
        const matGroup = document.getElementById("ribeeMaterialGroup");
        if (matGroup) {
            matGroup.querySelectorAll(".gq-seg").forEach(btn => {
                btn.addEventListener("click", () => {
                    matGroup.querySelectorAll(".gq-seg").forEach(b => b.classList.remove("is-active"));
                    btn.classList.add("is-active");
                    state.material = btn.dataset.material;
                    updateSegmentMarks();
                    syncFig();
                });
            });
        }

        // Sliders
        setupSlider("ribeeSliderSize", 40, 100, state.size, v => `${v}%`, v => {
            state.size = v;
            syncFig();
        });

        setupSlider("ribeeSliderFollow", 0, 100, state.follow, v => `${v}`, v => {
            state.follow = v;
            syncFig();
        });

        setupSlider("ribeeSliderBounce", 0, 100, state.bounce, v => `${v}`, v => {
            state.bounce = v;
            syncFig();
        });

        setupSlider("ribeeSliderRange", 10, 80, state.range, v => `${v}°`, v => {
            state.range = v;
            syncFig();
        });

        // Glances
        const glancesGroup = document.getElementById("ribeeGlancesGroup");
        if (glancesGroup) {
            glancesGroup.querySelectorAll(".gq-seg").forEach(btn => {
                btn.addEventListener("click", () => {
                    glancesGroup.querySelectorAll(".gq-seg").forEach(b => b.classList.remove("is-active"));
                    btn.classList.add("is-active");
                    state.glances = btn.dataset.val === "on";
                    updateSegmentMarks();
                    syncFig();
                });
            });
        }

        // Blink
        const blinkGroup = document.getElementById("ribeeBlinkGroup");
        if (blinkGroup) {
            blinkGroup.querySelectorAll(".gq-seg").forEach(btn => {
                btn.addEventListener("click", () => {
                    blinkGroup.querySelectorAll(".gq-seg").forEach(b => b.classList.remove("is-active"));
                    btn.classList.add("is-active");
                    state.blink = btn.dataset.val === "on";
                    updateSegmentMarks();
                    syncFig();
                });
            });
        }

        // Sleep
        const sleepGroup = document.getElementById("ribeeSleepGroup");
        if (sleepGroup) {
            sleepGroup.querySelectorAll(".gq-seg").forEach(btn => {
                btn.addEventListener("click", () => {
                    sleepGroup.querySelectorAll(".gq-seg").forEach(b => b.classList.remove("is-active"));
                    btn.classList.add("is-active");
                    state.sleep = Number(btn.dataset.val);
                    updateSegmentMarks();
                    syncFig();
                });
            });
        }

        // Navigation between Main & Advanced
        const gotoAdv = document.getElementById("ribeeGotoAdvancedBtn");
        const backToMain = document.getElementById("ribeeBackToMainBtn");
        if (gotoAdv) {
            gotoAdv.addEventListener("click", () => {
                currentView = "advanced";
                document.getElementById("ribeeMainView")?.classList.remove("is-active");
                document.getElementById("ribeeAdvancedView")?.classList.add("is-active");
                setTimeout(updateSegmentMarks, 20);
            });
        }
        if (backToMain) {
            backToMain.addEventListener("click", () => {
                currentView = "main";
                document.getElementById("ribeeAdvancedView")?.classList.remove("is-active");
                document.getElementById("ribeeMainView")?.classList.add("is-active");
                setTimeout(updateSegmentMarks, 20);
            });
        }

        // Reset
        const doReset = () => {
            state = { ...DEFAULTS };
            renderPanelHtml();
            syncFig();
        };
        document.getElementById("ribeeResetBtn")?.addEventListener("click", doReset);
        document.getElementById("ribeeAdvResetBtn")?.addEventListener("click", doReset);

        // Close
        const doClose = () => {
            setPanelOpen(false);
        };
        document.getElementById("ribeeCloseBtn")?.addEventListener("click", doClose);
        document.getElementById("ribeeAdvCloseBtn")?.addEventListener("click", doClose);
    }

    function setPanelOpen(open) {
        panelOpen = open;
        const panelEl = document.getElementById("ribeePanel");
        const openBtn = document.getElementById("ribeeOpenBtn");
        if (panelEl) {
            panelEl.classList.toggle("is-closed", !open);
            panelEl.setAttribute("aria-hidden", !open);
        }
        if (openBtn) {
            openBtn.classList.toggle("is-visible", !open);
        }
        updateMascotTransform();
    }

    // Draggable card functionality
    function setupDrag(panelEl, handleEl) {
        if (!panelEl || !handleEl) return;
        let dragging = false;
        let startX = 0, startY = 0;
        let origX = 0, origY = 0;

        handleEl.addEventListener("pointerdown", e => {
            if (e.target.closest("button, input, [role=slider]")) return;
            const stage = document.getElementById("ribeeStage");
            if (!stage || stage.clientWidth < 640) return; // Drag on desktop only

            dragging = true;
            handleEl.setPointerCapture(e.pointerId);
            panelEl.classList.add("is-dragging");
            startX = e.clientX;
            startY = e.clientY;
            
            // Get current matrix or translate
            const rect = panelEl.getBoundingClientRect();
            const stageRect = stage.getBoundingClientRect();
            origX = rect.left - stageRect.left;
            origY = rect.top - stageRect.top;
        });

        handleEl.addEventListener("pointermove", e => {
            if (!dragging) return;
            const stage = document.getElementById("ribeeStage");
            if (!stage) return;
            const stageRect = stage.getBoundingClientRect();
            const panelRect = panelEl.getBoundingClientRect();

            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            let newX = origX + dx;
            let newY = origY + dy;

            const maxX = stageRect.width - panelRect.width - 12;
            const maxY = stageRect.height - panelRect.height - 12;

            newX = clamp(newX, 12, Math.max(12, maxX));
            newY = clamp(newY, 12, Math.max(12, maxY));

            panelEl.style.left = `${newX}px`;
            panelEl.style.right = "auto";
            panelEl.style.top = `${newY}px`;
            panelEl.style.transform = "none";
        });

        const stopDrag = e => {
            if (dragging) {
                dragging = false;
                panelEl.classList.remove("is-dragging");
                try { handleEl.releasePointerCapture(e.pointerId); } catch (_) {}
            }
        };

        handleEl.addEventListener("pointerup", stopDrag);
        handleEl.addEventListener("pointercancel", stopDrag);
    }

    // ------------------------------------------------------------------ Ribee Mascot Speech Callout
    const MSG_MUSIC = "Want to listen what Robin is vibing to? Double tap me";
    const MSG_POKE = "Give me a poke.";
    const MSG_RETURNING = "Welcome back! Ribee missed you.";

    const SLEEPY_MESSAGES = [
        "*Yawwn*... getting sleepy... 🥱",
        "Ribee is getting so sleepy... 🥱",
        "*Yaaawn*... eyes are getting heavy... 🥱",
        "Feeling sleepy... time for a nap... 🥱"
    ];

    // Dynamic sleeping messages based on viewer's local time zone / region
    function getSleepingMessages() {
        const hour = getViewerHour();
        let sleepGreeting;
        if (hour >= 5 && hour < 12) {
            sleepGreeting = "Taking a morning nap... Ribee is sleeping...";
        } else if (hour >= 12 && hour < 18) {
            sleepGreeting = "Taking an afternoon nap... Ribee is sleeping...";
        } else if (hour >= 18 && hour < 22) {
            sleepGreeting = "Resting for a bit... Ribee is sleeping...";
        } else {
            sleepGreeting = "Good night... Ribee is sleeping...";
        }

        return [
            "Zzz... Ribee is fast asleep...",
            "Zzz... 😴",
            sleepGreeting,
            "Shh... Ribee is dreaming... 🌙",
            "Zzz... sleeping peacefully...",
            "Snrrk... zzz..."
        ];
    }

    // Helper to calculate current hour in viewer's local region / time zone
    function getViewerHour() {
        return new Date().getHours();
    }

    function getWakeMessage() {
        const hour = getViewerHour();
        let readyGreeting;
        if (hour >= 5 && hour < 12) {
            readyGreeting = "Good morning! Ribee is ready! ☀️";
        } else if (hour >= 12 && hour < 18) {
            readyGreeting = "Good afternoon! Ribee is ready! 🌤️";
        } else if (hour >= 18 && hour < 22) {
            readyGreeting = "Good evening! Ribee is ready! 🌙";
        } else {
            readyGreeting = "Good night! Ribee is awake too! 🌟";
        }

        const options = [
            "*Yawn*... Ribee is awake! 👀✨",
            "Huh? Ribee is awake! 💚",
            readyGreeting,
            "*Blinks*... Ribee is up! 🌟"
        ];
        return options[Math.floor(Math.random() * options.length)];
    }

    function getTimeGreeting() {
        const hour = getViewerHour();
        if (hour >= 5 && hour < 12) {
            return "Good morning, it’s Ribee!";
        } else if (hour >= 12 && hour < 18) {
            return "Good afternoon, it’s Ribee!";
        } else if (hour >= 18 && hour < 22) {
            return "Good evening, it’s Ribee!";
        } else {
            return "Good night, it’s Ribee!";
        }
    }

    const POKE_REACTIONS = [
        "Hehe, that tickles! 😊",
        "Boing! Ribee is happy.",
        "You poked me! 💚",
        "Ribee loves pokes! 🤗"
    ];

    let calloutPlaylist = [];
    let calloutIndex = 0;
    let calloutTimer = null;
    let calloutTempTimer = null;
    let calloutHovered = false;
    let calloutInView = true;
    let lastPokeReaction = "";

    let currentSleepState = "awake";
    let sleepRotationTimer = null;
    let sleepMsgIndex = 0;

    function setCalloutText(text, isTemporary = false) {
        const textEl = document.getElementById("ribeeCalloutText");
        const callout = document.getElementById("ribeeCallout");
        if (!textEl || !callout) return;

        textEl.classList.add("is-changing");
        setTimeout(() => {
            textEl.textContent = text;
            textEl.classList.remove("is-changing");

            if (currentSleepState === "asleep") {
                callout.setAttribute("title", "Shh... Ribee is asleep. Click to wake him up!");
            } else if (currentSleepState === "falling") {
                callout.setAttribute("title", "Ribee is getting sleepy...");
            } else if (text === MSG_MUSIC) {
                callout.setAttribute("title", "Double tap to listen to Robin's vibe!");
            } else if (text === MSG_POKE) {
                callout.setAttribute("title", "Click to poke Ribee!");
            } else if (isTemporary) {
                callout.removeAttribute("title");
            } else {
                callout.setAttribute("title", "Click for next message");
            }
        }, 180);
    }

    function showTemporaryCallout(msg, duration = 3500) {
        if (calloutTempTimer) clearTimeout(calloutTempTimer);
        pauseCalloutRotation();
        stopSleepRotation();
        setCalloutText(msg, true);

        calloutTempTimer = setTimeout(() => {
            calloutTempTimer = null;
            if (currentSleepState === "asleep") {
                const sleepMsgs = getSleepingMessages();
                setCalloutText(sleepMsgs[sleepMsgIndex % sleepMsgs.length], true);
                startSleepRotation();
            } else if (currentSleepState === "falling") {
                setCalloutText(SLEEPY_MESSAGES[0], true);
            } else {
                if (calloutPlaylist.length > 0) {
                    if (calloutIndex < 0) calloutIndex = 0;
                    const item = calloutPlaylist[calloutIndex];
                    const msg = typeof item === "function" ? item() : item;
                    setCalloutText(msg);
                }
                resumeCalloutRotation();
            }
        }, duration);
    }

    function advanceCalloutMessage() {
        if (currentSleepState === "asleep" || currentSleepState === "falling") return;
        if (calloutTempTimer) {
            clearTimeout(calloutTempTimer);
            calloutTempTimer = null;
        }
        if (calloutPlaylist.length > 0) {
            calloutIndex = (calloutIndex + 1) % calloutPlaylist.length;
            const item = calloutPlaylist[calloutIndex];
            const msg = typeof item === "function" ? item() : item;
            setCalloutText(msg);
        }
        resetCalloutRotationTimer();
    }

    function startCalloutRotation() {
        if (currentSleepState === "asleep" || currentSleepState === "falling") return;
        if (calloutTimer) clearInterval(calloutTimer);
        calloutTimer = setInterval(advanceCalloutMessage, 6000);
    }

    function pauseCalloutRotation() {
        if (calloutTimer) {
            clearInterval(calloutTimer);
            calloutTimer = null;
        }
    }

    function resumeCalloutRotation() {
        if (currentSleepState === "asleep" || currentSleepState === "falling") return;
        if (!calloutTempTimer && !calloutHovered && calloutInView) {
            startCalloutRotation();
        }
    }

    function resetCalloutRotationTimer() {
        pauseCalloutRotation();
        resumeCalloutRotation();
    }

    function startSleepRotation() {
        if (sleepRotationTimer) clearInterval(sleepRotationTimer);
        sleepRotationTimer = setInterval(() => {
            if (currentSleepState !== "asleep") {
                stopSleepRotation();
                return;
            }
            const sleepMsgs = getSleepingMessages();
            sleepMsgIndex = (sleepMsgIndex + 1) % sleepMsgs.length;
            setCalloutText(sleepMsgs[sleepMsgIndex], true);
        }, 5000);
    }

    function stopSleepRotation() {
        if (sleepRotationTimer) {
            clearInterval(sleepRotationTimer);
            sleepRotationTimer = null;
        }
    }

    function onRibeeSleepStateChange(newState, prevState) {
        currentSleepState = newState;
        const callout = document.getElementById("ribeeCallout");
        if (callout && callout.classList.contains("is-player-active")) return;

        if (newState === "falling") {
            // Stage 1: Ribee gets sleepy!
            pauseCalloutRotation();
            stopSleepRotation();
            if (calloutTempTimer) {
                clearTimeout(calloutTempTimer);
                calloutTempTimer = null;
            }

            if (callout) {
                callout.classList.remove("is-sleeping");
                callout.classList.add("is-sleepy");
                callout.setAttribute("title", "Ribee is getting sleepy...");
            }

            const sleepyMsg = SLEEPY_MESSAGES[Math.floor(Math.random() * SLEEPY_MESSAGES.length)];
            setCalloutText(sleepyMsg, true);

        } else if (newState === "asleep") {
            // Stage 2: Ribee is fast asleep!
            pauseCalloutRotation();
            if (calloutTempTimer) {
                clearTimeout(calloutTempTimer);
                calloutTempTimer = null;
            }

            if (callout) {
                callout.classList.remove("is-sleepy");
                callout.classList.add("is-sleeping");
                callout.setAttribute("title", "Shh... Ribee is sleeping! Click to wake him up.");
            }

            sleepMsgIndex = 0;
            const sleepMsgs = getSleepingMessages();
            setCalloutText(sleepMsgs[0], true);
            startSleepRotation();

        } else if (newState === "waking" || (newState === "awake" && (prevState === "asleep" || prevState === "falling"))) {
            // Ribee wakes up!
            stopSleepRotation();

            if (callout) {
                callout.classList.remove("is-sleepy", "is-sleeping");
            }

            if (prevState === "asleep" || prevState === "falling") {
                const wakeMsg = getWakeMessage();
                showTemporaryCallout(wakeMsg, 3500);
            }
        } else if (newState === "awake") {
            if (callout) {
                callout.classList.remove("is-sleepy", "is-sleeping");
            }
        }
    }

    function openMusicPlayer() {
        const callout = document.getElementById("ribeeCallout");
        const widget = document.getElementById("framerMusicWidget");
        if (!callout || !widget) return;
        if (callout.classList.contains("is-player-active")) return;

        callout.classList.add("is-player-active");
        pauseCalloutRotation();
        stopSleepRotation();

        // Auto-play track if not currently playing
        const isPlaying = widget.classList.contains("is-audio-playing");
        if (!isPlaying) {
            const playBtn = document.getElementById("fmwPlayBtn");
            if (playBtn) playBtn.click();
        }

        // Wake Ribee if asleep
        if (currentSleepState === "asleep" || currentSleepState === "falling") {
            if (fig) {
                fig.onActivity(nowMs());
                fig.tapped(nowMs());
            }
        }

        updateCalloutPosition();
    }

    function closeMusicPlayer() {
        const callout = document.getElementById("ribeeCallout");
        if (!callout) return;
        if (!callout.classList.contains("is-player-active")) return;

        if (typeof window.pauseMusicPlayer === "function") {
            window.pauseMusicPlayer();
        }

        callout.classList.remove("is-player-active");
        resumeCalloutRotation();
        updateCalloutPosition();
    }

    window.openMusicPlayer = openMusicPlayer;
    window.closeMusicPlayer = closeMusicPlayer;

    function setRibeeDancing(on) {
        if (fig && typeof fig.setDancing === "function") fig.setDancing(on);
        const layer = document.getElementById("ribeeLayer");
        if (layer) layer.classList.toggle("is-dancing", !!on);
    }
    window.setRibeeDancing = setRibeeDancing;

    let lastFigurePokeTime = 0;
    function onRibeeFigurePoke() {
        if (currentSleepState === "asleep" || currentSleepState === "falling") return;
        const now = Date.now();
        const pokeGap = now - lastFigurePokeTime;
        lastFigurePokeTime = now;

        // Double tap on the mascot figure opens music player
        if (pokeGap < 450 && pokeGap > 40) {
            openMusicPlayer();
            lastFigurePokeTime = 0;
            return;
        }

        let reaction;
        do {
            reaction = POKE_REACTIONS[Math.floor(Math.random() * POKE_REACTIONS.length)];
        } while (reaction === lastPokeReaction && POKE_REACTIONS.length > 1);
        lastPokeReaction = reaction;
        showTemporaryCallout(reaction, 3500);
    }

    function updateCalloutTheme() {
        const callout = document.getElementById("ribeeCallout");
        if (!callout) return;
        const hex = getFillHex();
        callout.style.setProperty("--ribee-accent", hex);
    }

    function updateCalloutPosition(fw, fh, S, canvasTop) {
        const callout = document.getElementById("ribeeCallout");
        const stage = document.getElementById("ribeeStage");
        if (!callout || !stage) return;

        if (fw === undefined || fh === undefined || S === undefined || canvasTop === undefined) {
            fw = stage.clientWidth;
            fh = stage.clientHeight;
            if (!fw || !fh) return;
            S = Math.max(1, Math.min(fw / BOX_W, fh / BOX_H));
            canvasTop = (fh - BOX_H * S) / 2;
        }

        const scale = (state.size || 100) / 100;
        const headTop = Math.round(canvasTop + S * (BOX_C - 0.42 * scale));
        const isPlayer = callout.classList.contains("is-player-active");
        const calloutH = isPlayer ? 64 : (callout.offsetHeight || 38);
        const targetTop = Math.max(isPlayer ? -24 : 8, headTop - calloutH - (isPlayer ? 30 : 28));
        callout.style.top = `${targetTop}px`;
    }

    function initRibeeCallout() {
        const callout = document.getElementById("ribeeCallout");
        const stage = document.getElementById("ribeeStage");
        if (!callout || !stage) return;

        const STORAGE_KEY = "ribee_visited";
        let isReturning = false;
        try {
            isReturning = Boolean(localStorage.getItem(STORAGE_KEY));
            localStorage.setItem(STORAGE_KEY, "true");
        } catch (_) {}

        const timeHello = getTimeGreeting();
        const greeting = timeHello;

        // Keep time-based greeting in the playlist loop so it rotates continuously
        calloutPlaylist = isReturning
            ? [getTimeGreeting, MSG_MUSIC, MSG_POKE, MSG_RETURNING]
            : [getTimeGreeting, MSG_MUSIC, MSG_POKE];
        calloutIndex = 0;

        const textEl = document.getElementById("ribeeCalloutText");
        if (textEl) {
            textEl.textContent = greeting;
            callout.setAttribute("title", "Click for next message");
        }
        updateCalloutTheme();
        updateCalloutPosition();

        // Wire Music Player Close button
        const closeBtn = document.getElementById("fmwCloseBtn");
        if (closeBtn) {
            closeBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                closeMusicPlayer();
            });
        }

        // Click / Double tap interaction
        let lastCalloutTapTime = 0;
        let singleTapTimer = null;

        callout.addEventListener("click", (e) => {
            if (e.target.closest("#fmwCloseBtn")) return;
            // When music player is active, clicks inside the player control it directly
            if (callout.classList.contains("is-player-active")) {
                return;
            }

            if (currentSleepState === "asleep" || currentSleepState === "falling") {
                if (typeof window.playRecentClickSound === "function") window.playRecentClickSound();
                if (fig) {
                    fig.onActivity(nowMs());
                    fig.tapped(nowMs());
                }
                showTemporaryCallout("*Yawn*... You woke Ribee up! 👀✨", 3500);
                return;
            }

            const now = Date.now();
            const tapGap = now - lastCalloutTapTime;
            lastCalloutTapTime = now;

            // Double tap detected on callout bubble!
            if (tapGap < 450 && tapGap > 40) {
                if (singleTapTimer) {
                    clearTimeout(singleTapTimer);
                    singleTapTimer = null;
                }
                openMusicPlayer();
                lastCalloutTapTime = 0;
                return;
            }

            const current = textEl ? textEl.textContent.trim() : "";
            if (current === MSG_MUSIC) {
                singleTapTimer = setTimeout(() => {
                    singleTapTimer = null;
                    showTemporaryCallout("Double tap me to play! 🎧", 2500);
                }, 380);
            } else if (current === MSG_POKE) {
                if (fig) fig.tapped(nowMs());
                onRibeeFigurePoke();
            } else {
                advanceCalloutMessage();
            }
        });

        // Desktop native double-click
        callout.addEventListener("dblclick", (e) => {
            if (e.target.closest("#fmwCloseBtn")) return;
            if (callout.classList.contains("is-player-active")) {
                if (!e.target.closest("#fmwCoverWrap") && !e.target.closest(".fmw-progress-track") && !e.target.closest("#fmwTrackLink")) {
                    closeMusicPlayer();
                }
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            openMusicPlayer();
        });

        // Mobile touch double-tap on callout
        let lastCalloutTouch = 0;
        callout.addEventListener("touchend", (e) => {
            if (e.target.closest("#fmwCloseBtn")) return;
            if (callout.classList.contains("is-player-active")) return;
            const now = Date.now();
            if (now - lastCalloutTouch < 450 && now - lastCalloutTouch > 50) {
                e.preventDefault();
                openMusicPlayer();
                lastCalloutTouch = 0;
                return;
            }
            lastCalloutTouch = now;
        }, { passive: false });

        // Double click & touch on mascot stage
        stage.addEventListener("dblclick", (e) => {
            if (e.target.closest("#ribeePanel") || e.target.closest("#ribeeOpenBtn")) return;
            if (callout.classList.contains("is-player-active")) return;
            openMusicPlayer();
        });

        let lastStageTouch = 0;
        stage.addEventListener("touchend", (e) => {
            if (e.target.closest("#ribeePanel") || e.target.closest("#ribeeOpenBtn") || e.target.closest("#ribeeCallout")) return;
            if (callout.classList.contains("is-player-active")) return;
            const now = Date.now();
            if (now - lastStageTouch < 450 && now - lastStageTouch > 50) {
                openMusicPlayer();
                lastStageTouch = 0;
                return;
            }
            lastStageTouch = now;
        });

        // Hover pause
        callout.addEventListener("mouseenter", () => {
            calloutHovered = true;
            pauseCalloutRotation();
            stopSleepRotation();
        });
        callout.addEventListener("mouseleave", () => {
            calloutHovered = false;
            if (currentSleepState === "asleep") {
                startSleepRotation();
            } else {
                resumeCalloutRotation();
            }
        });

        // Visibility observer
        if ("IntersectionObserver" in window) {
            const calloutObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    calloutInView = entry.isIntersecting;
                    if (calloutInView) {
                        callout.classList.add("is-visible");
                        if (currentSleepState === "asleep") {
                            startSleepRotation();
                        } else {
                            resumeCalloutRotation();
                        }
                        updateCalloutPosition();
                    } else {
                        pauseCalloutRotation();
                        stopSleepRotation();
                    }
                });
            }, { threshold: 0.1 });
            calloutObserver.observe(stage);
        } else {
            callout.classList.add("is-visible");
            startCalloutRotation();
        }
    }

    // Initialization
    function initRibee() {
        const stage = document.getElementById("ribeeStage");
        if (!stage) return;

        const layer = document.getElementById("ribeeLayer");
        const canvas = document.getElementById("ribeeCanvas");
        const stillEl = document.getElementById("ribeeStill");
        const openBtn = document.getElementById("ribeeOpenBtn");

        if (!layer || !canvas) return;

        // Render initial SVG Still fallback
        const fillRgb = getFillRgb();
        if (stillEl) {
            stillEl.innerHTML = renderStillSvg({
                uid,
                fillRgb,
                eyeColor: null,
                shape: state.shape,
                eyes: state.eyes,
                material: state.material,
                scale: 1,
                hidden: false
            });
        }

        // Initialize WebGL figure
        fig = createFig(layer, canvas, {
            fill: fillRgb,
            eyeColor: null,
            shape: state.shape,
            eyes: state.eyes,
            material: state.material,
            scale: state.size / 100,
            follow: state.follow,
            bounce: state.bounce,
            range: state.range,
            glances: state.glances,
            blink: state.blink,
            sleep: state.sleep,
            tap: true,
            scroll: true,
            shadow: true
        }, true, shown => {
            if (stillEl) stillEl.style.opacity = shown ? "0" : "1";
            canvas.style.opacity = shown ? "1" : "0";
        });

        // Initialize Panel
        renderPanelHtml();
        updateStageTheme();
        initRibeeCallout();

        const panelEl = document.getElementById("ribeePanel");
        const handleEl = document.getElementById("ribeeDragHandle");
        setupDrag(panelEl, handleEl);

        // Open button click
        if (openBtn) {
            openBtn.addEventListener("click", () => setPanelOpen(true));
        }

        // Position mascot
        setTimeout(() => {
            updateMascotTransform();
            updateSegmentMarks();
            updateCalloutPosition();
        }, 50);

        window.addEventListener("resize", () => {
            updateMascotTransform();
            updateSegmentMarks();
            updateCalloutPosition();
        });

        // Periodic check on marks layout if fonts or styles load late
        setTimeout(() => {
            updateSegmentMarks();
            updateCalloutPosition();
        }, 300);
        setTimeout(() => {
            updateSegmentMarks();
            updateCalloutPosition();
        }, 1000);

        const widget = document.getElementById("framerMusicWidget");
        if (widget && widget.classList.contains("is-audio-playing")) {
            setRibeeDancing(true);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initRibee);
    } else {
        initRibee();
    }
})();

/* ==========================================================================
   Muscot - Ribee (End)
   ========================================================================== */

/* ==========================================================================
   Booking Modal & Silent Backend Email Notification System
   ========================================================================== */
(function() {
    // --------------------------------------------------------------------------
    // CONFIGURATION - Inherits from window.BOOKING_CONFIG at top of script.js
    // --------------------------------------------------------------------------
    const BOOKING_CONFIG = window.BOOKING_CONFIG || {
        recipientEmail: "robin.hossain@cutebd.biz",
        appsScriptUrl: "",
        web3formsAccessKey: ""
    };

    function initBookingModal() {
        const openBtn = document.getElementById("openBookingModalBtn");
        const modal = document.getElementById("bookingModal");
        const modalCard = modal?.querySelector(".booking-modal-card");
        const closeBtn = document.getElementById("closeBookingModalBtn");
        const cancelBtn = document.getElementById("cancelBookingBtn");
        const form = document.getElementById("bookingForm");
        const confirmationView = document.getElementById("bmConfirmationView");
        const statusBox = document.getElementById("bmStatusBox");
        const submitBtn = document.getElementById("bmSubmitBtn");
        const dateInput = document.getElementById("bmDate");
        const timeSelect = document.getElementById("bmTime");
        const timezoneHint = document.getElementById("bmTimezoneHint");
        const platformCards = document.querySelectorAll(".booking-platform-card");

        if (!modal || !openBtn || !form) return;

        // Auto-detect visitor's timezone
        let userTimezone = "Asia/Dhaka";
        try {
            userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka";
            if (timezoneHint) {
                timezoneHint.textContent = `Timezone: ${userTimezone}`;
            }
        } catch (e) {
            if (timezoneHint) timezoneHint.textContent = "Timezone: Asia/Dhaka";
        }

        // Framer Date Picker (UI/UX matching scheduledate.framer.website)
        const dateTrigger = document.getElementById("bmDateTrigger");
        const dateDisplay = document.getElementById("bmDateDisplay");
        const monthTitle = document.getElementById("fdpMonthTitle");
        const prevMonthBtn = document.getElementById("fdpPrevMonth");
        const nextMonthBtn = document.getElementById("fdpNextMonth");
        const daysGrid = document.getElementById("fdpDaysGrid");
        const presetBtns = modal.querySelectorAll(".fdp-preset-btn");

        const now = new Date();
        const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
        let selectedDateStr = "";
        let isBookingConfirmed = false;
        let isSubmitting = false;

        if (dateInput) {
            dateInput.value = "";
        }

        function toDateString(d) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            return `${y}-${m}-${day}`;
        }

        function formatDisplay(d) {
            return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        }

        function renderCalendar() {
            if (!monthTitle || !daysGrid) return;

            monthTitle.textContent = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

            const isCurrentMonth = (viewDate.getFullYear() === todayDate.getFullYear() && viewDate.getMonth() <= todayDate.getMonth());
            if (prevMonthBtn) prevMonthBtn.disabled = isCurrentMonth;

            daysGrid.innerHTML = "";

            // Monday-first weekday offset: 0=Mon, 1=Tue, ..., 6=Sun
            const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
            const startDayOffset = (firstDay.getDay() + 6) % 7;

            for (let i = 0; i < startDayOffset; i++) {
                const spacer = document.createElement("div");
                spacer.className = "fdp-day-spacer";
                daysGrid.appendChild(spacer);
            }

            const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();

            for (let day = 1; day <= daysInMonth; day++) {
                const cellDate = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
                const cellDateStr = toDateString(cellDate);

                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "fdp-day-cell";
                btn.setAttribute("role", "gridcell");
                btn.setAttribute("aria-label", cellDate.toDateString());

                if (cellDate < todayDate) {
                    btn.classList.add("fdp-disabled");
                    btn.disabled = true;
                }

                if (cellDate.getTime() === todayDate.getTime()) {
                    btn.classList.add("fdp-today");
                }

                if (cellDateStr === selectedDateStr) {
                    btn.classList.add("fdp-selected");
                    btn.innerHTML = `<span class="fdp-day-number">${day}</span><span class="fdp-glow-bar" aria-hidden="true"></span>`;
                } else {
                    btn.innerHTML = `<span class="fdp-day-number">${day}</span>`;
                }

                btn.addEventListener("click", () => {
                    selectDate(cellDateStr, cellDate);
                });

                daysGrid.appendChild(btn);
            }
        }

        function selectDate(dateStr, dateObj) {
            selectedDateStr = dateStr;
            if (dateInput) {
                dateInput.value = dateStr;
            }
            if (dateDisplay) {
                dateDisplay.textContent = formatDisplay(dateObj);
                dateDisplay.classList.add("has-value");
            }
            const fieldDate = document.getElementById("fieldBmDate");
            if (fieldDate) fieldDate.classList.remove("has-error");
            if (dateTrigger) dateTrigger.removeAttribute("aria-invalid");
            hideStatusBox();

            presetBtns.forEach(btn => {
                const preset = btn.getAttribute("data-preset");
                const target = getPresetDate(preset);
                if (target && toDateString(target) === dateStr) {
                    btn.classList.add("active");
                } else {
                    btn.classList.remove("active");
                }
            });

            renderCalendar();
        }

        function getPresetDate(preset) {
            const d = new Date(todayDate);
            if (preset === "today") return d;
            if (preset === "tomorrow") {
                d.setDate(d.getDate() + 1);
                return d;
            }
            if (preset === "in2days") {
                d.setDate(d.getDate() + 2);
                return d;
            }
            if (preset === "nextweek") {
                d.setDate(d.getDate() + 7);
                return d;
            }
            return null;
        }

        function resetDatePicker() {
            selectedDateStr = "";
            if (dateInput) dateInput.value = "";
            if (dateDisplay) {
                dateDisplay.textContent = "Select date below";
                dateDisplay.classList.remove("has-value");
            }
            viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
            presetBtns.forEach(btn => btn.classList.remove("active"));
            renderCalendar();
        }

        if (prevMonthBtn) {
            prevMonthBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                viewDate.setMonth(viewDate.getMonth() - 1);
                renderCalendar();
            });
        }

        if (nextMonthBtn) {
            nextMonthBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                viewDate.setMonth(viewDate.getMonth() + 1);
                renderCalendar();
            });
        }

        presetBtns.forEach(btn => {
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const preset = btn.getAttribute("data-preset");
                const target = getPresetDate(preset);
                if (target) {
                    viewDate = new Date(target.getFullYear(), target.getMonth(), 1);
                    selectDate(toDateString(target), target);
                }
            });
        });

        // Platform radio selector styling
        platformCards.forEach(card => {
            const radio = card.querySelector('input[type="radio"]');
            if (!radio) return;
            card.addEventListener("click", () => {
                platformCards.forEach(c => c.classList.remove("active"));
                card.classList.add("active");
                radio.checked = true;
            });
            radio.addEventListener("change", () => {
                platformCards.forEach(c => c.classList.remove("active"));
                if (radio.checked) card.classList.add("active");
            });
        });

        // Lock scroll without causing layout shift / scrollbar jerk
        function lockScroll() {
            const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
            if (scrollBarWidth > 0) {
                document.body.style.paddingRight = `${scrollBarWidth}px`;
            }
            document.body.style.overflow = "hidden";
        }

        function unlockScroll() {
            document.body.style.overflow = "";
            document.body.style.paddingRight = "";
        }

        // Helper: Escape HTML to prevent XSS
        function escapeHtml(str) {
            if (!str) return "";
            return String(str)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        }

        function resetToFormView(clearDraft) {
            if (clearDraft) {
                form.reset();
                resetDatePicker();
                const defaultRadio = document.getElementById("platformMeet");
                if (defaultRadio) {
                    defaultRadio.checked = true;
                    platformCards.forEach(c => c.classList.remove("active"));
                    defaultRadio.closest(".booking-platform-card")?.classList.add("active");
                }
                isBookingConfirmed = false;
            }
            if (modalCard) modalCard.classList.remove("is-confirmed");
            form.hidden = false;
            if (confirmationView) {
                confirmationView.hidden = true;
                confirmationView.innerHTML = "";
            }
            hideStatusBox();
            if (cancelBtn) {
                cancelBtn.textContent = "Cancel";
            }
            if (submitBtn) {
                submitBtn.hidden = false;
                submitBtn.disabled = false;
                submitBtn.classList.remove("loading");
            }
        }

        // Open Modal
        function openModal() {
            resetToFormView(isBookingConfirmed);
            modal.showModal();
            openBtn.setAttribute("aria-expanded", "true");
            lockScroll();
            clearErrors();
            renderCalendar();
        }

        // Close Modal
        function closeModal() {
            modal.close();
            openBtn.setAttribute("aria-expanded", "false");
            unlockScroll();
        }

        openBtn.addEventListener("click", openModal);
        if (closeBtn) closeBtn.addEventListener("click", closeModal);
        if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

        // Date pill click scrolls calendar into view
        if (dateTrigger) {
            const handleTrigger = () => {
                const cal = modal.querySelector(".framer-calendar-card");
                if (cal) cal.scrollIntoView({ behavior: "smooth", block: "nearest" });
            };
            dateTrigger.addEventListener("click", handleTrigger);
            dateTrigger.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleTrigger();
                }
            });
        }

        // Close on backdrop click (HTML <dialog> light dismiss)
        modal.addEventListener("click", (e) => {
            const container = modal.querySelector(".booking-modal-container");
            if (e.target === modal || e.target === container) {
                closeModal();
            }
        });

        // Close on ESC key
        modal.addEventListener("cancel", () => {
            openBtn.setAttribute("aria-expanded", "false");
            unlockScroll();
        });

        function hideStatusBox() {
            if (statusBox) {
                statusBox.style.display = "none";
                statusBox.innerHTML = "";
            }
        }

        // Helper: Clear field errors
        function clearErrors() {
            form.querySelectorAll(".booking-field").forEach(f => f.classList.remove("has-error"));
            form.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
            hideStatusBox();
        }

        // Live error clearing on input change
        form.querySelectorAll(".booking-input, .booking-textarea, .booking-select").forEach(input => {
            const clearFieldError = () => {
                const parentField = input.closest(".booking-field");
                if (parentField) parentField.classList.remove("has-error");
                input.removeAttribute("aria-invalid");
                hideStatusBox();
            };
            input.addEventListener("input", clearFieldError);
            input.addEventListener("change", clearFieldError);
        });

        // Helper: Set field error
        function setFieldError(fieldId, controlEl, errorText) {
            const field = document.getElementById(fieldId);
            if (field) {
                field.classList.add("has-error");
                const errSpan = field.querySelector(".booking-field-error");
                if (errSpan && errorText) errSpan.textContent = errorText;
            }
            if (controlEl) {
                controlEl.setAttribute("aria-invalid", "true");
            }
        }

        async function sendBookingRequest(endpointUrl, fetchOptions) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);

            try {
                const response = await fetch(endpointUrl, {
                    ...fetchOptions,
                    mode: "cors",
                    credentials: "omit",
                    signal: controller.signal
                });
                clearTimeout(timeoutId);

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const result = await response.json().catch(() => null);
                if (!result || (result.ok !== true && result.success !== true)) {
                    throw new Error(result?.error || result?.message || "Could not deliver your booking request.");
                }

                return result;
            } catch (err) {
                clearTimeout(timeoutId);
                throw err;
            }
        }

        // Form Submit Handler
        form.addEventListener("submit", async function(e) {
            e.preventDefault();
            if (isSubmitting) return;
            clearErrors();

            const nameInput = document.getElementById("bmName");
            const emailInput = document.getElementById("bmEmail");
            const agendaInput = document.getElementById("bmAgenda");
            const selectedPlatform = form.querySelector('input[name="meeting_platform"]:checked');

            const name = (nameInput?.value || "").trim();
            const email = (emailInput?.value || "").trim();
            const date = dateInput?.value || "";
            const time = timeSelect?.value || "";
            const platform = selectedPlatform ? selectedPlatform.value : "Google Meet";
            const agenda = (agendaInput?.value || "").trim();

            let firstInvalidControl = null;

            if (!date) {
                setFieldError("fieldBmDate", dateTrigger, "Please select a date.");
                firstInvalidControl = firstInvalidControl || dateTrigger;
            }

            if (!time) {
                setFieldError("fieldBmTime", timeSelect, "Please select a time slot.");
                firstInvalidControl = firstInvalidControl || timeSelect;
            }

            if (!name) {
                setFieldError("fieldBmName", nameInput, "Please enter your name.");
                firstInvalidControl = firstInvalidControl || nameInput;
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!email || !emailRegex.test(email)) {
                setFieldError("fieldBmEmail", emailInput, "Please enter a valid email address.");
                firstInvalidControl = firstInvalidControl || emailInput;
            }

            if (!agenda) {
                setFieldError("fieldBmAgenda", agendaInput, "Please enter a discussion topic or agenda.");
                firstInvalidControl = firstInvalidControl || agendaInput;
            }

            if (firstInvalidControl) {
                firstInvalidControl.focus();
                return;
            }

            const formattedDate = formatConfirmationDate(date);
            const formattedTime = formatConfirmationTime(time);
            const appsScriptUrl = (BOOKING_CONFIG.appsScriptUrl || "").trim();
            const web3formsAccessKey = (BOOKING_CONFIG.web3formsAccessKey || "").trim();

            if (!appsScriptUrl && !web3formsAccessKey) {
                showErrorState(
                    "Booking backend is not configured yet. Deploy assets/api/booking-apps-script.gs and set window.BOOKING_CONFIG.appsScriptUrl (or set web3formsAccessKey) in script.js."
                );
                return;
            }

            if (appsScriptUrl && !/^https?:\/\//i.test(appsScriptUrl)) {
                showErrorState("Invalid booking backend URL configured in BOOKING_CONFIG.appsScriptUrl.");
                return;
            }

            if (appsScriptUrl && /script\.google\.com\/.*\/dev(?:[/?#]|$)/i.test(appsScriptUrl)) {
                console.warn("[Booking System] appsScriptUrl points to a /dev test deployment. Use the published /exec Web App URL for public submissions.");
            }

            // Prepare UI for silent background submission
            isSubmitting = true;
            submitBtn.classList.add("loading");
            submitBtn.disabled = true;
            hideStatusBox();

            const payload = {
                name,
                email,
                agenda,
                date,
                dayDate: formattedDate,
                time: formattedTime,
                timezone: userTimezone,
                platform
            };

            async function submitViaAppsScript() {
                // Use text/plain to keep CORS a simple request (Google Apps Script does not reply to OPTIONS preflight).
                return sendBookingRequest(appsScriptUrl, {
                    method: "POST",
                    redirect: "follow",
                    headers: {
                        "Content-Type": "text/plain;charset=utf-8"
                    },
                    body: JSON.stringify(payload)
                });
            }

            async function submitViaWeb3Forms() {
                const formData = new FormData();
                formData.append("access_key", web3formsAccessKey);
                formData.append("subject", `Booking Request - ${name} (${platform})`);
                formData.append("from_name", `Portfolio Booking - ${name}`);
                formData.append("replyto", email);
                formData.append("name", name);
                formData.append("email", email);
                formData.append("time_slot", `${formattedTime} — ${formattedDate} (${userTimezone})`);
                formData.append("platform", platform);
                formData.append("agenda", agenda);

                return sendBookingRequest("https://api.web3forms.com/submit", {
                    method: "POST",
                    body: formData
                });
            }

            try {
                if (appsScriptUrl) {
                    try {
                        await submitViaAppsScript();
                    } catch (primaryErr) {
                        if (web3formsAccessKey) {
                            console.warn("[Booking System] Apps Script failed, falling back to Web3Forms:", primaryErr);
                            await submitViaWeb3Forms();
                        } else {
                            throw primaryErr;
                        }
                    }
                } else {
                    await submitViaWeb3Forms();
                }

                submitBtn.classList.remove("loading");
                submitBtn.disabled = false;
                showConfirmationState({
                    date,
                    time,
                    formattedDate,
                    formattedTime,
                    timezone: userTimezone,
                    platform,
                    name,
                    agenda
                });
            } catch (err) {
                console.error("[Booking System] Delivery error:", err);
                let message = "Could not send your booking request right now. Please try again.";
                if (err?.name === "AbortError") {
                    message = "The request timed out. Please try confirming your booking again.";
                } else if (appsScriptUrl && (!err?.message || /^(Failed to fetch|NetworkError|Load failed|HTTP 40[13])/i.test(err.message))) {
                    message = "Could not reach the booking email server (access denied or CORS blocked). Ensure the Google Apps Script Web App is deployed with 'Who has access: Anyone', or configure Web3Forms.";
                } else if (err?.message && !/^(TypeError|SyntaxError)/i.test(err.message)) {
                    message = err.message;
                }
                showErrorState(message);
            } finally {
                isSubmitting = false;
            }
        });

        function formatConfirmationDate(dateStr) {
            if (!dateStr) return "";
            const parts = dateStr.split("-");
            if (parts.length !== 3) return dateStr;
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10) - 1;
            const day = parseInt(parts[2], 10);
            const d = new Date(year, month, day);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric"
            });
        }

        function formatConfirmationTime(timeStr) {
            return (timeStr || "").replace(/^0/, "");
        }

        function buildGoogleCalendarUrl({ date, time, timezone, platform, name, agenda }) {
            const pad2 = (n) => String(n).padStart(2, "0");
            const dateParts = (date || "").split("-").map((v) => parseInt(v, 10));
            const timeMatch = (time || "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);

            let datesParam = "";
            if (dateParts.length === 3 && !dateParts.some(isNaN) && timeMatch) {
                let hours = parseInt(timeMatch[1], 10);
                const minutes = parseInt(timeMatch[2], 10);
                const meridiem = timeMatch[3].toUpperCase();

                if (meridiem === "PM" && hours !== 12) hours += 12;
                if (meridiem === "AM" && hours === 12) hours = 0;

                const startLocal = new Date(dateParts[0], dateParts[1] - 1, dateParts[2], hours, minutes, 0);
                const endLocal = new Date(startLocal.getTime() + 30 * 60 * 1000);

                const formatGCal = (d) =>
                    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;

                datesParam = `${formatGCal(startLocal)}/${formatGCal(endLocal)}`;
            }

            const params = new URLSearchParams({
                action: "TEMPLATE",
                text: `1-on-1 Meeting with Robin Hossain (${platform})`,
                details: `Platform: ${platform}\nAttendee: ${name}\nAgenda: ${agenda}`,
                location: platform,
                ctz: timezone || "UTC"
            });
            if (datesParam) {
                params.set("dates", datesParam);
            }
            return `https://calendar.google.com/calendar/render?${params.toString()}`;
        }

        function showConfirmationState({ date, time, formattedDate, formattedTime, timezone, platform, name, agenda }) {
            if (!statusBox) return;
            isBookingConfirmed = true;

            const calendarUrl = buildGoogleCalendarUrl({ date, time, timezone, platform, name, agenda });

            statusBox.className = "booking-status-box success";
            statusBox.style.display = "block";
            statusBox.innerHTML = `
                <div class="bm-confirm-card">
                    <div class="bm-confirm-icon-wrap" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#059669" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <div class="bm-confirm-body">
                        <div class="bm-confirm-message">
                            <p><strong>Meeting request recorded, ${escapeHtml(name)}.</strong></p>
                            <p>Thank you for booking a meeting with me. I'm looking forward to speaking with you.</p>
                            <p>Your meeting is scheduled for <strong>${escapeHtml(formattedDate)}</strong> at <strong>${escapeHtml(formattedTime)}</strong> on <strong>${escapeHtml(platform)}</strong>.</p>
                            <p>I'll review your booking and will confirm it soon.</p>
                        </div>
                        <div class="bm-confirm-actions">
                            <a href="${escapeHtml(calendarUrl)}" target="_blank" rel="noopener noreferrer" class="bm-gcal-btn" id="bmAddToCalendarBtn">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="16" y1="2" x2="16" y2="6"></line>
                                    <line x1="8" y1="2" x2="8" y2="6"></line>
                                    <line x1="3" y1="10" x2="21" y2="10"></line>
                                </svg>
                                <span>Add to Google Calendar</span>
                            </a>
                            <button type="button" class="bm-book-another-btn" id="bmBookAnotherBtn">Book Another Date</button>
                        </div>
                    </div>
                </div>
            `;

            if (submitBtn) submitBtn.hidden = true;
            if (cancelBtn) cancelBtn.textContent = "Close";

            const bookAnotherBtn = document.getElementById("bmBookAnotherBtn");
            if (bookAnotherBtn) {
                bookAnotherBtn.addEventListener("click", () => {
                    resetToFormView(true);
                    clearErrors();
                    renderCalendar();
                    if (dateTrigger) dateTrigger.focus();
                });
            }

            statusBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }

        function showErrorState(message) {
            if (!statusBox) return;
            statusBox.className = "booking-status-box error";
            statusBox.style.display = "block";
            statusBox.innerHTML = `
                <div class="bm-error-card">
                    <div class="bm-error-icon-wrap" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#DC2626" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="8" x2="12" y2="12"></line>
                            <line x1="12" y1="16" x2="12.01" y2="16"></line>
                        </svg>
                    </div>
                    <div class="bm-error-body">
                        <div class="bm-error-desc">${escapeHtml(message)}</div>
                    </div>
                </div>
            `;

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.classList.remove("loading");
            }

            statusBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initBookingModal);
    } else {
        initBookingModal();
    }
})();
