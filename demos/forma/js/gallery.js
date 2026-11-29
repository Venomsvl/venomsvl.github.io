// ============================================================================
// WebGL 3D Character Gallery - Gallery Viewer with Texture & Lighting
// ============================================================================

// Global WebGL context and state
let gl;
let program;
let canvas;
let texture;

// Matrix references from glMatrix (exposed as global)
const mat4 = glMatrix.mat4;
const vec3 = glMatrix.vec3;

// Character data matching the reference with OBJ file paths
const characterData = {
    'asuka': { 
        name: 'Asuka Renjou', 
        color: [0.31, 0.82, 0.77], // cyan
        objFile: './models/some-girl.obj',
        mtlFile: './models/some-girl.mtl'
    },
    'lyara': { 
        name: 'Lyara Veylith Arota', 
        color: [0.7, 0.4, 0.9], // purple
        objFile: './models/ena.obj',
        mtlFile: './models/ena.mtl'
    },
    'takeru': { 
        name: 'Takeru Hoshino', 
        color: [0.4, 0.9, 0.7], // emerald
        objFile: './models/sanrio.obj',
        mtlFile: './models/sanrio.mtl'
    }
};

// Current character
let currentCharacter = 'lyara';

// Default values for reset
const defaultState = {
    rotation: { x: 0, y: 0 },
    translation: vec3.create(),
    scale: 1.0,
    autoRotate: true,
    lighting: {
        ambientIntensity: 0.3,
        diffuseIntensity: 0.8,
        specularIntensity: 0.5,
        shininess: 32.0,
        lightIntensity: 1.0,
        lightColor: [1.0, 1.0, 1.0],
        lightPosition: vec3.fromValues(2.0, 2.0, 2.0)
    }
};

// Scene state
const state = {
    // Camera and projection
    projectionMatrix: mat4.create(),
    viewMatrix: mat4.create(),
    modelMatrix: mat4.create(),
    normalMatrix: mat4.create(), // For transforming normals
    
    // Transformations
    rotation: { x: 0, y: 0 },
    translation: vec3.create(),
    scale: 1.0,
    
    // Interaction state
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    transformMode: 'rotate',
    autoRotate: true,
    autoRotationSpeed: 0.01,
    
    // Lighting state
    lighting: {
        ambientIntensity: 0.3,
        diffuseIntensity: 0.8,
        specularIntensity: 0.5,
        shininess: 32.0,
        lightIntensity: 1.0,
        lightColor: [1.0, 1.0, 1.0],
        lightPosition: vec3.fromValues(2.0, 2.0, 2.0) // Point light position in world space
    }
};

// ============================================================================
// Shader Source Code with Texture and Phong Lighting
// ============================================================================

/**
 * Vertex Shader
 * Handles: position, normal vectors, and UV coordinates
 * 
 * Responsibilities:
 * 1. Transform vertex positions through model, view, and projection matrices
 * 2. Transform normal vectors to world space (using normal matrix)
 * 3. Pass normals, positions, and UVs to fragment shader for lighting/texture calculations
 */
const vertexShaderSource = `
    // Input attributes: per-vertex data
    attribute vec3 a_position;  // Vertex position (x, y, z)
    attribute vec3 a_normal;    // Vertex normal vector (for lighting calculations)
    attribute vec2 a_texCoord;  // Texture coordinates (u, v) for UV mapping
    
    // Uniform matrices: transformation matrices
    uniform mat4 u_projectionMatrix;  // Perspective projection matrix
    uniform mat4 u_viewMatrix;        // Camera view matrix
    uniform mat4 u_modelMatrix;      // Model transformation matrix (rotation, scale, translation)
    uniform mat4 u_normalMatrix;     // Normal transformation matrix (inverse transpose of model)
    
    // Varying variables: passed to fragment shader (interpolated per-pixel)
    varying vec3 v_normal;      // Normal vector in world space (for lighting)
    varying vec3 v_position;    // Vertex position in world space (for lighting calculations)
    varying vec2 v_texCoord;    // Texture coordinates (for texture sampling)
    
    void main() {
        // ============================================================
        // Position Transformation
        // ============================================================
        // Transform vertex from model space → world space → view space → clip space
        // Model space: object's local coordinate system
        // World space: scene's global coordinate system
        // View space: camera's coordinate system
        // Clip space: normalized device coordinates (-1 to 1)
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
        
        // ============================================================
        // Normal Vector Transformation
        // ============================================================
        // Normals must be transformed using the normal matrix (inverse transpose)
        // This ensures normals remain perpendicular to surfaces after transformations
        // Normal matrix accounts for non-uniform scaling and rotation
        v_normal = normalize(mat3(u_normalMatrix) * a_normal);
        
        // ============================================================
        // Pass Data to Fragment Shader
        // ============================================================
        // Pass world position for lighting calculations (distance, view direction)
        v_position = worldPosition.xyz;
        
        // Pass texture coordinates unchanged (they're already in 0-1 range)
        v_texCoord = a_texCoord;
    }
`;

/**
 * Fragment Shader
 * Combines texture color with lighting (Lambert diffuse + Phong specular)
 * 
 * Lighting Model:
 * - Ambient: Base lighting (prevents completely black areas)
 * - Diffuse (Lambert): Depends on angle between surface normal and light direction
 * - Specular (Phong): Shiny highlights based on view angle
 * 
 * Texture Mapping:
 * - Samples texture color using UV coordinates
 * - Multiplies texture color by lighting to get final color
 */
