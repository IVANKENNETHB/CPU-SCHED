const PALETTE = [
  { bg: "#BFDBFE", fg: "#1e3a8a" },
  { bg: "#A7F3D0", fg: "#064e3b" },
  { bg: "#FDE68A", fg: "#78350f" },
  { bg: "#FBCFE8", fg: "#831843" },
  { bg: "#BBF7D0", fg: "#14532d" },
  { bg: "#DDD6FE", fg: "#3b0764" },
  { bg: "#FED7AA", fg: "#7c2d12" },
  { bg: "#E5E7EB", fg: "#1f2937" },
  { bg: "#FCA5A5", fg: "#7f1d1d" },
  { bg: "#99F6E4", fg: "#134e4a" },
];

const DESCS = {
  fcfs: "First Come, First Serve (non-preemptive). Processes are scheduled by arrival time.",
  sjf: "Shortest Job First (non-preemptive). The next ready process with the smallest burst runs first.",
  srtf: "Shortest Remaining Time First (preemptive). The running process can be interrupted if a shorter job arrives.",
  rr: "Round Robin. Each process runs for a fixed quantum in arrival order with preemption.",
  priority:
    "Priority Scheduling (non-preemptive). The ready process with the highest priority runs next.",
};

let algo = "fcfs";
let pidCounter = 1;

const tbody = document.getElementById("tbody");
const descBox = document.getElementById("desc-box");
const qwrap = document.getElementById("qwrap");
const ph = document.getElementById("ph");
const gtrack = document.getElementById("gtrack");
const gruler = document.getElementById("gruler");
const metrics = document.getElementById("metrics");
const rtbody = document.getElementById("rtbody");

function init() {
  switchAlgo("fcfs");
  resetAll();
}

// dito sa scope nato yung pag pili ng mga algorithm gamit ang foreach loop
function switchAlgo(selectedAlgo, button) {
  algo = selectedAlgo;
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach((tab) => tab.classList.remove("active"));
  if (button) button.classList.add("active");
  descBox.textContent = DESCS[algo] || "Select an algorithm";
  qwrap.style.display = algo === "rr" ? "inline-flex" : "none";
  const showPriority = algo === "priority";
  ph.style.display = showPriority ? "table-cell" : "none";
  tbody.querySelectorAll("tr").forEach((row) => {
    const priorityCell = row.querySelector("td:nth-child(4)");
    if (priorityCell) {
      priorityCell.style.display = showPriority ? "table-cell" : "none";
    }
  });
}

function addProc(initial = {}) {
  const row = document.createElement("tr");
  row.innerHTML = `
    <td>P${pidCounter}</td>
    <td><input type="number" class="arrival" min="0" value="${initial.arrival ?? 0}" /></td>
    <td><input type="number" class="burst" min="1" value="${initial.burst ?? 1}" /></td>
    <td style="display: ${algo === "priority" ? "table-cell" : "none"}"><input type="number" class="priority" min="0" value="${initial.priority ?? 0}" /></td>
    <td><button class="btn remove" type="button">✕</button></td>
  `;
  row.querySelector(".remove").addEventListener("click", () => {
    tbody.removeChild(row);
  });
  tbody.appendChild(row);
  pidCounter += 1;
}

function getProcessData() {
  const rows = Array.from(tbody.querySelectorAll("tr"));
  const items = [];
  for (const row of rows) {
    const arrivalInput = row.querySelector(".arrival");
    const burstInput = row.querySelector(".burst");
    const priorityInput = row.querySelector(".priority");
    const arrival = Number(arrivalInput.value);
    const burst = Number(burstInput.value);
    const priority = priorityInput ? Number(priorityInput.value) : 0;

    if (
      !Number.isFinite(arrival) ||
      arrival < 0 ||
      !Number.isFinite(burst) ||
      burst < 1
    ) {
      return null;
    }

    items.push({
      pid: row.querySelector("td").textContent.trim(),
      arrival,
      burst,
      remaining: burst,
      priority,
      firstStart: null,
      finish: 0,
    });
  }
  return items.sort(
    (a, b) => a.arrival - b.arrival || a.pid.localeCompare(b.pid),
  );
}

