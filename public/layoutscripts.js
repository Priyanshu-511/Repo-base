document.addEventListener('DOMContentLoaded', function() {
    console.log('Script loaded');

    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');
    const sendButton = chatForm?.querySelector('button');

    console.log('Elements found:', { chatForm, chatInput, chatMessages, sendButton });

    // Fallback for missing critical elements
    if (!chatForm || !chatInput || !chatMessages) {
        console.error('Critical chat elements missing:', { chatForm, chatInput, chatMessages });
        document.body.innerHTML += '<div style="color: red; text-align: center; margin: 1rem;">Chat interface failed to load. Please refresh the page.</div>';
        return;
    }

    // Format text with basic Markdown-like styling
    function formatText(text, isUserMessage = false) {
        let formatted = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;")
            .replace(/\n/g, '<br>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/__(.*?)__/g, '<strong>$1</strong>')
            .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
            .replace(/(?<!_)_([^_]+)_(?!_)/g, '<em>$1</em>')
            .replace(/^[\-\*]\s+(.+)$/gm, '<div style="margin: 0.3rem 0;">• $1</div>')
            .replace(/^\d+\.\s+(.+)$/gm, '<div style="margin: 0.3rem 0; margin-left: 1rem;">$1</div>')
            .replace(/```(\w+)?\s*([\s\S]*?)```/g, (match, lang, code) => {
                lang = lang || 'code';
                return `<pre class="code-block"><code class="language-${lang}">${code}</code><span class="code-language">${lang}</span><button class="copy-button">Copy</button></pre>`;
            })
            .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
        return formatted;
    }

    function getCurrentTime() {
        const now = new Date();
        return now.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    }

    function updateChatStatus(status) {
        console.log('Status update:', status);
        const statusElement = document.querySelector('.chat-status');
        if (statusElement) {
            statusElement.textContent = status;
        }
    }

    function addMessageToChat(type, sender, message) {
        console.log('Adding message:', { type, sender, message });

        const fragment = document.createDocumentFragment();
        const messageDiv = document.createElement('div');
        messageDiv.className = `message chat-message ${type}`;

        const timestamp = getCurrentTime();
        const formattedMessage = formatText(message, type === 'user');

        let avatarContent = type === 'user' ? '👤' : type === 'ai' ? '🤖' : 'ℹ️';

        messageDiv.innerHTML = `
            <div class="message-info ${type}" aria-label="${sender} message">
                <div class="sender-avatar ${type}">${avatarContent}</div>
                <span class="sender-name">${sender}</span>
                <span class="message-time">${timestamp}</span>
            </div>
            <div class="message-bubble ${type}">
                ${formattedMessage}
            </div>
        `;

        fragment.appendChild(messageDiv);
        chatMessages.appendChild(fragment);
        attachCopyButtons(messageDiv);
        debounceScroll();

        if (type === 'ai') {
            playNotificationSound();
        }
    }

    function attachCopyButtons(messageElement) {
        const copyButtons = messageElement.querySelectorAll('.copy-button');
        copyButtons.forEach(button => {
            button.addEventListener('click', function() {
                // Target the <code> element directly, which is the first child of the <pre> (codeBlock)
                const codeBlock = this.parentElement.querySelector('code');
                const codeText = codeBlock.textContent.trim(); // Trim to remove extra whitespace

                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(codeText).then(() => {
                        this.textContent = 'Copied!';
                        setTimeout(() => this.textContent = 'Copy', 2000);
                    }).catch(err => {
                        console.error('Clipboard API failed:', err);
                        alert('Failed to copy text. Please copy manually.');
                    });
                } else {
                    alert('Copy to clipboard not supported. Please copy manually.');
                }
            });
        });
    }

    function debounce(func, wait) {
        let timeout;
        return function (...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    const debounceScroll = debounce(() => {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }, 100);

    function showTypingIndicator() {
        hideTypingIndicator();
        const typingDiv = document.createElement('div');
        typingDiv.id = 'typing-indicator';
        typingDiv.className = 'typing-indicator';
        typingDiv.style.display = 'flex';
        typingDiv.innerHTML = `
            <div class="message-info ai" aria-label="NodAI typing">
                <div class="sender-avatar ai">🤖</div>
                <span class="sender-name">NodAI</span>
                <span class="message-time">typing...</span>
            </div>
            <div class="typing-bubble">
                <div class="typing-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>
        `;
        chatMessages.appendChild(typingDiv);
        debounceScroll();
    }

    function hideTypingIndicator() {
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    function playNotificationSound() {
        try {
            const audio = new Audio('/sounds/notification.mp3');
            audio.play().catch(err => {
                console.log('Audio playback failed:', err.message);
            });
        } catch (error) {
            console.log('Audio notification not available:', error.message);
        }
    }

    chatForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        console.log('Form submitted');

        const message = chatInput.value.trim();
        console.log('Message:', message);

        if (!message) {
            console.log('Empty message, returning');
            return;
        }

        // Disable form while sending
        chatInput.disabled = true;
        if (sendButton) sendButton.disabled = true;

        // Add user message
        addMessageToChat('user', 'You', message);
        chatInput.value = '';
        chatInput.style.height = 'auto';

        // Show typing indicator
        showTypingIndicator();
        updateChatStatus('NodAI is typing...');

        // Fix 1: Send 'message' instead of 'content' to match backend expectation
        const requestData = {
            message: message // Changed from 'content' to 'message'
        };

        console.log('Sending request:', requestData);

        try {
            const response = await fetch('/chat/api', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestData)
            });

            console.log('Response status:', response.status);

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Response error text:', errorText);
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('Response data:', data);

            hideTypingIndicator();
            updateChatStatus('Online');

            if (data.reply) {
                setTimeout(() => {
                    addMessageToChat('ai', 'NodAI', data.reply);
                }, 500);
            } else if (data.error) {
                console.error('API error:', data.error, data.details);
                addMessageToChat('system', 'System', `Error: ${data.error}${data.details ? ` - ${data.details}` : ''}`);
                // Fix 2: Better error message for rate limiting
                if (data.error.includes('Too many requests') || data.error.includes('Rate limit')) {
                    addMessageToChat('system', 'System', 'You\'re sending messages too quickly. Please wait a moment.');
                }
            } else {
                console.log('No reply in response');
                addMessageToChat('system', 'System', 'No response received from AI');
            }
        } catch (error) {
            console.error('Chat error:', error);
            hideTypingIndicator();
            updateChatStatus('Connection error');
            
            // Fix 3: Better error handling with specific messages
            let errorMessage = 'Unable to send message';
            if (error.message.includes('Failed to fetch')) {
                errorMessage = 'Network error - please check your connection';
            } else if (error.message.includes('500')) {
                errorMessage = 'Server error - please try again';
            } else if (error.message.includes('429')) {
                errorMessage = 'Too many requests - please wait a moment';
            }
            
            addMessageToChat('system', 'System', `${errorMessage}: ${error.message}`);
        } finally {
            chatInput.disabled = false;
            if (sendButton) sendButton.disabled = false;
            chatInput.focus();
        }
    });

    chatInput.addEventListener('input', function() {
        this.scrollTop = 0;
    });

    chatInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!chatInput.disabled && chatInput.value.trim()) {
                chatForm.dispatchEvent(new Event('submit'));
            }
        }
    });

    chatInput.focus();
    updateChatStatus('Online');

    if (chatMessages.children.length === 0) {
        setTimeout(() => {
            addMessageToChat('ai', 'NodAI', 'Hello! 👋 I\'m here to help you. Feel free to ask me anything!');
        }, 1000);
    }

    let lastErrorTime = 0;
    window.addEventListener('unhandledrejection', function(event) {
        console.error('Unhandled promise rejection:', event.reason);
        const now = Date.now();
        if (now - lastErrorTime > 2000) {
            lastErrorTime = now;
            addMessageToChat('system', 'System', 'An unexpected error occurred. Please try again.');
        }
    });
});