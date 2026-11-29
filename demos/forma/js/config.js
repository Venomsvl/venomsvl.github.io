// ============================================================================
// Shared Configuration and Data
// ============================================================================

// Character data matching the reference
const characterData = {
    'asuka': { name: 'Asuka Renjou', color: [0.31, 0.82, 0.77] }, // cyan
    'lyara': { name: 'Lyara Veylith Arota', color: [0.7, 0.4, 0.9] }, // purple
    'takeru': { name: 'Takeru Hoshino', color: [0.4, 0.9, 0.7] } // emerald
};

// Default state values for reset functionality
// Note: vec3.create() and vec3.fromValues() will be called in gallery.js
const defaultState = {
    rotation: { x: 0, y: 0 },
    translation: [0, 0, 0],
    scale: 1.0,
    autoRotate: true,
    lighting: {
        ambientIntensity: 0.3,
        diffuseIntensity: 0.8,
        specularIntensity: 0.5,
        shininess: 32.0,
        lightIntensity: 1.0,
        lightColor: [1.0, 1.0, 1.0],
        lightPosition: [2.0, 2.0, 2.0]
    }
};

