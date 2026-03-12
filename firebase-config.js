// ============================================
// Firebase конфигурация - ФИНАЛЬНАЯ (ОДИН МАСТЕР, ОЧИСТКА)
// ============================================
const firebaseConfig = {
    apiKey: "AIzaSyCTioR4fXSp5Dno5DP7vASuL0SFDX29too",
    authDomain: "project-test-6a0a2.firebaseapp.com",
    databaseURL: "https://project-test-6a0a2-default-rtdb.firebaseio.com",
    projectId: "project-test-6a0a2",
    storageBucket: "project-test-6a0a2.firebasestorage.app",
    messagingSenderId: "752082807489",
    appId: "1:752082807489:web:ff8b0757ca5f193a9c0240",
    measurementId: "G-SYEJKB6WCB"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();
const auth = firebase.auth();
console.log('✅ Firebase инициализирован');

const SECRET_KEY = "tenshi-secret-key-2024-do-not-share";
const SALT = "crash-game-salt-v4";

async function generateGameHash(gameId, crashPoint, timestamp) {
    const msg = `${gameId}:${crashPoint}:${timestamp}:${SECRET_KEY}:${SALT}`;
    const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function getCurrentUser() {
    try {
        const tu = window.Telegram?.WebApp?.initDataUnsafe?.user;
        if (tu) return tu;
    } catch (e) {}
    let test = localStorage.getItem('test_user');
    if (!test) {
        test = { id: Math.floor(Math.random()*1e6)+1, first_name:'Тестовый', last_name:'Пользователь', username:`test_${Date.now()}`, photo_url:'' };
        localStorage.setItem('test_user', JSON.stringify(test));
    } else test = JSON.parse(test);
    return test;
}
const currentUser = getCurrentUser();

let currentUserUid = null;
async function initializeAuth() {
    try {
        const result = await auth.signInAnonymously();
        currentUserUid = result.user.uid;
        localStorage.setItem('firebase_local_uid', currentUserUid);
        console.log('✅ Firebase аутентификация. UID:', currentUserUid);
        await database.ref(`telegram_links/${currentUser.id}`).set({
            firebaseUid: currentUserUid,
            lastSeen: Date.now(),
            username: currentUser.username || '',
            firstName: currentUser.first_name || ''
        });
        return currentUserUid;
    } catch (error) {
        console.error('❌ Ошибка аутентификации:', error);
        currentUserUid = localStorage.getItem('firebase_local_uid') || `local_${Date.now()}`;
        return currentUserUid;
    }
}
initializeAuth();

class DatabaseManager {
    constructor() {
        this.db = database;
        this.auth = auth;
        this.gameListeners = {};
        this.userListeners = {};
        this.uid = null;
        this.startGameChecker = null;
        auth.onAuthStateChanged(async (user) => {
            if (user) {
                this.uid = user.uid;
                console.log('🔥 Firebase готов, UID:', this.uid);
                if (window.user) window.user.uid = this.uid;
                await this.saveCurrentUser(window.user);
                window.checkAppReady?.();
                this.startGameChecking();
                this.cleanupOldData();
            }
        });
    }

    startGameChecking() {
        if (this.startGameChecker) clearInterval(this.startGameChecker);
        this.startGameChecker = setInterval(() => this.tryStartWaitingGames(), 2000);
    }

    async getUid() {
        if (this.uid) return this.uid;
        for (let i=0; i<20; i++) { await new Promise(r=>setTimeout(r,100)); if (this.uid) return this.uid; }
        return localStorage.getItem('firebase_local_uid') || 'unknown';
    }

    async getUidByTelegramId(tgId) {
        const snap = await this.db.ref(`telegram_links/${tgId}`).once('value');
        return snap.val()?.firebaseUid;
    }

    async saveCurrentUser(userObj) {
        if (!currentUser || !currentUser.id || !userObj) return;
        const uid = await this.getUid();
        const userData = {
            telegramId: currentUser.id,
            firstName: currentUser.first_name || userObj.firstName || 'Аноним',
            lastName: currentUser.last_name || userObj.lastName || '',
            username: currentUser.username || userObj.username || '',
            photoUrl: currentUser.photo_url || userObj.photoUrl || '',
            balance: userObj.balance || 0,
            totalBet: userObj.totalBet || 0,
            rating: userObj.rating !== undefined ? userObj.rating : -1,
            lastSeen: Date.now(),
            uid: uid,
            freeCases: userObj.freeCases || 0
        };
        await this.db.ref(`users/${uid}`).update(userData);
        await this.db.ref(`telegram_lookup/${currentUser.id}`).set(uid);
        return userData;
    }

    async updateUserBalance(tgId, newBalance, totalBet, rating) {
        const uid = await this.getUidByTelegramId(tgId) || await this.getUid();
        return this.db.ref(`users/${uid}`).update({ balance: newBalance, totalBet, rating, lastSeen: Date.now() });
    }

    async placeBet(gameId, tgId, userData, amount, autoCashout) {
        const uid = await this.getUidByTelegramId(tgId) || await this.getUid();
        const betData = {
            userId: uid, telegramId: tgId,
            userName: userData.firstName, userPhoto: userData.photoUrl,
            amount, autoCashout: autoCashout || null, cashoutMultiplier: null, status: 'active', placedAt: Date.now()
        };
        const playerData = {
            id: uid, telegramId: tgId, name: userData.firstName || 'Игрок',
            photo: userData.photoUrl || '', bet: amount, status: 'playing'
        };
        await this.db.ref(`games/${gameId}/bets/${uid}`).set(betData);
        await this.db.ref(`games/${gameId}/players/${uid}`).set(playerData);
        return betData;
    }

    async cashout(gameId, tgId, multiplier) {
        const uid = await this.getUidByTelegramId(tgId) || await this.getUid();
        const betSnap = await this.db.ref(`games/${gameId}/bets/${uid}`).once('value');
        const bet = betSnap.val();
        if (!bet) return;
        const winAmount = Math.floor(bet.amount * multiplier);
        await this.db.ref(`games/${gameId}/bets/${uid}`).update({ cashoutMultiplier: multiplier, status: 'cashed', winAmount });
        await this.db.ref(`games/${gameId}/players/${uid}`).update({ status: 'cashed', multiplier });
        const userSnap = await this.db.ref(`users/${uid}`).once('value');
        const user = userSnap.val();
        if (user) {
            const newBalance = (user.balance || 0) + winAmount;
            await this.db.ref(`users/${uid}`).update({ balance: newBalance });
            if (window.user && window.user.id == tgId) {
                window.user.balance = newBalance;
                window.user.saveToStorage();
                document.getElementById('balanceDisplay').textContent = window.user.balance.toFixed(2);
                updateProfileData();
            }
        }
    }

    async getOrCreateGame() {
        const gameRef = this.db.ref('games');
        let result;
        await gameRef.transaction((games) => {
            if (!games) {
                const newId = `game_${Date.now()}`;
                const newGame = {
                    id: newId,
                    status: 'waiting',
                    multiplier: 1.0,
                    crashPoint: 1.0,
                    createdAt: Date.now(),
                    scheduledStartTime: Date.now() + 10000,
                    players: {},
                    bets: {}
                };
                games = { [newId]: newGame };
                result = { id: newId, ...newGame };
                return games;
            }
            for (const id in games) {
                if (games[id].status === 'waiting') {
                    result = { id, ...games[id] };
                    return games;
                }
            }
            const newId = `game_${Date.now()}`;
            const newGame = {
                id: newId,
                status: 'waiting',
                multiplier: 1.0,
                crashPoint: 1.0,
                createdAt: Date.now(),
                scheduledStartTime: Date.now() + 10000,
                players: {},
                bets: {}
            };
            games[newId] = newGame;
            result = { id: newId, ...newGame };
            return games;
        });
        return result;
    }

    async tryStartWaitingGames() {
        const now = Date.now();
        const gamesSnap = await this.db.ref('games').orderByChild('status').equalTo('waiting').once('value');
        const games = gamesSnap.val();
        if (!games) return;

        for (const gameId in games) {
            const game = games[gameId];
            const scheduled = game.scheduledStartTime || (game.createdAt + 10000);
            if (now >= scheduled) {
                const gameRef = this.db.ref(`games/${gameId}`);
                await gameRef.transaction((currentGame) => {
                    if (currentGame && currentGame.status === 'waiting') {
                        currentGame.status = 'running';
                        currentGame.startedAt = Date.now();
                        if (!currentGame.crashPoint || currentGame.crashPoint === 1.0) {
                            currentGame.crashPoint = window.gameMaster.generateCrashPoint();
                            generateGameHash(gameId, currentGame.crashPoint, Date.now()).then(hash => {
                                database.ref(`games/${gameId}/hash`).set(hash);
                            });
                        }
                        return currentGame;
                    }
                    return currentGame;
                }, (error, committed, snapshot) => {
                    if (committed && snapshot.val()) {
                        console.log(`✅ Игра ${gameId} запущена через транзакцию`);
                        if (window.gameMaster) window.gameMaster.startGame(gameId);
                    }
                });
                break;
            }
        }
    }

    async cleanupOldData() {
        const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
        const gamesSnap = await this.db.ref('games').once('value');
        const games = gamesSnap.val();
        if (games) {
            for (const id in games) {
                const game = games[id];
                if ((game.status === 'waiting' || game.status === 'crashed') && game.createdAt < fiveMinutesAgo) {
                    await this.db.ref(`games/${id}`).remove();
                    console.log(`🧹 Удалена старая игра ${id}`);
                }
            }
        }

        const historySnap = await this.db.ref('history').orderByChild('createdAt').once('value');
        const history = historySnap.val();
        if (history) {
            const entries = Object.entries(history).sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0));
            if (entries.length > 100) {
                const toDelete = entries.slice(0, entries.length - 100);
                for (const [key] of toDelete) {
                    await this.db.ref(`history/${key}`).remove();
                }
                console.log(`🧹 Удалено ${toDelete.length} старых записей истории`);
            }
        }
    }

    subscribeToGame(gameId, callbacks) {
        if (this.gameListeners[gameId]) return;
        this.gameListeners[gameId] = [];
        const gameRef = this.db.ref(`games/${gameId}`);
        const gameListener = gameRef.on('value', (snap) => {
            const game = snap.val();
            if (game && callbacks.onGameUpdate) callbacks.onGameUpdate(game);
        });
        this.gameListeners[gameId].push({ ref: gameRef, event: 'value' });

        const playersRef = this.db.ref(`games/${gameId}/players`);
        const playersListener = playersRef.on('value', (snap) => {
            const players = snap.val();
            if (players && callbacks.onPlayersUpdate) callbacks.onPlayersUpdate(players);
        });
        this.gameListeners[gameId].push({ ref: playersRef, event: 'value' });

        const multRef = this.db.ref(`games/${gameId}/multiplier`);
        const multListener = multRef.on('value', (snap) => {
            const mult = snap.val();
            if (mult && callbacks.onMultiplierUpdate) callbacks.onMultiplierUpdate(mult);
        });
        this.gameListeners[gameId].push({ ref: multRef, event: 'value' });
    }

    unsubscribeFromGame(gameId) {
        if (this.gameListeners[gameId]) {
            this.gameListeners[gameId].forEach(({ ref, event }) => ref.off(event));
            delete this.gameListeners[gameId];
            console.log(`🔇 Отписались от игры ${gameId}`);
        }
    }

    subscribeToUser(uid, callback) {
        if (this.userListeners[uid]) {
            this.userListeners[uid].forEach(({ ref, event }) => ref.off(event));
        }
        this.userListeners[uid] = [];
        const userRef = this.db.ref(`users/${uid}`);
        const listener = userRef.on('value', (snap) => {
            const userData = snap.val();
            if (userData && callback) callback(userData);
        });
        this.userListeners[uid].push({ ref: userRef, event: 'value' });
        return () => userRef.off('value', listener);
    }
}

