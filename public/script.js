const API_BASE_URL = 'http://192.168.1.202:8080';

const chatMessages = document.getElementById('chat-messages');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const stopBtn = document.getElementById('stop-btn');
const pageTitle = document.getElementById('page-title');
const currentModelInfo = document.getElementById('current-model-info');
const modelPopover = document.getElementById('model-popover');
const modelList = document.getElementById('model-list');
const historyList = document.getElementById('history-list');

let currentModel = '';

// Initialize Lucide icons
function updateIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Auto-expand textarea
userInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = (this.scrollHeight) + 'px';
    const hasText = this.value.trim() !== '';
    sendBtn.disabled = !hasText || !currentModel;
    
    if (hasText && currentModel) {
        sendBtn.classList.remove('text-gray-300');
        sendBtn.classList.add('text-blue-600');
    } else {
        sendBtn.classList.add('text-gray-300');
        sendBtn.classList.remove('text-blue-600');
    }
});

// Model Popover Logic
currentModelInfo.parentElement.addEventListener('click', (e) => {
    e.stopPropagation();
    modelPopover.classList.toggle('hidden');
});

document.addEventListener('click', () => {
    modelPopover.classList.add('hidden');
});

modelPopover.addEventListener('click', (e) => e.stopPropagation());

// Fetch available models
async function fetchModels() {
    try {
        const response = await fetch(`${API_BASE_URL}/models`);
        if (response.ok) {
            const data = await response.json();
            const models = Array.isArray(data) ? data : (data.models || []);
            renderModels(models);
        }
    } catch (error) {
        console.error('Failed to fetch models:', error);
        modelList.innerHTML = '<div class="p-2 text-red-500 text-xs">Error loading models</div>';
    }
}

function renderModels(models) {
    if (models.length === 0) {
        modelList.innerHTML = '<div class="p-2 text-gray-500 text-xs">No models found</div>';
        return;
    }

    modelList.innerHTML = '';
    models.forEach(model => {
        const btn = document.createElement('button');
        btn.className = 'w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm transition-colors flex items-center justify-between';
        btn.innerHTML = `
            <span>${model}</span>
            ${model === currentModel ? '<i data-lucide="check" class="w-4 h-4 text-blue-600"></i>' : ''}
        `;
        btn.onclick = () => selectModel(model);
        modelList.appendChild(btn);
    });
    updateIcons();

    if (!currentModel && models.length > 0) {
        selectModel(models[0]);
    }
}

function selectModel(modelName) {
    currentModel = modelName;
    currentModelInfo.textContent = modelName;
    modelPopover.classList.add('hidden');
    
    // Refresh checkmarks
    const btns = modelList.querySelectorAll('button');
    btns.forEach(btn => {
        const span = btn.querySelector('span');
        if (span.textContent === modelName) {
            if (!btn.querySelector('.lucide-check')) {
                btn.innerHTML += '<i data-lucide="check" class="w-4 h-4 text-blue-600"></i>';
            }
        } else {
            const check = btn.querySelector('.lucide-check');
            if (check) check.remove();
        }
    });
    updateIcons();
}

function addMessage(text, isBot = false) {
    const messageContainer = document.createElement('div');
    messageContainer.className = 'w-full max-w-3xl flex gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300';
    
    if (isBot) {
        messageContainer.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-400 flex-shrink-0 flex items-center justify-center">
                <i data-lucide="sparkles" class="w-5 h-5 text-white"></i>
            </div>
            <div class="flex-1 space-y-2 pt-1">
                <div class="prose prose-sm max-w-none text-gray-800 leading-relaxed">
                    ${text.replace(/\n/g, '<br>')}
                </div>
            </div>
        `;
    } else {
        messageContainer.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-gray-900 flex-shrink-0 flex items-center justify-center text-xs font-bold text-white">
                PH
            </div>
            <div class="flex-1 bg-gray-100 rounded-2xl px-4 py-2 text-gray-800">
                ${text}
            </div>
        `;
    }

    chatMessages.appendChild(messageContainer);
    updateIcons();
    chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'smooth' });
}

