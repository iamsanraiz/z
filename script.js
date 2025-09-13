// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyBNWi4t8DHmRDLKn3QYF55CwO6xxhDW9xw",
    authDomain: "chat-6d780.firebaseapp.com",
    projectId: "chat-6d780",
    storageBucket: "chat-6d780.firebasestorage.app",
    messagingSenderId: "403244959001",
    appId: "1:403244959001:web:5c6a2a3cf0d67b9e8e7188"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const googleSignInBtn = document.getElementById('google-signin-btn');
const emailSignInBtn = document.getElementById('email-signin-btn');
const registerBtn = document.getElementById('register-btn');
const signoutBtn = document.getElementById('signout-btn');
const emailInput = document.getElementById('email-input');
const passwordInput = document.getElementById('password-input');
const searchUsers = document.getElementById('search-users');
const contactsList = document.getElementById('contacts-list');
const currentChatHeader = document.getElementById('current-chat-header');
const messagesContainer = document.getElementById('messages-container');
const messageForm = document.getElementById('message-form');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const fileInput = document.getElementById('file-input');

let currentContactId = null;
let unsubscribeMessages = null;

// Authentication Functions
async function signInWithEmail(email, password) {
    try {
        await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
        showNotification(error.message, 'error');
    }
}

async function signUpWithEmail(email, password) {
    try {
        await auth.createUserWithEmailAndPassword(email, password);
    } catch (error) {
        showNotification(error.message, 'error');
    }
}

function signOut() {
    auth.signOut();
}

// UI Functions
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

