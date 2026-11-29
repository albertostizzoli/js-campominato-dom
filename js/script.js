// Costanti
const LEVELS = {
    Principiante: { cellsNumber: 36, cellsRow: 6, bombs: 4 },
    Facile: { cellsNumber: 49, cellsRow: 7, bombs: 7 },
    Media: { cellsNumber: 81, cellsRow: 9, bombs: 12 },
    Difficile: { cellsNumber: 121, cellsRow: 11, bombs: 20 },
    Esperto: { cellsNumber: 169, cellsRow: 13, bombs: 32 },
    Maestro: { cellsNumber: 225, cellsRow: 15, bombs: 48 }
};
const BOMB_ICON = '<i class="fa-solid fa-bomb fa-shake"></i>';
const FLAG_ICON = '<i class="fa-solid fa-flag"></i>';

// Elementi della pagina
const container = document.querySelector('.container');
const board = document.querySelector('.board');
const stats = document.querySelector('.stats');
const button = document.getElementById('play');
const difficulty = document.getElementById('difficulty');
const boxMessage = document.getElementById('box-message');
const messageText = document.getElementById('message-text');
const closeButton = document.getElementById('close-message');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time');
const bombsLeftEl = document.getElementById('bombs-left');
const recordEl = document.getElementById('record');
const flagModeButton = document.getElementById('flag-mode');
const rulesDialog = document.getElementById('rules-dialog');
const openRulesButton = document.getElementById('open-rules');
const closeRulesButton = document.getElementById('close-rules');

// Stato
let flagMode = false;
let timerId = null;
let seconds = 0;

// Eventi
button.addEventListener('click', createNewGame);
closeButton.addEventListener('click', hideMessage);
difficulty.addEventListener('change', showRecord);
flagModeButton.addEventListener('click', function () {
    flagMode = !flagMode;
    flagModeButton.classList.toggle('active', flagMode);
    flagModeButton.setAttribute('aria-pressed', flagMode);
});

// Modale delle regole (il tag <dialog> gestisce da solo il tasto Esc)
openRulesButton.addEventListener('click', function () {
    rulesDialog.showModal();
});
closeRulesButton.addEventListener('click', function () {
    rulesDialog.close();
});
// click sullo sfondo scuro fuori dal modale
rulesDialog.addEventListener('click', function (event) {
    if (event.target === rulesDialog) rulesDialog.close();
});

removeOldRecords();
showRecord();

// creo una funzione per fare una nuova partita
function createNewGame() {
    const { cellsNumber, cellsRow, bombs } = LEVELS[difficulty.value];

    // alla prima partita mostro statistiche e griglia
    stats.hidden = false;
    board.hidden = false;

    hideMessage();
    stopTimer();
    resetTimer();
    scoreEl.innerText = 0;
    bombsLeftEl.innerText = bombs;
    showRecord();
    generateGrid(cellsNumber, cellsRow, bombs);
}

// creo una funzione per generare la griglia dinamica
function generateGrid(cellsNumber, cellsRow, bombsNumber) {
    // se è già presente una griglia la cancello
    container.innerHTML = '';
    const grid = document.createElement('div');
    grid.classList.add('grid');
    // il CSS usa questo valore per adattare numeri e spazi alla dimensione delle celle
    grid.style.setProperty('--row', cellsRow);

    const cells = [];
    let arrayBombs = [];        // le bombe vengono create al primo click
    let count = 0;              // celle sicure scoperte
    let flags = 0;
    let started = false;
    const squaresSafe = cellsNumber - bombsNumber;

    for (let i = 1; i <= cellsNumber; i++) {
        const square = generateSquare(i, cellsRow);
        cells.push(square);
        grid.appendChild(square);
    }

    // un solo listener sulla griglia per i click sinistri
    grid.addEventListener('click', function (event) {
        const square = event.target.closest('.square');
        if (!square) return;

        if (flagMode) {
            toggleFlag(square);
        } else {
            openSquare(square);
        }
    });

    // click destro: metto o tolgo la bandierina
    grid.addEventListener('contextmenu', function (event) {
        event.preventDefault();
        const square = event.target.closest('.square');
        if (square) toggleFlag(square);
    });

    function toggleFlag(square) {
        if (square.classList.contains('checked')) return;

        const hasFlag = square.classList.toggle('flagged');
        square.innerHTML = hasFlag ? FLAG_ICON : '';
        flags += hasFlag ? 1 : -1;
        bombsLeftEl.innerText = bombsNumber - flags;
    }

    function openSquare(square) {
        // ignoro le celle già aperte o con la bandierina
        if (square.classList.contains('checked') || square.classList.contains('flagged')) return;

        const index = Number(square.dataset.index);

        // al primo click creo le bombe lontano dalla cella scelta e parte il timer
        if (!started) {
            started = true;
            const safeZone = [index, ...getNeighbors(index, cellsNumber, cellsRow)];
            arrayBombs = createBombsArray(1, cellsNumber, bombsNumber, safeZone);
            arrayBombs.forEach(function (n) {
                cells[n - 1].dataset.bomb = 'true';
            });
            startTimer();
        }

        if (arrayBombs.includes(index)) {
            square.classList.add('checked-bomb');
            square.innerHTML = BOMB_ICON;
            endGame(false);
            return;
        }

        count += revealSafeSquares(index);
        scoreEl.innerText = count;

        if (count === squaresSafe) {
            endGame(true);
        }
    }

    // scopro la cella e, se non ha bombe vicine, anche le celle attorno (a catena)
    function revealSafeSquares(startIndex) {
        const stack = [startIndex];
        let revealed = 0;

        while (stack.length > 0) {
            const index = stack.pop();
            const square = cells[index - 1];

            if (square.classList.contains('checked') || square.classList.contains('flagged')) continue;

            square.classList.add('checked');
            revealed++;

            const neighbors = getNeighbors(index, cellsNumber, cellsRow);
            const nearBombs = neighbors.filter(function (n) {
                return arrayBombs.includes(n);
            }).length;

            if (nearBombs > 0) {
                square.innerText = nearBombs;
                square.classList.add('n' + nearBombs);
            } else {
                stack.push(...neighbors);
            }
        }
        return revealed;
    }

    function endGame(hasWon) {
        stopTimer();
        grid.classList.add('event-none');
        revealBombs(grid);

        let isRecord = false;
        if (hasWon) {
            isRecord = saveRecord(seconds);
            showRecord();
        }
        showMessage(hasWon, count, seconds, isRecord);
    }

    // aggiungo al container la griglia generata
    container.appendChild(grid);
}

