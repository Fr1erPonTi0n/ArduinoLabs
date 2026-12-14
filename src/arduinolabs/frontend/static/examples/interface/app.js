"use strict";

// Демонстрационный манифест. Сеть и оборудование не используются.
const moduleDefinitions = [
  { slot: "D1", type: "rgb", name: "Светодиод RGB", description: "Лампочка, которая смешивает красный, зелёный и синий свет.", use: "Выбирай цвет и яркость. Можно собрать модель светофора.", unit: "Яркость от 0 до 100 %", category: "output" },
  { slot: "D2", type: "button", name: "Кнопка", description: "Сообщает программе, нажата кнопка или отпущена.", use: "Помогает запускать действия по нажатию.", unit: "Нажата / отпущена", category: "input" },
  { slot: "A1", type: "pot", name: "Потенциометр", description: "Ручка-регулятор: её поворот меняет числовое значение.", use: "Можно управлять яркостью света или высотой звука.", unit: "Положение от 0 до 100 %", category: "sensor" },
  { slot: "A2", type: "photo", name: "Датчик света", description: "Фоторезистор — деталь, которая замечает изменение освещения.", use: "Помогает включать ночник, когда становится темно.", unit: "Условная освещённость от 0 до 100 %", category: "sensor" },
  { slot: "D3", type: "climate", name: "Температура и влажность", description: "Модуль измеряет температуру и влажность окружающего воздуха.", use: "Можно сравнивать условия в разных местах комнаты.", unit: "Температура в °C, влажность в %", category: "sensor" },
  { slot: "D4", type: "buzzer", name: "Зуммер", description: "Небольшой динамик для простых звуковых сигналов.", use: "Частота задаёт высоту звука, длительность — как долго он звучит.", unit: "Частота в герцах (Гц), длительность в миллисекундах (мс)", category: "sound" },
];
let manifest = [...moduleDefinitions];
const $ = (id) => document.getElementById(id);
let ownsSession = false;
let sessionOwner = "Анна";
let workspace;
let running = false;
let timers = [];
let executedLight = false;
let queue = ["Ты", "Михаил"];
let results = [];
let storageAvailable = true;
const storageKey = "arduinolabs-interface-demo-v1";
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
  if (Array.isArray(saved.results)) results = saved.results;
} catch {
  storageAvailable = false;
}

