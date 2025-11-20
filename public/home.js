document.addEventListener('DOMContentLoaded', () => {
    console.log('home.js loaded at', new Date().toISOString());
    const socket = io();
    const chatForm = document.getElementById('chat-form');
    const messageInput = document.getElementById('message-input');
    const messagesDiv = document.getElementById('messages');
    const errorMessageDiv = document.getElementById('error-message');

    // Validate DOM elements
    if (!chatForm || !messageInput || !messagesDiv || !errorMessageDiv) {
        console.error('Chat elements missing:', {
            chatForm: !!chatForm,
            messageInput: !!messageInput,
            messagesDiv: !!messagesDiv,
            errorMessageDiv: !!errorMessageDiv
        });
        errorMessageDiv.textContent = 'Chat interface failed to load. Please try again.';
        return;
    }

    const userName = document.querySelector('h1').textContent.split(', ')[1]?.split(' on')[0] || 'Guest';
    console.log('User name extracted:', userName);

    // Track displayed message IDs to prevent duplicates
    const displayedMessages = new Set();

    // Clear existing listeners to prevent duplicates
    socket.off('connect').on('connect', () => {
        console.log('Socket.IO connected, requesting chat history');
        socket.emit('loadChatHistory');
    });

    socket.off('chatHistory').on('chatHistory', (messages) => {
        console.log('Received chat history:', messages.length, 'messages');
        messagesDiv.innerHTML = ''; // Clear DOM
        displayedMessages.clear(); // Clear tracked IDs
        messages.forEach((message, index) => {
            if (!message._id) {
                console.warn(`Message ${index} missing _id:`, message);
                return;
            }
            if (!displayedMessages.has(message._id)) {
                console.log(`Rendering message ${index}:`, message.content, new Date(message.timestamp).toISOString());
                displayMessage(message);
                displayedMessages.add(message._id);
            }
        });
        verifyMessageOrder();
    });

    socket.off('newMessage').on('newMessage', (message) => {
        if (!message._id) {
            console.warn('New message missing _id:', message);
            return;
        }
        if (!displayedMessages.has(message._id)) {
            console.log('New message received:', message.content, new Date(message.timestamp).toISOString());
            displayMessage(message);
            displayedMessages.add(message._id);
            verifyMessageOrder();
        } else {
            console.log('Duplicate message ignored:', message._id);
        }
    });

    // Prevent duplicate form listeners
    chatForm.removeEventListener('submit', handleSubmit);
    chatForm.addEventListener('submit', handleSubmit);

    const resetButton = document.getElementById('reset-button');
    if (!resetButton) {
        console.error('Reset button missing');
        if (errorMessageDiv) {
            errorMessageDiv.textContent = 'Reset button not found. Please try again.';
        }
        return;
    }

    resetButton.removeEventListener('click', handleReset);
    resetButton.addEventListener('click', handleReset);

    function handleReset(e) {
        e.preventDefault();
        console.log('Reset button clicked, sending reset request');
        socket.emit('resetMessages');
    }

    socket.off('messagesReset').on('messagesReset', (data) => {
        console.log('All messages reset', data);
        messagesDiv.innerHTML = '';
        displayedMessages.clear();
        errorMessageDiv.textContent = data.deletedCount === 0 ? 'No opinions to clear.' : 'All opinions have been cleared.';
    });

    function handleSubmit(e) {
        e.preventDefault();
        const content = messageInput.value.trim();
        if (content) {
            console.log('Sending message:', { sender: userName, content });
            socket.emit('sendMessage', { sender: userName, content });
            messageInput.value = '';
            errorMessageDiv.textContent = '';

            // Auto-refresh after short delay (to ensure message is processed)
            setTimeout(() => {
                location.reload(); // or window.location.reload();
            }, 500); // delay 500ms before refresh
        } else {
            errorMessageDiv.textContent = 'Please enter an opinion.';
        }
    }


    function displayMessage(message) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message');
        messageElement.setAttribute('data-timestamp', message.timestamp);
        messageElement.setAttribute('data-id', message._id);
        messageElement.innerHTML = `<strong>${message.sender}</strong> (${new Date(message.timestamp).toLocaleTimeString()}): ${message.content.replace(/\n/g, '<br>')}`;

        messagesDiv.prepend(messageElement); // Newest at top
        messagesDiv.scrollTop = 0;
    }


    function verifyMessageOrder() {
        const messageElements = messagesDiv.querySelectorAll('.message');
        const timestamps = Array.from(messageElements).map(el => new Date(el.getAttribute('data-timestamp')).getTime());
        const isSorted = timestamps.every((ts, i) => i === 0 || ts >= timestamps[i - 1]);
        console.log('Message order correct (newest first):', isSorted, timestamps.map(ts => new Date(ts).toISOString()));
        if (!isSorted) {
            // console.warn('Incorrect message order detected');
            // errorMessageDiv.textContent = 'Messages out of order. Retrying...';
            socket.emit('loadChatHistory'); // Retry loading history
        }
    }
});