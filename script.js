// ============================================
// Tenshi - Telegram Mini App
// ПОЛНАЯ РАБОЧАЯ ВЕРСИЯ
// ============================================

const tg = window.Telegram.WebApp;
try { tg.expand(); } catch (e) {}
try { if (tg.enableClosingConfirmation) tg.enableClosingConfirmation(); } catch (e) {}
try { if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) {}
try { if (tg.requestFullscreen) tg.requestFullscreen(); } catch (e) {}

console.log('Telegram Web App инициализирован');

// ========== УПРАВЛЕНИЕ ТЕМОЙ ==========
const STORAGE_THEME_KEY = 'tenshi_theme';
function applyTheme(theme) {
    try {
        if (theme === 'light') {
            document.body.classList.add('light-theme');
            document.body.classList.remove('dark-theme');
        } else {
            document.body.classList.remove('light-theme');
            document.body.classList.add('dark-theme');
        }
        localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch (e) {}
}
function loadSavedTheme() {
    try {
        const saved = localStorage.getItem(STORAGE_THEME_KEY);
        if (saved) {
            applyTheme(saved);
        } else {
            applyTheme('dark');
        }
    } catch (e) {}
}
loadSavedTheme();

// ========== СПЛЕШ-ЭКРАН ==========
let appReady = false;
let lottieAnimation = null;

function hideSplash() {
    try {
        const splash = document.getElementById('splash-screen');
        if (splash) {
            splash.classList.add('hidden');
            setTimeout(() => {
                if (lottieAnimation) {
                    lottieAnimation.destroy();
                }
                if (splash.parentNode) splash.remove();
            }, 600);
        }
    } catch (e) {}
}

setTimeout(() => {
    if (!appReady) {
        console.log('Принудительное скрытие сплеша через 8 секунд');
        hideSplash();
    }
}, 8000);

function checkAppReady() {
    try {
        const userReady = window.user && window.user.id;
        const dbReady = window.dbManager;
        const gameMasterReady = window.gameMaster;
        
        if (userReady && dbReady && gameMasterReady) {
            if (!appReady) {
                appReady = true;
                console.log('Приложение готово');
                setTimeout(hideSplash, 500);
            }
        }
    } catch (e) {}
}
window.checkAppReady = checkAppReady;
const readyInterval = setInterval(checkAppReady, 200);

// ========== LOTTIE ==========
function initLottie() {
    if (typeof lottie !== 'undefined') {
        try {
            const container = document.getElementById('splash-animation');
            if (!container) return;
            
            lottieAnimation = lottie.loadAnimation({
                container: container,
                renderer: 'svg',
                loop: true,
                autoplay: true,
                path: 'https://gist.githubusercontent.com/yalexer1/5b34f72add2c33059709cdb521d89e03/raw/253a02b514f2eb46e29bdca7fd30d4d3eff9e1ab/splash.json'
            });
            
            lottieAnimation.addEventListener('data_ready', () => {
                console.log('Lottie анимация загружена');
            });
            
            lottieAnimation.addEventListener('data_failed', () => {
                console.log('Ошибка загрузки Lottie анимации');
                container.innerHTML = '<div style="width:100px;height:100px;border:4px solid #0b71f7;border-top-color:transparent;border-radius:50%;animation:spin 1s infinite;"></div>';
            });
        } catch (e) {
            console.error('Ошибка инициализации Lottie:', e);
        }
    }
}

const style = document.createElement('style');
style.textContent = `
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
`;
document.head.appendChild(style);

// ========== ФОРМАТИРОВАНИЕ БАЛАНСА ==========
function formatBalance(value) {
    try {
        return Number(value || 0).toFixed(2);
    } catch (e) {
        return '0.00';
    }
}

// ========== УВЕДОМЛЕНИЯ ==========
function showNotification(message, type = 'error') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%) translateY(-100px);
        background: ${type === 'error' ? 'rgba(247, 68, 11, 0.9)' : 'rgba(11, 113, 247, 0.9)'};
        color: white;
        padding: 12px 24px;
        border-radius: 30px;
        font-size: 14px;
        font-weight: 500;
        backdrop-filter: blur(10px);
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
        z-index: 10001;
        transition: transform 0.3s ease;
        text-align: center;
        max-width: 80%;
        word-wrap: break-word;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(-50%) translateY(0)';
    }, 10);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(-50%) translateY(-100px)';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 3000);
}

// ========== КЛАСС ПОЛЬЗОВАТЕЛЯ ==========
class User {
    constructor() {
        this.balance = 0;
        this.totalBet = 0;
        this.rating = -1;
        this.id = null;
        this.firstName = 'Пользователь';
        this.lastName = '';
        this.username = '';
        this.photoUrl = '';
        this.freeCases = 0;
        this.uid = null;
        this.unsubscribeUser = null;
        this.loadFromStorage();
        this.initFromTelegram();
        setTimeout(() => this.loadFromFirebase(), 1000);
    }