function runAlgo() {
  const items = getProcessData();
  if (!items || items.length === 0) {
    alert(
      "Please add at least one valid process with arrival and burst times.",
    );
    return;
  }

  const quantum = Number(document.getElementById("q").value) || 1;
  let result;

  if (algo === "fcfs") result = fcfs(items);
  else if (algo === "sjf") result = sjf(items);
  else if (algo === "srtf") result = srtf(items);
  else if (algo === "rr") result = roundRobin(items, quantum);
  else if (algo === "priority") result = prioritySched(items);
  else result = fcfs(items);

  renderResults(result);
}

function resetAll() {
  tbody.innerHTML = "";
  rtbody.innerHTML = "";
  gtrack.innerHTML = "";
  gruler.innerHTML = "";
  metrics.innerHTML = "";
  pidCounter = 1;
  addProc({ arrival: 0, burst: 3, priority: 0 });
  addProc({ arrival: 2, burst: 5, priority: 1 });
  addProc({ arrival: 4, burst: 2, priority: 2 });
}

// First Come, First Serve (FCFS): di-preemptive na scheduling base sa oras ng pagdating.
function fcfs(items) {
  const schedule = [];
  let currentTime = 0;
  for (const proc of items) {
    const start = Math.max(currentTime, proc.arrival);
    const end = start + proc.burst;
    proc.firstStart = proc.firstStart ?? start;
    proc.finish = end;
    schedule.push({ pid: proc.pid, start, end });
    currentTime = end;
  }
  return { items, schedule };
}

// Shortest Job First (SJF): di-preemptive na scheduling na pinipili ang pinakamaliit na burst sa handang mga proseso.
function sjf(items) {
  const schedule = [];
  const queue = [...items];
  let currentTime = 0;
  const ready = [];

  while (queue.length || ready.length) {
    while (queue.length && queue[0].arrival <= currentTime) {
      ready.push(queue.shift());
    }
    if (!ready.length) {
      currentTime = queue[0].arrival;
      continue;
    }
    ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival);
    const proc = ready.shift();
    const start = currentTime;
    const end = start + proc.burst;
    proc.firstStart = proc.firstStart ?? start;
    proc.finish = end;
    schedule.push({ pid: proc.pid, start, end });
    currentTime = end;
  }
  return { items, schedule };
}

// Shortest Remaining Time First (SRTF): gamamit ako ng queue para sa pag process ng sa SRTF
function srtf(items) {
  const schedule = [];
  const queue = [...items];
  let currentTime = 0;
  const ready = [];
  let lastPid = null;

  while (queue.length || ready.length) {
    while (queue.length && queue[0].arrival <= currentTime) {
      ready.push(queue.shift());
    }
    if (!ready.length) {
      currentTime = queue[0].arrival;
      continue;
    }
    ready.sort((a, b) => a.remaining - b.remaining || a.arrival - b.arrival);
    const proc = ready[0];
    if (proc.firstStart === null) proc.firstStart = currentTime;
    const nextArrival = queue.length ? queue[0].arrival : Infinity;
    const runUntil = Math.min(currentTime + proc.remaining, nextArrival);
    if (lastPid !== proc.pid || !schedule.length) {
      schedule.push({ pid: proc.pid, start: currentTime, end: runUntil });
    } else {
      schedule[schedule.length - 1].end = runUntil;
    }
    const duration = runUntil - currentTime;
    proc.remaining -= duration;
    currentTime = runUntil;
    if (proc.remaining === 0) {
      proc.finish = currentTime;
      ready.shift();
    }
    lastPid = proc.pid;
  }
  return { items, schedule };
}

// Round Robin (RR): preemptive na scheduling basta may  quantum .
function roundRobin(items, quantum) {
  const schedule = [];
  const queue = [...items];
  const ready = [];
  let currentTime = 0;

  while (queue.length || ready.length) {
    while (queue.length && queue[0].arrival <= currentTime) {
      ready.push(queue.shift());
    }
    if (!ready.length) {
      currentTime = queue[0].arrival;
      continue;
    }
    const proc = ready.shift();
    if (proc.firstStart === null) proc.firstStart = currentTime;
    const runTime = Math.min(proc.remaining, quantum);
    const start = currentTime;
    const end = start + runTime;
    schedule.push({ pid: proc.pid, start, end });
    proc.remaining -= runTime;
    currentTime = end;
    while (queue.length && queue[0].arrival <= currentTime) {
      ready.push(queue.shift());
    }
    if (proc.remaining > 0) {
      ready.push(proc);
    } else {
      proc.finish = currentTime;
    }
  }
  return { items, schedule };
}

