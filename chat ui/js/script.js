// Per-user message storage and rendering
const messagesMap = new Map(); // key: userId (string), value: array of messages
let selectedUserId = null;

// --- localStorage helpers ---
const STORAGE_KEY_MESSAGES = 'chat_messages_v1';
const STORAGE_KEY_SELECTED = 'chat_selected_user_v1';
const STORAGE_KEY_USERINFO = 'chat_userinfo_v1';

function saveMessagesToStorage() {
    try {
        const obj = Object.fromEntries(messagesMap); // { userId: [msgs] }
        localStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(obj));
        if (selectedUserId) localStorage.setItem(STORAGE_KEY_SELECTED, String(selectedUserId));
    } catch (err) {
        console.warn('Failed to save messages to storage', err);
    }
}

function loadMessagesFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_MESSAGES);
        if (raw) {
            const obj = JSON.parse(raw);
            Object.keys(obj).forEach(k => {
                // ensure arrays
                if (Array.isArray(obj[k])) messagesMap.set(String(k), obj[k]);
            });
        }
        const sel = localStorage.getItem(STORAGE_KEY_SELECTED);
        if (sel) selectedUserId = String(sel);
    } catch (err) {
        console.warn('Failed to load messages from storage', err);
    }
}

// user info (per-user) helpers
function loadUserInfoStore() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_USERINFO);
        if (raw) return JSON.parse(raw);
    } catch (err) { console.warn('Failed to load user info', err); }
    return {};
}

function saveUserInfoStore(obj) {
    try { localStorage.setItem(STORAGE_KEY_USERINFO, JSON.stringify(obj)); } catch (err) { console.warn('Failed to save user info', err); }
}

let userInfoStore = loadUserInfoStore();


// helper to render messages for a user id
function renderMessagesFor(userId) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    chatMessages.innerHTML = '';

    const messages = messagesMap.get(userId) || [];
    if (!messages.length) {
        chatMessages.innerHTML = '<div style="color:#888;text-align:center;margin-top:20px;">No messages yet</div>';
        return;
    }

    messages.forEach(m => {
        const div = document.createElement('div');
        div.className = 'chat-bubble';
        div.textContent = m;
        chatMessages.appendChild(div);
    });
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// wire file attachment icon to file input (simple preview only)
const attachIcon = document.getElementById('attachIcon');
const fileInput = document.getElementById('fileInput');
const fileNameSpan = document.getElementById('fileName');
let attachedFile = null;
if (attachIcon) attachIcon.onclick = function () { if (fileInput) fileInput.click(); };
if (fileInput) fileInput.onchange = function (e) {
    attachedFile = e.target.files[0] || null;
    if (fileNameSpan) fileNameSpan.textContent = attachedFile ? attachedFile.name : '';
};

const refreshBtn = document.getElementById('refreshBtn');
if (refreshBtn) refreshBtn.onclick = function () {
    if (selectedUserId) renderMessagesFor(selectedUserId);
};

// send button pushes to messagesMap for the selected user
const sendBtn = document.getElementById('sendButton');
if (sendBtn) sendBtn.onclick = function () {
    if (!selectedUserId) {
        alert('Please select a conversation first');
        return;
    }
    const input = document.getElementById('messageInput');
    const text = input ? input.value.trim() : '';
    if (!text && !attachedFile) return;

    const arr = messagesMap.get(selectedUserId) || [];
    if (attachedFile) {
        arr.push('[file] ' + attachedFile.name);
        if (fileInput) fileInput.value = '';
        if (fileNameSpan) fileNameSpan.textContent = '';
        attachedFile = null;
    }
    if (text) {
        arr.push(text);
        if (input) input.value = '';
    }
    messagesMap.set(selectedUserId, arr);
    renderMessagesFor(selectedUserId);
    // persist
    saveMessagesToStorage();
};


// When a conversation on the left is clicked, populate the chat header and show placeholder messages.
document.querySelectorAll('.friend1').forEach(function (friend) {
    friend.style.cursor = 'pointer';
    friend.addEventListener('click', function () {
        const nameEl = friend.querySelector('.f-1 h1');
        const name = nameEl ? nameEl.textContent.trim() : 'Unknown';
        const phone = friend.getAttribute('data-phone') || '';
        const userId = friend.getAttribute('data-user-id');

        // Update header name and phone
        const headerName = document.querySelector('.chat-title');
        const headerPhone = document.querySelector('.chat-phone');
        if (headerName) headerName.textContent = name;
        if (headerPhone) headerPhone.textContent = phone ? ' ' + phone : '';

        // Set avatar initial
        const avatar = document.querySelector('.header-avatar');
        if (avatar) {
            const initial = name.charAt(0).toUpperCase();
            avatar.innerHTML = '<div class="avatar-initial">' + initial + '</div>';
        }

        // Update info panel values (if present)
        const infoName = document.getElementById('info-name');
        const infoPhone = document.getElementById('info-phone');
        if (infoName) infoName.textContent = name;
        if (infoPhone) infoPhone.textContent = phone || 'Not provided';

        // mark this friend active and remove active from others
        document.querySelectorAll('.friend1').forEach(function (f) { f.classList.remove('active'); });
        friend.classList.add('active');

        // set selected user and render messages for that user
        if (userId) {
            selectedUserId = String(userId);
            renderMessagesFor(selectedUserId);
            // persist selected
            saveMessagesToStorage();
            // also populate info fields from store (if present)
            const info = userInfoStore[selectedUserId] || {};
            const infoName = document.getElementById('info-name');
            const infoPhone = document.getElementById('info-phone');
            const infoComments = document.getElementById('info-comments');
            if (infoName) infoName.textContent = info.name || infoName.textContent || '';
            if (infoPhone) infoPhone.textContent = info.phone || infoPhone.textContent || '';
            if (infoComments) infoComments.textContent = info.comments || '';
        }
    });
});