function message(text, kind = "") {
  $("message").textContent = text;
  $("message").className = "notice " + kind;
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      ...saved,
      program: workspace ? Blockly.serialization.workspaces.save(workspace) : saved.program,
      results,
    }));
    $("save-state").textContent = "Сохранено в этом браузере";
  } catch {
    storageAvailable = false;
    $("save-state").textContent = "Не удалось сохранить. Разрешите браузеру хранить данные.";
  }
}
function chart(id, label) {
  return `<svg class="chart" viewBox="0 0 300 80" role="img" aria-label="${label}"><polyline id="${id}" points=""></polyline></svg>`;
}
function renderModules() {
  const controls = {
    rgb: `<label for="light-color">Цвет света</label><input id="light-color" type="color" value="#704dcc" data-control>
      <label for="brightness">Яркость: <output id="brightness-value">50</output> %</label><input id="brightness" type="range" min="0" max="100" value="50" data-control>
      <button id="apply-light" class="btn btn-primary w-100" data-control>Включить свет</button><p id="light-state" class="mt-3 mb-0">Свет выключен</p>`,
    button: `<span class="reading" id="button-state">Отпущена</span><button id="press-button" class="btn btn-outline-primary w-100" data-control>Нажать</button>`,
    pot: `<span class="reading"><span id="pot-value">45</span> %</span>${chart("pot-chart", "Изменение положения ручки за последние 20 отсчётов")}`,
    photo: `<span class="reading"><span id="photo-value">62</span> %</span>${chart("photo-chart", "Изменение освещённости за последние 20 отсчётов")}`,
    climate: `<span class="reading">23,5 °C</span><p>Температура воздуха</p><span class="reading">48 %</span><p>Влажность воздуха</p>`,
    buzzer: `<label for="frequency">Высота звука: частота, Гц</label><input id="frequency" class="form-control" type="number" min="100" max="2000" step="100" value="440" data-control>
      <label for="duration">Длительность, мс (1000 мс = 1 секунда)</label><input id="duration" class="form-control mb-3" type="number" min="100" max="3000" step="100" value="500" data-control><button id="play-sound" class="btn btn-outline-primary w-100" data-control>Подать сигнал</button><p id="sound-state" class="mt-2 mb-0"></p>`,
  };
  const empty = '<p class="empty-state">Нет подключённых модулей.</p>';
  $("modules").innerHTML = manifest.map((m) => `<article class="card-box module-card" data-type="${m.type}" data-slot="${m.slot}"><div class="module-title"><div><div class="badge-slot">Слот ${m.slot}</div><h2>${m.name}</h2></div></div>${controls[m.type]}</article>`).join("") || empty;
  $("catalog-items").innerHTML = manifest.map((m) => `<article class="card-box module-card" data-type="${m.type}"><h2>${m.name}</h2><p>${m.description}</p><p>${m.use}</p><p><strong>Что показывает:</strong> ${m.unit}</p></article>`).join("") || empty;
  bindModuleControls();
}
function renderTeacher() {
  $("queue").replaceChildren(...queue.map((name) => {
    const li = document.createElement("li"); li.textContent = name; return li;
  }));
  if (!queue.length) $("queue").textContent = "В очереди пока никого нет.";
  $("results").replaceChildren();
  const rows = results.length ? results : [{ name: "Анна", title: "Свет, который слушается тебя", result: "Ожидает проверки ответа" }];
  rows.forEach((result) => {
    const row = document.createElement("tr");
    [result.name, result.title, result.result].forEach((value) => {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    });
    $("results").append(row);
  });
}
function updateSession() {
  $("session-state").textContent = ownsSession ? "Твой сеанс · можно управлять стендом" : `Режим наблюдения · управляет ${sessionOwner}`;
  $("request-session").disabled = ownsSession;
  document.querySelectorAll("[data-control]").forEach((control) => { control.disabled = !ownsSession || running; });
  $("editor-lock").hidden = ownsSession;
  $("run").disabled = !ownsSession || running || !workspace;
  if (workspace) {
    workspace.getAllBlocks(false).forEach((block) => {
      block.setMovable(ownsSession && !running);
      block.setDeletable(ownsSession && !running);
      block.setEditable(ownsSession && !running);
    });
    workspace.getToolbox()?.getToolboxItems().forEach((item) => {
      if (typeof item.setDisabled === "function") item.setDisabled(!ownsSession || running);
    });
    const injection = workspace.getInjectionDiv();
    injection.style.pointerEvents = ownsSession && !running ? "" : "none";
    injection.inert = !ownsSession || running;
  }
}
function stop(showMessage = true) {
  timers.forEach(clearTimeout); timers = []; running = false;
  if (workspace) workspace.highlightBlock(null);
  if ($("light-state")) $("light-state").textContent = "Свет выключен";
  if ($("sound-state")) $("sound-state").textContent = "";
  updateSession();
  if (showMessage) message("Выполнение остановлено.");
}
function light(color, brightness) {
  if (!$("light-state")) {
    message("Модуль не найден в слоте D1. Установите светодиод в слот D1 и повторите попытку.", "warning");
    return false;
  }
  $("light-state").textContent = brightness > 0 ? `Свет включён · цвет ${color}, яркость ${brightness} %` : "Свет выключен";
  // Красный зарезервирован для аварий: выбранный цвет сообщается текстом.
  return true;
}
function sound(frequency, duration) {
  if (!$("sound-state")) return;
  $("sound-state").textContent = `Сигнал: ${frequency} Гц, ${duration} мс`;
  timers.push(setTimeout(() => { if ($("sound-state")) $("sound-state").textContent = ""; }, duration));
}
function buildToolbox() {
  const groups = [
    { name: "Выход · свет", colour: "280", types: ["rgb"], blocks: ["demo_light"] },
    { name: "Вход · кнопка", colour: "215", types: ["button"], blocks: ["demo_button"] },
    { name: "Датчики", colour: "185", types: ["pot", "photo", "climate"], blocks: manifest.filter((m) => m.category === "sensor").map((m) => "demo_" + m.type) },
    { name: "Звук", colour: "35", types: ["buzzer"], blocks: ["demo_sound"] },
    { name: "Управление", colour: "240", types: [], blocks: ["demo_wait"] },
  ];
  return {
    kind: "categoryToolbox",
    contents: groups.filter((group) => !group.types.length || manifest.some((m) => group.types.includes(m.type)))
      .map((group) => ({ kind: "category", name: group.name, colour: group.colour, contents: group.blocks.map((type) => ({ kind: "block", type })) })),
  };
}
// Точка подключения будущего источника данных о составе стенда.
// detail: массив слотов установленных модулей, например ["D1", "A2"].
window.addEventListener("arduinolabs:modules-changed", (event) => {
  if (!Array.isArray(event.detail) || !event.detail.every((slot) => typeof slot === "string")) return;
  const nextManifest = moduleDefinitions.filter((module) => event.detail.includes(module.slot));
  if (nextManifest.map((module) => module.slot).join() === manifest.map((module) => module.slot).join()) return;
  stop(false);
  executedLight = false;
  manifest = nextManifest;
  renderModules();
  if (workspace) workspace.updateToolbox(buildToolbox());
  updateSession();
  updateReadings();
});
function initBlockly() {
  if (!window.Blockly) {
    message("Не удалось открыть редактор. Проверьте, что папка vendor находится рядом с папкой examples, и откройте страницу снова.", "warning");
    $("run").disabled = true;
    return;
  }
  Blockly.defineBlocksWithJsonArray([
    { type: "demo_light", message0: "Включить свет %1 яркость %2 %%", args0: [{ type: "field_dropdown", name: "COLOR", options: [["фиолетовый", "#704dcc"], ["синий", "#305dad"], ["жёлтый", "#e7bb46"]] }, { type: "field_number", name: "LEVEL", value: 50, min: 0, max: 100 }], previousStatement: null, nextStatement: null, colour: 280, tooltip: "Светодиод RGB в слоте D1" },
    { type: "demo_button", message0: "Кнопка D2 нажата?", output: "Boolean", colour: 215 },
    { type: "demo_pot", message0: "Положение ручки A1, %%", output: "Number", colour: 185 },
    { type: "demo_photo", message0: "Освещённость A2, %%", output: "Number", colour: 185 },
    { type: "demo_climate", message0: "Температура D3, °C", output: "Number", colour: 185 },
    { type: "demo_sound", message0: "Звук %1 Гц на %2 мс", args0: [{ type: "field_number", name: "FREQ", value: 440, min: 100, max: 2000 }, { type: "field_number", name: "TIME", value: 500, min: 100, max: 3000 }], previousStatement: null, nextStatement: null, colour: 35 },
    { type: "demo_wait", message0: "Подождать %1 секунды", args0: [{ type: "field_number", name: "SECONDS", value: 1, min: 0.1, max: 10 }], previousStatement: null, nextStatement: null, colour: 240 },
  ]);
  workspace = Blockly.inject("blockly-editor", {
    media: new URL("../../vendor/blockly/media/", document.baseURI).href,
    toolbox: buildToolbox(),
    grid: { spacing: 24, length: 3, colour: "#d8e1ef", snap: true },
    zoom: { controls: true, wheel: false }, trashcan: true,
  });
  try {
    if (saved.program) Blockly.serialization.workspaces.load(saved.program, workspace);
    else loadExample();
  } catch {
    loadExample();
    message("Не удалось открыть сохранённую программу. Загружен учебный пример. Соберите программу заново.", "warning");
  }
  workspace.addChangeListener((event) => {
    if (!event.isUiEvent && !running) {
      executedLight = false;
      persist();
      updateSession();
    }
  });
  window.addEventListener("resize", () => Blockly.svgResize(workspace));
}
function loadExample() {
  if (!workspace) return;
  Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [{
    type: "demo_light", x: 40, y: 40, fields: { COLOR: "#704dcc", LEVEL: 50 },
    next: { block: { type: "demo_wait", fields: { SECONDS: 1 }, next: { block: { type: "demo_sound", fields: { FREQ: 440, TIME: 500 } } } } },
  }] } }, workspace);
  executedLight = false;
  persist();
}
function run() {
  if (!ownsSession || !workspace || running) return;
  const roots = workspace.getTopBlocks(true).filter((block) => block.previousConnection);
  if (roots.length !== 1) {
    message("Не удалось запустить программу. Соедините команды света, ожидания и звука в одну цепочку.", "warning");
    return;
  }
  const chain = [];
  for (let block = roots[0]; block; block = block.getNextBlock()) chain.push(block);
  if (chain.some((block) => !["demo_light", "demo_wait", "demo_sound"].includes(block.type))) {
    message("Этот макет выполняет только свет, ожидание и звук. Используйте эти блоки для запуска.", "warning");
    return;
  }
  const requiredSlots = { demo_light: "D1", demo_sound: "D4" };
  const missing = chain.find((block) => requiredSlots[block.type] && !manifest.some((m) => m.slot === requiredSlots[block.type]));
  if (missing) {
    message(`Модуль не найден в слоте ${requiredSlots[missing.type]}. Подключите модуль и повторите запуск.`, "warning");
    return;
  }
  stop(false); running = true; updateSession();
  message("Программа выполняется.");
  let index = 0;
  function next() {
    if (!running) return;
    if (index >= chain.length) {
      running = false; workspace.highlightBlock(null); updateSession();
      message("Программа выполнена.", "success");
      return;
    }
    const block = chain[index++];
    workspace.highlightBlock(block.id);
    let delay = 700;
    if (block.type === "demo_light" && !light(block.getFieldValue("COLOR"), Number(block.getFieldValue("LEVEL")))) {
      stop(false); return;
    }
    if (block.type === "demo_light" && Number(block.getFieldValue("LEVEL")) > 0) executedLight = true;
    if (block.type === "demo_wait") delay = Number(block.getFieldValue("SECONDS")) * 1000;
    if (block.type === "demo_sound") {
      delay = Number(block.getFieldValue("TIME"));
      sound(Number(block.getFieldValue("FREQ")), delay);
    }
    timers.push(setTimeout(next, delay));
  }
  next();
}
renderModules();
renderTeacher();
document.querySelectorAll("[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".screen").forEach((screen) => { screen.hidden = screen.id !== button.dataset.page; });
    document.querySelectorAll("[data-page]").forEach((tab) => {
      tab.classList.toggle("active", tab === button);
      if (tab === button) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    if (button.dataset.page === "editor" && workspace) requestAnimationFrame(() => Blockly.svgResize(workspace));
  });
});
$("request-session").onclick = () => {
  ownsSession = true; queue = queue.filter((name) => name !== "Ты"); renderTeacher(); updateSession();
  message("Сеанс получен. Теперь можно управлять модулями.", "success");
};
$("release-session").onclick = () => {
  stop(false); ownsSession = false; sessionOwner = "Анна"; queue = ["Ты", ...queue.filter((name) => name !== "Ты")]; renderTeacher(); updateSession();
  message("Управление передано Анне. Теперь вы наблюдаете за стендом.");
};
$("stop").onclick = () => stop();
function bindModuleControls() {
  if ($("brightness")) $("brightness").oninput = () => { $("brightness-value").textContent = $("brightness").value; };
  if ($("apply-light")) $("apply-light").onclick = () => {
    if (ownsSession) light($("light-color").value, Number($("brightness").value));
  };
  if ($("press-button")) $("press-button").onclick = () => {
    if (!ownsSession) return;
    const pressed = $("button-state").textContent !== "Нажата";
    $("button-state").textContent = pressed ? "Нажата" : "Отпущена";
    $("press-button").textContent = pressed ? "Отпустить" : "Нажать";
  };
  if ($("play-sound")) $("play-sound").onclick = () => {
    if (!ownsSession) return;
    const frequency = Number($("frequency").value), duration = Number($("duration").value);
    if (!Number.isFinite(frequency) || frequency < 100 || frequency > 2000 || !Number.isFinite(duration) || duration < 100 || duration > 3000) {
      message("Не удалось показать сигнал. Укажите частоту от 100 до 2000 Гц и длительность от 100 до 3000 мс.", "warning");
      return;
    }
    sound(frequency, duration);
  };
}
$("run").onclick = run;
window.addEventListener("arduinolabs:lesson-result", (event) => {
  const result = event.detail;
  results = results.filter((item) => item.lessonId !== result.lessonId);
  results.push(result);
  persist();
  renderTeacher();
});
$("grant-session").onclick = () => {
  if (!queue.length) { message("В очереди пока никого нет. Дождитесь запроса ученика."); return; }
  const next = queue.shift();
  stop(false); ownsSession = next === "Ты"; sessionOwner = next; updateSession(); renderTeacher();
  message(`Управление передано: ${next}.`, "success");
};

// Изменение показаний детерминировано и не зависит от реального оборудования.
let tick = 0;
const potHistory = Array(20).fill(45), photoHistory = Array(20).fill(62);
function updateReadings() {
  tick++;
  const pot = Math.round(45 + 12 * Math.sin(tick / 4));
  const photo = Math.round(62 + 8 * Math.cos(tick / 5));
  if ($("pot-value")) $("pot-value").textContent = pot;
  if ($("photo-value")) $("photo-value").textContent = photo;
  [[potHistory, pot, "pot-chart"], [photoHistory, photo, "photo-chart"]].forEach(([history, value, id]) => {
    history.shift(); history.push(value);
    if ($(id)) $(id).setAttribute("points", history.map((point, index) => `${index * 300 / 19},${76 - point * .7}`).join(" "));
  });
}
initBlockly();
updateSession();
updateReadings();
setInterval(updateReadings, 1500);
if (!storageAvailable) $("save-state").textContent = "Хранение данных недоступно. Разрешите его в настройках браузера.";