const fragmentShaderSource = `
    precision mediump float;
    
    // Texture sampler: used to sample colors from the 2D texture
    uniform sampler2D u_texture;
    
    // Lighting uniforms: point light parameters
    uniform vec3 u_lightPosition;        // Position of light in world space (x, y, z)
    uniform vec3 u_lightColor;           // Color of the light (RGB, 0-1 range)
    uniform float u_ambientIntensity;    // Ambient light strength (0-1)
    uniform float u_diffuseIntensity;    // Diffuse (Lambert) light strength (0-1)
    uniform float u_specularIntensity;  // Specular highlight strength (0-1)
    uniform float u_shininess;          // Specular shininess exponent (higher = sharper highlights)
    uniform float u_lightIntensity;      // Overall light intensity multiplier
    uniform vec3 u_viewPosition;        // Camera position in world space (for specular calculations)
    
    // Interpolated values from vertex shader (vary per pixel)
    varying vec3 v_normal;      // Surface normal (interpolated, may need re-normalization)
    varying vec3 v_position;    // Fragment position in world space
    varying vec2 v_texCoord;    // Texture coordinates for this fragment
    
    void main() {
        // ============================================================
        // Texture Sampling
        // ============================================================
        // Sample the texture at the current UV coordinates
        // texture2D() returns the color at the specified UV position
        // UV coordinates range from (0,0) to (1,1) across the texture
        vec4 texColor = texture2D(u_texture, v_texCoord);
        
        // ============================================================
        // Normal Vector Normalization
        // ============================================================
        // Interpolation between vertices can make normals non-unit length
        // Re-normalize to ensure accurate lighting calculations
        vec3 normal = normalize(v_normal);
        
        // ============================================================
        // Light Direction Calculation (Point Light)
        // ============================================================
        // Point light: light comes from a specific position in world space
        // Calculate direction from surface position to light position
        vec3 lightDir = normalize(u_lightPosition - v_position);
        
        // ============================================================
        // Lighting Model: Ambient + Diffuse (Lambert) + Specular (Phong)
        // ============================================================
        
        // 1. Ambient Component
        // Ambient light simulates indirect lighting that bounces off surfaces
        // It provides a base level of illumination to prevent completely black shadows
        // Formula: ambient = ambientIntensity * lightColor * lightIntensity
        vec3 ambient = u_ambientIntensity * u_lightColor * u_lightIntensity;
        
        // 2. Diffuse Component (Lambert's Law / Lambertian Reflectance)
        // Diffuse lighting depends on the angle between the surface normal and light direction
        // When the surface faces the light (normal parallel to light), it's brightest
        // When perpendicular, it receives no diffuse light
        // 
        // Mathematical formula: I_diffuse = k_d * I_light * max(dot(N, L), 0)
        // where:
        //   k_d = diffuse coefficient (u_diffuseIntensity)
        //   I_light = light intensity and color
        //   N = surface normal
        //   L = light direction
        //   dot(N, L) = cosine of angle between normal and light (1 = parallel, 0 = perpendicular)
        //   max(..., 0) ensures no negative lighting (surfaces facing away from light get 0)
        float diff = max(dot(normal, lightDir), 0.0);
        vec3 diffuse = u_diffuseIntensity * diff * u_lightColor * u_lightIntensity;
        
        // 3. Specular Component (Phong Reflection Model)
        // Specular highlights create shiny reflections
        // Brightest when view direction aligns with reflection of light direction
        // 
        // Mathematical formula: I_specular = k_s * I_light * (R · V)^n
        // where:
        //   k_s = specular coefficient (u_specularIntensity)
        //   R = reflection of light direction off surface
        //   V = view direction (from surface to camera)
        //   n = shininess exponent (u_shininess, higher = sharper highlights)
        vec3 viewDir = normalize(u_viewPosition - v_position);
        vec3 reflectDir = reflect(-lightDir, normal);  // Reflect light direction off surface
        float spec = pow(max(dot(viewDir, reflectDir), 0.0), u_shininess);
        // Use cyan-tinted specular for visual appeal (matching reference design)
        vec3 specularColor = vec3(0.5, 1.0, 1.0);
        vec3 specular = u_specularIntensity * spec * specularColor * u_lightIntensity * 0.5;
        
        // ============================================================
        // Combine Lighting Components
        // ============================================================
        // Final lighting = ambient (always present) + diffuse (angle-dependent) + specular (view-dependent)
        vec3 lighting = ambient + diffuse + specular;
        
        // ============================================================
        // Apply Lighting to Texture
        // ============================================================
        // Multiply texture color by lighting to get final fragment color
        // This combines the texture's color information with the lighting model
        vec3 finalColor = texColor.rgb * lighting;
        
        // Output final color with original texture alpha
        gl_FragColor = vec4(finalColor, texColor.a);
    }
`;

// ============================================================================
// WebGL Initialization
// ============================================================================

let positionBuffer;
let normalBuffer;
let texCoordBuffer;
let indexBuffer;
let indexCount;

// Model data storage
let modelData = {
    positions: [],
    normals: [],
    texCoords: [],
    indices: []
};

// Texture cache
let textureCache = {};

// Available textures from textures folder
const availableTextures = [
    './textures/tex1.jpg',
    './textures/tex2.jpg',
    './textures/tex3.jpg'
];

let currentTextureIndex = -1;

// Store original texture paths for each character
const originalTextures = {};

function initWebGL() {
    canvas = document.getElementById('webgl-canvas');
    
    gl = canvas.getContext('webgl');
    if (!gl) {
        console.error('WebGL not supported');
        return false;
    }
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    const vertexShader = createShader(gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
    
    if (!vertexShader || !fragmentShader) {
        return false;
    }
    
    program = createProgram(vertexShader, fragmentShader);
    if (!program) {
        return false;
    }
    
    // Get character from URL
    const urlParams = new URLSearchParams(window.location.search);
    const characterParam = urlParams.get('character');
    if (characterParam && characterData[characterParam]) {
        currentCharacter = characterParam;
    }
    
    // Set initial auto-rotate to true
    state.autoRotate = true;
    
    // Initialize lighting system
    initLighting();
    
    // Load character model and texture (async)
    loadCharacterModel().then(() => {
        setupMatrices();
        setupEventListeners();
        setupLightingControls();
        render();
    });
    
    return true;
}

function resizeCanvas() {
    const displayWidth = canvas.clientWidth;
    const displayHeight = canvas.clientHeight;
    
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
        gl.viewport(0, 0, displayWidth, displayHeight);
        setupProjectionMatrix();
    }
}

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
// OBJ File Loader
// ============================================================================

/**
 * Parse OBJ file content and extract geometry data
 * @param {string} objContent - The content of the OBJ file
 * @returns {Object} Object containing positions, normals, texCoords, and indices
 */
