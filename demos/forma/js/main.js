// ============================================================================
// WebGL 3D Character Gallery - Main Application
// ============================================================================

// Global WebGL context and state
let gl;
let program;
let canvas;

// Matrix references from glMatrix (exposed as global)
const mat4 = glMatrix.mat4;
const vec3 = glMatrix.vec3;

// Scene state
const state = {
    // Camera and projection
    projectionMatrix: mat4.create(),
    viewMatrix: mat4.create(),
    modelMatrix: mat4.create(),
    
    // Transformations
    rotation: { x: 0, y: 0 },
    translation: vec3.create(),
    scale: 1.0,
    
    // Interaction state
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    transformMode: 'rotate', // 'rotate', 'move', 'scale'
    autoRotate: false,
    autoRotationSpeed: 0.01
};

// ============================================================================
// Shader Source Code
// ============================================================================

// Vertex shader: transforms vertices and passes color to fragment shader
const vertexShaderSource = `
    attribute vec3 a_position;
    attribute vec3 a_color;
    
    uniform mat4 u_projectionMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_modelMatrix;
    
    varying vec3 v_color;
    
    void main() {
        // Transform vertex position through model, view, and projection matrices
        gl_Position = u_projectionMatrix * u_viewMatrix * u_modelMatrix * vec4(a_position, 1.0);
        v_color = a_color;
    }
`;

// Fragment shader: colors each pixel based on interpolated vertex colors
const fragmentShaderSource = `
    precision mediump float;
    
    varying vec3 v_color;
    
    void main() {
        gl_FragColor = vec4(v_color, 1.0);
    }
`;

// ============================================================================
// WebGL Initialization
// ============================================================================

/**
 * Initialize WebGL context and set up the rendering pipeline
 */
function initWebGL() {
    canvas = document.getElementById('webgl-canvas');
    
    // Get WebGL context
    gl = canvas.getContext('webgl');
    if (!gl) {
        console.error('WebGL not supported');
        return false;
    }
    
    // Set canvas size to match its display size
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // Create and compile shaders
    const vertexShader = createShader(gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
    
    if (!vertexShader || !fragmentShader) {
        return false;
    }
    
    // Create shader program
    program = createProgram(vertexShader, fragmentShader);
    if (!program) {
        return false;
    }
    
    // Set up geometry (cube)
    setupGeometry();
    
    // Set up matrices
    setupMatrices();
    
    // Set up event listeners
    setupEventListeners();
    
    // Start render loop
    render();
    
    return true;
}

/**
 * Resize canvas to match its display size
 */
function resizeCanvas() {
    const displayWidth = canvas.clientWidth;
    const displayHeight = canvas.clientHeight;
    
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
        gl.viewport(0, 0, displayWidth, displayHeight);
        
        // Update projection matrix for new aspect ratio
        setupProjectionMatrix();
    }
}

/**
 * Create and compile a shader
 */
function createShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compilation error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    
    return shader;
}

/**
 * Create and link a shader program
 */
function createProgram(vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program linking error:', gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        return null;
    }
    
    return program;
}

// ============================================================================
// Geometry Setup
// ============================================================================

let positionBuffer;
let colorBuffer;
let indexBuffer;
let indexCount;

/**
 * Set up geometry buffers for a cube
 */