// creo un array di numeri casuali univoci, escludendo quelli indicati
function createBombsArray(min, max, bombsNumber, excluded = []) {
    const arrayBombs = [];

    while (arrayBombs.length < bombsNumber) {
        const number = Math.floor(Math.random() * (max - min + 1) + min);

        if (!arrayBombs.includes(number) && !excluded.includes(number)) {
            arrayBombs.push(number);
        }
    }
    return arrayBombs;
}

// creo una funzione per fare il singolo quadrato
function generateSquare(num, cellsRow) {
    const element = document.createElement('div');
    element.classList.add('square');
    element.dataset.index = num;

    // la larghezza dipende dal numero di celle per riga, l'altezza segue con aspect-ratio (CSS)
    element.style.width = `calc(100% / ${cellsRow})`;
    return element;
}

// restituisco i numeri delle celle attorno a quella indicata (max 8)
function getNeighbors(num, cellsNumber, cellsRow) {
    const row = Math.floor((num - 1) / cellsRow);
    const col = (num - 1) % cellsRow;
    const rows = cellsNumber / cellsRow;
    const neighbors = [];

    for (let r = row - 1; r <= row + 1; r++) {
        for (let c = col - 1; c <= col + 1; c++) {
            const isSelf = r === row && c === col;
            const isInside = r >= 0 && r < rows && c >= 0 && c < cellsRow;

            if (isInside && !isSelf) {
                neighbors.push(r * cellsRow + c + 1);
            }
        }
    }
    return neighbors;
}

// creo una funzione per rivelare le celle bomba
function revealBombs(grid) {
    const bombs = grid.querySelectorAll('[data-bomb]');
    bombs.forEach(function (bomb) {
        bomb.classList.remove('flagged');
        bomb.classList.add('checked-bomb');
        bomb.innerHTML = BOMB_ICON;
    });
}

// Messaggio di vittoria o sconfitta
function showMessage(hasWon, count, time, isRecord) {
    if (hasWon) {
        messageText.innerText = `Hai vinto in ${time} secondi!` + (isRecord ? ' Nuovo record!' : '');
    } else {
        messageText.innerText = `Hai perso! Hai totalizzato ${count} punti`;
    }
    boxMessage.classList.toggle('win', hasWon);
    boxMessage.style.display = 'flex';
}

function hideMessage() {
    boxMessage.style.display = 'none';
    boxMessage.classList.remove('win');
}

// Timer
function startTimer() {
    stopTimer();
    seconds = 0;
    timeEl.innerText = 0;
    timerId = setInterval(function () {
        seconds++;
        timeEl.innerText = seconds;
    }, 1000);
}

function stopTimer() {
    clearInterval(timerId);
    timerId = null;
}

function resetTimer() {
    seconds = 0;
    timeEl.innerText = 0;
}

// Record: il miglior tempo di vittoria per ogni livello (salvato nel browser)
// "v2": i livelli sono stati ridisegnati (celle e bombe), quindi i vecchi tempi non valgono più
function recordKey() {
    return 'campominato-record-v2-' + difficulty.value;
}

// cancello i vecchi record del primo schema, se presenti
function removeOldRecords() {
    try {
        Object.keys(LEVELS).forEach(function (level) {
            localStorage.removeItem('campominato-record-' + level);
        });
    } catch (e) {
        // localStorage non disponibile: niente da pulire
    }
}

function getRecord() {
    try {
        const value = localStorage.getItem(recordKey());
        return value === null ? null : Number(value);
    } catch (e) {
        return null;
    }
}

// salvo il tempo se è il migliore e dico se è un nuovo record
function saveRecord(time) {
    const best = getRecord();
    if (best !== null && best <= time) return false;

    try {
        localStorage.setItem(recordKey(), time);
    } catch (e) {
        return false;
    }
    return true;
}

function showRecord() {
    const best = getRecord();
    recordEl.innerText = best === null ? '-' : best + 's';
}