async function sendMessage() {
    const prompt = userInput.value.trim();
    if (!prompt || !currentModel) return;

    // Change title if first message
    if (chatMessages.children.length < 5) { // Just a heuristic
        pageTitle.textContent = prompt.length > 40 ? prompt.substring(0, 37) + '...' : prompt;
        // Update sidebar
        const historyBtn = historyList.querySelector('.sidebar-item-active');
        if (historyBtn) historyBtn.textContent = pageTitle.textContent;
    }

    addMessage(prompt, false);
    userInput.value = '';
    userInput.style.height = 'auto';
    sendBtn.disabled = true;
    sendBtn.classList.add('hidden');
    stopBtn.classList.remove('hidden');

    // Live Thinking indicator
    const thinkingId = 'thinking-' + Date.now();
    const thinkingContainer = document.createElement('div');
    thinkingContainer.id = thinkingId;
    thinkingContainer.className = 'w-full max-w-3xl flex gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500';
    thinkingContainer.innerHTML = `
        <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-400 flex-shrink-0 flex items-center justify-center">
            <i data-lucide="sparkles" class="w-5 h-5 text-white"></i>
        </div>
        <div class="flex-1 space-y-3 pt-1">
            <div class="flex items-center gap-2">
                <span class="text-sm thinking-text-gradient">Thinking...</span>
            </div>
            <div class="space-y-2">
                <div class="h-2.5 w-full thinking-gradient rounded-full"></div>
                <div class="h-2.5 w-4/6 thinking-gradient rounded-full"></div>
            </div>
        </div>
    `;
    chatMessages.appendChild(thinkingContainer);
    updateIcons();
    chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'smooth' });

    try {
        const response = await fetch(`${API_BASE_URL}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                prompt: prompt,
                modelName: currentModel
            })
        });

        document.getElementById(thinkingId).remove();

        if (!response.ok) {
            addMessage(`Error: ${response.statusText}`, true);
            return;
        }

        const messageContainer = document.createElement('div');
        messageContainer.className = 'w-full max-w-3xl flex gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300';
        messageContainer.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-400 flex-shrink-0 flex items-center justify-center">
                <i data-lucide="sparkles" class="w-5 h-5 text-white"></i>
            </div>
            <div class="flex-1 space-y-2 pt-1">
                <div class="prose prose-sm max-w-none text-gray-800 leading-relaxed message-content">
                </div>
            </div>
        `;
        chatMessages.appendChild(messageContainer);
        updateIcons();
        const contentDiv = messageContainer.querySelector('.message-content');
        let fullText = '';

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const dataStr = line.replace('data: ', '').trim();
                    if (!dataStr) continue;
                    try {
                        const data = JSON.parse(dataStr);
                        if (data.reply) {
                            fullText += data.reply;
                            contentDiv.innerHTML = fullText.replace(/\n/g, '<br>');
                            chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'auto' });
                        } else if (data.error) {
                            fullText += `\n[Error: ${data.error}]`;
                            contentDiv.innerHTML = fullText.replace(/\n/g, '<br>');
                        }
                    } catch (e) {
                        console.error('Error parsing JSON chunk:', e);
                    }
                }
            }
        }
        sendBtn.classList.remove('hidden');
        stopBtn.classList.add('hidden');
    } catch (error) {
        if (document.getElementById(thinkingId)) {
            document.getElementById(thinkingId).remove();
        }
        addMessage('Error: Failed to connect to AI server.', true);
        console.error('Chat error:', error);
        sendBtn.classList.remove('hidden');
        stopBtn.classList.add('hidden');
    }
}

// Event Listeners
userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

sendBtn.addEventListener('click', sendMessage);

stopBtn.addEventListener('click', async () => {
    try {
        await fetch(`${API_BASE_URL}/stop`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ modelName: currentModel })
        });
    } catch (error) {
        console.error('Failed to stop AI generation:', error);
    }
});

// Initial Load
fetchModels();
updateIcons();
