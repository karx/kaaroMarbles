export class Terrain {
    constructor() {
        this.width = 21;
        this.height = 21;
        this.cellSize = 2.0;
        this.grid = null;
        this.vertices = [];
        this.indices = [];
        this.colors = [];
    }

    generate() {
        const rows = this.height;
        const cols = this.width;
        const size = this.cellSize; // Size of each cell

        // 0 = Wall, 1 = Path
        this.grid = new Array(rows * cols).fill(0);

        // Recursive Backtracker
        const stack = [];
        const startX = 1;
        const startY = 1;
        this.grid[startY * cols + startX] = 1;
        stack.push({ x: startX, y: startY });

        const dirs = [
            { x: 0, y: -2 }, // Up
            { x: 2, y: 0 },  // Right
            { x: 0, y: 2 },  // Down
            { x: -2, y: 0 }  // Left
        ];

        while (stack.length > 0) {
            const current = stack[stack.length - 1];
            const neighbors = [];

            for (const dir of dirs) {
                const nx = current.x + dir.x;
                const ny = current.y + dir.y;

                if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && this.grid[ny * cols + nx] === 0) {
                    neighbors.push({ x: nx, y: ny, dx: dir.x, dy: dir.y });
                }
            }

            if (neighbors.length > 0) {
                const next = neighbors[Math.floor(Math.random() * neighbors.length)];

                // Carve path to neighbor
                this.grid[(current.y + next.dy / 2) * cols + (current.x + next.dx / 2)] = 1;
                // Mark neighbor as visited
                this.grid[next.y * cols + next.x] = 1;

                stack.push({ x: next.x, y: next.y });
            } else {
                stack.pop();
            }
        }

        // Ensure start and end are open
        this.grid[1 * cols + 1] = 1; // Start (Top-Left)
        this.grid[(rows - 2) * cols + (cols - 2)] = 1; // End (Bottom-Right)

        this.vertices = [];
        this.indices = [];
        this.colors = [];

        // Generate mesh based on grid
        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
                const x = (j - cols / 2) * size;
                const z = (i - rows / 2) * size;

                const isWall = this.grid[i * cols + j] === 0;
                const y = isWall ? 2.0 : 0.0; // Wall height

                // Add vertices for this cell (simple quad for now, could be optimized)
                // Top face
                this.vertices.push(
                    x - size / 2, y, z + size / 2, // BL
                    x + size / 2, y, z + size / 2, // BR
                    x + size / 2, y, z - size / 2, // TR
                    x - size / 2, y, z - size / 2  // TL
                );

                // Color
                const c = isWall ? 0.2 : 0.8;
                for (let k = 0; k < 4; k++) this.colors.push(c, c, c, 1.0);

                // Indices
                const base = (i * cols + j) * 4;
                this.indices.push(
                    base, base + 1, base + 2,
                    base, base + 2, base + 3
                );

                // TODO: Add side walls for 3D look
            }
        }

        console.log(`Maze generated: ${this.vertices.length / 3} vertices`);
    }

    getMesh() {
        return {
            vertices: new Float32Array(this.vertices),
            indices: new Uint32Array(this.indices),
            colors: new Float32Array(this.colors)
        };
    }

    getHeight(x, z) {
        const size = this.cellSize;
        const cols = this.width;
        const rows = this.height;

        // Map world x,z to grid coordinates
        const gridX = Math.floor((x / size) + (cols / 2) + 0.5);
        const gridZ = Math.floor((z / size) + (rows / 2) + 0.5);

        if (gridX < 0 || gridX >= cols || gridZ < 0 || gridZ >= rows) {
            return 10.0; // Out of bounds is a high wall
        }

        const isWall = this.grid[gridZ * cols + gridX] === 0;
        return isWall ? 2.0 : 0.0;
    }
}
