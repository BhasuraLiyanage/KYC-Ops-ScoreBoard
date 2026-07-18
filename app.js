const teams = ["Team 1", "Team 2", "Team 3", "Team 4", "Team 5", "Team 6"];
const pointScale = [10, 8, 6, 4, 2, 1];

// Master Memory
let teamData = JSON.parse(localStorage.getItem("tripScores")) || teams.map(t => ({ name: t, cumulativeScore: 0, finishes: [] }));

// Input State Machine Variables
let currentAssigningRank = 1;
let pendingRanks = {}; // Maps teamIndex to their assigned rank
let clickHistory = []; // Tracks order of clicks for Undo function
let resetClickCount = 0; // Tracks clicks for the Reset button

function renderAdmin() {
  document.getElementById("current-rank-display").innerText = currentAssigningRank;
  
  const grid = document.getElementById("team-grid");
  grid.innerHTML = "";
  
  teams.forEach((team, index) => {
    let hasRank = pendingRanks[index] !== undefined;
    let rankText = hasRank ? `<br><small>Rank: ${pendingRanks[index]}</small>` : "";
    let btnClass = hasRank ? "team-btn ranked" : "team-btn";
    
    grid.innerHTML += `
      <button class="${btnClass}" onclick="handleTeamClick(${index})" ${hasRank ? 'disabled' : ''}>
        ${team} ${rankText}
      </button>
    `;
  });
}

function adjustRank(delta) {
  currentAssigningRank += delta;
  if (currentAssigningRank < 1) currentAssigningRank = 1;
  if (currentAssigningRank > 6) currentAssigningRank = 6;
  renderAdmin();
}

function handleTeamClick(teamIndex) {
  if (pendingRanks[teamIndex] !== undefined) return; // Prevent double clicking
  
  // Assign rank and log history
  pendingRanks[teamIndex] = currentAssigningRank;
  clickHistory.push(teamIndex);
  
  // Auto-increment to the next rank for speed
  currentAssigningRank++;
  if (currentAssigningRank > 6) currentAssigningRank = 6;
  
  renderAdmin();
}

function undoLastClick() {
  if (clickHistory.length === 0) return; // Nothing to undo
  
  let lastTeamIndex = clickHistory.pop();
  let rankThatWasAssigned = pendingRanks[lastTeamIndex];
  
  delete pendingRanks[lastTeamIndex];
  
  // Revert the UI counter back to what we just undid
  currentAssigningRank = rankThatWasAssigned;
  
  renderAdmin();
}

function saveGame() {
  if (clickHistory.length === 0) return; // Prevent saving an empty game

  let ranks = [];
  for (let i = 0; i < teams.length; i++) {
    let rankVal = pendingRanks[i] || 0; // 0 if they weren't clicked (DNF)
    ranks.push({ index: i, rank: rankVal });
  }

  // The Math Engine (Split Ties)
  let sortedValidRanks = ranks.filter(r => r.rank > 0).sort((a, b) => a.rank - b.rank);
  let scaleIndex = 0;
  let groupedRanks = {};

  sortedValidRanks.forEach(r => {
    if (!groupedRanks[r.rank]) groupedRanks[r.rank] = [];
    groupedRanks[r.rank].push(r.index);
  });

  for (let rank in groupedRanks) {
    let tiedTeams = groupedRanks[rank];
    let totalPointsForTie = 0;
    
    for (let i = 0; i < tiedTeams.length; i++) {
      totalPointsForTie += pointScale[scaleIndex + i] || 0;
    }
    
    let pointsEach = totalPointsForTie / tiedTeams.length;
    
    tiedTeams.forEach(teamIdx => {
      teamData[teamIdx].cumulativeScore += pointsEach;
      teamData[teamIdx].finishes.push(parseInt(rank)); 
    });
    
    scaleIndex += tiedTeams.length; 
  }

  // Save to persistent browser memory
  localStorage.setItem("tripScores", JSON.stringify(teamData));
  
  // Reset input state for the next game
  pendingRanks = {};
  clickHistory = [];
  currentAssigningRank = 1;
  
  renderAdmin();
  renderBoard();
}

function renderBoard() {
  let sortedTeams = [...teamData].sort((a, b) => {
    if (b.cumulativeScore !== a.cumulativeScore) return b.cumulativeScore - a.cumulativeScore;
    for (let rankToCheck = 1; rankToCheck <= 6; rankToCheck++) {
      let aCount = a.finishes.filter(r => r === rankToCheck).length;
      let bCount = b.finishes.filter(r => r === rankToCheck).length;
      if (aCount !== bCount) return bCount - aCount;
    }
    return 0;
  });

  const tbody = document.getElementById("board-body");
  tbody.innerHTML = "";
  sortedTeams.forEach((team, index) => {
    tbody.innerHTML += `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${team.name}</strong></td>
        <td>${team.cumulativeScore}</td>
      </tr>
    `;
  });
}

function clearData() {
  resetClickCount++;
  const btn = document.getElementById('reset-btn');
  
  if (resetClickCount === 1) {
    // Stage 1: Warning
    btn.innerText = "⚠️ Click again to CONFIRM wipe";
    btn.style.backgroundColor = "darkred";
    
    // Auto-cancel if they don't click again within 3 seconds
    setTimeout(() => {
      resetClickCount = 0;
      btn.innerText = "Reset All Data";
      btn.style.backgroundColor = "#dc3545";
    }, 3000); 
    
  } else if (resetClickCount === 2) {
    // Stage 2: Execute Wipe
    localStorage.removeItem("tripScores");
    teamData = teams.map(t => ({ name: t, cumulativeScore: 0, finishes: [] }));
    pendingRanks = {};
    clickHistory = [];
    currentAssigningRank = 1;
    
    renderBoard();
    renderAdmin();
    
    resetClickCount = 0;
    btn.innerText = "Reset All Data";
    btn.style.backgroundColor = "#dc3545";
  }
}

// Boot the app
renderAdmin();
renderBoard();
