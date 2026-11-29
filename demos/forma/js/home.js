// Home page functionality

document.addEventListener('DOMContentLoaded', () => {
    // Search toggle functionality
    const searchToggle = document.getElementById('search-toggle');
    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const searchClose = document.getElementById('search-close');
    
    searchToggle.addEventListener('click', () => {
        searchForm.classList.remove('hidden');
        searchInput.focus();
    });
    
    searchClose.addEventListener('click', () => {
        searchForm.classList.add('hidden');
        searchInput.value = '';
    });
    
    // Search form submission
    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = searchInput.value.trim();
        if (query) {
            // Check if query matches a character name or role
            const characterNames = ['asuka', 'lyara', 'takeru', 'tech warrior', 'energy specialist', 'stealth expert'];
            const isCharacterSearch = characterNames.some(name => 
                query.toLowerCase().includes(name.toLowerCase()) || 
                name.toLowerCase().includes(query.toLowerCase())
            );
            
            if (isCharacterSearch) {
                // Redirect to characters page
                window.location.href = `characters.html?search=${encodeURIComponent(query)}`;
            } else {
                // Redirect to guide page for other searches
                window.location.href = `guide.html?search=${encodeURIComponent(query)}`;
            }
        }
    });
    
    // Character card click handlers
    const characterCards = document.querySelectorAll('.character-card');
    characterCards.forEach(card => {
        // View Details button - must be set up first to prevent card click
        const viewBtn = card.querySelector('.card-view-btn');
        if (viewBtn) {
            viewBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                const character = card.dataset.character;
                if (character) {
                    window.location.href = `gallery.html?character=${character}`;
                }
            });
        }
        
        // Card click handler
        card.addEventListener('click', (e) => {
            // Don't navigate if clicking on the button
            if (e.target.closest('.card-view-btn')) {
                return;
            }
            const character = card.dataset.character;
            if (character) {
                window.location.href = `gallery.html?character=${character}`;
            }
        });
    });
});