window.dbManager = new DatabaseManager();

// ========== GAME MASTER ==========
class GameMaster {
    constructor() {
        this.currentGameId = null;
        this.gameInterval = null;
        this.multiplier = 1.0;
        this.gameState = 'waiting';
        this.crashPoint = 1.0;
        this.gameLock = false;
        this.gameHistory = [];
        this.consecutiveLowCount = 0;
        this.loadGameHistory();
    }

    async loadGameHistory() {
        try {
            const snap = await database.ref('history').orderByChild('createdAt').limitToLast(20).once('value');
            const h = snap.val();
            if (h) {
                this.gameHistory = Object.values(h).map(g => g.crashPoint).filter(p => p > 0);
            }
        } catch (e) {}
    }

    generateCrashPoint() {
        if (this.consecutiveLowCount >= 3) {
            this.consecutiveLowCount = 0;
            return 3.0 + Math.random() * 9.0;
        }

        const rand = Math.random() * 100;
        let crash;
        if (rand < 45) {
            crash = 1.0 + Math.random() * 0.8;
            this.consecutiveLowCount++;
        } else if (rand < 80) {
            crash = 1.8 + Math.random() * 1.7;
            this.consecutiveLowCount = 0;
        } else if (rand < 95) {
            crash = 3.5 + Math.random() * 2.5;
            this.consecutiveLowCount = 0;
        } else {
            crash = 6.0 + Math.random() * 6.0;
            this.consecutiveLowCount = 0;
        }
        return Math.round(crash * 100) / 100;
    }

