const size = 10;
const fleet = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
const playerBoardElement = document.getElementById("playerBoard");
const computerBoardElement = document.getElementById("computerBoard");
const statusElement = document.getElementById("status");
const startButton = document.getElementById("startButton");

let playerBoard = [];
let computerBoard = [];
let playerShips = [];
let computerShips = [];
let playerTurn = false;
let gameOver = true;
let audioContext = null;

function createEmptyBoard() {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ ship: null, shot: false }))
  );
}

function createShip(length) {
  return {
    length,
    cells: [],
    hits: 0,
    sunk: false
  };
}

function getRandomInt(max) {
  return Math.floor(Math.random() * max);
}

function isInside(row, col) {
  return row >= 0 && row < size && col >= 0 && col < size;
}

function canPlaceShip(board, row, col, length, horizontal) {
  for (let index = 0; index < length; index++) {
    const currentRow = horizontal ? row : row + index;
    const currentCol = horizontal ? col + index : col;

    if (!isInside(currentRow, currentCol) || board[currentRow][currentCol].ship) {
      return false;
    }

    for (let nearRow = currentRow - 1; nearRow <= currentRow + 1; nearRow++) {
      for (let nearCol = currentCol - 1; nearCol <= currentCol + 1; nearCol++) {
        if (isInside(nearRow, nearCol) && board[nearRow][nearCol].ship) {
          return false;
        }
      }
    }
  }

  return true;
}

function placeShip(board, ships, length) {
  let placed = false;

  while (!placed) {
    const horizontal = Math.random() < 0.5;
    const row = getRandomInt(size);
    const col = getRandomInt(size);

    if (canPlaceShip(board, row, col, length, horizontal)) {
      const ship = createShip(length);

      for (let index = 0; index < length; index++) {
        const currentRow = horizontal ? row : row + index;
        const currentCol = horizontal ? col + index : col;
        board[currentRow][currentCol].ship = ship;
        ship.cells.push([currentRow, currentCol]);
      }

      ships.push(ship);
      placed = true;
    }
  }
}

function placeFleet(board, ships) {
  fleet.forEach((length) => placeShip(board, ships, length));
}

function createBoards() {
  playerBoard = createEmptyBoard();
  computerBoard = createEmptyBoard();
  playerShips = [];
  computerShips = [];
  placeFleet(playerBoard, playerShips);
  placeFleet(computerBoard, computerShips);
}

function renderBoard(board, element, showShips, isComputerBoard) {
  element.innerHTML = "";

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const cell = board[row][col];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cell";
      button.dataset.row = row;
      button.dataset.col = col;
      button.setAttribute("aria-label", `${row + 1}-${col + 1}`);

      if (showShips && cell.ship && !cell.ship.sunk && !cell.shot) {
        button.classList.add("ship");
      }

      if (cell.shot && cell.ship && cell.ship.sunk) {
        button.classList.add("sunk");
      } else if (cell.shot && cell.ship) {
        button.classList.add("hit");
      } else if (cell.shot) {
        button.classList.add("miss");
      }

      if (isComputerBoard) {
        button.addEventListener("click", handlePlayerShot);
      }

      element.appendChild(button);
    }
  }
}

function render() {
  renderBoard(playerBoard, playerBoardElement, true, false);
  renderBoard(computerBoard, computerBoardElement, false, true);
}

function updateStatus(text) {
  statusElement.textContent = text;
}

function startGame() {
  initAudio();
  createBoards();
  playerTurn = true;
  gameOver = false;
  startButton.textContent = "Перезапустить игру";
  updateStatus("Ваш ход. Выберите клетку на доске компьютера.");
  render();
}

function initAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playSound(type) {
  if (!audioContext) {
    return;
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  if (type === "hit") {
    oscillator.frequency.setValueAtTime(180, now);
    oscillator.frequency.exponentialRampToValueAtTime(70, now + 0.18);
    gain.gain.setValueAtTime(0.25, now);
  } else if (type === "miss") {
    oscillator.frequency.setValueAtTime(380, now);
    oscillator.frequency.exponentialRampToValueAtTime(260, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
  } else if (type === "win") {
    oscillator.frequency.setValueAtTime(420, now);
    oscillator.frequency.exponentialRampToValueAtTime(760, now + 0.25);
    gain.gain.setValueAtTime(0.22, now);
  }

  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  oscillator.start(now);
  oscillator.stop(now + 0.3);
}

function shoot(board, row, col) {
  const cell = board[row][col];

  if (cell.shot) {
    return null;
  }

  cell.shot = true;

  if (cell.ship) {
    cell.ship.hits += 1;

    if (cell.ship.hits === cell.ship.length) {
      cell.ship.sunk = true;
      return "sunk";
    }

    return "hit";
  }

  return "miss";
}

function areAllShipsSunk(ships) {
  return ships.every((ship) => ship.sunk);
}

function finishGame(message) {
  gameOver = true;
  playerTurn = false;
  updateStatus(message);
  playSound("win");
}

function handlePlayerShot(event) {
  if (gameOver || !playerTurn) {
    return;
  }

  initAudio();

  const row = Number(event.currentTarget.dataset.row);
  const col = Number(event.currentTarget.dataset.col);
  const result = shoot(computerBoard, row, col);

  if (!result) {
    updateStatus("Эта клетка уже была выбрана. Выберите другую.");
    return;
  }

  render();

  if (result === "hit") {
    playSound("hit");
    updateStatus("Попадание. Ход компьютера.");
  } else if (result === "sunk") {
    playSound("hit");
    updateStatus("Корабль компьютера уничтожен. Ход компьютера.");
  } else {
    playSound("miss");
    updateStatus("Промах. Ход компьютера.");
  }

  if (areAllShipsSunk(computerShips)) {
    render();
    finishGame("Вы победили!");
    return;
  }

  playerTurn = false;
  window.setTimeout(computerMove, 700);
}

function getAvailableShots(board) {
  const shots = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!board[row][col].shot) {
        shots.push([row, col]);
      }
    }
  }

  return shots;
}

function computerMove() {
  if (gameOver) {
    return;
  }

  const availableShots = getAvailableShots(playerBoard);
  const [row, col] = availableShots[getRandomInt(availableShots.length)];
  const result = shoot(playerBoard, row, col);

  render();

  if (result === "hit") {
    playSound("hit");
    updateStatus("Компьютер попал. Ваш ход.");
  } else if (result === "sunk") {
    playSound("hit");
    updateStatus("Компьютер уничтожил ваш корабль. Ваш ход.");
  } else {
    playSound("miss");
    updateStatus("Компьютер промахнулся. Ваш ход.");
  }

  if (areAllShipsSunk(playerShips)) {
    render();
    finishGame("Вы проиграли!");
    return;
  }

  playerTurn = true;
}

startButton.addEventListener("click", startGame);
render();