function parseOBJ(objContent) {
    const lines = objContent.split('\n');
    const vertices = [];
    const normals = [];
    const texCoords = [];
    const faces = [];
    
    for (let line of lines) {
        line = line.trim();
        if (line.length === 0 || line.startsWith('#')) continue;
        
        const parts = line.split(/\s+/);
        const keyword = parts[0];
        
        switch (keyword) {
            case 'v':
                // Vertex position: v x y z
                if (parts.length >= 4) {
                    vertices.push(
                        parseFloat(parts[1]),
                        parseFloat(parts[2]),
                        parseFloat(parts[3])
                    );
                }
                break;
            case 'vn':
                // Vertex normal: vn x y z
                if (parts.length >= 4) {
                    normals.push(
                        parseFloat(parts[1]),
                        parseFloat(parts[2]),
                        parseFloat(parts[3])
                    );
                }
                break;
            case 'vt':
                // Texture coordinate: vt u v
                if (parts.length >= 3) {
                    texCoords.push(
                        parseFloat(parts[1]),
                        parseFloat(parts[2])
                    );
                }
                break;
            case 'f':
                // Face: f v1/vt1/vn1 v2/vt2/vn2 v3/vt3/vn3
                if (parts.length >= 4) {
                    const faceIndices = [];
                    for (let i = 1; i < parts.length; i++) {
                        const indices = parts[i].split('/');
                        faceIndices.push({
                            v: parseInt(indices[0]) - 1,  // OBJ uses 1-based indexing
                            vt: indices[1] ? parseInt(indices[1]) - 1 : -1,
                            vn: indices[2] ? parseInt(indices[2]) - 1 : -1
                        });
                    }
                    faces.push(faceIndices);
                }
                break;
        }
    }
    
    // Build indexed geometry
    const positions = [];
    const normalsOut = [];
    const texCoordsOut = [];
    const indices = [];
    const vertexMap = new Map();
    let nextIndex = 0;
    
    for (const face of faces) {
        // Triangulate faces (assume triangles or quads)
        for (let i = 1; i < face.length - 1; i++) {
            const v0 = face[0];
            const v1 = face[i];
            const v2 = face[i + 1];
            
            [v0, v1, v2].forEach(vertex => {
                const key = `${vertex.v}_${vertex.vt}_${vertex.vn}`;
                
                if (!vertexMap.has(key)) {
                    vertexMap.set(key, nextIndex++);
                    
                    // Add position
                    if (vertex.v >= 0 && vertex.v < vertices.length / 3) {
                        const idx = vertex.v * 3;
                        positions.push(vertices[idx], vertices[idx + 1], vertices[idx + 2]);
                    } else {
                        positions.push(0, 0, 0);
                    }
                    
                    // Add normal
                    if (vertex.vn >= 0 && vertex.vn < normals.length / 3) {
                        const idx = vertex.vn * 3;
                        normalsOut.push(normals[idx], normals[idx + 1], normals[idx + 2]);
                    } else {
                        normalsOut.push(0, 1, 0); // Default normal
                    }
                    
                    // Add texture coordinate
                    if (vertex.vt >= 0 && vertex.vt < texCoords.length / 2) {
                        const idx = vertex.vt * 2;
                        texCoordsOut.push(texCoords[idx], texCoords[idx + 1]);
                    } else {
                        texCoordsOut.push(0, 0); // Default UV
                    }
                }
                
                indices.push(vertexMap.get(key));
            });
        }
    }
    
    return {
        positions,
        normals: normalsOut,
        texCoords: texCoordsOut,
        indices
    };
}

/**
 * Load OBJ file from URL
 * @param {string} url - URL to the OBJ file
 * @returns {Promise<Object>} Parsed OBJ data
 */