// Info edit/save UI
const editInfoBtn = document.getElementById('editInfoBtn');
const saveInfoBtn = document.getElementById('saveInfoBtn');
const cancelInfoBtn = document.getElementById('cancelInfoBtn');
const infoEditActions = document.getElementById('info-edit-actions');

function startEditingInfo() {
    if (!selectedUserId) { alert('Select a conversation first'); return; }
    const nameSpan = document.getElementById('info-name');
    const phoneSpan = document.getElementById('info-phone');
    const commentsSpan = document.getElementById('info-comments');
    if (!nameSpan || !phoneSpan) return;
    // replace spans with inputs
    const nameInput = document.createElement('input');
    nameInput.type = 'text'; nameInput.id = 'info-name-input'; nameInput.className = 'form-control form-control-sm'; nameInput.value = nameSpan.textContent.trim();
    nameSpan.parentNode.replaceChild(nameInput, nameSpan);

    const phoneInput = document.createElement('input');
    phoneInput.type = 'text'; phoneInput.id = 'info-phone-input'; phoneInput.className = 'form-control form-control-sm'; phoneInput.value = phoneSpan.textContent.trim();
    phoneSpan.parentNode.replaceChild(phoneInput, phoneSpan);

    const commentsInput = document.createElement('textarea');
    commentsInput.id = 'info-comments-input'; commentsInput.className = 'form-control form-control-sm'; commentsInput.value = (commentsSpan ? commentsSpan.textContent.trim() : '');
    if (commentsSpan) commentsSpan.parentNode.replaceChild(commentsInput, commentsSpan);

    if (infoEditActions) infoEditActions.style.display = '';
}

function cancelEditingInfo() {
    // reload info from store
    const info = userInfoStore[selectedUserId] || {};
    const nameVal = info.name || '';
    const phoneVal = info.phone || '';
    const commentsVal = info.comments || '';
    const nameInput = document.getElementById('info-name-input');
    const phoneInput = document.getElementById('info-phone-input');
    const commentsInput = document.getElementById('info-comments-input');
    if (nameInput) {
        const span = document.createElement('span'); span.id = 'info-name'; span.textContent = nameVal;
        nameInput.parentNode.replaceChild(span, nameInput);
    }
    if (phoneInput) {
        const span = document.createElement('span'); span.id = 'info-phone'; span.textContent = phoneVal;
        phoneInput.parentNode.replaceChild(span, phoneInput);
    }
    if (commentsInput) {
        const span = document.createElement('span'); span.id = 'info-comments'; span.textContent = commentsVal;
        commentsInput.parentNode.replaceChild(span, commentsInput);
    }
    if (infoEditActions) infoEditActions.style.display = 'none';
}

function saveEditingInfo() {
    if (!selectedUserId) { alert('Select a conversation first'); return; }
    const nameInput = document.getElementById('info-name-input');
    const phoneInput = document.getElementById('info-phone-input');
    const commentsInput = document.getElementById('info-comments-input');
    const name = nameInput ? nameInput.value.trim() : '';
    const phone = phoneInput ? phoneInput.value.trim() : '';
    const comments = commentsInput ? commentsInput.value.trim() : '';
    userInfoStore[selectedUserId] = { name, phone, comments };
    saveUserInfoStore(userInfoStore);
    // replace inputs with spans showing saved values
    if (nameInput) {
        const span = document.createElement('span'); span.id = 'info-name'; span.textContent = name;
        nameInput.parentNode.replaceChild(span, nameInput);
    }
    if (phoneInput) {
        const span = document.createElement('span'); span.id = 'info-phone'; span.textContent = phone;
        phoneInput.parentNode.replaceChild(span, phoneInput);
    }
    if (commentsInput) {
        const span = document.createElement('span'); span.id = 'info-comments'; span.textContent = comments;
        commentsInput.parentNode.replaceChild(span, commentsInput);
    }
    if (infoEditActions) infoEditActions.style.display = 'none';
}

if (editInfoBtn) editInfoBtn.addEventListener('click', function (e) { e.preventDefault(); startEditingInfo(); });
if (cancelInfoBtn) cancelInfoBtn.addEventListener('click', function (e) { e.preventDefault(); cancelEditingInfo(); });
if (saveInfoBtn) saveInfoBtn.addEventListener('click', function (e) { e.preventDefault(); saveEditingInfo(); });