    initFromTelegram() {
        try {
            const telegramUser = tg.initDataUnsafe?.user;
            const isLocal = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
            if (telegramUser) {
                this.id = telegramUser.id;
                this.firstName = telegramUser.first_name || 'Пользователь';
                this.lastName = telegramUser.last_name || '';
                this.username = telegramUser.username || '';
                this.photoUrl = telegramUser.photo_url || '';
                console.log('Пользователь Telegram:', this.firstName);
            } else if (isLocal && !this.id) {
                this.id = Math.floor(Math.random() * 1000000) + 1;
                this.firstName = 'Тестовый';
                this.lastName = 'Пользователь';
                this.username = `test_${this.id}`;
            } else if (!this.id) {
                this.id = Math.floor(Math.random() * 1000000) + 1;
                this.firstName = 'Гость';
            }
            this.saveToStorage();
        } catch (e) {
            this.id = Math.floor(Math.random() * 1000000) + 1;
            this.firstName = 'Гость';
        }
    }

    loadFromStorage() {
        try {
            const savedData = localStorage.getItem('tenshi_user');
            if (savedData) {
                const data = JSON.parse(savedData);
                this.balance = data.balance || 0;
                this.totalBet = data.totalBet || 0;
                this.rating = data.rating !== undefined ? data.rating : -1;
                this.id = data.id || null;
                this.firstName = data.firstName || 'Пользователь';
                this.lastName = data.lastName || '';
                this.photoUrl = data.photoUrl || '';
                this.freeCases = data.freeCases || 0;
            }
        } catch (e) {}
    }

    saveToStorage() {
        try {
            const userData = {
                balance: this.balance,
                totalBet: this.totalBet,
                rating: this.rating,
                id: this.id,
                firstName: this.firstName,
                lastName: this.lastName,
                photoUrl: this.photoUrl,
                freeCases: this.freeCases
            };
            localStorage.setItem('tenshi_user', JSON.stringify(userData));
        } catch (e) {}
    }

    async loadFromFirebase() {
        if (!window.dbManager) {
            setTimeout(() => this.loadFromFirebase(), 500);
            return;
        }
        try {
            const uid = await window.dbManager.getUidByTelegramId(this.id);
            if (uid) {
                this.uid = uid;
                const snap = await window.dbManager.db.ref(`users/${uid}`).once('value');
                const data = snap.val();
                if (data) {
                    this.balance = data.balance || 0;
                    this.totalBet = data.totalBet || 0;
                    this.rating = data.rating !== undefined ? data.rating : -1;
                    this.freeCases = data.freeCases || 0;
                }
                if (this.unsubscribeUser) this.unsubscribeUser();
                this.unsubscribeUser = window.dbManager.subscribeToUser(uid, (userData) => {
                    this.balance = userData.balance || 0;
                    this.totalBet = userData.totalBet || 0;
                    this.rating = userData.rating !== undefined ? userData.rating : -1;
                    this.freeCases = userData.freeCases || 0;
                    this.saveToStorage();
                    this.updateWalletUI();
                    if (typeof updateProfileData === 'function') updateProfileData();
                });
            } else {
                const newUid = await window.dbManager.getUid();
                this.uid = newUid;
                await window.dbManager.saveCurrentUser(this);
            }
            this.saveToStorage();
            this.updateWalletUI();
            if (typeof updateProfileData === 'function') updateProfileData();
            window.checkAppReady();
        } catch (e) {
            console.error('Ошибка загрузки из Firebase', e);
        }
    }

    updateWalletUI() {
        try {
            const balanceElement = document.getElementById('balanceDisplay');
            if (balanceElement) balanceElement.textContent = formatBalance(this.balance);
        } catch (e) {}
    }

    async addFunds(amount) {
        try {
            this.balance += amount;
            if (this.rating < 1) {
                this.rating = 1;
                const ratingBadge = document.getElementById('ratingBadge');
                if (ratingBadge) ratingBadge.style.display = 'none';
            }
            this.saveToStorage();
            this.updateWalletUI();
            if (typeof updateProfileData === 'function') updateProfileData();
            if (this.uid) {
                await window.dbManager.db.ref(`users/${this.uid}`).update({
                    balance: this.balance,
                    rating: this.rating
                });
            }
            showNotification(`Баланс пополнен на ${amount} TON`, 'success');
            return true;
        } catch (e) {
            return false;
        }
    }

    getLevel() {
        try {
            let level = 1;
            while (this.totalBet >= 5 * level * (level + 1)) {
                level++;
            }
            return level || 1;
        } catch (e) {
            return 1;
        }
    }

    getExpProgress() {
        try {
            const level = this.getLevel();
            const prevExp = level === 1 ? 0 : 5 * level * (level - 1);
            const nextExp = 5 * level * (level + 1);
            const currentExp = this.totalBet - prevExp;
            const neededExp = nextExp - prevExp || 1;
            return {
                current: currentExp,
                needed: neededExp,
                percent: neededExp ? Math.min((currentExp / neededExp) * 100, 100) : 0
            };
        } catch (e) {
            return { current: 0, needed: 100, percent: 0 };
        }
    }

    async addBet(amount) {
        try {
            const oldLevel = this.getLevel();
            this.totalBet += amount;
            this.saveToStorage();
            
            const newLevel = this.getLevel();
            if (newLevel > oldLevel) {
                this.freeCases += 1;
                this.saveToStorage();
                this.showLevelUpNotification(newLevel);
            }
            if (this.uid) {
                await window.dbManager.db.ref(`users/${this.uid}`).update({
                    totalBet: this.totalBet,
                    freeCases: this.freeCases
                });
            }
            return newLevel;
        } catch (e) {
            return this.getLevel();
        }
    }

