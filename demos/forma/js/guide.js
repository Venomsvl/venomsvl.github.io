// Guide page functionality
document.addEventListener('DOMContentLoaded', () => {
    // Search toggle functionality
    const searchToggle = document.getElementById('search-toggle');
    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const searchClose = document.getElementById('search-close');
    
    if (searchToggle && searchForm && searchInput && searchClose) {
        // Check for search query in URL
        const urlParams = new URLSearchParams(window.location.search);
        const searchQuery = urlParams.get('search');
        if (searchQuery) {
            searchForm.classList.remove('hidden');
            searchInput.value = searchQuery;
            searchGuideContent(searchQuery.toLowerCase());
            // Scroll to first result after a short delay
            setTimeout(() => {
                const firstResult = document.querySelector('.search-highlight');
                if (firstResult) {
                    firstResult.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 100);
        }
        
        searchToggle.addEventListener('click', () => {
            searchForm.classList.remove('hidden');
            searchInput.focus();
        });
        
        searchClose.addEventListener('click', () => {
            searchForm.classList.add('hidden');
            searchInput.value = '';
            clearSearchHighlights();
            // Remove search param from URL
            const url = new URL(window.location);
            url.searchParams.delete('search');
            window.history.replaceState({}, '', url);
        });
        
        // Search functionality
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim().toLowerCase();
            if (query) {
                searchGuideContent(query);
                // Update URL without reload
                const url = new URL(window.location);
                url.searchParams.set('search', query);
                window.history.replaceState({}, '', url);
            } else {
                clearSearchHighlights();
                // Remove search param from URL
                const url = new URL(window.location);
                url.searchParams.delete('search');
                window.history.replaceState({}, '', url);
            }
        });
        
        // Search form submission
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const query = searchInput.value.trim().toLowerCase();
            if (query) {
                searchGuideContent(query);
                // Scroll to first result
                setTimeout(() => {
                    const firstResult = document.querySelector('.search-highlight');
                    if (firstResult) {
                        firstResult.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }, 100);
            }
        });
    }
    
    // Search guide content function
    function searchGuideContent(query) {
        clearSearchHighlights();
        
        if (!query) return;
        
        // Search in all text content
        const searchableElements = document.querySelectorAll('.guide-section p, .guide-section h2, .guide-section h3, .control-card p, .control-card h3, .feature-card p, .feature-card h3, .tip-item p');
        
        let foundResults = false;
        
        searchableElements.forEach(element => {
            const text = element.textContent.toLowerCase();
            if (text.includes(query)) {
                foundResults = true;
                // Highlight the parent section
                const section = element.closest('.guide-section');
                if (section) {
                    section.classList.add('search-result');
                }
                
                // Highlight matching text
                highlightText(element, query);
            }
        });
        
        // Show/hide sections based on search
        const allSections = document.querySelectorAll('.guide-section');
        allSections.forEach(section => {
            if (foundResults) {
                if (section.classList.contains('search-result')) {
                    section.style.display = 'block';
                } else {
                    section.style.display = 'none';
                }
            } else {
                section.style.display = 'block';
            }
        });
        
        // Show no results message
        let noResultsMsg = document.getElementById('search-no-results');
        if (!foundResults && query) {
            if (!noResultsMsg) {
                noResultsMsg = document.createElement('div');
                noResultsMsg.id = 'search-no-results';
                noResultsMsg.className = 'search-no-results';
                noResultsMsg.textContent = `No results found for "${query}"`;
                const guideContent = document.querySelector('.guide-content');
                if (guideContent) {
                    guideContent.insertBefore(noResultsMsg, guideContent.firstChild);
                }
            }
        } else if (noResultsMsg) {
            noResultsMsg.remove();
        }
    }
    
    // Highlight text in element
    function highlightText(element, query) {
        const text = element.textContent;
        const regex = new RegExp(`(${query})`, 'gi');
        const highlighted = text.replace(regex, '<mark class="search-highlight">$1</mark>');
        
        if (highlighted !== text) {
            const temp = document.createElement('div');
            temp.innerHTML = highlighted;
            element.innerHTML = temp.innerHTML;
        }
    }
    
    // Clear search highlights
    function clearSearchHighlights() {
        // Remove all highlights
        document.querySelectorAll('.search-highlight').forEach(highlight => {
            const parent = highlight.parentNode;
            parent.replaceChild(document.createTextNode(highlight.textContent), highlight);
            parent.normalize();
        });
        
        // Remove search-result class
        document.querySelectorAll('.search-result').forEach(section => {
            section.classList.remove('search-result');
            section.style.display = 'block';
        });
        
        // Remove no results message
        const noResultsMsg = document.getElementById('search-no-results');
        if (noResultsMsg) {
            noResultsMsg.remove();
        }
    }
    
    // Smooth scroll for TOC links
    const tocLinks = document.querySelectorAll('.toc-link');
    const sections = document.querySelectorAll('.guide-section');
    
    tocLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('href').substring(1);
            const targetSection = document.getElementById(targetId);
            
            if (targetSection) {
                targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
    
    // Update active TOC link on scroll
    function updateActiveTOC() {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 120;
            const sectionHeight = section.offsetHeight;
            if (window.pageYOffset >= sectionTop && window.pageYOffset < sectionTop + sectionHeight) {
                current = section.getAttribute('id');
            }
        });
        
        tocLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    }
    
    window.addEventListener('scroll', updateActiveTOC);
    updateActiveTOC();
});
