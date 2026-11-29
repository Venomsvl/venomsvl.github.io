// Characters data - Only 3 characters as requested
const charactersData = [
    {
        id: 'asuka',
        name: 'Asuka Renjou',
        role: 'Tech Warrior',
        rarity: 'Epic',
        stats: { power: 85, speed: 95, defense: 70 },
        gradient: 'from-cyan-500 to-blue-600',
        model: './models/some-girl.obj'
    },
    {
        id: 'lyara',
        name: 'Lyara Veylith Arota',
        role: 'Energy Specialist',
        rarity: 'Legendary',
        stats: { power: 95, speed: 80, defense: 90 },
        gradient: 'from-purple-500 to-pink-600',
        model: './models/ena.gltf'
    },
    {
        id: 'takeru',
        name: 'Takeru Hoshino',
        role: 'Stealth Expert',
        rarity: 'Legendary',
        stats: { power: 80, speed: 75, defense: 95 },
        gradient: 'from-emerald-500 to-cyan-600'
    }
];

let currentView = 'grid';
let currentFilter = 'all';
let filteredCharacters = [...charactersData];

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
    // Check for search query in URL
    const urlParams = new URLSearchParams(window.location.search);
    const searchQuery = urlParams.get('search');
    if (searchQuery) {
        document.getElementById('search-input').value = searchQuery;
        filteredCharacters = charactersData.filter(char => 
            char.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            char.role.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }
    
    renderCharacters();
    setupEventListeners();
    updateResultsCount();
});

function setupEventListeners() {
    // View toggle
    document.getElementById('grid-view-btn').addEventListener('click', () => {
        currentView = 'grid';
        updateViewToggle();
        renderCharacters();
    });
    
    document.getElementById('list-view-btn').addEventListener('click', () => {
        currentView = 'list';
        updateViewToggle();
        renderCharacters();
    });
    
    // Rarity filter
    document.getElementById('rarity-filter').addEventListener('change', (e) => {
        currentFilter = e.target.value;
        applyFilters();
    });
    
    // Search functionality
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', () => {
        applyFilters();
    });
}

function updateViewToggle() {
    document.getElementById('grid-view-btn').classList.toggle('active', currentView === 'grid');
    document.getElementById('list-view-btn').classList.toggle('active', currentView === 'list');
}

function applyFilters() {
    filteredCharacters = charactersData.filter(char => {
        if (currentFilter === 'all') return true;
        return char.rarity.toLowerCase() === currentFilter;
    });
    
    const searchQuery = document.getElementById('search-input').value.trim().toLowerCase();
    if (searchQuery) {
        filteredCharacters = filteredCharacters.filter(char => 
            char.name.toLowerCase().includes(searchQuery) ||
            char.role.toLowerCase().includes(searchQuery)
        );
    }
    
    renderCharacters();
    updateResultsCount();
}

function updateResultsCount() {
    document.getElementById('results-number').textContent = filteredCharacters.length;
    document.getElementById('total-number').textContent = charactersData.length;
}

function renderCharacters() {
    const container = document.getElementById('characters-container');
    const noResults = document.getElementById('no-results');
    
    container.className = `characters-grid ${currentView}-view`;
    container.innerHTML = '';
    
    if (filteredCharacters.length === 0) {
        noResults.classList.remove('hidden');
        return;
    }
    
    noResults.classList.add('hidden');
    
    filteredCharacters.forEach(char => {
        const item = document.createElement('div');
        item.className = 'character-item';
        item.dataset.character = char.id;
        
        if (currentView === 'grid') {
            item.innerHTML = `
                <div class="character-image">
                    <div class="character-geometric">
                        <div class="geometric-circle geometric-circle-1"></div>
                        <div class="geometric-circle geometric-circle-2"></div>
                        <div class="geometric-circle geometric-circle-3"></div>
                    </div>
                    <span class="character-rarity ${char.rarity.toLowerCase()}">${char.rarity}</span>
                </div>
                <div class="character-info">
                    <p class="character-role">${char.role}</p>
                    <h3 class="character-name">${char.name}</h3>
                    <div class="character-stats">
                        <div class="stat-item">
                            <span class="stat-label">POWER</span>
                            <div class="stat-bar">
                                <div class="stat-bar-fill" style="width: ${char.stats.power}%"></div>
                            </div>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">SPEED</span>
                            <div class="stat-bar">
                                <div class="stat-bar-fill" style="width: ${char.stats.speed}%"></div>
                            </div>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">DEFENSE</span>
                            <div class="stat-bar">
                                <div class="stat-bar-fill" style="width: ${char.stats.defense}%"></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="character-hover-indicator"></div>
            `;
        } else {
            item.innerHTML = `
                <div class="character-image">
                    <div class="character-geometric"></div>
                </div>
                <div class="character-info">
                    <div class="character-name-row">
                        <h3 class="character-name">${char.name}</h3>
                        <span class="character-rarity ${char.rarity.toLowerCase()}">${char.rarity}</span>
                    </div>
                    <p class="character-description">${char.role}</p>
                </div>
                <div class="character-stats">
                    <div class="stat-item">
                        <span class="stat-label">Power</span>
                        <span class="stat-value">${char.stats.power}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Speed</span>
                        <span class="stat-value">${char.stats.speed}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Defense</span>
                        <span class="stat-value">${char.stats.defense}</span>
                    </div>
                </div>
                <div class="character-arrow">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M5 12h14M12 5l7 7-7 7"/>
                    </svg>
                </div>
            `;
        }
        
        item.addEventListener('click', () => {
            window.location.href = `gallery.html?character=${char.id}`;
        });
        
        container.appendChild(item);
    });
}