function setupGeometry() {
    // Cube vertices (8 vertices, each with x, y, z)
    const positions = [
        // Front face
        -1.0, -1.0,  1.0,
         1.0, -1.0,  1.0,
         1.0,  1.0,  1.0,
        -1.0,  1.0,  1.0,
        // Back face
        -1.0, -1.0, -1.0,
        -1.0,  1.0, -1.0,
         1.0,  1.0, -1.0,
         1.0, -1.0, -1.0,
        // Top face
        -1.0,  1.0, -1.0,
        -1.0,  1.0,  1.0,
         1.0,  1.0,  1.0,
         1.0,  1.0, -1.0,
        // Bottom face
        -1.0, -1.0, -1.0,
         1.0, -1.0, -1.0,
         1.0, -1.0,  1.0,
        -1.0, -1.0,  1.0,
        // Right face
         1.0, -1.0, -1.0,
         1.0,  1.0, -1.0,
         1.0,  1.0,  1.0,
         1.0, -1.0,  1.0,
        // Left face
        -1.0, -1.0, -1.0,
        -1.0, -1.0,  1.0,
        -1.0,  1.0,  1.0,
        -1.0,  1.0, -1.0,
    ];
    
    // Colors for each vertex (RGB values 0-1)
    const colors = [
        // Front face (red)
        1.0, 0.2, 0.2,
        1.0, 0.2, 0.2,
        1.0, 0.2, 0.2,
        1.0, 0.2, 0.2,
        // Back face (green)
        0.2, 1.0, 0.2,
        0.2, 1.0, 0.2,
        0.2, 1.0, 0.2,
        0.2, 1.0, 0.2,
        // Top face (blue)
        0.2, 0.2, 1.0,
        0.2, 0.2, 1.0,
        0.2, 0.2, 1.0,
        0.2, 0.2, 1.0,
        // Bottom face (yellow)
        1.0, 1.0, 0.2,
        1.0, 1.0, 0.2,
        1.0, 1.0, 0.2,
        1.0, 1.0, 0.2,
        // Right face (cyan)
        0.2, 1.0, 1.0,
        0.2, 1.0, 1.0,
        0.2, 1.0, 1.0,
        0.2, 1.0, 1.0,
        // Left face (magenta)
        1.0, 0.2, 1.0,
        1.0, 0.2, 1.0,
        1.0, 0.2, 1.0,
        1.0, 0.2, 1.0,
    ];
    
    // Indices to form triangles (each face has 2 triangles = 6 vertices)
    const indices = [
        0,  1,  2,    0,  2,  3,    // front
        4,  5,  6,    4,  6,  7,    // back
        8,  9,  10,   8,  10, 11,   // top
        12, 13, 14,   12, 14, 15,   // bottom
        16, 17, 18,   16, 18, 19,   // right
        20, 21, 22,   20, 22, 23,   // left
    ];
    
    indexCount = indices.length;
    
    // Create and bind position buffer
    positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    
    // Create and bind color buffer
    colorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
    
    // Create and bind index buffer
    indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
}

// ============================================================================
// Matrix Setup
// ============================================================================

/**
 * Set up projection and view matrices
 */
function setupMatrices() {
    setupProjectionMatrix();
    setupViewMatrix();
    mat4.identity(state.modelMatrix);
}

/**
 * Set up perspective projection matrix
 */
function setupProjectionMatrix() {
    const fieldOfView = (45 * Math.PI) / 180; // 45 degrees in radians
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const near = 0.1;
    const far = 100.0;
    
    mat4.perspective(state.projectionMatrix, fieldOfView, aspect, near, far);
}

/**
 * Set up view matrix (camera position and orientation)
 */
function setupViewMatrix() {
    const eye = vec3.fromValues(0, 0, 5); // Camera position
    const center = vec3.fromValues(0, 0, 0); // Look at origin
    const up = vec3.fromValues(0, 1, 0); // Up vector
    
    mat4.lookAt(state.viewMatrix, eye, center, up);
}

/**
 * Update model matrix based on current transformations
 */
function updateModelMatrix() {
    mat4.identity(state.modelMatrix);
    
    // Apply translation
    mat4.translate(state.modelMatrix, state.modelMatrix, state.translation);
    
    // Apply rotation (order: Y, then X)
    mat4.rotateY(state.modelMatrix, state.modelMatrix, state.rotation.y);
    mat4.rotateX(state.modelMatrix, state.modelMatrix, state.rotation.x);
    
    // Apply scale
    mat4.scale(state.modelMatrix, state.modelMatrix, [state.scale, state.scale, state.scale]);
}

// ============================================================================
// Rendering
// ============================================================================

/**
 * Main render loop
 */
