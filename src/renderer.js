import { mat4 } from 'https://cdn.skypack.dev/gl-matrix';

export class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = null;
        this.program = null;

        // Terrain buffers
        this.terrainVAO = null;
        this.terrainIndexCount = 0;

        // Marble buffers
        this.marbleVAO = null;
        this.marbleIndexCount = 0;

        // Uniform locations
        this.uniforms = {
            mvp: null,
            color: null,
            sampler: null,
            useTexture: null,
            lightDir: null,
            lightColor: null,
            ambientColor: null,
        };

        // Settings & State for Interpolation
        this.useTextures = false;
        this.cameraMode = 'follow';

        // Targets (What we want)
        this.target = {
            zoom: 40,
            angle: 30,
            lightDir: [0.5, 1.0, 0.3],
            lightColor: [1.0, 1.0, 1.0],
            ambientColor: [0.4, 0.4, 0.4],
            clearColor: [0.5, 0.7, 0.9, 1.0]
        };

        // Current (What we have)
        this.current = {
            zoom: 40,
            angle: 30,
            lightDir: [0.5, 0.5, 1.0],
            lightColor: [1.0, 0.0, 1.0],
            ambientColor: [0.2, 0.0, 0.3],
            clearColor: [0.1, 0.0, 0.15, 1.0],
            eye: [0, 50, 50],   // For smooth camera movement
            center: [0, 0, 0]
        };

        this.lightingMode = 'neon';
    }

    // Helper for interpolation
    lerp(start, end, t) {
        return start * (1 - t) + end * t;
    }

    lerpVec3(start, end, t) {
        return [
            this.lerp(start[0], end[0], t),
            this.lerp(start[1], end[1], t),
            this.lerp(start[2], end[2], t)
        ];
    }

    lerpVec4(start, end, t) {
        return [
            this.lerp(start[0], end[0], t),
            this.lerp(start[1], end[1], t),
            this.lerp(start[2], end[2], t),
            this.lerp(start[3], end[3], t)
        ];
    }

    setUseTextures(enabled) {
        this.useTextures = enabled;
    }

    setCameraMode(mode) {
        this.cameraMode = mode;
    }

    setCameraZoom(val) {
        this.target.zoom = parseFloat(val);
    }

    setCameraAngle(val) {
        this.target.angle = parseFloat(val);
    }

    setLightingMode(mode) {
        this.lightingMode = mode;
        switch (mode) {
            case 'night':
                this.target.lightDir = [0.2, 1.0, 0.2];
                this.target.lightColor = [0.4, 0.4, 0.6];
                this.target.ambientColor = [0.1, 0.1, 0.2];
                this.target.clearColor = [0.05, 0.05, 0.1, 1.0];
                break;
            case 'neon':
                this.target.lightDir = [0.5, 0.5, 1.0];
                this.target.lightColor = [1.0, 0.0, 1.0];
                this.target.ambientColor = [0.2, 0.0, 0.3];
                this.target.clearColor = [0.1, 0.0, 0.15, 1.0];
                break;
            case 'day':
            default:
                this.target.lightDir = [0.5, 1.0, 0.3];
                this.target.lightColor = [1.0, 1.0, 1.0];
                this.target.ambientColor = [0.4, 0.4, 0.4];
                this.target.clearColor = [0.5, 0.7, 0.9, 1.0];
                break;
        }
    }

    async init() {
        this.gl = this.canvas.getContext('webgl2');
        if (!this.gl) {
            alert("WebGL 2.0 not supported");
            throw new Error("WebGL 2.0 not supported");
        }

        // Resize canvas to display size
        const resizeObserver = new ResizeObserver(entries => {
            for (const entry of entries) {
                const width = entry.contentRect.width;
                const height = entry.contentRect.height;
                this.canvas.width = width;
                this.canvas.height = height;
                this.gl.viewport(0, 0, width, height);
            }
        });
        resizeObserver.observe(this.canvas);

        this.createShaders();

        // Load Textures
        this.textures = {};
        this.textures.wall = await this.loadTexture('assets/wall.png');
        this.textures.floor = await this.loadTexture('assets/floor.png');
        this.textures.marble = await this.loadTexture('assets/marble.png');

        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.enable(this.gl.DEPTH_TEST);
        this.setLightingMode('day'); // Initialize lighting

        console.log("WebGL 2.0 initialized");
    }

    loadTexture(url) {
        return new Promise((resolve) => {
            const gl = this.gl;
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);

            // Placeholder pixel while loading
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));

            const image = new Image();
            image.onload = () => {
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                resolve(texture);
            };
            image.onerror = () => {
                console.error(`Failed to load texture: ${url}`);
                // Resolve with placeholder texture instead of rejecting to prevent hang
                resolve(texture);
            };
            image.src = url;
        });
    }

    createShaders() {
        const vsSource = `#version 300 es
            layout(location = 0) in vec3 a_position;
            layout(location = 1) in vec4 a_color;
            layout(location = 2) in vec3 a_normal;
            layout(location = 3) in vec2 a_texCoord;
            
            uniform mat4 u_mvp;
            
            out vec4 v_color;
            out vec3 v_normal;
            out vec2 v_texCoord;
            
            void main() {
                gl_Position = u_mvp * vec4(a_position, 1.0);
                v_color = a_color;
                v_normal = a_normal;
                v_texCoord = a_texCoord;
            }
        `;

        const fsSource = `#version 300 es
            precision mediump float;
            
            in vec4 v_color;
            in vec3 v_normal;
            in vec2 v_texCoord;
            
            uniform sampler2D u_sampler;
            uniform int u_useTexture; // 1 = yes, 0 = no
            uniform vec3 u_lightDir;
            uniform vec3 u_lightColor;
            uniform vec3 u_ambientColor;
            
            out vec4 outColor;
            
            void main() {
                vec3 lightDir = normalize(u_lightDir);
                float diff = max(dot(normalize(v_normal), lightDir), 0.0);
                vec3 ambient = u_ambientColor;
                vec3 diffuse = diff * u_lightColor;
                
                vec4 texColor = v_color;
                if (u_useTexture == 1) {
                    texColor = texture(u_sampler, v_texCoord);
                }
                
                vec3 finalColor = texColor.rgb * (ambient + diffuse);
                outColor = vec4(finalColor, 1.0);
            }
        `;

        const vertexShader = this.compileShader(this.gl.VERTEX_SHADER, vsSource);
        const fragmentShader = this.compileShader(this.gl.FRAGMENT_SHADER, fsSource);

        this.program = this.gl.createProgram();
        this.gl.attachShader(this.program, vertexShader);
        this.gl.attachShader(this.program, fragmentShader);
        this.gl.linkProgram(this.program);

        if (!this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
            console.error('Unable to initialize the shader program: ' + this.gl.getProgramInfoLog(this.program));
            return;
        }

        this.uniforms.mvp = this.gl.getUniformLocation(this.program, 'u_mvp');
        this.uniforms.sampler = this.gl.getUniformLocation(this.program, 'u_sampler');
        this.uniforms.useTexture = this.gl.getUniformLocation(this.program, 'u_useTexture');
        this.uniforms.lightDir = this.gl.getUniformLocation(this.program, 'u_lightDir');
        this.uniforms.lightColor = this.gl.getUniformLocation(this.program, 'u_lightColor');
        this.uniforms.ambientColor = this.gl.getUniformLocation(this.program, 'u_ambientColor');
    }

    compileShader(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);

        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            console.error('An error occurred compiling the shaders: ' + this.gl.getShaderInfoLog(shader));
            this.gl.deleteShader(shader);
            return null;
        }

        return shader;
    }

    setTerrain(terrain) {
        const mesh = terrain.getMesh();
        const gl = this.gl;

        // Calculate normals and UVs
        const normals = new Float32Array(mesh.vertices.length);
        const texCoords = new Float32Array((mesh.vertices.length / 3) * 2); // 2 floats per vertex

        for (let i = 0; i < mesh.vertices.length; i += 12) { // 4 vertices * 3 coords = 12
            // Get vertices of the quad
            const x0 = mesh.vertices[i], y0 = mesh.vertices[i + 1], z0 = mesh.vertices[i + 2];
            const x1 = mesh.vertices[i + 3], y1 = mesh.vertices[i + 4], z1 = mesh.vertices[i + 5];
            const x2 = mesh.vertices[i + 6], y2 = mesh.vertices[i + 7], z2 = mesh.vertices[i + 8];

            const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
            const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;

            let nx = uy * vz - uz * vy;
            let ny = uz * vx - ux * vz;
            let nz = ux * vy - uy * vx;

            const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
            nx /= len; ny /= len; nz /= len;

            for (let j = 0; j < 4; j++) {
                normals[i + j * 3] = nx;
                normals[i + j * 3 + 1] = ny;
                normals[i + j * 3 + 2] = nz;
            }

            // UVs
            const baseUV = (i / 12) * 8; // 4 verts * 2 coords = 8
            texCoords[baseUV] = 0; texCoords[baseUV + 1] = 0;
            texCoords[baseUV + 2] = 1; texCoords[baseUV + 3] = 0;
            texCoords[baseUV + 4] = 1; texCoords[baseUV + 5] = 1;
            texCoords[baseUV + 6] = 0; texCoords[baseUV + 7] = 1;
        }

        this.terrainVAO = gl.createVertexArray();
        gl.bindVertexArray(this.terrainVAO);

        // Vertices
        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

        // Colors
        const colorBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.colors, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

        // Normals
        const normalBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

        // TexCoords
        const texCoordBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, texCoordBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);

        // Indices
        const indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

        this.terrainIndexCount = mesh.indices.length;

        gl.bindVertexArray(null);
    }

    setMarble() {
        const s = 0.5; // Radius

        const cubeVerts = [
            // Front
            -s, -s, s, s, -s, s, s, s, s, -s, s, s,
            // Back
            -s, -s, -s, -s, s, -s, s, s, -s, s, -s, -s,
            // Top
            -s, s, -s, -s, s, s, s, s, s, s, s, -s,
            // Bottom
            -s, -s, -s, s, -s, -s, s, -s, s, -s, -s, s,
            // Right
            s, -s, -s, s, s, -s, s, s, s, s, -s, s,
            // Left
            -s, -s, -s, -s, -s, s, -s, s, s, -s, s, -s,
        ];

        const cubeNormals = [
            // Front
            0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
            // Back
            0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
            // Top
            0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
            // Bottom
            0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
            // Right
            1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
            // Left
            -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
        ];

        const cubeUVs = [
            // Front
            0, 0, 1, 0, 1, 1, 0, 1,
            // Back
            0, 0, 1, 0, 1, 1, 0, 1,
            // Top
            0, 0, 1, 0, 1, 1, 0, 1,
            // Bottom
            0, 0, 1, 0, 1, 1, 0, 1,
            // Right
            0, 0, 1, 0, 1, 1, 0, 1,
            // Left
            0, 0, 1, 0, 1, 1, 0, 1,
        ];

        const cubeIndices = [
            0, 1, 2, 0, 2, 3,    // Front
            4, 5, 6, 4, 6, 7,    // Back
            8, 9, 10, 8, 10, 11,  // Top
            12, 13, 14, 12, 14, 15, // Bottom
            16, 17, 18, 16, 18, 19, // Right
            20, 21, 22, 20, 22, 23  // Left
        ];

        const cubeColors = [];
        for (let i = 0; i < 24; i++) cubeColors.push(1, 1, 1, 1);

        const gl = this.gl;
        this.marbleVAO = gl.createVertexArray();
        gl.bindVertexArray(this.marbleVAO);

        // Vertices
        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cubeVerts), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

        // Colors
        const colorBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cubeColors), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

        // Normals
        const normalBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cubeNormals), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

        // UVs
        const uvBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cubeUVs), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);

        // Indices
        const indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(cubeIndices), gl.STATIC_DRAW);

        this.marbleIndexCount = cubeIndices.length;

        gl.bindVertexArray(null);
    }

    updateState(physicsState) {
        this.physicsState = physicsState;
    }

    render(timestamp) {
        if (!this.gl || !this.program) return;
        const gl = this.gl;

        // --- Interpolation Step ---
        const t = 0.1; // Smoothing factor

        // Scalar interpolation
        this.current.zoom = this.lerp(this.current.zoom, this.target.zoom, t);
        this.current.angle = this.lerp(this.current.angle, this.target.angle, t);

        // Vector interpolation
        this.current.lightDir = this.lerpVec3(this.current.lightDir, this.target.lightDir, t);
        this.current.lightColor = this.lerpVec3(this.current.lightColor, this.target.lightColor, t);
        this.current.ambientColor = this.lerpVec3(this.current.ambientColor, this.target.ambientColor, t);
        this.current.clearColor = this.lerpVec4(this.current.clearColor, this.target.clearColor, t);

        // Apply Clear Color
        const cc = this.current.clearColor;
        gl.clearColor(cc[0], cc[1], cc[2], cc[3]);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        gl.useProgram(this.program);

        // Camera Logic
        const aspect = this.canvas.width / this.canvas.height;
        const projectionMatrix = mat4.perspective(mat4.create(), Math.PI / 4, aspect, 0.1, 1000.0);

        let targetEye, targetCenter, targetUp;
        targetUp = [0, 1, 0];

        if (this.cameraMode === 'top') {
            targetEye = [0, 80, 0.1]; // Top down
            targetCenter = [0, 0, 0];
        } else {
            // Follow camera
            if (this.physicsState) {
                const p = this.physicsState.position;
                targetEye = [p.x, p.y + this.current.angle, p.z + this.current.zoom];
                targetCenter = [p.x, p.y, p.z];
            } else {
                targetEye = [0, 50, 50];
                targetCenter = [0, 0, 0];
            }
        }

        // Smooth Camera Movement
        this.current.eye = this.lerpVec3(this.current.eye, targetEye, t);
        this.current.center = this.lerpVec3(this.current.center, targetCenter, t);

        const viewMatrix = mat4.lookAt(mat4.create(), this.current.eye, this.current.center, targetUp);
        const viewProjectionMatrix = mat4.multiply(mat4.create(), projectionMatrix, viewMatrix);

        // Lighting Params
        gl.uniform3fv(this.uniforms.lightDir, this.current.lightDir);
        gl.uniform3fv(this.uniforms.lightColor, this.current.lightColor);
        gl.uniform3fv(this.uniforms.ambientColor, this.current.ambientColor);

        // Texture flag
        const useTex = this.useTextures ? 1 : 0;

        // --- Draw Terrain ---
        if (this.terrainVAO) {
            gl.uniformMatrix4fv(this.uniforms.mvp, false, viewProjectionMatrix);

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.textures.floor);
            gl.uniform1i(this.uniforms.sampler, 0);
            gl.uniform1i(this.uniforms.useTexture, useTex);

            gl.bindVertexArray(this.terrainVAO);
            gl.drawElements(gl.TRIANGLES, this.terrainIndexCount, gl.UNSIGNED_INT, 0);
        }

        // --- Draw Marble ---
        if (this.marbleVAO && this.physicsState) {
            const modelMatrix = mat4.fromTranslation(mat4.create(), [
                this.physicsState.position.x,
                this.physicsState.position.y,
                this.physicsState.position.z
            ]);
            const mvp = mat4.multiply(mat4.create(), viewProjectionMatrix, modelMatrix);

            gl.uniformMatrix4fv(this.uniforms.mvp, false, mvp);

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.textures.marble);
            gl.uniform1i(this.uniforms.sampler, 0);
            gl.uniform1i(this.uniforms.useTexture, useTex);

            gl.bindVertexArray(this.marbleVAO);
            gl.drawElements(gl.TRIANGLES, this.marbleIndexCount, gl.UNSIGNED_INT, 0);
        }
    }
}
