document.getElementById('profile')?.addEventListener('click',()=>{
    window.location.href = '/profile';
});

document.getElementById('home')?.addEventListener('click',()=>{
    window.location.href = '/home';
});

document.getElementById('layout')?.addEventListener('click',()=>{
    window.location.href = '/layout';
});

document.getElementById('dashboard')?.addEventListener('click',()=>{
    window.location.href = '/dashboard';
});

document.getElementById('BackToHome')?.addEventListener('click',()=>{
    window.location.href = '/home';
});

document.getElementById('profiles')?.addEventListener('click',()=>{
    window.location.href = '/profile';
});

document.getElementById('search')?.addEventListener('click',()=>{
    window.location.href = '/repo/search';
});

document.getElementById('users')?.addEventListener('click',()=>{
    window.location.href = '/repo/profile/view';
});


document.getElementById('copy-link')?.addEventListener('click', () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      alert('Repository link copied to clipboard!');
    }).catch(err => {
      alert('Failed to copy link. Please copy manually.');
      console.error('Clipboard copy failed:', err);
    });
  });

document.addEventListener('DOMContentLoaded', function() {
    const toggleButtons = document.querySelectorAll('.password-toggle');

    toggleButtons.forEach(button => {
        // Find the closest password input within the same .password-container
        const passwordContainer = button.closest('.password-container');
        const passwordField = passwordContainer.querySelector('input[type="password"], input[type="text"]');
        
        // Set initial title
        button.setAttribute('title', 'Show password');

        button.addEventListener('click', function() {
            if (passwordField.type === 'password') {
                passwordField.type = 'text';
                button.textContent = '🙈';
                button.setAttribute('title', 'Hide password');
            } else {
                passwordField.type = 'password';
                button.textContent = '👁️';
                button.setAttribute('title', 'Show password');
            }
        });
    });
});

  document.addEventListener('DOMContentLoaded', function() {
    // Only initialize search if there are repositories
    const repoList = document.querySelector('ul');
    if (!repoList) return;
    
    // Show search container
    const searchContainer = document.getElementById('searchContainer');
    searchContainer.style.display = 'block';
    
    // Add class to repo items for easier targeting
    const repoItems = repoList.querySelectorAll('li');
    repoItems.forEach((item, index) => {
        item.classList.add('repo-item');
        const link = item.querySelector('a');
        const text = item.textContent.toLowerCase();
        item.setAttribute('data-search-text', text);
    });
    
    const searchInput = document.getElementById('repoSearch');
    const clearButton = document.getElementById('clearSearch');
    const searchIcon = document.getElementById('searchIcon');
    const noResults = document.getElementById('noResults');
    const searchStats = document.getElementById('searchStats');
    const totalRepos = repoItems.length;
    
    function updateSearchStats(visibleCount) {
        if (searchInput.value.trim()) {
            searchStats.textContent = `Showing ${visibleCount} of ${totalRepos} repositories`;
            searchStats.style.display = 'block';
        } else {
            searchStats.style.display = 'none';
        }
    }
    
    function performSearch() {
        const searchTerm = searchInput.value.toLowerCase().trim();
        let visibleCount = 0;
        
        if (searchTerm === '') {
            // Show all repositories
            repoItems.forEach(item => {
                item.classList.remove('hidden');
                visibleCount++;
            });
            noResults.style.display = 'none';
            clearButton.style.display = 'none';
            searchIcon.style.display = 'block';
        } else {
            // Filter repositories
            repoItems.forEach(item => {
                const searchText = item.getAttribute('data-search-text');
                
                if (searchText.includes(searchTerm)) {
                    item.classList.remove('hidden');
                    visibleCount++;
                } else {
                    item.classList.add('hidden');
                }
            });
            
            // Show/hide no results message
            if (visibleCount === 0) {
                noResults.style.display = 'block';
            } else {
                noResults.style.display = 'none';
            }
            
            clearButton.style.display = 'block';
            searchIcon.style.display = 'none';
        }
        
        updateSearchStats(visibleCount);
    }
    
    // Search as user types
    searchInput.addEventListener('input', performSearch);
    
    // Clear search functionality
    clearButton.addEventListener('click', function() {
        searchInput.value = '';
        performSearch();
        searchInput.focus();
    });
    
    // Clear search with Escape key
    searchInput.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            searchInput.value = '';
            performSearch();
        }
    });
    
    // Initialize stats
    updateSearchStats(totalRepos);
});
