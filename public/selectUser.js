document.getElementById('layout')?.addEventListener('click', () => {
  window.location.href = '/layout';
});

document.getElementById('dashboard')?.addEventListener('click', () => {
  window.location.href = '/dashboard';
});

document.getElementById('BackToHome')?.addEventListener('click', () => {
  window.location.href = '/home';
});

document.getElementById('profile')?.addEventListener('click', () => {
  window.location.href = '/profile';
});

document.getElementById('search')?.addEventListener('click', () => {
  window.location.href = '/repo/search';
});

document.getElementById('users')?.addEventListener('click', () => {
  window.location.href = '/repo/profile/view';
});

document.addEventListener('DOMContentLoaded', function () {
  const searchInput = document.getElementById('userSearch');
  const clearButton = document.getElementById('clearSearch');
  const userList = document.getElementById('userList');
  const noResults = document.getElementById('noResults');

  if (searchInput && userList) {
    // Search input event listener
    searchInput.addEventListener('input', function () {
      const searchTerm = this.value.toLowerCase().trim();
      const userCards = userList.querySelectorAll('.user-card');
      let visibleCount = 0;

      userCards.forEach(function (card) {
        const name = card.getAttribute('data-name') || '';
        const email = card.getAttribute('data-email') || '';

        if (searchTerm === '' || name.includes(searchTerm) || email.includes(searchTerm)) {
          card.style.display = 'block';
          visibleCount++;
        } else {
          card.style.display = 'none';
        }
      });

      // Show/hide no results message
      if (visibleCount === 0 && searchTerm !== '') {
        noResults.style.display = 'block';
      } else {
        noResults.style.display = 'none';
      }

      // Show/hide clear button
      if (searchTerm !== '') {
        clearButton.style.display = 'inline-block';
      } else {
        clearButton.style.display = 'none';
      }
    });

    // Clear button event listener
    if (clearButton) {
      clearButton.addEventListener('click', function () {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input'));
        searchInput.focus();
      });
    }

    // Enter key to focus on first visible result
    searchInput.addEventListener('keypress', function (e) {
      if (e.key === 'Enter') {
        const firstVisible = userList.querySelector('.user-card[style="display: block"], .user-card:not([style*="display: none"])');
        if (firstVisible) {
          firstVisible.click();
        }
      }
    });
  }

});
