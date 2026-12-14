import * as THREE from 'three';
import { courtUniform, projectUniform } from './courtUniform.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const GAME_SECONDS = 30;
const HOOP_SCALE = 1.35;
const RIM_RADIUS = 0.3 * HOOP_SCALE;
const RELEASE = 0.22;
const FLIGHT = 0.55;
const BALL_RADIUS = 0.145;
// One dribble per beat: the hand drives the ball down, it meets the floor at FLOOR_AT,
// and the hand takes it back once it rises past HAND_CATCH of its height.
const DRIBBLE_BEAT = 0.62;
const FLOOR_AT = 0.42;
const HAND_CATCH = 0.55;
const FREE_START = FLOOR_AT * (1 - HAND_CATCH) ** (2 / 3);
const FREE_END = FLOOR_AT + (1 - FLOOR_AT) * (1 - Math.sqrt(1 - HAND_CATCH));
// Hoop speed in world units per second; each make in a row adds 14%.
const MODES = {
    classic: { speed: 2.1, max: 6 },
    fast: { speed: 3.6, max: 8 },
    orbit: { speed: 3, max: 7 },
};

export function createBasketballCourt(container, { paused, mode = 'classic', onReady, onGame, onError }) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-8, 8, 3.9, -0.1, 0.1, 100);
    camera.position.set(0, 0, 20);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x887597, 1.75));
    const light = new THREE.DirectionalLight(0xffeedb, 2.25);
    light.position.set(-3, 5, 6);
    scene.add(light);
    const rimLight = new THREE.DirectionalLight(0xe4d6ff, 3.5);
    rimLight.position.set(4, 2, -3);
    scene.add(rimLight);

    const player = new THREE.Group();
    const ball = new THREE.Group();
    const hoop = new THREE.Group();
    scene.add(player, ball, hoop);

    const orange = new THREE.MeshStandardMaterial({ color: 0xee7625, roughness: 0.85 });
    const seam = new THREE.MeshBasicMaterial({ color: 0x35231b });
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 16), orange));
    for (let i = 0; i < 3; i++) {
        const line = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.006, 4, 40), seam);
        if (i === 1) line.rotation.x = Math.PI / 2;
        if (i === 2) line.rotation.y = Math.PI / 2;
        ball.add(line);
    }

    const netThread = new THREE.LineBasicMaterial({ color: 0x927aa8 });
    const backboard = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.7, 0.06), new THREE.MeshStandardMaterial({ color: 0xf3eef7, transparent: true, opacity: 0.8, roughness: 0.4 }));
    backboard.position.set(0, 2.65, -0.38);
    hoop.add(backboard);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(backboard.geometry), new THREE.LineBasicMaterial({ color: 0x8c769e }));
    outline.position.copy(backboard.position);
    hoop.add(outline);
    const target = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.4, 0.3)), new THREE.LineBasicMaterial({ color: 0x9673b3 }));
    target.position.set(0, 2.55, -0.34);
    hoop.add(target);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 40), orange);
    rim.rotation.x = Math.PI * 0.38;
    rim.position.y = 2.3;
    hoop.add(rim);
    const net = new THREE.Group();
    const threads = [];
    for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        for (const direction of [-1, 1]) {
            const end = angle + direction * Math.PI / 3;
            threads.push(new THREE.Vector3(Math.cos(angle) * 0.3, 2.3, Math.sin(angle) * 0.3),
                new THREE.Vector3(Math.cos(end) * 0.18, 1.87, Math.sin(end) * 0.18));
        }
    }
    net.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(threads), netThread));
    hoop.add(net);

    // Layered transparent discs give a soft contact shadow without a shadow-map pass.
    const shadow = new THREE.Group();
    for (let i = 0; i < 7; i++) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.22 + i * 0.045, 32), new THREE.MeshBasicMaterial({ color: 0x49365a, transparent: true, opacity: 0.025, depthWrite: false }));
        disc.scale.y = 0.15;
        disc.position.z = -0.5;
        shadow.add(disc);
    }
    scene.add(shadow);
    // A smaller contact shadow tracks the dribbled ball, darkest as it meets the floor.
    const ballShadow = new THREE.Group();
    for (let i = 0; i < 3; i++) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.07 + i * 0.035, 24), new THREE.MeshBasicMaterial({ color: 0x49365a, transparent: true, opacity: 0, depthWrite: false }));
        disc.scale.y = 0.22;
        ballShadow.add(disc);
    }
    scene.add(ballShadow);
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xf0bc43, transparent: true });
    const sparks = new THREE.Group();
    const sparkGeometry = new THREE.SphereGeometry(0.045, 6, 4);
    for (let i = 0; i < 12; i++) sparks.add(new THREE.Mesh(sparkGeometry, sparkMaterial));
    sparks.visible = false;
    scene.add(sparks);

    const landing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.3, 40), new THREE.MeshBasicMaterial({ color: 0xff7a35, transparent: true, opacity: 0.6, depthWrite: false }));
    landing.scale.y = 0.2;
    landing.visible = false;
    scene.add(landing);

    // Only the band swept by the hoop catches shots. The page remains interactive elsewhere.
    const lane = document.createElement('div');
    lane.className = 'courtside-lane';
    lane.hidden = true;
    container.appendChild(lane);

    const tip = document.createElement('div');
    tip.className = 'courtside-tip';
    container.appendChild(tip);
    const aim = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.2, 32),
        new THREE.MeshBasicMaterial({ color: 0xffc452, transparent: true, depthWrite: false }));
    aim.visible = false;
    scene.add(aim);

    const rigs = [];
    let disposed = false;
    let ready = false;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let pixels = Math.min(height / 5, width < 600 ? 58 : 80);
    let time = 0;
    let previous = null;
    let action = null;
    let anchor = null;
    let nextMove = 2.4;
    let landTime = -10;
    let hops = 0;
    let pendingShot = false;
    let hovered = null;
    let lastHover = -10;
    let facing = 0;
    let lastScrollAt = -10;
    let game = null;
    const visited = new WeakMap();
    const hand = new THREE.Vector3();
    const ballRest = new THREE.Vector3();
    // Index 0 is the player's right hand, 1 the left.
    const hands = [new THREE.Vector3(), new THREE.Vector3()];
    const armLift = [0.6, 0.6];
    const armGuard = [0, 0];
    let carryHand = 0;
    let wasCarrying = false;
    let carryStart = -10;
    let dribbleStart = -10;
    const lastCarry = new THREE.Vector3();
    let idleLean = 0;
    const lastDribble = new THREE.Vector3();
    const lastBallPosition = new THREE.Vector3();
    const ballVelocity = new THREE.Vector3();
    const surfaceSelector = 'button, .nav-link, .stack-tag, .social-btn, .list-action, .list-row, .player-card, .focus-panel, .deal-card, .trophy-card, .card, h1, h2';
    const abort = new AbortController();
    const smooth = (value) => { const t = THREE.MathUtils.clamp(value, 0, 1); return t * t * (3 - 2 * t); };

    function surfaceRect(element) {
        if (element.matches('h1, h2')) {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            let text;
            while ((text = walker.nextNode())) {
                if (!text.textContent.trim()) continue;
                const range = document.createRange();
                range.selectNodeContents(text);
                return range.getBoundingClientRect();
            }
        }
        return element.getBoundingClientRect();
    }

    function point(surface) {
        if (!surface?.element) {
            const dock = document.querySelector('.courtside-toolbar').getBoundingClientRect();
            return new THREE.Vector3(0, Math.min(height - 2.85 * pixels, height - dock.top) / pixels, 0);
        }
        const rect = surfaceRect(surface.element);
        const x = rect.left + rect.width * surface.fraction;
        return new THREE.Vector3((x - width / 2) / pixels, (height - rect.top) / pixels, 0);
    }

    function surfaces() {
        // Look through the shooting lane so it doesn't hide every landing spot during a game.
        lane.style.pointerEvents = 'none';
        const found = [...document.querySelectorAll(surfaceSelector)].flatMap((element) => {
            if (element.closest('.courtside, [hidden]') || element.disabled || element.closest('.reveal:not(.in-view)')) return [];
            const rect = surfaceRect(element);
            if (rect.width < 28 || rect.height < 12 || rect.top < pixels * 2.8 || rect.top > height - 85 || rect.right < 35 || rect.left > width - 35) return [];
            const fraction = rect.width > 240 ? 0.82 : 0.5;
            const x = rect.left + rect.width * fraction;
            if (x < pixels * 0.65 || x > width - pixels * 0.65) return [];
            // Don't land on clipped carousel items or controls hidden behind another surface.
            const hit = document.elementFromPoint(x, rect.top + Math.min(rect.height / 2, 10));
            if (hit && !element.contains(hit) && !hit.contains(element)) return [];
            return [{ element, fraction }];
        });
        lane.style.pointerEvents = '';
        return found;
    }

    function chooseSurface(preferred) {
        const options = surfaces();
        if (preferred) {
            const match = options.find((candidate) => candidate.element === preferred);
            if (match) return match;
        }
        const origin = player.position;
        const ranked = options.filter((candidate) => candidate.element !== anchor?.element).map((candidate) => {
            const position = point(candidate);
            const distance = position.distanceTo(origin);
            const recent = time - (visited.get(candidate.element) ?? -100);
            const vertical = Math.abs(position.y - origin.y);
            const desiredDistance = width < 600 ? 3.4 : hops % 3 === 2 ? width * 0.45 / pixels : 5.2;
            const sameDock = candidate.element.closest('.nav') && anchor?.element?.closest('.nav');
            const score = Math.abs(distance - desiredDistance) + (recent < 15 ? 8 : 0) + (sameDock ? 3 : 0) - Math.min(vertical, 3) * 0.4;
            return { candidate, score };
        }).sort((a, b) => a.score - b.score);
        return ranked[0]?.candidate ?? options[0] ?? { element: null, fraction: 0.5 };
    }

    function resize() {
        const bounds = container.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        width = bounds.width;
        height = bounds.height;
        frameCourt();
        renderer.setSize(width, height);
        layoutLane();
        if (ready) {
            action = null;
            anchor = chooseSurface(anchor?.element);
            player.position.copy(point(anchor));
            nextMove = time + 1.5;
        }
        draw(0);
    }

    function frameCourt() {
        pixels = game
            ? Math.min((height - 90) / 5, width / 4.8, 112)
            : Math.min(height / 5, width < 600 ? 58 : 80);
        pixels = Math.max(24, pixels);
        camera.left = -width / pixels / 2;
        camera.right = width / pixels / 2;
        camera.top = height / pixels;
        camera.bottom = 0;
        camera.updateProjectionMatrix();
    }

    function layoutLane() {
        if (!game) return;
        const top = height / pixels;
        // Keep the whole hoop (backboard above the rim, net below it) inside the viewport.
        game.floor = (width <= 640 ? 96 : 64) / pixels;
        game.low = game.floor + 2.05 + 0.6 * HOOP_SCALE;
        game.high = top - (width > 640 ? 80 / pixels : 44 / pixels) - 0.85 * HOOP_SCALE;
        game.low = Math.min(game.low, game.high);
        game.laneY = THREE.MathUtils.clamp(Math.max(top * 0.64, game.floor + 3.3), game.low, game.high);
        if (mode === 'orbit') {
            lane.style.top = `${height - (game.high + 0.85 * HOOP_SCALE) * pixels}px`;
            lane.style.height = `${(game.high - game.low + 1.4 * HOOP_SCALE) * pixels}px`;
        } else {
            const laneTop = game.laneY + 0.85 * HOOP_SCALE;
            const laneBottom = game.laneY - 0.55 * HOOP_SCALE;
            lane.style.top = `${height - laneTop * pixels}px`;
            lane.style.height = `${(laneTop - laneBottom) * pixels}px`;
        }
    }

    function report(over = false) {
        const { score, made, attempts, streak, remaining } = game;
        onGame({ score, made, attempts, streak, remaining: Math.max(0, Math.ceil(remaining)), playing: !over, over, mode });
    }

    function startGame() {
        if (!ready || game) return;
        game = { x: 0, dir: 1, angle: Math.PI, rim: new THREE.Vector3(), laneY: 0, low: 0, high: 0, score: 0, made: 0, attempts: 0, streak: 0, remaining: GAME_SECONDS, shownSecond: GAME_SECONDS, start: time };
        frameCourt();
        game.x = -Math.max(1, width / pixels / 2 - 1.2);
        layoutLane();
        lane.hidden = false;
        tip.textContent = 'Tap ahead of the hoop';
        pendingShot = false;
        hovered = null;
        action = null;
        container.classList.add('in-game');
        wasCarrying = false;
        dribbleStart = -10;
        draw(0);
        report();
    }

    function setMode(value) {
        if (!MODES[value]) return;
        mode = value;
        layoutLane();
        if (game) report();
    }

    function stopGame() {
        if (!game) return;
        report(true);
        game = null;
        frameCourt();
        container.classList.remove('in-game');
        lane.hidden = true;
        hoop.visible = false;
        if (action?.kind === 'gameShot') action = null;
        nextMove = time + 1;
        wasCarrying = false;
        dribbleStart = -10;
        if (paused) draw(0);
    }

    function callout(text, made, at) {
        const element = document.createElement('div');
        element.className = `courtside-callout${made ? ' made' : ''}`;
        element.textContent = text;
        element.style.left = `${width / 2 + at.x * pixels}px`;
        element.style.top = `${Math.max(50, height - (at.y + 0.9 * HOOP_SCALE) * pixels)}px`;
        container.appendChild(element);
        element.addEventListener('animationend', () => element.remove());
        setTimeout(() => element.remove(), 1500);
    }

    // Shots are judged when the ball arrives, against where the hoop is then, so players must lead it.
    function resolveShot(shot) {
        const dx = shot.target.x - game.rim.x;
        const dy = shot.target.y - game.rim.y;
        shot.hit = Math.abs(dx) <= RIM_RADIUS + shot.tolerance && Math.abs(dy) <= 0.45 + shot.tolerance;
        shot.swish = shot.hit && Math.abs(dx) <= RIM_RADIUS * 0.35 && Math.abs(dy) <= 0.25;
        shot.side = Math.sign(dx) || 1;
        game.attempts++;

        if (shot.hit) {
            const value = shot.swish ? 3 : 2;
            game.score += value;
            game.made++;
            game.streak++;
            callout(shot.swish ? `Swish +${value}` : `+${value}`, true, game.rim);
        } else {
            game.streak = 0;
            callout('Miss', false, shot.target);
        }
        tip.textContent = game.streak > 1 ? `${game.streak} in a row` : '';
        report();
    }

    function onLanePointer(event) {
        if (!game || paused || game.remaining <= 0) return;
        if (action && !(action.kind === 'gameShot' && action.resolved)) return;
        event.preventDefault();
        const bounds = container.getBoundingClientRect();
        const x = (event.clientX - bounds.left - width / 2) / pixels;
        const y = mode === 'orbit' ? (height - (event.clientY - bounds.top)) / pixels : game.laneY;
        const tolerance = event.pointerType === 'touch' ? 0.15 : 0.06;
        action = { kind: 'gameShot', start: time, target: new THREE.Vector3(x, y, 0), tolerance, release: null, resolved: false, hit: false, drop: null };
        container.dataset.action = 'shooting';
    }

    function updateGame(delta) {
        const { speed: base, max } = MODES[mode];
        const speed = Math.min(base * (1 + game.streak * 0.14), max);
        const rangeX = Math.max(1, width / pixels / 2 - 1.2);
        if (mode === 'orbit') {
            // An ellipse spanning the viewport, at a constant speed along its edge.
            const rangeY = Math.max(0, (game.high - game.low) / 2);
            game.angle += speed / ((rangeX + rangeY) / 2) * delta;
            game.x = Math.cos(game.angle) * rangeX;
            game.rim.set(game.x, (game.low + game.high) / 2 + Math.sin(game.angle) * rangeY, 0);
        } else {
            game.x += game.dir * speed * delta;
            if (game.x > rangeX) { game.x = rangeX; game.dir = -1; }
            if (game.x < -rangeX) { game.x = -rangeX; game.dir = 1; }
            game.rim.set(game.x, game.laneY, 0);
        }
        hoop.visible = true;
        hoop.scale.setScalar(HOOP_SCALE * smooth((time - game.start) / 0.3));
        hoop.position.copy(game.rim);
        hoop.position.y -= 2.3 * hoop.scale.y;
        game.remaining -= delta;
        const second = Math.max(0, Math.ceil(game.remaining));
        if (second !== game.shownSecond) { game.shownSecond = second; report(); }
        if (game.remaining <= 0 && action?.kind !== 'gameShot') stopGame();
    }

    function startHop(destination) {
        const from = player.position.clone();
        from.y = THREE.MathUtils.clamp(from.y, -2, height / pixels + 1);
        const to = point(destination);
        const distance = from.distanceTo(to);
        if (distance < 0.2) { nextMove = time + 2; return; }
        const apex = Math.max(from.y, to.y) + Math.max(0.15, Math.min(1.8, 0.65 + distance * 0.12, height / pixels - 2.15 - Math.max(from.y, to.y)));
        const gravity = 18;
        const velocity = Math.sqrt(2 * gravity * (apex - from.y));
        const duration = (velocity + Math.sqrt(2 * gravity * (apex - to.y))) / gravity;
        action = { kind: 'hop', start: time, from, to: destination, duration, velocity, gravity, scroll: window.scrollY };
        container.dataset.action = 'takeoff';
        container.dataset.target = destination.element?.getAttribute('aria-label') || destination.element?.textContent.trim().slice(0, 45) || 'page edge';
        hovered = null;
    }

    function draw(delta) {
        if (!ready) return;
        time += delta;
        const base = game ? new THREE.Vector3(0, game.floor, 0) : point(anchor);
        // Dribble clock: every fourth bounce is a low crossover into the other hand.
        const beat = time / DRIBBLE_BEAT;
        const cycle = Math.floor(beat);
        const phase = beat - cycle;
        const fromHand = Math.floor(cycle / 4) % 2;
        const toHand = Math.floor((cycle + 1) / 4) % 2;
        const crossing = fromHand !== toHand;
        const downLeg = phase < FLOOR_AT;
        // Pushed out of the hand, fastest at the floor, easing into the catch.
        const ballLift = downLeg ? 1 - (phase / FLOOR_AT) ** 1.5 : 1 - (1 - (phase - FLOOR_AT) / (1 - FLOOR_AT)) ** 2;
        const activeHand = downLeg ? fromHand : toHand;
        const push = Math.exp(-(((phase - 0.1) / 0.1) ** 2));
        let jump = 0;
        let crouch = 0.26 + Math.sin(time * 1.6) * 0.025 + push * 0.12 + (crossing ? Math.sin(phase * Math.PI) * 0.08 : 0);
        let tuck = 0;
        let shotPose = 0;
        let lean = 0;
        let squash = 0;
        let carrying = false;
        const landingAge = time - landTime;
        const impact = landingAge < 0.45 ? Math.sin(landingAge / 0.45 * Math.PI) * 0.6 * Math.exp(-landingAge * 3) : 0;
        crouch += impact;
        squash += impact * 0.08;
        hoop.visible = action?.kind === 'shot' || Boolean(game);
        hoop.rotation.z = 0;
        net.rotation.z = 0;
        net.scale.y = 1;
        net.position.y = 0;
        sparks.visible = false;
        aim.visible = false;
        landing.visible = false;
        shadow.visible = true;

        if (!action) {
            player.position.copy(base);
            if (paused) {
                // Hold still during a timeout.
            } else if (game) {
                container.dataset.action = 'dribbling';
            } else if (pendingShot) {
                const destination = chooseSurface(hovered);
                action = { kind: 'shot', start: time, to: destination, release: null };
                pendingShot = false;
                container.dataset.action = 'shooting';
            } else if (time > nextMove || base.y < 1 || base.y > height / pixels - 1.9) {
                startHop(chooseSurface(hovered));
            }
        }

        if (action?.kind === 'hop') {
            const t = time - action.start;
            const target = point(action.to);
            const from = action.from.clone();
            if (anchor?.element && !anchor.element.closest('.nav')) from.y += (window.scrollY - action.scroll) / pixels;
            const flightTime = Math.max(0, t - 0.24);
            const progress = THREE.MathUtils.clamp(flightTime / action.duration, 0, 1);
            const direction = Math.sign(target.x - from.x) || 1;
            facing = direction * 0.65;
            carrying = true;
            if (t < 0.24) {
                crouch = Math.sin(t / 0.24 * Math.PI) * 0.72;
                squash = crouch * 0.06;
                player.position.copy(from);
            } else {
                // Stretch out of the takeoff, settling back to rest within the first tenth of a second.
                squash = -0.05 * Math.exp(-flightTime * 14);
                container.dataset.action = 'airborne';
                // Ballistic vertical motion, with a smooth horizontal launch and landing.
                player.position.lerpVectors(from, target, smooth(progress));
                const ballisticY = action.from.y + action.velocity * flightTime - 0.5 * action.gravity * flightTime * flightTime;
                const plannedEnd = action.from.y + action.velocity * action.duration - 0.5 * action.gravity * action.duration ** 2;
                player.position.y = ballisticY + (from.y - action.from.y) * (1 - progress) + (target.y - plannedEnd) * progress;
                jump = Math.max(0, player.position.y - THREE.MathUtils.lerp(from.y, target.y, progress));
                tuck = Math.sin(progress * Math.PI) * 0.95;
                crouch = 0;
                lean = -direction * Math.sin(progress * Math.PI * 2) * 0.12;
            }
            shadow.position.copy(target);
            shadow.scale.setScalar(0.55 + progress * 0.45);
            landing.visible = true;
            landing.position.copy(target);
            landing.material.opacity = 0.12 + progress * 0.38;
            landing.scale.set(1 + (1 - progress) * 0.8, 0.2, 1);
            if (progress >= 1) {
                anchor = action.to;
                visited.set(anchor.element || container, time);
                player.position.copy(target);
                landTime = time;
                hops++;
                nextMove = time + 2.2 + (hops % 3) * 0.45;
                pendingShot = !game && hops % 4 === 0;
                action = null;
                container.dataset.action = 'landing';
            }
        } else if (action?.kind === 'shot') {
            const t = time - action.start;
            const target = point(action.to);
            hoop.visible = true;
            hoop.scale.setScalar(smooth(t / 0.3) * (1 - smooth((t - 2.8) / 0.4)));
            hoop.position.copy(target);
            hoop.position.y += 0.35 - 2.3 * hoop.scale.y;
            facing = Math.sign(target.x - base.x) * 0.85;
            crouch = t < 0.35 ? Math.sin(t / 0.35 * Math.PI) * 0.65 : impact;
            jump = t > 0.3 && t < 1.15 ? Math.sin((t - 0.3) / 0.85 * Math.PI) * 0.48 : 0;
            player.position.copy(base);
            player.position.y += jump;
            // Hold the follow-through until the ball is well on its way.
            shotPose = smooth((t - 0.2) / 0.45) * (1 - smooth((t - 1.45) / 0.4));
            carrying = true;
        } else if (action?.kind === 'gameShot') {
            const t = time - action.start;
            facing = Math.tanh((action.target.x - base.x) * 0.65) * 0.88;
            crouch = t < 0.18 ? Math.sin(t / 0.18 * Math.PI) * 0.55 : impact;
            jump = t > 0.12 && t < 0.62 ? Math.sin((t - 0.12) / 0.5 * Math.PI) * 0.4 : 0;
            player.position.copy(base);
            player.position.y += jump;
            shotPose = smooth((t - 0.04) / 0.18) * (1 - smooth((t - 0.68) / 0.25));
            carrying = true;
        } else {
            facing *= Math.exp(-delta * 2);
            // Shoulders lean over the dribbling hand (positive Z tips toward the player's right).
            idleLean = THREE.MathUtils.damp(idleLean, activeHand === 0 ? 0.035 : -0.035, 5, delta);
            lean = idleLean;
            if (landingAge > 0.5) container.dataset.action = 'dribbling';
            shadow.position.copy(base);
            shadow.scale.setScalar(1);
            if (landingAge < 0.55) {
                landing.visible = true;
                landing.position.copy(base);
                landing.scale.set(1 + landingAge * 3, 0.2 + landingAge * 0.4, 1);
                landing.material.opacity = Math.max(0, 0.4 - landingAge);
            }
        }

        if (game) {
            updateGame(delta);
            if (!game) { draw(0); return; }
        }
        player.rotation.y = THREE.MathUtils.damp(player.rotation.y, facing, 9, delta);
        player.rotation.z = lean;
        // Squash keeps volume and pivots on the feet, since the model's origin is at floor level.
        const scaleY = 1 - squash;
        player.scale.set(1 / Math.sqrt(scaleY), scaleY, 1 / Math.sqrt(scaleY));
        if (!carrying) carryHand = activeHand;
        const shooting = action?.kind === 'shot' || action?.kind === 'gameShot';
        if (shooting) carryHand = 0;
        const releaseTime = action?.kind === 'shot' ? 0.65 : RELEASE;
        const flick = shooting ? smooth((time - action.start - releaseTime + 0.045) / 0.15) * shotPose : 0;
        // The working hand rides the ball above the catch point; the free hand comes up to guard.
        for (let i = 0; i < 2; i++) {
            const working = !carrying && i === activeHand;
            armLift[i] = THREE.MathUtils.damp(armLift[i], working ? Math.max(ballLift, HAND_CATCH) : 0.4, 16, delta);
            armGuard[i] = THREE.MathUtils.damp(armGuard[i], !carrying && !working ? 1 : 0, 10, delta);
        }
        rigs.forEach(({ root, arms, elbows, wrists, head, legs, knees }) => {
            const bend = crouch * 0.94;
            root.position.y = -0.88 * (1 - Math.cos(bend));
            head.rotation.y = facing * 0.55 + idleLean * 2;
            head.rotation.x = -0.24 * shotPose + 0.06 * push;
            for (let i = 0; i < 2; i++) {
                const side = i === 0 ? -1 : 1;
                const lift = armLift[i];
                const guide = i === 1 && shooting;
                const hold = shooting || i === carryHand;
                const reach = guide ? shotPose * (1 - flick * 0.55) : shotPose;
                const shoulder = carrying ? (hold ? -0.54 - reach * 1.54 : 0.25 * tuck)
                    : THREE.MathUtils.lerp(-0.12 - lift * 0.24, -0.48, armGuard[i]);
                const elbow = carrying ? (hold ? -0.84 + reach * 0.79 : -0.45 - tuck * 0.7)
                    : THREE.MathUtils.lerp(0.46 - lift * 1.16, -0.84, armGuard[i]);
                // Rotate the entire arm inward for the two-handed gather.
                arms[i].rotation.order = 'YXZ';
                arms[i].rotation.y = -side * (shooting ? 0.36 + 0.37 * reach - (guide ? flick * 0.38 : 0) : 0.08);
                arms[i].rotation.x = shoulder;
                elbows[i].rotation.x = elbow;
                wrists[i].rotation.x = carrying ? (guide ? 0.15 : -0.28 * reach + 1.65 * flick)
                    : 0.27 * push - 0.16 * lift;
            }
            legs[0].rotation.x = -bend - tuck * 0.9;
            legs[1].rotation.x = -bend - tuck * 0.55;
            knees[0].rotation.x = bend * 2 + tuck * 1.45;
            knees[1].rotation.x = bend * 2 + tuck * 1.2;
        });
        player.updateMatrixWorld(true);
        // Negative X is the player's anatomical right side in the supplied rest pose.
        hands.forEach((position, i) => {
            position.set(0, -0.082, 0.055).applyMatrix4(rigs[0].wrists[i].matrixWorld);
            position.y -= BALL_RADIUS * (carrying ? 0.22 - shotPose : 0.85);
            position.z += carrying ? 0.095 : 0.035;
        });
        hand.copy(hands[carryHand]);
        if (shooting) hand.lerp(hands[1], 0.5 * (1 - shotPose));
        let ballSquash = 0;
        if (carrying) {
            // Gather the ball from wherever the dribble left it instead of snapping into the hand.
            if (!wasCarrying) {
                carryStart = time;
                lastDribble.copy(lastBallPosition);
            }
            ballRest.lerpVectors(lastDribble, hand, smooth((time - carryStart) / (shooting ? 0.09 : 0.18)));
            lastCarry.copy(ballRest);
        } else {
            if (wasCarrying) dribbleStart = time;
            const floor = base.y + BALL_RADIUS;
            ballRest.lerpVectors(hands[fromHand], hands[toHand], smooth((phase - FREE_START) / (FREE_END - FREE_START)));
            ballRest.y = floor + Math.min(1, ballLift / HAND_CATCH) * Math.max(0, ballRest.y - floor);
            ballSquash = Math.max(0, 1 - ballLift / 0.07) * 0.16;
            ballRest.y -= BALL_RADIUS * ballSquash;
            // Ease back into the dribble from wherever the ball was held.
            const resume = smooth((time - dribbleStart) / 0.16);
            if (resume < 1) ballRest.lerpVectors(lastCarry, ballRest, resume);
        }
        wasCarrying = carrying;
        ball.position.copy(ballRest);
        ball.scale.set(1 + ballSquash * 0.6, 1 - ballSquash, 1 + ballSquash * 0.6);

        if (action?.kind === 'shot') {
            const t = time - action.start;
            const target = point(action.to).add(new THREE.Vector3(0, 0.35, 0));
            if (t >= 0.65 && !action.release) action.release = hand.clone();
            if (t >= 0.65 && t < 1.75) {
                const p = (t - 0.65) / 1.1;
                ball.position.lerpVectors(action.release, target, p);
                ball.position.y += 4 * p * (1 - p) * Math.max(0.7, action.release.distanceTo(target) * 0.22);
            } else if (t >= 1.75) {
                const fall = t - 1.75;
                if (fall < 0.28) {
                    ball.position.copy(target);
                    ball.position.y -= fall * 2;
                } else {
                    const p = smooth((fall - 0.28) / 0.8);
                    ball.position.lerpVectors(target.clone().add(new THREE.Vector3(0, -0.56, 0)), hand, p);
                    ball.position.y += Math.sin(p * Math.PI) * 0.8;
                }
                net.rotation.z = Math.sin(fall * 22) * Math.exp(-fall * 7) * 0.04;
                snapNet(fall);
                sparks.visible = fall < 0.6;
                sparkMaterial.opacity = Math.max(0, 1 - fall / 0.6);
                sparks.children.forEach((spark, index) => {
                    const angle = index / 12 * Math.PI * 2;
                    spark.position.copy(target).add(new THREE.Vector3(Math.cos(angle) * fall, Math.sin(angle) * fall - fall * fall, 0));
                });
            }
            if (t > 3.2) {
                action = null;
                nextMove = time + 0.8;
                hoop.visible = false;
            }
        }
        if (action?.kind === 'gameShot' && game) {
            const t = time - action.start;
            if (t < RELEASE + FLIGHT) {
                aim.visible = true;
                aim.position.copy(action.target);
                aim.material.opacity = 1 - t / (RELEASE + FLIGHT);
                aim.scale.setScalar(1.4 - t);
            }
            if (t >= RELEASE && !action.release) action.release = hand.clone();
            if (t >= RELEASE && t < RELEASE + FLIGHT) {
                const p = (t - RELEASE) / FLIGHT;
                ball.position.lerpVectors(action.release, action.target, p);
                ball.position.y += 4 * p * (1 - p) * Math.max(0.9, action.release.distanceTo(action.target) * 0.28);
            } else if (t >= RELEASE + FLIGHT) {
                const fall = t - RELEASE - FLIGHT;
                if (!action.resolved) { action.resolved = true; resolveShot(action); }
                if (fall < 0.25) {
                    const k = fall / 0.25;
                    if (action.hit) {
                        // Settle into the (still moving) rim and drop through the net.
                        ball.position.lerpVectors(action.target, game.rim, smooth(k * 2));
                        ball.position.y -= k * 0.56 * HOOP_SCALE;
                    } else {
                        // Clank off and fall away from the hoop.
                        ball.position.copy(action.target);
                        ball.position.x += action.side * k * 0.6;
                        ball.position.y += Math.sin(k * Math.PI) * 0.3 - k * 0.8;
                    }
                } else {
                    if (!action.drop) action.drop = ball.position.clone();
                    const p = smooth((fall - 0.25) / 0.45);
                    ball.position.lerpVectors(action.drop, hand, p);
                    ball.position.y += Math.sin(p * Math.PI) * 0.8;
                }
                if (!action.hit) {
                    // The rim takes the clank: a short, decaying shake.
                    hoop.rotation.z = action.side * Math.sin(fall * 38) * Math.exp(-fall * 9) * 0.025;
                }
                if (action.hit) {
                    net.rotation.z = Math.sin(fall * 22) * Math.exp(-fall * 7) * 0.05;
                    snapNet(fall);
                    sparks.visible = fall < 0.6;
                    sparkMaterial.opacity = Math.max(0, 1 - fall / 0.6);
                    sparks.children.forEach((spark, index) => {
                        const angle = index / 12 * Math.PI * 2;
                        spark.position.copy(game.rim).add(new THREE.Vector3(Math.cos(angle) * fall * 1.4, Math.sin(angle) * fall * 1.4 - fall * fall, 0));
                    });
                }
                if (fall > 0.7) action = null;
            }
        }
        if (action?.kind !== 'hop') {
            shadow.position.copy(base);
            shadow.scale.setScalar(1 - jump * 0.3);
        }
        // Spin follows the ball's real travel; once released toward the hoop it carries backspin.
        if (delta > 0) {
            ballVelocity.subVectors(ball.position, lastBallPosition).divideScalar(delta);
            const released = (action?.kind === 'shot' || action?.kind === 'gameShot') && action.release;
            ball.rotation.z += (released ? 1.6 : -1) * ballVelocity.x * delta / BALL_RADIUS;
            ball.rotation.x += ballVelocity.y * delta / BALL_RADIUS * 0.35;
        }
        lastBallPosition.copy(ball.position);
        ballShadow.visible = !carrying;
        if (!carrying) {
            const above = Math.max(0, ball.position.y - BALL_RADIUS - base.y);
            ballShadow.position.set(ball.position.x, base.y, -0.2);
            ballShadow.scale.setScalar(0.7 + above * 0.35);
            ballShadow.children.forEach((disc) => { disc.material.opacity = 0.09 * Math.max(0, 1 - above / 1.4); });
        }
        renderer.render(scene, camera);
    }

    // The net snaps down as the ball drops through, its top ring staying fixed on the rim.
    function snapNet(fall) {
        const stretch = 0.45 * Math.sin(Math.min(fall, 0.35) / 0.35 * Math.PI);
        net.scale.y = 1 + stretch;
        net.position.y = -2.3 * stretch;
    }

    function frame(timestamp) {
        if (previous === null) previous = timestamp;
        const delta = Math.min((timestamp - previous) / 1000, 0.04);
        previous = timestamp;
        draw(delta);
    }

    function syncPlayback() {
        previous = null;
        renderer.setAnimationLoop(ready && !paused && !document.hidden ? frame : null);
    }

    function onScroll() {
        lastScrollAt = time;
        if (!action) nextMove = Math.min(nextMove, time + 0.5);
        if (paused) draw(0);
    }

    function onPointerOver(event) {
        if (game || paused || time - lastHover < 1.5 || time - lastScrollAt < 0.5) return;
        const element = event.target.closest(surfaceSelector);
        if (!element || element.closest('.courtside') || element === anchor?.element) return;
        if (!surfaces().some((surface) => surface.element === element)) return;
        hovered = element;
        lastHover = time;
        nextMove = Math.min(nextMove, time + 0.35);
    }

    function disposeObjects(root) {
        const geometries = new Set();
        const materials = new Set();
        root.traverse((object) => {
            object.skeleton?.dispose();
            if (object.geometry) geometries.add(object.geometry);
            if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material));
        });
        geometries.forEach((geometry) => geometry.dispose());
        materials.forEach((material) => { material.map?.dispose(); material.dispose(); });
    }

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    document.addEventListener('visibilitychange', syncPlayback);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('pointerover', onPointerOver, { passive: true });
    lane.addEventListener('pointerdown', onLanePointer);
    const onContextLost = (event) => {
        event.preventDefault();
        ready = false;
        renderer.setAnimationLoop(null);
        onError();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    resize();

    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    fetch(`${import.meta.env.BASE_URL}assets/kobe-bryant.glb`, { signal: abort.signal })
        .then((response) => {
            if (!response.ok) throw new Error('Basketball model unavailable');
            return response.arrayBuffer();
        })
        .then((buffer) => disposed ? null : loader.parseAsync(buffer, ''))
        .then((gltf) => {
            if (!gltf) return;
            if (disposed) { disposeObjects(gltf.scene); return; }
            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            const scale = 1.95 / (box.max.y - box.min.y);
            model.scale.multiplyScalar(scale);
            model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
            model.updateMatrixWorld(true);
            const uniform = courtUniform();
            const oldMaterials = new Set();
            model.traverse((object) => {
                if (!object.isMesh) return;
                oldMaterials.add(object.material);
                const geometry = object.geometry;
                // Bake the glTF's quantized coordinates into a meter-sized rest pose.
                for (const name of ['position', 'normal']) {
                    const source = geometry.getAttribute(name);
                    const values = new Float32Array(source.count * 3);
                    for (let i = 0; i < source.count; i++) {
                        values.set([source.getX(i), source.getY(i), source.getZ(i)], i * 3);
                    }
                    geometry.setAttribute(name, new THREE.BufferAttribute(values, 3));
                }
                geometry.applyMatrix4(object.matrixWorld);
                projectUniform(geometry);

                // The supplied sculpture has no rig. Soft anatomical weights give this
                // small arcade character articulated handles, strides, and a shot pose.
                const rootBone = new THREE.Bone();
                const bones = [rootBone];
                const rig = { root: rootBone, arms: [], elbows: [], wrists: [], legs: [], knees: [] };
                for (const side of [-1, 1]) {
                    const arm = new THREE.Bone();
                    arm.position.set(side * 0.224, 1.525, -0.11);
                    const elbow = new THREE.Bone();
                    elbow.position.set(side * 0.10, -0.295, 0.024);
                    arm.add(elbow);
                    const wrist = new THREE.Bone();
                    wrist.position.set(side * 0.055, -0.235, 0.12);
                    elbow.add(wrist);
                    rig.wrists.push(wrist);
                    rootBone.add(arm);
                    const leg = new THREE.Bone();
                    leg.position.set(side * 0.13, 0.92, -0.055);
                    const knee = new THREE.Bone();
                    knee.position.y = -0.44;
                    leg.add(knee);
                    rootBone.add(leg);
                    bones.push(arm, elbow, leg, knee);
                    rig.arms.push(arm);
                    rig.elbows.push(elbow);
                    rig.legs.push(leg);
                    rig.knees.push(knee);
                }
                const head = new THREE.Bone();
                head.position.set(0, 1.65, -0.06);
                rootBone.add(head);
                bones.push(...rig.wrists, head);
                rig.head = head;
                const positions = geometry.getAttribute('position');
                const indices = new Uint16Array(positions.count * 4);
                const weights = new Float32Array(positions.count * 4);
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const side = x < 0 ? 0 : 4;
                    let influence = 0;
                    let lower = 0;
                    let upperIndex = 0;
                    if (y > 1.61) {
                        upperIndex = bones.indexOf(head);
                        influence = THREE.MathUtils.smoothstep(y, 1.61, 1.71);
                    } else if (Math.abs(x) > 0.30 && y < 1.09) {
                        upperIndex = side + 2;
                        lower = 1 - THREE.MathUtils.smoothstep(y, 0.955, 1.04);
                        indices.set([upperIndex, bones.indexOf(rig.wrists[side / 4]), 0, 0], i * 4);
                        weights.set([1 - lower, lower, 0, 0], i * 4);
                        continue;
                    } else if (y > 0.85 || (Math.abs(x) > 0.26 && y > 0.62)) {
                        influence = THREE.MathUtils.smoothstep(Math.abs(x), 0.178, 0.245) * (1 - THREE.MathUtils.smoothstep(y, 1.48, 1.61));
                        lower = 1 - THREE.MathUtils.smoothstep(y, 1.16, 1.29);
                        upperIndex = side + 1;
                    } else {
                        influence = 1 - THREE.MathUtils.smoothstep(y, 0.75, 0.92);
                        lower = 1 - THREE.MathUtils.smoothstep(y, 0.42, 0.56);
                        upperIndex = side + 3;
                    }
                    indices.set([0, upperIndex, lower ? upperIndex + 1 : 0, 0], i * 4);
                    weights.set([1 - influence, influence * (1 - lower), influence * lower, 0], i * 4);
                }
                geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
                geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
                const mesh = new THREE.SkinnedMesh(geometry, uniform);
                mesh.add(rootBone);
                mesh.bind(new THREE.Skeleton(bones));
                mesh.frustumCulled = false;
                player.add(mesh);
                rigs.push(rig);
            });
            oldMaterials.forEach((material) => { material.map?.dispose(); material.dispose(); });
            anchor = chooseSurface(document.getElementById('scoutBtn'));
            visited.set(anchor.element || container, time);
            player.position.copy(point(anchor));
            ready = true;
            container.dataset.action = 'dribbling';
            draw(0);
            onReady();
            syncPlayback();
        })
        .catch(() => {
            if (!disposed) { renderer.setAnimationLoop(null); onError(); }
        });

    return {
        startGame,
        stopGame,
        setMode,
        get playing() { return Boolean(game); },
        setPaused(value) { paused = value; syncPlayback(); },
        dispose() {
            disposed = true;
            abort.abort();
            observer.disconnect();
            document.removeEventListener('visibilitychange', syncPlayback);
            window.removeEventListener('scroll', onScroll);
            document.removeEventListener('pointerover', onPointerOver);
            renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
            renderer.setAnimationLoop(null);
            disposeObjects(scene);
            renderer.dispose();
            lane.remove();
            tip.remove();
            container.classList.remove('in-game');
            renderer.domElement.remove();
        },
    };
}
