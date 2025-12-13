export class Input {
    constructor() {
        this.orientation = { alpha: 0, beta: 0, gamma: 0 };
        this.hasPermission = false;

        // Debug controls for desktop
        this.keys = {};
        window.addEventListener('keydown', (e) => this.keys[e.key] = true);
        window.addEventListener('keyup', (e) => this.keys[e.key] = false);
    }

    async requestPermission() {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            try {
                const permissionState = await DeviceOrientationEvent.requestPermission();
                if (permissionState === 'granted') {
                    this.hasPermission = true;
                    window.addEventListener('deviceorientation', (e) => this.handleOrientation(e));
                } else {
                    alert('Permission denied');
                }
            } catch (error) {
                console.error(error);
            }
        } else {
            // Non-iOS 13+ devices
            this.hasPermission = true;
            window.addEventListener('deviceorientation', (e) => this.handleOrientation(e));
        }
    }

    handleOrientation(event) {
        this.orientation.alpha = event.alpha || 0;
        this.orientation.beta = event.beta || 0;
        this.orientation.gamma = event.gamma || 0;

        const debugEl = document.getElementById('debug-info');
        if (debugEl) {
            debugEl.innerText = `Beta: ${this.orientation.beta.toFixed(1)}, Gamma: ${this.orientation.gamma.toFixed(1)}`;
        }
    }

    transformForScreenOrientation(beta, gamma) {
        const angle = (screen.orientation && typeof screen.orientation.angle === 'number')
            ? screen.orientation.angle
            : (typeof window.orientation === 'number' ? window.orientation : 0);

        switch (angle) {
            case 90:
                return { beta: gamma, gamma: -beta };
            case -90:
            case 270:
                return { beta: -gamma, gamma: beta };
            case 180:
                return { beta: -beta, gamma: -gamma };
            default:
                return { beta, gamma }; // 0deg portrait
        }
    }

    getState() {
        // Mix real sensor data with debug keyboard data
        const oriented = this.transformForScreenOrientation(this.orientation.beta, this.orientation.gamma);
        let beta = oriented.beta;
        let gamma = oriented.gamma;

        // Debug override
        if (this.keys['ArrowUp']) beta += 10;
        if (this.keys['ArrowDown']) beta -= 10;
        if (this.keys['ArrowLeft']) gamma -= 10;
        if (this.keys['ArrowRight']) gamma += 10;

        return { x: beta, y: gamma };
    }
}