// Priority Scheduling: KUNG SINO ANG MAY PINAKA MA BABANG PRIORITY mauuna.
function prioritySched(items) {
  const schedule = [];
  const queue = [...items];
  let currentTime = 0;
  const ready = [];

  while (queue.length || ready.length) {
    while (queue.length && queue[0].arrival <= currentTime) {
      ready.push(queue.shift());
    }
    if (!ready.length) {
      currentTime = queue[0].arrival;
      continue;
    }
    ready.sort((a, b) => a.priority - b.priority || a.arrival - b.arrival);
    const proc = ready.shift();
    const start = currentTime;
    const end = start + proc.burst;
    proc.firstStart = proc.firstStart ?? start;
    proc.finish = end;
    schedule.push({ pid: proc.pid, start, end });
    currentTime = end;
  }
  return { items, schedule };
}

function calculateMetrics(items) {
  return items.map((proc) => {
    const turnaround = proc.finish - proc.arrival;
    const waiting = turnaround - proc.burst;
    const response =
      proc.firstStart !== null ? proc.firstStart - proc.arrival : 0;
    return {
      pid: proc.pid,
      arrival: proc.arrival,
      burst: proc.burst,
      priority: proc.priority,
      finish: proc.finish,
      turnaround,
      waiting,
      response,
    };
  });
}

function renderResults({ items, schedule }) {
  gtrack.innerHTML = "";
  gruler.innerHTML = "";
  rtbody.innerHTML = "";
  metrics.innerHTML = "";

  const totalTime = schedule.length ? schedule[schedule.length - 1].end : 0;
  const pixelPerUnit = 44;

  let lastEnd = 0;
  schedule.forEach((segment, index) => {
    if (segment.start > lastEnd) {
      const gapWidth = (segment.start - lastEnd) * pixelPerUnit;
      const gapBlock = document.createElement("div");
      gapBlock.className = "gantt-segment gantt-empty";
      gapBlock.style.width = `${gapWidth}px`;
      gapBlock.style.left = `${lastEnd * pixelPerUnit}px`;
      gapBlock.textContent = "";
      gtrack.appendChild(gapBlock);
    }

    const color = PALETTE[index % PALETTE.length];
    const width = (segment.end - segment.start) * pixelPerUnit;
    const block = document.createElement("div");
    block.className = "gantt-segment";
    block.style.width = `${width}px`;
    block.style.left = `${segment.start * pixelPerUnit}px`;
    block.style.background = color.bg;
    block.style.color = color.fg;
    block.textContent = segment.pid;
    gtrack.appendChild(block);
    lastEnd = segment.end;
  });

  for (let t = 0; t <= totalTime; t += 1) {
    const tick = document.createElement("div");
    tick.className = "gantt-mark";
    tick.style.left = `${t * pixelPerUnit}px`;
    tick.textContent = t;
    gruler.appendChild(tick);
  }

  const metricsData = calculateMetrics(items);
  const avgTurnaround = (
    metricsData.reduce((sum, item) => sum + item.turnaround, 0) /
    metricsData.length
  ).toFixed(2);
  const avgWaiting = (
    metricsData.reduce((sum, item) => sum + item.waiting, 0) /
    metricsData.length
  ).toFixed(2);
  const avgResponse = (
    metricsData.reduce((sum, item) => sum + item.response, 0) /
    metricsData.length
  ).toFixed(2);

  metrics.innerHTML = `
    <div class="metric-card"><strong>Average Turnaround</strong><span>${avgTurnaround}</span></div>
    <div class="metric-card"><strong>Average Waiting</strong><span>${avgWaiting}</span></div>
    <div class="metric-card"><strong>Average Response</strong><span>${avgResponse}</span></div>
  `;

  metricsData.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.pid}</td>
      <td>${row.arrival}</td>
      <td>${row.burst}</td>
      <td>${row.priority}</td>
      <td>${row.finish}</td>
      <td>${row.turnaround}</td>
      <td>${row.waiting}</td>
      <td>${row.response}</td>
    `;
    rtbody.appendChild(tr);
  });
}

window.addEventListener("DOMContentLoaded", init);