async function loadOBJ(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to load OBJ file: ${url}`);
        }
        const text = await response.text();
        return parseOBJ(text);
    } catch (error) {
        console.error('Error loading OBJ file:', error);
        throw error;
    }
}

// ============================================================================
// MTL File Loader
// ============================================================================

/**
 * Parse MTL file and extract texture paths
 * @param {string} mtlContent - The content of the MTL file
 * @param {string} basePath - Base path for resolving relative texture paths
 * @returns {Promise<string|null>} Path to the texture file, or null if not found
 */
async function parseMTL(mtlContent, basePath) {
    const lines = mtlContent.split('\n');
    let currentMaterial = null;
    const materials = {};
    const texturePaths = []; // Collect all texture paths
    
    for (let line of lines) {
        line = line.trim();
        if (line.length === 0 || line.startsWith('#')) continue;
        
        // Handle map_Kd which may have options before the path
        if (line.startsWith('map_Kd')) {
            const parts = line.split(/\s+/);
            // Find the texture path (last part that's not an option flag)
            let texPath = null;
            for (let i = parts.length - 1; i > 0; i--) {
                if (!parts[i].startsWith('-') && parts[i].length > 0) {
                    texPath = parts[i];
                    break;
                }
            }
            
            if (texPath) {
                // Normalize path separators (handle Windows backslashes)
                texPath = texPath.replace(/\\/g, '/');
                
                // Resolve relative path
                if (!texPath.startsWith('http') && !texPath.startsWith('/') && !texPath.startsWith('./')) {
                    // Get base directory from MTL file path
                    const baseDir = basePath.substring(0, basePath.lastIndexOf('/') + 1);
                    texPath = baseDir + texPath;
                } else if (texPath.startsWith('./')) {
                    // Already relative, just resolve from base
                    const baseDir = basePath.substring(0, basePath.lastIndexOf('/') + 1);
                    texPath = baseDir + texPath.substring(2);
                }
                
                // Add to list if not already present
                if (texPath && !texturePaths.includes(texPath)) {
                    texturePaths.push(texPath);
                }
                
                if (currentMaterial) {
                    materials[currentMaterial].diffuseTexture = texPath;
                }
            }
        } else {
            const parts = line.split(/\s+/);
            const keyword = parts[0];
            
            switch (keyword) {
                case 'newmtl':
                    currentMaterial = parts[1];
                    materials[currentMaterial] = {};
                    break;
            }
        }
    }
    
    // Return the first valid texture path found
    // Try to find a texture that actually exists by checking common patterns
    // Prefer textures in tEXTURE folder or common texture names
    for (const texPath of texturePaths) {
        // Check if it's a likely valid texture (has image extension)
        if (texPath.match(/\.(jpg|jpeg|png|gif|bmp)$/i)) {
            return texPath;
        }
    }
    
    // Return first texture if any found
    return texturePaths.length > 0 ? texturePaths[0] : null;
}

/**
 * Load MTL file and extract texture path
 * @param {string} url - URL to the MTL file
 * @returns {Promise<string|null>} Path to the texture file, or null if not found
 */
async function loadMTL(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            console.warn(`Failed to load MTL file: ${url}`);
            return null;
        }
        const text = await response.text();
        return await parseMTL(text, url);
    } catch (error) {
        console.warn('Error loading MTL file:', error);
        return null;
    }
}

// ============================================================================
// Geometry Setup with OBJ Loading
// ============================================================================

/**
 * Setup geometry from loaded OBJ model
 * @param {Object} data - Parsed OBJ data
 */
function setupGeometryFromOBJ(data) {
    modelData = data;
    indexCount = data.indices.length;
    
    // Create and bind position buffer
    if (positionBuffer) {
        gl.deleteBuffer(positionBuffer);
    }
    positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);
    
    // Create and bind normal buffer
    if (normalBuffer) {
        gl.deleteBuffer(normalBuffer);
    }
    normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);
    
    // Create and bind texture coordinate buffer
    if (texCoordBuffer) {
        gl.deleteBuffer(texCoordBuffer);
    }
    texCoordBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texCoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.texCoords), gl.STATIC_DRAW);
    
    // Create and bind index buffer
    if (indexBuffer) {
        gl.deleteBuffer(indexBuffer);
    }
    indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices), gl.STATIC_DRAW);
}

/**
 * Load model for current character
 */
async function loadCharacterModel() {
    const character = characterData[currentCharacter] || characterData['lyara'];
    
    try {
        // Load OBJ file
        const objData = await loadOBJ(character.objFile);
        
        // Center and scale the model to fit nicely in the view
        centerAndScaleModel(objData);
        
        // Setup geometry
        setupGeometryFromOBJ(objData);
        
        // Load texture from MTL if available
        if (character.mtlFile) {
            const texturePath = await loadMTL(character.mtlFile);
            if (texturePath) {
                // Store original texture path for this character
                originalTextures[currentCharacter] = texturePath;
                try {
                    await loadTextureFromImage(texturePath);
                } catch (error) {
                    // If texture file doesn't exist, fallback to procedural
                    console.warn(`Original texture not found: ${texturePath}, using procedural texture`);
                    await initTexture();
                    // Store null to indicate procedural texture is the original
                    originalTextures[currentCharacter] = null;
                }
            } else {
                // Fallback to procedural texture
                await initTexture();
                // Store null to indicate procedural texture is the original
                originalTextures[currentCharacter] = null;
            }
        } else {
            // Fallback to procedural texture
            await initTexture();
            // Store null to indicate procedural texture is the original
            originalTextures[currentCharacter] = null;
        }
        
        return true;
    } catch (error) {
        console.error('Error loading character model:', error);
        // Fallback to procedural texture
        await initTexture();
        return false;
    }
}

/**
 * Center and scale model to fit in view
 * @param {Object} data - Parsed OBJ data
 */
function centerAndScaleModel(data) {
    if (data.positions.length === 0) return;
    
    // Find bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    
    for (let i = 0; i < data.positions.length; i += 3) {
        minX = Math.min(minX, data.positions[i]);
        maxX = Math.max(maxX, data.positions[i]);
        minY = Math.min(minY, data.positions[i + 1]);
        maxY = Math.max(maxY, data.positions[i + 1]);
        minZ = Math.min(minZ, data.positions[i + 2]);
        maxZ = Math.max(maxZ, data.positions[i + 2]);
    }
    
    // Calculate center and size
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const centerZ = (minZ + maxZ) / 2;
    const sizeX = maxX - minX;
    const sizeY = maxY - minY;
    const sizeZ = maxZ - minZ;
    const maxSize = Math.max(sizeX, sizeY, sizeZ);
    
    // Scale to fit in a 4x4x4 box and center at origin
    const scale = maxSize > 0 ? 4.0 / maxSize : 1.0;
    
    for (let i = 0; i < data.positions.length; i += 3) {
        data.positions[i] = (data.positions[i] - centerX) * scale;
        data.positions[i + 1] = (data.positions[i + 1] - centerY) * scale;
        data.positions[i + 2] = (data.positions[i + 2] - centerZ) * scale;
    }
}

// ============================================================================
// Texture Loading
// ============================================================================

/**
 * Load texture from image file
 * @param {string} imagePath - Path to the image file
 * @returns {Promise} Resolves when texture is loaded and ready
 */
function loadTextureFromImage(imagePath) {
    return new Promise((resolve, reject) => {
        // Check cache first
        if (textureCache[imagePath]) {
            texture = textureCache[imagePath];
            // Ensure texture is bound
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            resolve();
            return;
        }
        
        const img = new Image();
        // Remove crossOrigin for local files to avoid CORS issues
        // img.crossOrigin = 'anonymous';
        
        img.onload = () => {
            try {
                // Create WebGL texture
                const newTexture = gl.createTexture();
                if (!newTexture) {
                    throw new Error('Failed to create texture');
                }
                
                // Bind new texture
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, newTexture);
                
                // Upload the image to the texture
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
                
                // Check if image dimensions are power of 2
                const isPowerOf2 = (value) => (value & (value - 1)) === 0;
                const width = img.width;
                const height = img.height;
                
                if (isPowerOf2(width) && isPowerOf2(height)) {
                    // Generate mipmaps for power-of-2 textures
                    gl.generateMipmap(gl.TEXTURE_2D);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                } else {
                    // For non-power-of-2 textures, disable mipmaps and set wrapping to CLAMP_TO_EDGE
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                }
                
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                
                // Update texture reference and cache
                texture = newTexture;
                textureCache[imagePath] = newTexture;
                
                console.log(`Texture loaded successfully: ${imagePath} (${width}x${height})`);
                resolve();
            } catch (error) {
                console.error(`Error creating texture from image: ${imagePath}`, error);
                // Fallback to procedural texture
                initTexture().then(resolve).catch(reject);
            }
        };
        
        img.onerror = (error) => {
            console.error(`Failed to load texture image: ${imagePath}`, error);
            // Don't try to delete anything, just fallback to procedural texture
            // The old texture will remain until it's replaced
            initTexture().then(resolve).catch(reject);
        };
        
        // Set src after setting up handlers
        img.src = imagePath;
    });
}

/**
 * Initialize texture - creates a procedural texture based on character color
 * 
 * This function creates a texture programmatically (no external image file needed)
 * Uses character-specific colors to create a unique texture for each character
 * 
 * Texture Mapping Process:
 * 1. Create a 2D canvas with the desired texture pattern
 * 2. Upload canvas data to WebGL texture object
 * 3. Configure texture parameters (filtering, wrapping)
 * 4. Texture is then sampled in fragment shader using UV coordinates
 * 
 * UV Mapping:
 * - Each vertex has UV coordinates (u, v) ranging from 0 to 1
 * - These coordinates map to positions on the 2D texture
 * - Fragment shader interpolates UVs and samples texture color
 * 
 * @returns {Promise} Resolves when texture is loaded and ready
 */
function initTexture() {
    return new Promise((resolve) => {
        // Get character color
        const character = characterData[currentCharacter] || characterData['lyara'];
        const [r, g, b] = character.color;
        
        // Create a procedural texture based on character color
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        
        // Base color from character
        const baseColor = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
        const darkColor = `rgb(${Math.round(r * 200)}, ${Math.round(g * 200)}, ${Math.round(b * 200)})`;
        
        // Create a subtle pattern
        const tileSize = 64;
        for (let y = 0; y < size; y += tileSize) {
            for (let x = 0; x < size; x += tileSize) {
                const isEven = ((x / tileSize) + (y / tileSize)) % 2 === 0;
                ctx.fillStyle = isEven ? baseColor : darkColor;
                ctx.fillRect(x, y, tileSize, tileSize);
            }
        }
        
        // Add radial gradient for depth
        const gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
        gradient.addColorStop(0, `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, 0.8)`);
        gradient.addColorStop(1, `rgba(${Math.round(r * 150)}, ${Math.round(g * 150)}, ${Math.round(b * 150)}, 0.4)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
        
        // Create WebGL texture
        texture = gl.createTexture();
        if (!texture) {
            console.error('Failed to create procedural texture');
            resolve();
            return;
        }
        
        // Bind new texture
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        
        // Upload the canvas image to the texture
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        
        // Set texture parameters
        // Generate mipmaps for better quality at different scales
        gl.generateMipmap(gl.TEXTURE_2D);
        
        // Set texture filtering
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        
        // Set texture wrapping
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        
        console.log('Procedural texture created successfully');
        resolve();
    });
}