    showLevelUpNotification(level) {
        try {
            const levelUpModal = document.getElementById('levelUpModal');
            const newLevelSpan = document.getElementById('newLevel');
            if (levelUpModal && newLevelSpan) {
                newLevelSpan.textContent = level;
                levelUpModal.style.display = 'flex';
            }
        } catch (e) {}
    }
}
window.user = new User();

// ========== ПРОФИЛЬ ==========
function updateProfileData() {
    try {
        const u = window.user;
        if (!u) return;
        
        const nameEl = document.getElementById('profileName');
        if (nameEl) nameEl.textContent = u.firstName + (u.lastName ? ' ' + u.lastName : '');
        
        const avatarImg = document.getElementById('avatarImage');
        const avatarPlaceholder = document.getElementById('avatarPlaceholder');
        if (avatarImg && avatarPlaceholder) {
            if (u.photoUrl) {
                avatarImg.src = u.photoUrl;
                avatarImg.style.display = 'block';
                avatarPlaceholder.style.display = 'none';
            } else {
                avatarImg.style.display = 'none';
                avatarPlaceholder.style.display = 'flex';
                avatarPlaceholder.textContent = u.firstName.charAt(0).toUpperCase();
            }
        }

        const idEl = document.getElementById('profileId');
        if (idEl) idEl.textContent = u.id || 'Неизвестно';
        
        const levelEl = document.getElementById('profileLevel');
        const level = u.getLevel();
        if (levelEl) levelEl.textContent = level;

        const ratingBadge = document.getElementById('ratingBadge');
        if (ratingBadge) {
            if (u.rating < 1) {
                ratingBadge.style.display = 'inline';
                ratingBadge.textContent = '⚠️';
            } else {
                ratingBadge.style.display = 'none';
            }
        }

        const balanceEl = document.getElementById('profileBalance');
        if (balanceEl) balanceEl.textContent = formatBalance(u.balance);

        const progress = u.getExpProgress();
        const expDisplay = document.getElementById('expDisplay');
        if (expDisplay) expDisplay.textContent = `${progress.current}/${progress.needed}`;
        
        const progressFill = document.getElementById('progressFill');
        if (progressFill) {
            progressFill.style.width = `${progress.percent}%`;
        }
    } catch (e) {}
}

// ========== НАВИГАЦИЯ ==========
let currentScreen = 'profile';
let isAnimating = false;

function switchScreen(screenId) {
    if (isAnimating || currentScreen === screenId) return;
    isAnimating = true;
    
    try {
        const currentScreenEl = document.getElementById(`${currentScreen}-screen`);
        const newScreenEl = document.getElementById(`${screenId}-screen`);
        
        if (!currentScreenEl || !newScreenEl) {
            isAnimating = false;
            return;
        }
        
        const screenOrder = ['cases', 'game', 'profile'];
        const currentIndex = screenOrder.indexOf(currentScreen);
        const newIndex = screenOrder.indexOf(screenId);
        const direction = newIndex > currentIndex ? 'up' : 'down';

        currentScreenEl.classList.remove('active');
        newScreenEl.classList.remove('active');

        newScreenEl.style.opacity = '0';
        newScreenEl.style.transform = direction === 'up' ? 'translateY(40px) scale(0.98)' : 'translateY(-40px) scale(0.98)';
        newScreenEl.style.filter = 'blur(8px)';
        newScreenEl.style.pointerEvents = 'none';

        requestAnimationFrame(() => {
            currentScreenEl.style.transform = direction === 'up' ? 'translateY(-40px) scale(0.95)' : 'translateY(40px) scale(0.95)';
            currentScreenEl.style.opacity = '0';
            currentScreenEl.style.filter = 'blur(8px)';
            
            newScreenEl.style.transform = 'translateY(0) scale(1)';
            newScreenEl.style.opacity = '1';
            newScreenEl.style.filter = 'blur(0)';
        });

        document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
        const navItem = document.querySelector(`[data-screen="${screenId}"]`);
        if (navItem) navItem.classList.add('active');

        setTimeout(() => {
            currentScreenEl.classList.remove('active');
            newScreenEl.classList.add('active');
            newScreenEl.style.pointerEvents = 'auto';
            currentScreen = screenId;
            isAnimating = false;
            
            if (screenId === 'profile') updateProfileData();
            if (screenId === 'game') {
                loadGameHistory();
                if (!window.crashGame) {
                    window.crashGame = new CrashGame();
                } else {
                    // При переходе на игру скрываем старое меню ставок
                    const betMenu = document.querySelector('.bet-panel');
                    if (betMenu) betMenu.style.display = 'none';
                    
                    const mainBetButton = document.querySelector('.main-bet-btn');
                    if (mainBetButton) mainBetButton.style.display = 'block';
                    
                    const betModal = document.getElementById('betModal');
                    if (betModal) betModal.style.display = 'none';
                }
            }
        }, 300);
    } catch (e) {
        isAnimating = false;
    }
}

// ========== ИНИЦИАЛИЗАЦИЯ ==========
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM загружен');
    
    try {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => switchScreen(item.dataset.screen));
        });
        
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
            screen.style.opacity = '0';
            screen.style.pointerEvents = 'none';
        });
        
        const profileScreen = document.getElementById('profile-screen');
        if (profileScreen) {
            profileScreen.classList.add('active');
            profileScreen.style.opacity = '1';
            profileScreen.style.pointerEvents = 'auto';
        }
        
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.screen === 'profile') {
                item.classList.add('active');
            }
        });

        initLottie();
        updateProfileData();
        
        if (window.user) {
            window.user.updateWalletUI();
        }
        
        setTimeout(loadGameHistory, 1000);
        
        console.log('Базовая инициализация');
    } catch (e) {}
});

