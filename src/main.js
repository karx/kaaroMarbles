import { Renderer } from './renderer.js';
import { Physics } from './physics.js';
import { Input } from './input.js';
import { Terrain } from './terrain.js';
import { AudioController } from './audio.js';

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.renderer = new Renderer(this.canvas);
        this.physics = new Physics();
        this.input = new Input();
        this.terrain = new Terrain();
        this.audio = new AudioController();

        this.lastTime = 0;
        this.running = false;
        this.paused = false;
        this.levelStartTime = 0;
        this.pauseStartTime = 0;
        this.totalPausedTime = 0;

        this.init();
    }

    async init() {
        const startBtn = document.getElementById('start-btn');
        startBtn.disabled = true; // Disable until ready
        startBtn.innerText = "Loading...";
        startBtn.addEventListener('click', () => this.start());

        await this.renderer.init();
        this.terrain.generate();
        this.renderer.setTerrain(this.terrain);
        this.renderer.setMarble();

        // Initial render
        this.renderer.render(0);

        startBtn.disabled = false;
        startBtn.innerText = "Enter the Void";

        // Settings UI Listeners
        document.getElementById('settings-btn').addEventListener('click', () => this.togglePause());
        document.getElementById('resume-btn').addEventListener('click', () => this.togglePause());
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.togglePause(); // Close modal
            this.resetLevel();
        });

        const textureToggle = document.getElementById('texture-toggle');
        if (textureToggle) {
            textureToggle.checked = this.renderer.useTextures;
            textureToggle.addEventListener('change', (e) => {
                this.renderer.setUseTextures(e.target.checked);
            });
        }

        const flashToggle = document.getElementById('flash-toggle');
        if (flashToggle) {
            flashToggle.checked = this.renderer.enableCollisionFlash;
            flashToggle.addEventListener('change', (e) => {
                this.renderer.setCollisionFlash(e.target.checked);
            });
        }

        const cameraRadios = document.getElementsByName('camera');
        for (const radio of cameraRadios) {
            radio.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.updateCameraMode(e.target.value);
                }
            });
        }

        // Theme
        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) {
            themeSelect.value = this.renderer.lightingMode;
            themeSelect.addEventListener('change', (e) => {
                this.renderer.setLightingMode(e.target.value);
            });
        }

        // Camera Details
        const camZoom = document.getElementById('cam-zoom');
        if (camZoom) {
            camZoom.value = this.renderer.cameraZoom;
            camZoom.addEventListener('input', (e) => {
                this.renderer.setCameraZoom(e.target.value);
            });
        }

        const camAngle = document.getElementById('cam-angle');
        if (camAngle) {
            camAngle.value = this.renderer.cameraAngle;
            camAngle.addEventListener('input', (e) => {
                this.renderer.setCameraAngle(e.target.value);
            });
        }

        const viewToggle = document.getElementById('view-toggle');
        if (viewToggle) {
            viewToggle.addEventListener('click', () => {
                const nextMode = this.renderer.cameraMode === 'follow' ? 'top' : 'follow';
                this.updateCameraMode(nextMode);
            });
        }

        this.updateCameraMode(this.renderer.cameraMode);
    }

    updateCameraMode(mode) {
        this.renderer.setCameraMode(mode);

        const details = document.getElementById('camera-details');
        if (details) details.style.display = mode === 'follow' ? 'block' : 'none';

        const followRadio = document.getElementById('cam-follow');
        const topRadio = document.getElementById('cam-top');
        if (followRadio) followRadio.checked = mode === 'follow';
        if (topRadio) topRadio.checked = mode === 'top';

        this.updateViewToggleLabel();
    }

    updateViewToggleLabel() {
        const viewToggle = document.getElementById('view-toggle');
        if (viewToggle) {
            viewToggle.innerText = this.renderer.cameraMode === 'follow' ? 'Switch to Top' : 'Switch to Follow';
        }
    }

    async start() {
        document.getElementById('start-screen').style.display = 'none';
        document.getElementById('hud').style.display = 'block';

        await this.input.requestPermission();
        await this.audio.init();
        this.audio.playStart();

        this.running = true;
        this.paused = false;
        const now = performance.now();
        this.lastTime = now; // Prevent huge dt on first frame, especially mobile
        this.levelStartTime = now;
        this.totalPausedTime = 0;
        requestAnimationFrame((t) => this.loop(t));
    }

    togglePause() {
        this.paused = !this.paused;
        const modal = document.getElementById('settings-modal');

        if (this.paused) {
            modal.style.display = 'flex';
            this.pauseStartTime = performance.now();
        } else {
            modal.style.display = 'none';
            this.totalPausedTime += performance.now() - this.pauseStartTime;
            this.lastTime = performance.now(); // Reset lastTime to prevent huge dt
            requestAnimationFrame((t) => this.loop(t));
        }
    }

    loop(timestamp) {
        if (!this.running) return;
        if (this.paused) return;

        const dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;

        // Update Timer
        const elapsed = (timestamp - this.levelStartTime - this.totalPausedTime) / 1000;
        const timerEl = document.getElementById('timer');
        if (timerEl) {
            timerEl.innerText = `Time: ${elapsed.toFixed(2)}s`;
        }

        const inputState = this.input.getState();
        const events = this.physics.update(dt, inputState, this.terrain);

        if (events && events.collision) {
            this.audio.playCollision(events.velocity);
            // Trigger collision flash based on impact velocity
            const flashIntensity = Math.min(events.velocity / 10.0, 2.0);
            this.renderer.triggerCollisionFlash(flashIntensity);
        }

        // Update renderer with velocity for speed glow
        this.renderer.updateVelocity(this.physics.velocity.x, this.physics.velocity.z);

        // Check Win Condition
        // End is at (17, 17) roughly. Let's say > 15 in both X and Z
        const pos = this.physics.position;
        if (pos.x > 15 && pos.z > 15) {
            this.win();
            return; // Stop loop temporarily
        }

        // Update renderer with new physics state (marble position, etc.)
        this.renderer.updateState(this.physics.getState());
        this.renderer.render(timestamp);

        requestAnimationFrame((t) => this.loop(t));
    }

    win() {
        this.running = false;
        this.audio.playWin();
        document.getElementById('win-screen').style.display = 'block';
        document.getElementById('hud').style.display = 'none';

        setTimeout(() => {
            this.resetLevel();
        }, 2000);
    }

    resetLevel() {
        // Generate new terrain
        this.terrain.generate();
        this.renderer.setTerrain(this.terrain);

        // Reset Physics
        this.physics.position = { x: -19, y: 1, z: -19 };
        this.physics.velocity = { x: 0, y: 0, z: 0 };

        // Reset UI
        document.getElementById('win-screen').style.display = 'none';
        document.getElementById('hud').style.display = 'block';

        this.running = true;
        this.paused = false;
        const now = performance.now();
        this.lastTime = now; // Avoid large first-frame delta after reset
        this.levelStartTime = now;
        this.totalPausedTime = 0;
        this.audio.playStart();
        requestAnimationFrame((t) => this.loop(t));
    }
}

window.game = new Game();