// ============================================================================
// Matrix Setup
// ============================================================================

function setupMatrices() {
    setupProjectionMatrix();
    setupViewMatrix();
    mat4.identity(state.modelMatrix);
    mat4.identity(state.normalMatrix);
}

function setupProjectionMatrix() {
    const fieldOfView = (45 * Math.PI) / 180;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const near = 0.1;
    const far = 100.0;
    
    mat4.perspective(state.projectionMatrix, fieldOfView, aspect, near, far);
}

function setupViewMatrix() {
    const eye = vec3.fromValues(0, 0, 5);
    const center = vec3.fromValues(0, 0, 0);
    const up = vec3.fromValues(0, 1, 0);
    
    mat4.lookAt(state.viewMatrix, eye, center, up);
}

function updateModelMatrix() {
    mat4.identity(state.modelMatrix);
    mat4.translate(state.modelMatrix, state.modelMatrix, state.translation);
    mat4.rotateY(state.modelMatrix, state.modelMatrix, state.rotation.y);
    mat4.rotateX(state.modelMatrix, state.modelMatrix, state.rotation.x);
    mat4.scale(state.modelMatrix, state.modelMatrix, [state.scale, state.scale, state.scale]);
    
    // Update normal matrix (inverse transpose for proper normal transformation)
    mat4.invert(state.normalMatrix, state.modelMatrix);
    mat4.transpose(state.normalMatrix, state.normalMatrix);
}

// ============================================================================
// Rendering
// ============================================================================

function render() {
    gl.clearColor(0.059, 0.059, 0.071, 1.0); // zinc-950
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(program);
    
    // Auto-rotation
    if (state.autoRotate) {
        state.rotation.y += state.autoRotationSpeed;
    }
    
    updateModelMatrix();
    
    // Set up attribute buffers
    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
    
    const normalLocation = gl.getAttribLocation(program, 'a_normal');
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.enableVertexAttribArray(normalLocation);
    gl.vertexAttribPointer(normalLocation, 3, gl.FLOAT, false, 0, 0);
    
    const texCoordLocation = gl.getAttribLocation(program, 'a_texCoord');
    gl.bindBuffer(gl.ARRAY_BUFFER, texCoordBuffer);
    gl.enableVertexAttribArray(texCoordLocation);
    gl.vertexAttribPointer(texCoordLocation, 2, gl.FLOAT, false, 0, 0);
    
    // Set uniform matrices
    const projectionLocation = gl.getUniformLocation(program, 'u_projectionMatrix');
    const viewLocation = gl.getUniformLocation(program, 'u_viewMatrix');
    const modelLocation = gl.getUniformLocation(program, 'u_modelMatrix');
    const normalMatrixLocation = gl.getUniformLocation(program, 'u_normalMatrix');
    
    gl.uniformMatrix4fv(projectionLocation, false, state.projectionMatrix);
    gl.uniformMatrix4fv(viewLocation, false, state.viewMatrix);
    gl.uniformMatrix4fv(modelLocation, false, state.modelMatrix);
    gl.uniformMatrix4fv(normalMatrixLocation, false, state.normalMatrix);
    
    // Set texture (only if texture exists)
    if (texture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        const textureLocation = gl.getUniformLocation(program, 'u_texture');
        gl.uniform1i(textureLocation, 0);
    }
    
    // Set lighting uniforms
    const lightPositionLocation = gl.getUniformLocation(program, 'u_lightPosition');
    const lightColorLocation = gl.getUniformLocation(program, 'u_lightColor');
    const ambientLocation = gl.getUniformLocation(program, 'u_ambientIntensity');
    const diffuseLocation = gl.getUniformLocation(program, 'u_diffuseIntensity');
    const specularLocation = gl.getUniformLocation(program, 'u_specularIntensity');
    const shininessLocation = gl.getUniformLocation(program, 'u_shininess');
    const lightIntensityLocation = gl.getUniformLocation(program, 'u_lightIntensity');
    const viewPositionLocation = gl.getUniformLocation(program, 'u_viewPosition');
    
    gl.uniform3fv(lightPositionLocation, state.lighting.lightPosition);
    gl.uniform3fv(lightColorLocation, state.lighting.lightColor);
    gl.uniform1f(ambientLocation, state.lighting.ambientIntensity);
    gl.uniform1f(diffuseLocation, state.lighting.diffuseIntensity);
    gl.uniform1f(specularLocation, state.lighting.specularIntensity);
    gl.uniform1f(shininessLocation, state.lighting.shininess);
    gl.uniform1f(lightIntensityLocation, state.lighting.lightIntensity);
    
    // View position (camera position in world space)
    const viewPos = vec3.fromValues(0, 0, 5);
    gl.uniform3fv(viewPositionLocation, viewPos);
    
    // Bind index buffer and draw
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    
    requestAnimationFrame(render);
}

// ============================================================================
// Event Handlers
// ============================================================================

function setupEventListeners() {
    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mouseleave', handleMouseUp);
    canvas.addEventListener('wheel', handleMouseWheel, { passive: false });
    window.addEventListener('keydown', handleKeyboard);
    
    setupUIControls();
}