    async startGame(gameId) {
        console.log('🚀 Старт игры:', gameId);
        const snap = await database.ref(`games/${gameId}`).once('value');
        const game = snap.val();
        if (!game) return;
        this.currentGameId = gameId;
        this.gameState = 'running';
        this.multiplier = 1.0;
        this.crashPoint = game.crashPoint || 2.0;
        this.startMultiplierGrowth(gameId);
    }

    startMultiplierGrowth(gameId) {
        if (this.gameInterval) clearInterval(this.gameInterval);
        this.gameInterval = setInterval(async () => {
            if (this.gameState !== 'running') return;

            let step = 0.01;
            if (this.multiplier >= 2.0) {
                const factor = Math.min(10, Math.floor(this.multiplier / 2));
                step = 0.01 * (1 + factor);
            }

            this.multiplier += step;
            const rounded = Math.round(this.multiplier * 100) / 100;
            
            await database.ref(`games/${gameId}/multiplier`).set(rounded);
            
            const gameSnap = await database.ref(`games/${gameId}`).once('value');
            const game = gameSnap.val();
            if (game?.bets) {
                for (const [uid, bet] of Object.entries(game.bets)) {
                    if (bet.status === 'active' && bet.autoCashout && rounded >= bet.autoCashout) {
                        const win = Math.floor(bet.amount * rounded);
                        await database.ref(`games/${gameId}/bets/${uid}`).update({ cashoutMultiplier: rounded, status: 'cashed', winAmount: win });
                        await database.ref(`games/${gameId}/players/${uid}`).update({ status: 'cashed', multiplier: rounded });
                        const userSnap = await database.ref(`users/${uid}`).once('value');
                        const user = userSnap.val();
                        if (user) {
                            const newBalance = (user.balance || 0) + win;
                            await database.ref(`users/${uid}`).update({ balance: newBalance });
                        }
                    }
                }
            }
            if (rounded >= this.crashPoint) {
                console.log('💥 КРАШ на', rounded.toFixed(2));
                await this.crashGame(gameId);
            }
        }, 100);
    }