function render() {
    // Clear the canvas with dark background
    gl.clearColor(0.1, 0.1, 0.12, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    // Enable depth testing for proper 3D rendering
    gl.enable(gl.DEPTH_TEST);
    
    // Use our shader program
    gl.useProgram(program);
    
    // Update auto-rotation if enabled
    if (state.autoRotate) {
        state.rotation.y += state.autoRotationSpeed;
    }
    
    // Update model matrix
    updateModelMatrix();
    
    // Set up attribute buffers
    // Position attribute
    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
    
    // Color attribute
    const colorLocation = gl.getAttribLocation(program, 'a_color');
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.enableVertexAttribArray(colorLocation);
    gl.vertexAttribPointer(colorLocation, 3, gl.FLOAT, false, 0, 0);
    
    // Set uniform matrices
    const projectionLocation = gl.getUniformLocation(program, 'u_projectionMatrix');
    const viewLocation = gl.getUniformLocation(program, 'u_viewMatrix');
    const modelLocation = gl.getUniformLocation(program, 'u_modelMatrix');
    
    gl.uniformMatrix4fv(projectionLocation, false, state.projectionMatrix);
    gl.uniformMatrix4fv(viewLocation, false, state.viewMatrix);
    gl.uniformMatrix4fv(modelLocation, false, state.modelMatrix);
    
    // Bind index buffer and draw
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    
    // Request next frame
    requestAnimationFrame(render);
}

// ============================================================================
// Event Handlers
// ============================================================================

/**
 * Set up all event listeners
 */
function setupEventListeners() {
    // Mouse drag for rotation
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', onMouseUp);
    
    // Mouse wheel for scaling
    canvas.addEventListener('wheel', onMouseWheel, { passive: false });
    
    // Keyboard arrow keys for translation
    window.addEventListener('keydown', onKeyDown);
    
    // UI controls
    setupUIControls();
}

/**
 * Handle mouse down event
 */
function onMouseDown(event) {
    if (state.transformMode === 'rotate') {
        state.isDragging = true;
        state.lastMouseX = event.clientX;
        state.lastMouseY = event.clientY;
    }
}

/**
 * Handle mouse move event (rotation)
 */
function onMouseMove(event) {
    if (state.isDragging && state.transformMode === 'rotate') {
        const deltaX = event.clientX - state.lastMouseX;
        const deltaY = event.clientY - state.lastMouseY;
        
        // Rotate around Y axis (horizontal drag)
        state.rotation.y += deltaX * 0.01;
        // Rotate around X axis (vertical drag)
        state.rotation.x += deltaY * 0.01;
        
        state.lastMouseX = event.clientX;
        state.lastMouseY = event.clientY;
    }
}

/**
 * Handle mouse up event
 */
function onMouseUp() {
    state.isDragging = false;
}

/**
 * Handle mouse wheel event (scaling)
 */
function onMouseWheel(event) {
    if (state.transformMode === 'scale') {
        event.preventDefault();
        const delta = event.deltaY * -0.001; // Invert for intuitive zoom
        state.scale = Math.max(0.1, Math.min(5.0, state.scale + delta));
    }
}

/**
 * Handle keyboard arrow keys (translation)
 */
function onKeyDown(event) {
    if (state.transformMode === 'move') {
        const moveSpeed = 0.1;
        
        switch(event.key) {
            case 'ArrowLeft':
                state.translation[0] -= moveSpeed;
                break;
            case 'ArrowRight':
                state.translation[0] += moveSpeed;
                break;
            case 'ArrowUp':
                state.translation[1] += moveSpeed;
                break;
            case 'ArrowDown':
                state.translation[1] -= moveSpeed;
                break;
        }
    }
}

/**
 * Set up UI control event listeners
 */
function setupUIControls() {
    // Transform mode buttons
    const modeButtons = document.querySelectorAll('.btn-mode');
    modeButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Remove active class from all buttons
            modeButtons.forEach(btn => btn.classList.remove('active'));
            // Add active class to clicked button
            button.classList.add('active');
            // Update transform mode
            state.transformMode = button.dataset.mode;
        });
    });
    
    // Auto-rotation toggle
    const autoRotateToggle = document.getElementById('auto-rotate-toggle');
    autoRotateToggle.addEventListener('change', (event) => {
        state.autoRotate = event.target.checked;
    });
    
    // Character selection dropdown (placeholder)
    const characterSelect = document.getElementById('character-select');
    characterSelect.addEventListener('change', (event) => {
        console.log('Character selected:', event.target.value);
        // Future: Load different character models here
    });
}

// ============================================================================
// Application Start
// ============================================================================

// Initialize WebGL when page loads
window.addEventListener('load', () => {
    if (!initWebGL()) {
        console.error('Failed to initialize WebGL');
    }
});

