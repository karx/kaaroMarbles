export class Physics {
    constructor() {
        // Start at grid (1, 1). Grid size 2.0.
        // Center is (0,0).
        // Rows=21, Cols=21.
        // Top-Left is roughly (-20, -20).
        // Let's calculate exact start pos later or just hardcode for now.
        // (1 - 10.5) * 2 = -19
        this.position = { x: -19, y: 1, z: -19 };
        this.velocity = { x: 0, y: 0, z: 0 };
        this.gravity = 9.8;
    }

    update(dt, input, terrain) {
        // Apply gravity based on tilt
        // input.x is beta (front/back tilt), input.y is gamma (left/right tilt)
        // Tilt values are in degrees. Max tilt ~30 degrees?
        const tiltX = Math.max(Math.min(input.x, 30), -30);
        const tiltZ = Math.max(Math.min(input.y, 30), -30);

        // Force vector
        const gravity = 50.0;
        const fx = Math.sin(tiltZ * Math.PI / 180) * gravity;
        const fz = Math.sin(tiltX * Math.PI / 180) * gravity;

        // Update velocity
        this.velocity.x += fx * dt;
        this.velocity.z += fz * dt;

        // Damping (friction)
        this.velocity.x *= 0.98;
        this.velocity.z *= 0.98;

        // Update position
        const nextX = this.position.x + this.velocity.x * dt;
        const nextZ = this.position.z + this.velocity.z * dt;

        // Collision with terrain walls
        // Simple check: if height at next position is > 0, it's a wall
        const h = terrain.getHeight(nextX, nextZ);

        let collision = false;
        let collisionVelocity = 0;

        if (h > 0.5) {
            // Hit a wall. Stop.
            // In a real physics engine we'd slide or bounce.
            // For now, just stop velocity in that direction?
            // Let's try to stop only the component that hit.

            // Check X only
            const hx = terrain.getHeight(nextX, this.position.z);
            if (hx > 0.5) {
                collision = true;
                collisionVelocity += Math.abs(this.velocity.x);
                this.velocity.x = -this.velocity.x * 0.5; // Bounce a bit
            } else {
                this.position.x = nextX;
            }

            // Check Z only
            const hz = terrain.getHeight(this.position.x, nextZ);
            if (hz > 0.5) {
                collision = true;
                collisionVelocity += Math.abs(this.velocity.z);
                this.velocity.z = -this.velocity.z * 0.5; // Bounce a bit
            } else {
                this.position.z = nextZ;
            }
        } else {
            this.position.x = nextX;
            this.position.z = nextZ;
        }

        return { collision, velocity: collisionVelocity };
    }

    getState() {
        return {
            position: this.position
        };
    }
}