// Load stored messages and selected user on startup
loadMessagesFromStorage();
if (selectedUserId) {
    // if the stored user exists in the DOM, trigger render
    const el = document.querySelector('.friend1[data-user-id="' + selectedUserId + '"]');
    if (el) {
        // mark active and render
        document.querySelectorAll('.friend1').forEach(f => f.classList.remove('active'));
        el.classList.add('active');
        // update header info from that element
        const nameEl = el.querySelector('.f-1 h1');
        const name = nameEl ? nameEl.textContent.trim() : 'Unknown';
        const phone = el.getAttribute('data-phone') || '';
        const headerName = document.querySelector('.chat-title');
        const headerPhone = document.querySelector('.chat-phone');
        if (headerName) headerName.textContent = name;
        if (headerPhone) headerPhone.textContent = phone ? ' ' + phone : '';
        const avatar = document.querySelector('.header-avatar');
        if (avatar) avatar.innerHTML = '<div class="avatar-initial">' + (name.charAt(0) || '') + '</div>';
        renderMessagesFor(selectedUserId);
        // populate info fields from stored user info if available
        const info = userInfoStore[selectedUserId] || {};
        const infoName = document.getElementById('info-name');
        const infoPhone = document.getElementById('info-phone');
        const infoComments = document.getElementById('info-comments');
        if (infoName) infoName.textContent = info.name || infoName.textContent || '';
        if (infoPhone) infoPhone.textContent = info.phone || infoPhone.textContent || '';
        if (infoComments) infoComments.textContent = info.comments || '';
    }
}
// Highlight .friend1 if search matches .f-1 h1
document.querySelector('.search').addEventListener('input', function (e) {
    const val = e.target.value.trim().toLowerCase();
    document.querySelectorAll('.friend1').forEach(function (friend) {
        const name = friend.querySelector('.f-1 h1')?.textContent?.toLowerCase() || '';
        if (val && name.includes(val)) {
            friend.style.background = '#ffe082'; // highlight color
        } else {
            friend.style.background = '';
        }
    });
});


(function () {
    const drop = document.getElementById('dropZone');
    const input = document.getElementById('attachmentInput');
    const browse = document.getElementById('browseBtn');
    const list = document.getElementById('selectedFiles');

    function showFiles(files) {
        list.innerHTML = '';
        if (!files || !files.length) {
            list.innerHTML = '<div style="color:#888;">No files selected</div>';
            return;
        }
        files.forEach(f => {
            const el = document.createElement('div');
            el.textContent = f.name + (f.size ? ' (' + Math.round(f.size / 1024) + ' KB)' : '');
            list.appendChild(el);
        });
    }

    // browse button
    browse.addEventListener('click', function () {
        if (input) input.click();
    });

    // file input change
    input.addEventListener('change', function (e) {
        showFiles(Array.from(e.target.files));
    });

    // drag & drop
    ['dragenter', 'dragover'].forEach(evt => {
        drop.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(evt => {
        drop.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.remove('dragover'); });
    });

    drop.addEventListener('drop', function (e) {
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length) {
            // set files into input (best-effort; read-only in some browsers)
            try { input.files = e.dataTransfer.files; } catch (err) { }
            showFiles(files);
        }
    });

    // initial state
    showFiles([]);
})();



// Sidebar tab switching
(function () {
    const tabs = document.querySelectorAll('.info-tabs a[data-target]');
    const panels = document.querySelectorAll('.panel');
    tabs.forEach(t => {
        t.addEventListener('click', function (e) {
            e.preventDefault();
            const target = t.getAttribute('data-target');
            panels.forEach(p => p.style.display = 'none');
            const show = document.querySelector('.panel-' + target);
            if (show) show.style.display = '';
        });
    });

    // Attachments in sidebar: drag/drop and browse
    const drop = document.getElementById('dropZoneSidebar');
    const input = document.getElementById('attachmentInputSidebar');
    const browse = document.getElementById('browseBtnSidebar');
    const list = document.getElementById('selectedFilesSidebar');

    function showFiles(files) {
        list.innerHTML = '';
        if (!files || !files.length) {
            list.innerHTML = '<div style="color:#888;">No files selected</div>';
            return;
        }
        files.forEach(f => {
            const el = document.createElement('div');
            el.textContent = f.name + (f.size ? ' (' + Math.round(f.size / 1024) + ' KB)' : '');
            list.appendChild(el);
        });
    }

    if (browse) browse.addEventListener('click', () => input && input.click());
    if (input) input.addEventListener('change', function (e) { showFiles(Array.from(e.target.files)); });
    if (drop) {
        ['dragenter', 'dragover'].forEach(evt => drop.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.add('dragover'); }));
        ['dragleave', 'drop'].forEach(evt => drop.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.remove('dragover'); }));
        drop.addEventListener('drop', function (e) { const files = Array.from(e.dataTransfer.files || []); if (files.length) { try { input.files = e.dataTransfer.files; } catch (err) { } showFiles(files); } });
    }

})();