function handleMouseDown(event) {
    if (state.transformMode === 'rotate' || state.transformMode === 'move') {
        state.isDragging = true;
        state.autoRotate = false; // Disable auto-rotate when manually dragging
        const autoRotateToggle = document.getElementById('auto-rotate-toggle');
        if (autoRotateToggle) {
            autoRotateToggle.checked = false;
            document.getElementById('auto-rotate-value').textContent = 'OFF';
        }
        state.lastMouseX = event.clientX;
        state.lastMouseY = event.clientY;
    }
}

function handleMouseMove(event) {
    if (state.isDragging) {
        const deltaX = event.clientX - state.lastMouseX;
        const deltaY = event.clientY - state.lastMouseY;
        
        if (state.transformMode === 'rotate') {
            state.rotation.y += deltaX * 0.01;
            state.rotation.x += deltaY * 0.01;
        } else if (state.transformMode === 'move') {
            // Move mode: translate object based on mouse movement
            const moveSpeed = 0.01;
            state.translation[0] += deltaX * moveSpeed;
            state.translation[1] -= deltaY * moveSpeed; // Invert Y for intuitive movement
        }
        
        state.lastMouseX = event.clientX;
        state.lastMouseY = event.clientY;
    }
}

function handleMouseUp() {
    state.isDragging = false;
}

function handleMouseWheel(event) {
    event.preventDefault();
    // Increased sensitivity: changed from -0.01 to -0.02 (2x more sensitive)
    const delta = event.deltaY * -0.02;
    const currentScale = state.scale * 100; // Convert to percentage
    const newScale = Math.max(50, Math.min(200, currentScale + delta));
    state.scale = newScale / 100;
    
    // Update UI
    const scaleSlider = document.getElementById('scale-slider');
    const scaleValue = document.getElementById('scale-value');
    if (scaleSlider && scaleValue) {
        scaleSlider.value = Math.round(newScale);
        scaleValue.textContent = Math.round(newScale) + '%';
    }
}