function updateUIForUser(user) {
    if (user) {
        loginScreen.style.display = 'none';
        chatScreen.style.display = 'flex';
        
        document.getElementById('user-pic').src = user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}&background=random`;
        document.getElementById('user-name').textContent = user.displayName;
        
        loadContacts();
        setupRealtimeMessaging();
    } else {
        loginScreen.style.display = 'flex';
        chatScreen.style.display = 'none';
        
        if (unsubscribeMessages) {
            unsubscribeMessages();
        }
    }
}

// Contacts Management
async function loadContacts() {
    try {
        const userId = auth.currentUser.uid;
        const contactsQuery = db.collection('users')
            .where('uid', '!=', userId)
            .orderBy('displayName');
        
        const snapshot = await contactsQuery.get();
        contactsList.innerHTML = '';
        
        snapshot.docs.forEach(doc => {
            const contact = doc.data();
            addContactToList(contact);
        });
    } catch (error) {
        console.error("Error loading contacts:", error);
    }
}

function addContactToList(contact) {
    const contactItem = document.createElement('div');
    contactItem.className = 'contact-item';
    contactItem.dataset.userId = contact.uid;
    
    contactItem.innerHTML = `
        <img src="${contact.photoURL || `https://ui-avatars.com/api/?name=${contact.displayName}&background=random`}" 
             alt="${contact.displayName}" class="contact-avatar">
        <div>
            <div class="contact-name">${contact.displayName}</div>
            <div class="contact-status">Online</div>
        </div>
    `;
    
    contactItem.addEventListener('click', () => selectContact(contact));
    contactsList.appendChild(contactItem);
}

function selectContact(contact) {
    currentContactId = contact.uid;
    
    // Update active state
    document.querySelectorAll('.contact-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-user-id="${contact.uid}"]`).classList.add('active');
    
    // Update chat header
    currentChatHeader.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
            <img src="${contact.photoURL || `https://ui-avatars.com/api/?name=${contact.displayName}&background=random`}" 
                 alt="${contact.displayName}" class="contact-avatar" style="width: 32px; height: 32px;">
            <span>${contact.displayName}</span>
        </div>
    `;
    
    // Load messages
    loadMessages(contact.uid);
}

async function loadMessages(contactId) {
    if (unsubscribeMessages) {
        unsubscribeMessages();
    }
    
    try {
        const messagesRef = db.collection('messages')
            .where('participants', 'array-contains', auth.currentUser.uid)
            .where('participants', 'array-contains', contactId)
            .orderBy('createdAt');
        
        unsubscribeMessages = messagesRef.onSnapshot(snapshot => {
            messagesContainer.innerHTML = '';
            
            snapshot.docs.forEach(doc => {
                const message = doc.data();
                displayMessage(message);
            });
            
            // Scroll to bottom
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        });
    } catch (error) {
        console.error("Error loading messages:", error);
    }
}

function displayMessage(message) {
    const messageEl = document.createElement('div');
    messageEl.className = `message ${message.senderId === auth.currentUser.uid ? 'sent' : 'received'}`;
    
    let content = '';
    
    if (message.type === 'file') {
        const fileType = message.fileName.split('.').pop().toLowerCase();
        let iconClass = 'far fa-file';
        
        if (['jpg', 'jpeg', 'png', 'gif'].includes(fileType)) {
            iconClass = 'far fa-image';
        } else if (['pdf'].includes(fileType)) {
            iconClass = 'far fa-file-pdf';
        } else if (['doc', 'docx'].includes(fileType)) {
            iconClass = 'far fa-file-word';
        }
        
        content = `
            <div class="file-message">
                <i class="${iconClass}"></i>
                <div>
                    <div class="file-name">${message.fileName}</div>
                    <div class="file-size">${formatFileSize(message.fileSize)}</div>
                </div>
            </div>
        `;
    } else {
        content = `<div class="text">${message.text}</div>`;
    }
    
    const timestamp = message.createdAt ? 
        message.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    
    messageEl.innerHTML = `
        ${content}
        <div class="meta">${timestamp}</div>
    `;
    
    messagesContainer.appendChild(messageEl);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Real-time Messaging
function setupRealtimeMessaging() {
    messageForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const text = messageInput.value.trim();
        if (!text && !fileInput.files.length) return;
        
        try {
            const participants = [auth.currentUser.uid, currentContactId].sort();
            
            if (fileInput.files.length > 0) {
                const file = fileInput.files[0];
                const filePath = `messages/${participants.join('_')}/${Date.now()}_${file.name}`;
                const fileRef = storage.ref(filePath);
                
                const uploadTask = fileRef.put(file);
                
                uploadTask.on('state_changed', null, (error) => {
                    console.error("File upload error:", error);
                }, async () => {
                    const downloadURL = await fileRef.getDownloadURL();
                    
                    await db.collection('messages').add({
                        text: '',
                        senderId: auth.currentUser.uid,
                        participants: participants,
                        type: 'file',
                        fileName: file.name,
                        fileSize: file.size,
                        fileUrl: downloadURL,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    
                    messageInput.value = '';
                    fileInput.value = '';
                });
            } else {
                await db.collection('messages').add({
                    text: text,
                    senderId: auth.currentUser.uid,
                    participants: participants,
                    type: 'text',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                messageInput.value = '';
            }
        } catch (error) {
            console.error("Error sending message:", error);
            showNotification('Failed to send message', 'error');
        }
    });
}

// Event Listeners
googleSignInBtn.addEventListener('click', () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()));

emailSignInBtn.addEventListener('click', () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    
    if (email && password) {
        signInWithEmail(email, password);
    } else {
        showNotification('Please enter both email and password', 'error');
    }
});

registerBtn.addEventListener('click', () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    
    if (email && password) {
        signUpWithEmail(email, password);
    } else {
        showNotification('Please enter both email and password', 'error');
    }
});

signoutBtn.addEventListener('click', signOut);

searchUsers.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    
    document.querySelectorAll('.contact-item').forEach(item => {
        const name = item.querySelector('.contact-name').textContent.toLowerCase();
        if (name.includes(searchTerm)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
});

// Authentication State Listener
auth.onAuthStateChanged(updateUIForUser);