// ========== CRASH GAME ==========
class CrashGame {
    constructor() {
        this.gameId = null;
        this.currentBet = 10;
        this.autoCashout = 2.0;
        this.autoCashoutEnabled = false;
        this.hasBet = false;
        this.gameState = 'waiting';
        this.updateInterval = null;
        this.graphCtx = document.getElementById('crashGraph')?.getContext('2d');
        this.graphPoints = [1.0];
        this.cashedOut = false;
        this.autoCashoutTriggered = false;
        this.currentGameHash = null;
        this.countdownInterval = null;
        
        this.betModal = null;
        this.mainBetButton = null;

        this.betInput = document.getElementById('betInput');
        this.decreaseBtn = document.getElementById('decreaseBet');
        this.increaseBtn = document.getElementById('increaseBet');
        this.actionBtn = document.getElementById('gameActionBtn');
        this.actionBtnText = document.getElementById('actionBtnText');
        this.multiplierEl = document.getElementById('multiplier');
        this.trendEl = document.getElementById('multiplierTrend');
        this.playersList = document.getElementById('playersList');
        this.autoCheck = document.getElementById('autoCashoutCheck');
        this.autoInput = document.getElementById('autoCashoutInput');
        this.graphCanvas = document.getElementById('crashGraph');
        this.hashContainer = document.getElementById('gameHashContainer');
        this.hashValue = document.getElementById('gameHashValue');
        this.copyHashBtn = document.getElementById('copyHashBtn');
        this.betMenu = document.querySelector('.bet-panel');

        if (!this.actionBtn) return;

        this.createMainBetButton();
        this.createBetModal();

        // Скрываем старое меню при создании
        if (this.betMenu) {
            this.betMenu.style.display = 'none';
        }

        this.decreaseBtn?.addEventListener('click', () => {
            let val = parseInt(this.betInput.value) || 10;
            val = Math.max(1, val - 10);
            this.betInput.value = val;
            this.currentBet = val;
        });
        
        this.increaseBtn?.addEventListener('click', () => {
            let val = parseInt(this.betInput.value) || 10;
            val = Math.min(10000, val + 10);
            this.betInput.value = val;
            this.currentBet = val;
        });
        
        this.betInput?.addEventListener('change', () => {
            let val = parseInt(this.betInput.value) || 10;
            val = Math.max(1, Math.min(10000, val));
            this.betInput.value = val;
            this.currentBet = val;
        });
        
        this.autoCheck?.addEventListener('change', (e) => {
            this.autoCashoutEnabled = e.target.checked;
        });
        
        this.autoInput?.addEventListener('change', () => {
            let val = parseFloat(this.autoInput.value) || 2.0;
            val = Math.max(1.01, Math.min(100, val));
            this.autoInput.value = val.toFixed(1);
            this.autoCashout = val;
        });
        
        this.actionBtn.addEventListener('click', () => this.handleAction());
        
        if (this.copyHashBtn) this.copyHashBtn.addEventListener('click', () => this.copyHashToClipboard());
        if (this.hashValue) this.hashValue.addEventListener('click', () => this.copyHashToClipboard());

        this.joinGame();
    }