function handleKeyboard(event) {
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

function setupUIControls() {
    // Transform mode buttons
    const modeButtons = document.querySelectorAll('.control-btn');
    modeButtons.forEach(button => {
        button.addEventListener('click', () => {
            modeButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            state.transformMode = button.dataset.mode;
        });
    });
    
    // Auto-rotation toggle
    const autoRotateToggle = document.getElementById('auto-rotate-toggle');
    const autoRotateValue = document.getElementById('auto-rotate-value');
    if (autoRotateToggle && autoRotateValue) {
        autoRotateToggle.addEventListener('change', (event) => {
            state.autoRotate = event.target.checked;
            autoRotateValue.textContent = state.autoRotate ? 'ON' : 'OFF';
        });
        // Set initial state
        autoRotateToggle.checked = state.autoRotate;
        autoRotateValue.textContent = state.autoRotate ? 'ON' : 'OFF';
    }
    
    // Scale slider
    const scaleSlider = document.getElementById('scale-slider');
    const scaleValue = document.getElementById('scale-value');
    if (scaleSlider && scaleValue) {
        scaleSlider.addEventListener('input', (e) => {
            const scalePercent = parseInt(e.target.value);
            state.scale = scalePercent / 100;
            scaleValue.textContent = scalePercent + '%';
        });
        // Set initial value
        scaleSlider.value = Math.round(state.scale * 100);
        scaleValue.textContent = Math.round(state.scale * 100) + '%';
    }
    
    // Update character name displays
    updateCharacterName();
    
    // Character selection buttons
    setupCharacterButtons();
    
    // Change texture button
    const changeTextureBtn = document.getElementById('changeTextureBtn');
    if (changeTextureBtn) {
        changeTextureBtn.addEventListener('click', changeTexture);
    }
    
    // Reset button
    const resetButton = document.getElementById('reset-button');
    if (resetButton) {
        resetButton.addEventListener('click', resetToDefaults);
    }
}

/**
 * Reset all settings to default values
 */
function resetToDefaults() {
    // Reset transformations
    state.rotation.x = defaultState.rotation.x;
    state.rotation.y = defaultState.rotation.y;
    vec3.copy(state.translation, defaultState.translation);
    state.scale = defaultState.scale;
    state.autoRotate = defaultState.autoRotate;
    
    // Reset lighting
    state.lighting.ambientIntensity = defaultState.lighting.ambientIntensity;
    state.lighting.diffuseIntensity = defaultState.lighting.diffuseIntensity;
    state.lighting.specularIntensity = defaultState.lighting.specularIntensity;
    state.lighting.shininess = defaultState.lighting.shininess;
    state.lighting.lightIntensity = defaultState.lighting.lightIntensity;
    state.lighting.lightColor = [...defaultState.lighting.lightColor];
    vec3.copy(state.lighting.lightPosition, defaultState.lighting.lightPosition);
    
    // Update UI elements
    const scaleSlider = document.getElementById('scale-slider');
    const scaleValue = document.getElementById('scale-value');
    if (scaleSlider && scaleValue) {
        scaleSlider.value = Math.round(state.scale * 100);
        scaleValue.textContent = Math.round(state.scale * 100) + '%';
    }
    
    const autoRotateToggle = document.getElementById('auto-rotate-toggle');
    const autoRotateValue = document.getElementById('auto-rotate-value');
    if (autoRotateToggle && autoRotateValue) {
        autoRotateToggle.checked = state.autoRotate;
        autoRotateValue.textContent = state.autoRotate ? 'ON' : 'OFF';
    }
    
    const lightIntensitySlider = document.getElementById('light-intensity-slider');
    const lightIntensityValue = document.getElementById('light-intensity-value');
    if (lightIntensitySlider && lightIntensityValue) {
        const percent = Math.round((state.lighting.lightIntensity - 0.5) * 100);
        lightIntensitySlider.value = percent;
        lightIntensityValue.textContent = percent + '%';
    }
    
    const ambientSlider = document.getElementById('ambient-intensity-slider');
    const ambientValue = document.getElementById('ambient-intensity-value');
    if (ambientSlider && ambientValue) {
        const percent = Math.round(state.lighting.ambientIntensity * 100);
        ambientSlider.value = percent;
        ambientValue.textContent = percent + '%';
    }
    
    const diffuseSlider = document.getElementById('diffuse-intensity-slider');
    const diffuseValue = document.getElementById('diffuse-intensity-value');
    if (diffuseSlider && diffuseValue) {
        const percent = Math.round(state.lighting.diffuseIntensity * 100);
        diffuseSlider.value = percent;
        diffuseValue.textContent = percent + '%';
    }
    
    const specularSlider = document.getElementById('specular-intensity-slider');
    const specularValue = document.getElementById('specular-intensity-value');
    if (specularSlider && specularValue) {
        const percent = Math.round(state.lighting.specularIntensity * 100);
        specularSlider.value = percent;
        specularValue.textContent = percent + '%';
    }
    
    const lightColorPicker = document.getElementById('light-color-picker');
    if (lightColorPicker) {
        const rgbToHex = (r, g, b) => {
            const toHex = (n) => {
                const hex = Math.round(n * 255).toString(16);
                return hex.length === 1 ? '0' + hex : hex;
            };
            return '#' + toHex(r) + toHex(g) + toHex(b);
        };
        lightColorPicker.value = rgbToHex(
            state.lighting.lightColor[0],
            state.lighting.lightColor[1],
            state.lighting.lightColor[2]
        );
    }
}

function updateCharacterName() {
    const character = characterData[currentCharacter] || characterData['lyara'];
    const nameDisplay = document.getElementById('character-name-display');
    const overlayName = document.getElementById('overlay-character-name');
    if (nameDisplay) nameDisplay.textContent = character.name;
    if (overlayName) overlayName.textContent = character.name;
}

/**
 * Setup character selection buttons
 */
function setupCharacterButtons() {
    const characterButtons = document.querySelectorAll('.character-btn');
    characterButtons.forEach(button => {
        button.addEventListener('click', () => {
            const characterId = button.dataset.character;
            if (characterId && characterData[characterId]) {
                switchCharacter(characterId);
            }
        });
    });
    
    // Update active button state
    updateCharacterButtonStates();
}

/**
 * Update active state of character buttons
 */
function updateCharacterButtonStates() {
    const characterButtons = document.querySelectorAll('.character-btn');
    characterButtons.forEach(button => {
        if (button.dataset.character === currentCharacter) {
            button.classList.add('active');
        } else {
            button.classList.remove('active');
        }
    });
}

/**
 * Switch to a different character model
 * @param {string} characterId - ID of the character to switch to
 */
async function switchCharacter(characterId) {
    if (!characterData[characterId] || characterId === currentCharacter) {
        return; // Invalid character or already selected
    }
    
    // Update current character
    currentCharacter = characterId;
    
    // Reset texture index to use original texture for new character
    currentTextureIndex = -1;
    
    // Update button states
    updateCharacterButtonStates();
    
    // Update character name displays
    updateCharacterName();
    
    // Reset transformations to defaults
    state.rotation.x = defaultState.rotation.x;
    state.rotation.y = defaultState.rotation.y;
    vec3.copy(state.translation, defaultState.translation);
    state.scale = defaultState.scale;
    
    // Update scale slider UI
    const scaleSlider = document.getElementById('scale-slider');
    const scaleValue = document.getElementById('scale-value');
    if (scaleSlider && scaleValue) {
        scaleSlider.value = Math.round(state.scale * 100);
        scaleValue.textContent = Math.round(state.scale * 100) + '%';
    }
    
    // Show loading indicator (optional - you can add a loading spinner)
    const overlayName = document.getElementById('overlay-character-name');
    if (overlayName) {
        const originalText = overlayName.textContent;
        overlayName.textContent = 'Loading...';
        
        try {
            // Load new character model
            await loadCharacterModel();
            
            // Restore name after loading
            updateCharacterName();
        } catch (error) {
            console.error('Error switching character:', error);
            overlayName.textContent = originalText;
        }
    } else {
        // Load new character model
        await loadCharacterModel();
    }
}

// ============================================================================
// Texture Switching
// ============================================================================

/**
 * Change texture to the next one in the available textures list
 * Cycles through: Original texture -> tex1.jpg -> tex2.jpg -> tex3.jpg -> Original...
 */
async function changeTexture() {
    // Prevent multiple simultaneous texture changes
    if (changeTexture.isLoading) {
        console.log('Texture change already in progress...');
        return;
    }
    
    changeTexture.isLoading = true;
    currentTextureIndex = (currentTextureIndex + 1) % (availableTextures.length + 1);
    
    try {
        console.log(`Changing texture to index: ${currentTextureIndex}`);
        
        if (currentTextureIndex === 0) {
            // First custom texture (tex1.jpg)
            console.log(`Loading texture: ${availableTextures[0]}`);
            await loadTextureFromImage(availableTextures[0]);
        } else if (currentTextureIndex === 1) {
            // Second custom texture (tex2.jpg)
            console.log(`Loading texture: ${availableTextures[1]}`);
            await loadTextureFromImage(availableTextures[1]);
        } else if (currentTextureIndex === 2) {
            // Third custom texture (tex3.jpg)
            console.log(`Loading texture: ${availableTextures[2]}`);
            await loadTextureFromImage(availableTextures[2]);
        } else {
            // Back to original texture (from MTL or procedural)
            currentTextureIndex = -1;
            const character = characterData[currentCharacter] || characterData['lyara'];
            console.log(`Reverting to original texture for ${character.name}`);
            
            // Check if we have a stored original texture for this character
            if (originalTextures[currentCharacter] !== undefined) {
                const originalTexturePath = originalTextures[currentCharacter];
                
                if (originalTexturePath === null) {
                    // Original was procedural texture
                    console.log('Restoring original procedural texture');
                    await initTexture();
                } else {
                    // Try to load the stored original texture
                    console.log(`Restoring original texture: ${originalTexturePath}`);
                    try {
                        await loadTextureFromImage(originalTexturePath);
                    } catch (textureError) {
                        // If original texture fails, try reloading from MTL
                        console.warn(`Stored original texture not found: ${originalTexturePath}, trying to reload from MTL`);
                        if (character.mtlFile) {
                            try {
                                const texturePath = await loadMTL(character.mtlFile);
                                if (texturePath) {
                                    await loadTextureFromImage(texturePath);
                                    // Update stored original texture
                                    originalTextures[currentCharacter] = texturePath;
                                } else {
                                    await initTexture();
                                    originalTextures[currentCharacter] = null;
                                }
                            } catch (mtlError) {
                                await initTexture();
                                originalTextures[currentCharacter] = null;
                            }
                        } else {
                            await initTexture();
                            originalTextures[currentCharacter] = null;
                        }
                    }
                }
            } else {
                // No stored original, try to load from MTL
                if (character.mtlFile) {
                    try {
                        const texturePath = await loadMTL(character.mtlFile);
                        if (texturePath) {
                            console.log(`Loading original texture from MTL: ${texturePath}`);
                            try {
                                await loadTextureFromImage(texturePath);
                                originalTextures[currentCharacter] = texturePath;
                            } catch (textureError) {
                                console.warn(`MTL texture file not found: ${texturePath}, using procedural texture`);
                                await initTexture();
                                originalTextures[currentCharacter] = null;
                            }
                        } else {
                            await initTexture();
                            originalTextures[currentCharacter] = null;
                        }
                    } catch (mtlError) {
                        console.warn(`Failed to load MTL file: ${character.mtlFile}, using procedural texture`);
                        await initTexture();
                        originalTextures[currentCharacter] = null;
                    }
                } else {
                    await initTexture();
                    originalTextures[currentCharacter] = null;
                }
            }
        }
        
        // Ensure texture is bound after loading (only if texture exists)
        if (texture) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            console.log(`Texture changed successfully to: ${currentTextureIndex === -1 ? 'Original' : availableTextures[currentTextureIndex]}`);
        } else {
            console.error('Texture is null after loading!');
        }
    } catch (error) {
        console.error('Error changing texture:', error);
        // Fallback to procedural texture on error
        await initTexture();
    } finally {
        changeTexture.isLoading = false;
    }
}

