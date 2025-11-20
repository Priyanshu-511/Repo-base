document.getElementById('login')?.addEventListener('click',()=>{
    window.location.href='/';
})

document.getElementById('signup')?.addEventListener('click',()=>{
    window.location.href='/signup';
})

document.addEventListener('DOMContentLoaded', function() {
    const toggleButton = document.querySelector('.password-toggle');
    toggleButton.setAttribute('title', 'Show password');

    toggleButton.addEventListener('click', function() {
        const passwordField = document.getElementById('password');
        if (passwordField.type === 'password') {
            passwordField.type = 'text';
            toggleButton.textContent = '🙈';
            toggleButton.setAttribute('title', 'Hide password');
        } else {
            passwordField.type = 'password';
            toggleButton.textContent = '👁️';
            toggleButton.setAttribute('title', 'Show password');
        }
    });
});