    createMainBetButton() {
        this.mainBetButton = document.createElement('button');
        this.mainBetButton.className = 'main-bet-btn';
        this.mainBetButton.textContent = 'Сделать ставку';
        this.mainBetButton.style.cssText = `
            width: 100%;
            padding: 16px;
            border: none;
            border-radius: 30px;
            background: linear-gradient(135deg, #0b71f7, #0a5ed6);
            color: white;
            font-size: 18px;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 4px 15px rgba(11, 113, 247, 0.3);
            transition: all 0.2s ease;
            margin-bottom: 12px;
        `;

        // Добавляем анимацию при наведении
        this.mainBetButton.addEventListener('mouseenter', () => {
            this.mainBetButton.style.transform = 'translateY(-2px)';
            this.mainBetButton.style.boxShadow = '0 8px 25px rgba(11, 113, 247, 0.5)';
        });

        this.mainBetButton.addEventListener('mouseleave', () => {
            this.mainBetButton.style.transform = 'translateY(0)';
            this.mainBetButton.style.boxShadow = '0 4px 15px rgba(11, 113, 247, 0.3)';
        });

        const betPanel = document.querySelector('.bet-panel');
        if (betPanel && betPanel.parentNode) {
            betPanel.parentNode.insertBefore(this.mainBetButton, betPanel);
        }

        this.mainBetButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            if (this.gameState === 'waiting' && !this.hasBet) {
                this.openBetModal();
            }
        });
    }

    createBetModal() {
        this.betModal = document.getElementById('betModal');
        if (!this.betModal) {
            this.betModal = document.createElement('div');
            this.betModal.id = 'betModal';
            this.betModal.className = 'bet-modal-overlay';
            this.betModal.innerHTML = `
                <div class="bet-modal-content">
                    <div class="bet-modal-header">
                        <h3>Сделать ставку</h3>
                        <button class="bet-modal-close" id="closeBetModal">&times;</button>
                    </div>
                    <div class="bet-modal-body">
                        <div class="bet-amount-modal">
                            <span class="bet-label-modal">Сумма ставки</span>
                            <div class="bet-controls-modal">
                                <button class="bet-btn-modal" id="modalDecreaseBet">−</button>
                                <input type="number" id="modalBetInput" class="bet-input-modal" value="10" min="1" max="10000">
                                <button class="bet-btn-modal" id="modalIncreaseBet">+</button>
                            </div>
                        </div>
                        <div class="auto-cashout-modal">
                            <label class="auto-label-modal">
                                <span class="toggle-switch-modal">
                                    <input type="checkbox" id="modalAutoCashoutCheck">
                                    <span class="toggle-slider-modal"></span>
                                </span>
                                <span class="auto-text-modal">Авто-кэш на</span>
                            </label>
                            <input type="number" id="modalAutoCashoutInput" class="auto-input-modal" value="2.0" min="1.01" step="0.1">
                        </div>
                        <button class="modal-action-btn" id="modalGameActionBtn">
                            <span id="modalActionBtnText">Сделать ставку</span>
                        </button>
                    </div>
                </div>
            `;
            document.body.appendChild(this.betModal);
        }

        const modalBetInput = document.getElementById('modalBetInput');
        const modalDecreaseBtn = document.getElementById('modalDecreaseBet');
        const modalIncreaseBtn = document.getElementById('modalIncreaseBet');
        const modalAutoCheck = document.getElementById('modalAutoCashoutCheck');
        const modalAutoInput = document.getElementById('modalAutoCashoutInput');
        const modalActionBtn = document.getElementById('modalGameActionBtn');
        const modalCloseBtn = document.getElementById('closeBetModal');

        // Добавляем анимации для кнопок в модалке
        const modalBtns = document.querySelectorAll('.bet-btn-modal, .modal-action-btn');
        modalBtns.forEach(btn => {
            btn.addEventListener('mouseenter', () => {
                btn.style.transform = 'scale(1.05)';
            });
            btn.addEventListener('mouseleave', () => {
                btn.style.transform = 'scale(1)';
            });
        });

        if (modalBetInput) modalBetInput.value = this.currentBet;
        if (modalAutoCheck) modalAutoCheck.checked = this.autoCashoutEnabled;
        if (modalAutoInput) modalAutoInput.value = this.autoCashout;

        modalDecreaseBtn?.addEventListener('click', () => {
            let val = parseInt(modalBetInput.value) || 10;
            val = Math.max(1, val - 10);
            modalBetInput.value = val;
            this.currentBet = val;
        });

        modalIncreaseBtn?.addEventListener('click', () => {
            let val = parseInt(modalBetInput.value) || 10;
            val = Math.min(10000, val + 10);
            modalBetInput.value = val;
            this.currentBet = val;
        });

        modalBetInput?.addEventListener('change', () => {
            let val = parseInt(modalBetInput.value) || 10;
            val = Math.max(1, Math.min(10000, val));
            modalBetInput.value = val;
            this.currentBet = val;
        });

        modalAutoCheck?.addEventListener('change', (e) => {
            this.autoCashoutEnabled = e.target.checked;
        });

        modalAutoInput?.addEventListener('change', () => {
            let val = parseFloat(modalAutoInput.value) || 2.0;
            val = Math.max(1.01, Math.min(100, val));
            modalAutoInput.value = val.toFixed(1);
            this.autoCashout = val;
        });

        modalActionBtn?.addEventListener('click', () => {
            this.handleAction();
            this.closeBetModal();
        });

        modalCloseBtn?.addEventListener('click', () => {
            this.closeBetModal();
        });

        this.betModal.addEventListener('click', (e) => {
            if (e.target === this.betModal) {
                this.closeBetModal();
            }
        });
    }

    openBetModal() {
        if (this.betModal) {
            const modalBetInput = document.getElementById('modalBetInput');
            const modalAutoCheck = document.getElementById('modalAutoCashoutCheck');
            const modalAutoInput = document.getElementById('modalAutoCashoutInput');
            
            if (modalBetInput) modalBetInput.value = this.currentBet;
            if (modalAutoCheck) modalAutoCheck.checked = this.autoCashoutEnabled;
            if (modalAutoInput) modalAutoInput.value = this.autoCashout;
            
            this.betModal.style.display = 'flex';
        }
    }

    closeBetModal() {
        if (this.betModal) {
            this.betModal.style.display = 'none';
        }
    }

    copyHashToClipboard() {
        if (!this.currentGameHash) { 
            showNotification('Хэш ещё не готов', 'error');
            return; 
        }
        navigator.clipboard.writeText(this.currentGameHash)
            .then(() => showNotification('Хэш скопирован', 'success'))
            .catch(() => prompt('Хэш игры:', this.currentGameHash));
    }

    async joinGame() {
        if (!window.dbManager) { setTimeout(() => this.joinGame(), 500); return; }
        if (this.gameId) {
            window.dbManager.unsubscribeFromGame(this.gameId);
        }
        const game = await window.dbManager.getOrCreateGame();
        if (!game) return;
        this.gameId = game.id;
        this.gameState = game.status;
        
        if (game.hash) {
            this.currentGameHash = game.hash;
            if (this.hashContainer) this.hashContainer.style.display = 'flex';
            const short = game.hash.substring(0, 8) + '...' + game.hash.substring(game.hash.length - 4);
            if (this.hashValue) {
                this.hashValue.textContent = short;
                this.hashValue.setAttribute('data-full-hash', game.hash);
            }
        } else {
            if (this.hashContainer) this.hashContainer.style.display = 'none';
        }
        
        if (game.status === 'running' && game.multiplier) {
            this.onMultiplierUpdate(game.multiplier);
            this.graphPoints = [game.multiplier];
        }
        if (window.dbManager) {
            window.dbManager.subscribeToGame(game.id, {
                onGameUpdate: (g) => this.onGameUpdate(g),
                onPlayersUpdate: (p) => this.onPlayersUpdate(p),
                onMultiplierUpdate: (m) => this.onMultiplierUpdate(m)
            });
        }
        this.updateGameUI(game);
    }

    onGameUpdate(game) {
        if (!game) return;
        this.gameState = game.status;
        
        if (game.hash && game.hash !== this.currentGameHash) {
            this.currentGameHash = game.hash;
            if (this.hashContainer) this.hashContainer.style.display = 'flex';
            const short = game.hash.substring(0, 8) + '...' + game.hash.substring(game.hash.length - 4);
            if (this.hashValue) {
                this.hashValue.textContent = short;
                this.hashValue.setAttribute('data-full-hash', game.hash);
            }
        }
        
        this.updateGameUI(game);
        
        if (game.status === 'running' && game.multiplier) {
            this.onMultiplierUpdate(game.multiplier);
        }
        
        if (game.status === 'running' && !this.updateInterval) {
            this.startGraphAnimation();
            this.stopCountdown();
        } else if (game.status === 'crashed') {
            this.stopGraphAnimation();
            this.stopCountdown();
            this.showCrashEffect();
            this.hasBet = false;
            this.cashedOut = false;
            this.autoCashoutTriggered = false;
            if (this.playersList) this.playersList.innerHTML = '<div class="player-item-placeholder">Пока нет игроков</div>';
            
            if (this.betMenu) this.betMenu.style.display = 'none';
            if (this.mainBetButton) this.mainBetButton.style.display = 'block';
            this.closeBetModal();
            
            setTimeout(() => this.joinGame(), 2000);
        } else if (game.status === 'waiting') {
            this.hasBet = false;
            this.cashedOut = false;
            this.autoCashoutTriggered = false;
            this.graphPoints = [1.0];
            this.drawGraph();
            this.startCountdown(game);
            
            if (this.betMenu) this.betMenu.style.display = 'none';
            if (this.mainBetButton) this.mainBetButton.style.display = 'block';
            this.closeBetModal();
        }
    }

    startCountdown(game) {
        this.stopCountdown();
        this.countdownInterval = setInterval(() => {
            if (this.gameState !== 'waiting') { this.stopCountdown(); return; }
            const scheduled = game.scheduledStartTime || (game.createdAt + 10000);
            const time = Math.max(0, Math.ceil((scheduled - Date.now()) / 1000));
            const statusEl = document.querySelector('.status-text');
            if (statusEl) statusEl.textContent = `Следующая игра через ${time}с`;
            if (time <= 0) this.stopCountdown();
        }, 1000);
    }
    
    stopCountdown() {
        if (this.countdownInterval) clearInterval(this.countdownInterval);
        this.countdownInterval = null;
    }

    onPlayersUpdate(players) {
        if (!players || Object.keys(players).length === 0) {
            if (this.playersList) this.playersList.innerHTML = '<div class="player-item-placeholder">Пока нет игроков</div>';
            return;
        }

        const currentUserId = window.user?.uid;

        const playersArray = Object.values(players).map(p => ({
            ...p,
            isCurrentUser: p.id === currentUserId
        }));

        playersArray.sort((a, b) => {
            if (a.isCurrentUser && !b.isCurrentUser) return -1;
            if (!a.isCurrentUser && b.isCurrentUser) return 1;
            return (b.bet || 0) - (a.bet || 0);
        });

        const MAX_VISIBLE_PLAYERS = 5;
        let visiblePlayers = playersArray.slice(0, MAX_VISIBLE_PLAYERS);
        let otherPlayersCount = playersArray.length - MAX_VISIBLE_PLAYERS;
        let otherPlayersSum = playersArray.slice(MAX_VISIBLE_PLAYERS).reduce((sum, p) => sum + (p.bet || 0), 0);

        let html = '';
        visiblePlayers.forEach(p => {
            let statusText = '', statusClass = '';
            if (p.status === 'cashed') {
                statusText = `WIN ${p.multiplier?.toFixed(2) || '?'}x`;
                statusClass = 'win';
            } else if (p.status === 'lost') {
                statusText = 'LOSE';
                statusClass = 'lose';
            } else {
                statusText = 'PLAYING';
                statusClass = 'playing';
            }

            const currentUserClass = p.isCurrentUser ? 'current-user' : '';

            html += `
                <div class="player-item ${p.status} ${currentUserClass}">
                    <div class="player-avatar">
                        ${p.photo ? `<img src="${p.photo}">` : (p.name?.charAt(0) || '?')}
                    </div>
                    <div class="player-info">
                        <span class="player-name">${p.name || 'Аноним'} ${p.isCurrentUser ? '(Вы)' : ''}</span>
                        <span class="player-bet">${p.bet} TON</span>
                    </div>
                    <div class="player-status ${statusClass}">${statusText}</div>
                </div>
            `;
        });

        if (otherPlayersCount > 0) {
            html += `
                <div class="other-players-info">
                    <span>и еще ${otherPlayersCount} игроков на сумму ${otherPlayersSum} TON</span>
                </div>
            `;
        }

        if (this.playersList) this.playersList.innerHTML = html;
    }

    onMultiplierUpdate(mult) {
        if (!mult) return;
        if (this.multiplierEl) this.multiplierEl.textContent = mult.toFixed(2) + 'x';
        if (mult > 6.0) {
            if (this.multiplierEl) this.multiplierEl.classList.add('jackpot');
        } else {
            if (this.multiplierEl) this.multiplierEl.classList.remove('jackpot');
        }
        if (mult > 1.5) {
            if (this.trendEl) {
                this.trendEl.textContent = '↑↑';
                this.trendEl.style.color = '#4CAF50';
            }
        } else if (mult > 1.2) {
            if (this.trendEl) {
                this.trendEl.textContent = '↑';
                this.trendEl.style.color = '#8BC34A';
            }
        } else {
            if (this.trendEl) {
                this.trendEl.textContent = '→';
                this.trendEl.style.color = 'var(--text-secondary)';
            }
        }

        this.graphPoints.push(mult);
        if (this.graphPoints.length > 100) this.graphPoints.shift();
        this.drawGraph();

        if (this.hasBet && this.autoCashoutEnabled && !this.cashedOut && !this.autoCashoutTriggered && mult >= this.autoCashout - 0.001) {
            this.autoCashoutTriggered = true;
            this.handleAction(true);
        }
    }

    updateGameUI(game) {
        const statusEl = document.querySelector('.status-text');
        if (statusEl) {
            if (game.status === 'waiting') { }
            else if (game.status === 'running') statusEl.textContent = 'Игра идет...';
            else if (game.status === 'crashed') statusEl.textContent = `КРАШ на ${game.crashPoint?.toFixed(2) || '?'}x`;
        }
        this.updateActionButton();
    }

    updateActionButton() {
        if (!this.actionBtn) return;
        
        if (this.gameState === 'waiting' && !this.hasBet) {
            this.actionBtn.disabled = false;
            this.actionBtnText.textContent = 'Сделать ставку';
            this.actionBtn.style.display = 'block';
        } else if (this.gameState === 'running' && this.hasBet && !this.cashedOut) {
            this.actionBtn.disabled = false;
            this.actionBtnText.textContent = 'Забрать выигрыш';
            this.actionBtn.style.display = 'block';
        } else if (this.gameState === 'waiting' && this.hasBet) {
            this.actionBtn.disabled = true;
            this.actionBtnText.textContent = 'Ставка принята';
            this.actionBtn.style.display = 'block';
        } else if (this.gameState === 'running' && !this.hasBet) {
            this.actionBtn.disabled = true;
            this.actionBtnText.textContent = 'Ставки закрыты';
            this.actionBtn.style.display = 'block';
        } else if (this.gameState === 'crashed') {
            this.actionBtn.disabled = true;
            this.actionBtnText.textContent = 'КРАШ';
            this.actionBtn.style.display = 'block';
        }
    }

    async handleAction(isAuto = false) {
        const userId = window.user?.id;
        if (!userId) { 
            showNotification('Ошибка: пользователь не идентифицирован', 'error');
            return; 
        }

        if (this.gameState === 'waiting') {
            const betAmount = this.currentBet;
            if (window.user.balance < betAmount) { 
                showNotification('Недостаточно TON! Пополните баланс.', 'error');
                return; 
            }

            window.user.balance -= betAmount;
            window.user.saveToStorage();
            const balanceEl = document.getElementById('balanceDisplay');
            if (balanceEl) balanceEl.textContent = formatBalance(window.user.balance);
            await window.user.addBet(betAmount);

            this.autoCashout = parseFloat(this.autoInput.value) || 2.0;
            this.autoCashoutEnabled = this.autoCheck.checked;
            this.autoCashoutTriggered = false;

            await window.dbManager.updateUserBalance(userId, window.user.balance, window.user.totalBet, window.user.rating);
            const userData = { firstName: window.user.firstName, photoUrl: window.user.photoUrl || '' };
            await window.dbManager.placeBet(this.gameId, userId, userData, betAmount, this.autoCashoutEnabled ? this.autoCashout : null);

            this.hasBet = true;
            this.cashedOut = false;
            
            if (this.actionBtn) {
                this.actionBtn.disabled = true;
                this.actionBtnText.textContent = 'Ставка принята';
            }
            
            if (this.betMenu) this.betMenu.style.display = 'none';
            if (this.mainBetButton) this.mainBetButton.style.display = 'none';
            this.closeBetModal();
            
            showNotification('Ставка принята!', 'success');

        } else if (this.gameState === 'running' && this.hasBet && !this.cashedOut) {
            const multiplier = parseFloat(this.multiplierEl.textContent);
            await window.dbManager.cashout(this.gameId, userId, multiplier);
            
            this.hasBet = false;
            this.cashedOut = true;
            
            if (this.actionBtn) {
                this.actionBtn.disabled = true;
                this.actionBtnText.textContent = 'Выигрыш забран';
            }
            
            if (this.mainBetButton) this.mainBetButton.style.display = 'block';
            
            showNotification(`Выигрыш ${multiplier.toFixed(2)}x получен!`, 'success');
        }
    }

    startGraphAnimation() {
        if (this.updateInterval) clearInterval(this.updateInterval);
        this.updateInterval = setInterval(() => {}, 50);
    }
    
    stopGraphAnimation() {
        if (this.updateInterval) { clearInterval(this.updateInterval); this.updateInterval = null; }
    }

    drawGraph() {
        if (!this.graphCtx || !this.graphCanvas || this.graphPoints.length < 2) return;
        const ctx = this.graphCtx;
        const width = this.graphCanvas.width;
        const height = this.graphCanvas.height;
        
        ctx.clearRect(0, 0, width, height);
        
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 4; i++) {
            const y = height * i / 4;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
        for (let i = 0; i <= 5; i++) {
            const x = width * i / 5;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        
        ctx.beginPath();
        ctx.strokeStyle = this.gameState === 'crashed' ? '#f7440b' : '#0b71f7';
        ctx.lineWidth = 3;
        ctx.shadowColor = this.gameState === 'crashed' ? '#f7440b' : '#0b71f7';
        ctx.shadowBlur = 10;
        
        const maxValue = Math.max(...this.graphPoints, 2);
        const step = width / (this.graphPoints.length - 1);
        
        this.graphPoints.forEach((point, i) => {
            const x = i * step;
            const y = height - (point / maxValue) * height * 0.8 - height * 0.1;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    showCrashEffect() {
        if (this.multiplierEl) {
            this.multiplierEl.classList.add('crashed');
            setTimeout(() => this.multiplierEl.classList.remove('crashed'), 500);
        }
    }
}

// ========== ЗАГРУЗКА ИСТОРИИ ==========
async function loadGameHistory() {
    if (!window.dbManager) { setTimeout(loadGameHistory, 1000); return; }
    const historyRef = window.dbManager.db.ref('history').orderByChild('createdAt').limitToLast(35);
    historyRef.on('value', (snap) => {
        const history = snap.val();
        const pills = document.getElementById('historyPills');
        if (!pills) return;
        if (!history) { pills.innerHTML = '<span class="history-pill">Нет истории</span>'; return; }
        const arr = Object.values(history).sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
        let html = '';
        arr.slice(0,25).forEach(g => {
            if (g.crashPoint) {
                let color = '#f7440b', dataMult = 'low';
                if (g.crashPoint >= 6.0) { color = 'gold'; dataMult = 'jackpot'; }
                else if (g.crashPoint >= 3.0) { color = '#0b71f7'; dataMult = 'high'; }
                else if (g.crashPoint >= 1.8) { color = '#4CAF50'; dataMult = 'medium'; }
                html += `<span class="history-pill" data-mult="${dataMult}" style="color: ${color};">${g.crashPoint.toFixed(2)}x</span>`;
            }
        });
        pills.innerHTML = html || '<span class="history-pill">Нет истории</span>';
    });
}

// ========== МОДАЛКИ ==========
document.addEventListener('DOMContentLoaded', function() {
    const settingsBtn = document.getElementById('settingsButton');
    const settingsModal = document.getElementById('settingsModal');
    const closeSettingsBtn = document.getElementById('closeSettingsModal');

    if (settingsBtn && settingsModal) {
        settingsBtn.addEventListener('click', () => {
            settingsModal.style.display = 'flex';
        });
        const close = () => settingsModal.style.display = 'none';
        if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', close);
        settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) close(); });
    }

    const modal = document.getElementById('tonModal');
    const openBtn = document.getElementById('tonAddButton');
    const closeBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelModal');
    const confirmBtn = document.getElementById('confirmModal');
    const amountInput = document.getElementById('tonAmount');

    if (modal && openBtn) {
        openBtn.addEventListener('click', () => { modal.style.display = 'flex'; if (amountInput) amountInput.value = '1.0'; });
        const close = () => modal.style.display = 'none';
        if (closeBtn) closeBtn.addEventListener('click', close);
        if (cancelBtn) cancelBtn.addEventListener('click', close);
        if (confirmBtn) {
            confirmBtn.addEventListener('click', async () => {
                const amt = amountInput ? parseFloat(amountInput.value) : 0;
                if (isNaN(amt) || amt < 0.1) { 
                    showNotification('Минимальная сумма: 0.1 TON', 'error');
                    return; 
                }
                if (window.user) { 
                    await window.user.addFunds(amt); 
                    close(); 
                }
            });
        }
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    }

    const levelUpModal = document.getElementById('levelUpModal');
    const closeLevelUpModal = document.getElementById('closeLevelUpModal');
    const closeLevelUp = document.getElementById('closeLevelUp');
    if (levelUpModal) {
        const close = () => levelUpModal.style.display = 'none';
        if (closeLevelUpModal) closeLevelUpModal.addEventListener('click', close);
        if (closeLevelUp) closeLevelUp.addEventListener('click', close);
        levelUpModal.addEventListener('click', (e) => { if (e.target === levelUpModal) close(); });
    }

    // Скрываем старое меню ставок при загрузке
    const betMenu = document.querySelector('.bet-panel');
    if (betMenu) betMenu.style.display = 'none';
});

window.debug = { user: () => window.user, db: () => window.dbManager, game: () => window.gameMaster, tg };
console.log('Tenshi готов!');