    async crashGame(gameId) {
        this.gameState = 'crashed';
        if (this.gameInterval) { clearInterval(this.gameInterval); this.gameInterval = null; }
        const snap = await database.ref(`games/${gameId}`).once('value');
        const game = snap.val();
        if (game) {
            const finalMultiplier = game.multiplier || 1.0;
            await database.ref(`games/${gameId}`).update({ 
                status: 'crashed', 
                endedAt: Date.now(),
                crashPoint: finalMultiplier
            });
            if (game.bets) {
                for (const uid in game.bets) {
                    if (game.bets[uid].status === 'active') {
                        await database.ref(`games/${gameId}/bets/${uid}`).update({ status: 'lost' });
                        await database.ref(`games/${gameId}/players/${uid}`).update({ status: 'lost' });
                    }
                }
            }
            await this.saveGameToHistory(gameId, finalMultiplier);
            await database.ref(`games/${gameId}`).remove();
            console.log(`🧹 Игра ${gameId} удалена, краш на ${finalMultiplier.toFixed(2)}`);
        }
        this.gameState = 'waiting';
    }

    async saveGameToHistory(gameId, finalMultiplier) {
        try {
            const snap = await database.ref(`games/${gameId}`).once('value');
            const game = snap.val();
            if (game) {
                const data = {
                    gameId, 
                    crashPoint: finalMultiplier,
                    multiplier: finalMultiplier,
                    hash: game.hash || 'no-hash', 
                    hashTimestamp: game.hashTimestamp || Date.now(),
                    createdAt: game.createdAt || Date.now(), 
                    archivedAt: Date.now(),
                    playersCount: game.players ? Object.keys(game.players).length : 0
                };
                await database.ref(`history/${gameId}`).set(data);
                console.log('📜 История:', data.crashPoint.toFixed(2), 'x');
                
                this.gameHistory.push(finalMultiplier);
                if (this.gameHistory.length > 20) {
                    this.gameHistory.shift();
                }
            }
        } catch (e) { console.error('Ошибка сохранения истории:', e); }
    }
}
setTimeout(() => { window.gameMaster = new GameMaster(); console.log('🎲 Game Master запущен'); window.checkAppReady?.(); }, 2000);

window.verifyGame = async function(gameId) {
    try {
        const snap = await database.ref(`history/${gameId}`).once('value');
        console.log('🔍 Игра:', snap.val());
        return !!snap.val();
    } catch (e) { return false; }
};