// ============================================================================
// Lighting Initialization
// ============================================================================

/**
 * Initialize lighting system
 * Sets up point light with Phong lighting model (ambient + diffuse + specular)
 * Point light: light comes from a specific position in world space
 * Phong lighting: combines ambient, diffuse (Lambert), and specular components
 */
function initLighting() {
    // Point light position in world space (x, y, z)
    // This represents where the light is located in the scene
    state.lighting.lightPosition = vec3.fromValues(2.0, 2.0, 2.0);
    
    // Light color (white light by default)
    state.lighting.lightColor = [1.0, 1.0, 1.0];
    
    // Ambient intensity: base lighting that affects all surfaces equally
    // Prevents completely black shadows
    state.lighting.ambientIntensity = 0.3;
    
    // Diffuse intensity: Lambertian reflectance coefficient
    // Controls how much the surface reflects light based on angle
    // Higher values = brighter diffuse lighting
    state.lighting.diffuseIntensity = 0.8;
    
    // Specular intensity: controls shininess/highlights (for Phong model)
    state.lighting.specularIntensity = 0.5;
    
    // Shininess: controls size of specular highlights (higher = smaller, sharper highlights)
    state.lighting.shininess = 32.0;
    
    // Overall light intensity multiplier
    state.lighting.lightIntensity = 1.0;
}

// ============================================================================
// Lighting Controls (UI)
// ============================================================================

/**
 * Setup UI controls for lighting parameters
 * Connects sliders and controls to lighting state
 */
function setupLightingControls() {
    // Light intensity slider (0-100% mapped to 0.5-1.5)
    const lightIntensitySlider = document.getElementById('light-intensity-slider');
    const lightIntensityValue = document.getElementById('light-intensity-value');
    if (lightIntensitySlider && lightIntensityValue) {
        lightIntensitySlider.addEventListener('input', (e) => {
            const percent = parseInt(e.target.value);
            state.lighting.lightIntensity = (percent / 100) + 0.5; // Map 0-100 to 0.5-1.5
            lightIntensityValue.textContent = percent + '%';
        });
        // Set initial value
        const initialPercent = Math.round((state.lighting.lightIntensity - 0.5) * 100);
        lightIntensitySlider.value = initialPercent;
        lightIntensityValue.textContent = initialPercent + '%';
    }
    
    // Ambient intensity slider (0-100% mapped to 0-1)
    const ambientSlider = document.getElementById('ambient-intensity-slider');
    const ambientValue = document.getElementById('ambient-intensity-value');
    if (ambientSlider && ambientValue) {
        ambientSlider.addEventListener('input', (e) => {
            const percent = parseInt(e.target.value);
            state.lighting.ambientIntensity = percent / 100;
            ambientValue.textContent = percent + '%';
        });
        // Set initial value
        const initialPercent = Math.round(state.lighting.ambientIntensity * 100);
        ambientSlider.value = initialPercent;
        ambientValue.textContent = initialPercent + '%';
    }
    
    // Diffuse intensity slider (0-100% mapped to 0-1)
    const diffuseSlider = document.getElementById('diffuse-intensity-slider');
    const diffuseValue = document.getElementById('diffuse-intensity-value');
    if (diffuseSlider && diffuseValue) {
        diffuseSlider.addEventListener('input', (e) => {
            const percent = parseInt(e.target.value);
            state.lighting.diffuseIntensity = percent / 100;
            diffuseValue.textContent = percent + '%';
        });
        // Set initial value
        const initialPercent = Math.round(state.lighting.diffuseIntensity * 100);
        diffuseSlider.value = initialPercent;
        diffuseValue.textContent = initialPercent + '%';
    }
    
    // Specular intensity slider (0-100% mapped to 0-1)
    const specularSlider = document.getElementById('specular-intensity-slider');
    const specularValue = document.getElementById('specular-intensity-value');
    if (specularSlider && specularValue) {
        specularSlider.addEventListener('input', (e) => {
            const percent = parseInt(e.target.value);
            state.lighting.specularIntensity = percent / 100;
            specularValue.textContent = percent + '%';
        });
        // Set initial value
        const initialPercent = Math.round(state.lighting.specularIntensity * 100);
        specularSlider.value = initialPercent;
        specularValue.textContent = initialPercent + '%';
    }
    
    // Light color picker
    const lightColorPicker = document.getElementById('light-color-picker');
    if (lightColorPicker) {
        // Convert RGB [0-1] to hex for color picker
        const rgbToHex = (r, g, b) => {
            const toHex = (n) => {
                const hex = Math.round(n * 255).toString(16);
                return hex.length === 1 ? '0' + hex : hex;
            };
            return '#' + toHex(r) + toHex(g) + toHex(b);
        };
        
        // Set initial color
        lightColorPicker.value = rgbToHex(
            state.lighting.lightColor[0],
            state.lighting.lightColor[1],
            state.lighting.lightColor[2]
        );
        
        lightColorPicker.addEventListener('input', (e) => {
            const hex = e.target.value;
            // Convert hex to RGB [0-1]
            const r = parseInt(hex.slice(1, 3), 16) / 255;
            const g = parseInt(hex.slice(3, 5), 16) / 255;
            const b = parseInt(hex.slice(5, 7), 16) / 255;
            state.lighting.lightColor = [r, g, b];
        });
    }
}

// ============================================================================
// Application Start
// ============================================================================

window.addEventListener('load', () => {
    if (!initWebGL()) {
        console.error('Failed to initialize WebGL');
    }
});
