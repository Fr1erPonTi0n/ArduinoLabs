"use strict";

(() => {
  const key = "arduinolabs-lessons-v1";
  const kinds = { theory: "Теория", practice: "Практика со светодиодом", choice: "Вопрос с выбором ответа", text: "Ответ своими словами" };
  const initialWork = {
    id: "first-light", title: "Свет, который слушается тебя",
    goal: "Научиться управлять светодиодом и объяснять, как меняется его яркость.",
    modules: "Светодиод RGB, слот D1", published: true,
    steps: [
      { type: "theory", title: "Познакомимся со светодиодом", body: "Светодиод RGB — лампочка, которая умеет менять цвет.\n\nПрограмма управляет цветом и яркостью. Яркость задаётся числом от 0 до 100: при 0 свет выключен, при 100 он самый яркий.\n\nВ этой работе ты соберёшь программу, включишь свет и проверишь свои знания." },
      { type: "practice", title: "Включи свет", body: "1. Найди светодиод в слоте D1 на панели стенда.\n2. Открой блочный редактор и добавь блок «Включить свет».\n3. Выбери цвет и яркость больше нуля. Запусти программу.\n4. Вернись к этому шагу и нажми «Проверить»." },
      { type: "choice", title: "Проверь себя", body: "Какое значение яркости выключает светодиод?", options: ["0 %", "50 %", "100 %"], correct: 0 },
      { type: "text", title: "Объясни результат", body: "Что изменится, если увеличить яркость с 20 до 80 %? Объясни своими словами." },
    ],
  };
  let works = [initialWork], progress = {}, currentId = initialWork.id, currentStep = 0;
  let editingId = null, builderSteps = [];
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    const validWork = (work) => work && typeof work.id === "string" && typeof work.title === "string"
      && typeof work.goal === "string" && typeof work.modules === "string" && Array.isArray(work.steps)
      && work.steps.length && work.steps.every((step) => step && kinds[step.type] && typeof step.title === "string"
        && typeof step.body === "string" && (step.type !== "choice" || (Array.isArray(step.options)
          && step.options.every((option) => typeof option === "string") && Number.isInteger(step.correct))));
    if (stored && Array.isArray(stored.works) && stored.works.every(validWork)) {
      works = stored.works;
      if (stored.progress && typeof stored.progress === "object" && !Array.isArray(stored.progress)) progress = stored.progress;
      if (typeof stored.currentId === "string") currentId = stored.currentId;
      if (Number.isInteger(stored.currentStep)) currentStep = stored.currentStep;
    }
  } catch { /* При недоступном хранилище работа остаётся в памяти страницы. */ }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ works, progress, currentId, currentStep }));
      return true;
    } catch { return false; }
  }
  function currentWork() { return works.find((work) => work.id === currentId && work.published); }
  function stepState() {
    if (!progress[currentId] || typeof progress[currentId] !== "object") progress[currentId] = {};
    if (!progress[currentId][currentStep] || typeof progress[currentId][currentStep] !== "object") progress[currentId][currentStep] = {};
    return progress[currentId][currentStep];
  }
  function feedback(text, success = false) {
    $("step-feedback").hidden = false;
    $("step-feedback").textContent = text;
    $("step-feedback").className = "notice mt-3 " + (success ? "success" : "warning");
  }
  function report() {
    const work = currentWork();
    const states = progress[work.id] || {};
    const accepted = work.steps.filter((step, index) => states[index]?.status === "accepted").length;
    const pending = work.steps.some((step, index) => states[index]?.status === "pending");
    window.dispatchEvent(new CustomEvent("arduinolabs:lesson-result", { detail: {
      lessonId: work.id, name: "Ты", title: work.title,
      result: `${accepted} из ${work.steps.length} шагов зачтено${pending ? " · ответ ожидает преподавателя" : ""}`,
    } }));
  }
  function renderLessonList() {
    const published = works.filter((work) => work.published);
    if (!published.some((work) => work.id === currentId)) {
      currentId = published[0]?.id || "";
      currentStep = 0;
    }
    $("lesson-select").replaceChildren(...published.map((work) => {
      const option = element("option", work.title); option.value = work.id; return option;
    }));
    $("lesson-select").value = currentId;
    $("lesson-select").disabled = !published.length;
    renderLesson();
  }
  function renderLesson() {
    const work = currentWork();
    $("step-feedback").hidden = true;
    $("step-answer").replaceChildren();
    $("lesson-steps").replaceChildren();
    if (!work) {
      $("lesson-name").textContent = "Пока нет опубликованных работ";
      $("lesson-progress").textContent = "";
      $("lesson-progress-bar").value = 0;
      $("step-title").textContent = "Выберите работу после публикации";
      $("step-body").textContent = "";
      $("step-position").textContent = "";
      ["previous-step", "submit-step", "next-step"].forEach((id) => { $(id).hidden = true; });
      return;
    }
    currentStep = Math.max(0, Math.min(currentStep, work.steps.length - 1));
    const states = progress[work.id] || {};
    const accepted = work.steps.filter((step, index) => states[index]?.status === "accepted").length;
    $("lesson-name").textContent = work.title;
    $("lesson-progress").textContent = `${accepted} из ${work.steps.length} шагов зачтено`;
    $("lesson-progress-bar").value = Math.round(accepted / work.steps.length * 100);
    work.steps.forEach((step, index) => {
      const status = states[index]?.status;
      const button = element("button", undefined, "lesson-step" + (index === currentStep ? " active" : "") + (status === "accepted" ? " completed" : ""));
      button.type = "button";
      if (index === currentStep) button.setAttribute("aria-current", "step");
      const number = element("span", status === "accepted" ? "✓" : status === "pending" ? "…" : index + 1, "step-number");
      number.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-label", `Шаг ${index + 1}. ${step.title}${status === "accepted" ? ". Зачтено" : status === "pending" ? ". Ожидает проверки" : ""}`);
      button.append(number, element("span", step.title));
      button.onclick = () => { currentStep = index; renderLesson(); save(); $("step-title").focus(); };
      $("lesson-steps").append(button);
    });
    const step = work.steps[currentStep], state = stepState();
    $("step-position").textContent = `Шаг ${currentStep + 1} из ${work.steps.length} · ${kinds[step.type]}`;
    $("step-title").textContent = step.title;
    $("step-body").textContent = (currentStep === 0 ? `Цель: ${work.goal}\nМодули: ${work.modules || "Не требуются"}\n\n` : "") + step.body;
    if (step.type === "choice") {
      const fieldset = element("fieldset");
      fieldset.append(element("legend", "Выбери один ответ", "h5"));
      step.options.forEach((option, index) => {
        const label = element("label", undefined, "answer-choice");
        const input = element("input");
        input.type = "radio"; input.name = "step-choice"; input.value = index;
        input.checked = state.answer === String(index);
        input.setAttribute("data-control", "");
        input.onchange = () => {
          state.answer = input.value; delete state.status; delete state.feedback; save();
          $("step-feedback").hidden = true;
        };
        label.append(input, element("span", option)); fieldset.append(label);
      });
      $("step-answer").append(fieldset);
    }
    if (step.type === "text") {
      const label = element("label", "Твой ответ"); label.htmlFor = "lesson-answer";
      const input = element("textarea", undefined, "form-control mt-2");
      input.id = "lesson-answer"; input.rows = 5; input.maxLength = 4000;
      input.placeholder = "Напиши ответ своими словами…"; input.value = state.answer || "";
      input.setAttribute("data-control", "");
      input.oninput = () => {
        state.answer = input.value; delete state.status; delete state.feedback; save();
        $("step-feedback").hidden = true;
      };
      $("step-answer").append(label, input);
    }
    if (step.type === "practice") {
      const button = element("button", "Открыть блочный редактор", "btn btn-outline-primary");
      button.onclick = () => document.querySelector('[data-page="editor"]').click();
      $("step-answer").append(button);
    }
    $("previous-step").hidden = false;
    $("previous-step").disabled = currentStep === 0;
    $("submit-step").hidden = false;
    $("submit-step").textContent = step.type === "theory" ? "Отметить прочитанным" : step.type === "text" ? "Отправить ответ" : "Проверить";
    $("next-step").hidden = false;
    $("next-step").disabled = currentStep === work.steps.length - 1;
    if (state.feedback) feedback(state.feedback, ["accepted", "pending"].includes(state.status));
    updateSession();
  }
  function submitStep() {
    if (!ownsSession || !currentWork()) return;
    const step = currentWork().steps[currentStep], state = stepState();
    let error = "";
    if (step.type === "practice") {
      if (!manifest.some((module) => module.slot === "D1")) error = "Модуль не найден в слоте D1. Подключите светодиод и повторите проверку.";
      else if (!workspace?.getAllBlocks(false).some((block) => block.type === "demo_light" && Number(block.getFieldValue("LEVEL")) > 0)) error = "Добавьте блок «Включить свет» и установите яркость больше нуля.";
      else if (!executedLight) error = "Свет ещё не включался. Запустите программу в блочном редакторе и повторите проверку.";
    }
    if (step.type === "choice" && state.answer === undefined) error = "Выберите один вариант ответа и нажмите «Проверить».";
    else if (step.type === "choice" && Number(state.answer) !== step.correct) error = "Пока неверно. Перечитайте материал работы и попробуйте другой ответ.";
    if (step.type === "text" && (state.answer || "").trim().length < 10) error = "Ответ слишком короткий. Напишите хотя бы одно предложение и отправьте его снова.";
    state.status = error ? "retry" : step.type === "text" ? "pending" : "accepted";
    state.feedback = error || (step.type === "text" ? "Ответ отправлен и ожидает проверки преподавателем." : step.type === "theory" ? "Теория прочитана. Можно переходить дальше." : "Верно! Шаг зачтён.");
    const stored = save();
    renderLesson();
    if (!stored) feedback(state.feedback + " Сохранение недоступно: разрешите браузеру хранить данные.", false);
    report();
  }
  $("lesson-select").onchange = () => { currentId = $("lesson-select").value; currentStep = 0; renderLesson(); save(); };
  $("submit-step").onclick = submitStep;
  $("previous-step").onclick = () => { if (currentStep > 0) { currentStep--; renderLesson(); save(); $("step-title").focus(); } };
  $("next-step").onclick = () => {
    if (currentWork() && currentStep < currentWork().steps.length - 1) {
      currentStep++; renderLesson(); save(); $("step-title").focus();
    }
  };

  function field(parent, labelText, value, multiline, onChange) {
    const label = element("label", labelText);
    const input = element(multiline ? "textarea" : "input", undefined, "form-control mt-1 mb-3");
    if (multiline) input.rows = 3;
    input.value = value || ""; input.maxLength = multiline ? 6000 : 200;
    input.oninput = () => onChange(input.value);
    label.append(input); parent.append(label); return input;
  }
  function renderBuilder() {
    $("builder-steps").replaceChildren();
    builderSteps.forEach((step, index) => {
      const card = element("section", undefined, "builder-step");
      const header = element("div", undefined, "builder-step-header");
      const remove = element("button", "Убрать шаг", "btn btn-outline-secondary");
      remove.type = "button"; remove.disabled = builderSteps.length === 1;
      remove.setAttribute("aria-label", `Убрать шаг ${index + 1}`);
      remove.onclick = () => { builderSteps.splice(index, 1); renderBuilder(); };
      header.append(element("h3", `Шаг ${index + 1}`), remove); card.append(header);
      const typeLabel = element("label", "Тип шага");
      const select = element("select", undefined, "form-select mb-3");
      Object.entries(kinds).forEach(([value, name]) => {
        const option = element("option", name); option.value = value; select.append(option);
      });
      select.value = step.type;
      select.onchange = () => {
        step.type = select.value;
        if (step.type === "choice") { step.options ||= ["", ""]; step.correct ??= 0; }
        renderBuilder();
      };
      typeLabel.append(select); card.append(typeLabel);
      field(card, "Заголовок шага", step.title, false, (value) => { step.title = value; });
      field(card, "Текст или задание", step.body, true, (value) => { step.body = value; });
      if (step.type === "choice") {
        field(card, "Варианты ответа — каждый с новой строки", step.options.join("\n"), true, (value) => { step.options = value.split("\n"); });
        const correct = field(card, "Номер правильного ответа (начиная с 1)", String(step.correct + 1), false, (value) => { step.correct = Number(value) - 1; });
        correct.type = "number"; correct.min = 1; correct.step = 1;
      }
      if (step.type === "practice") card.append(element("p", "Проверка: светодиод в D1, блок света с яркостью больше нуля и запуск программы."));
      if (step.type === "text") card.append(element("p", "Ответ передаётся преподавателю без автоматической оценки."));
      $("builder-steps").append(card);
    });
  }
  function newWork() {
    editingId = null;
    ["work-title", "work-goal", "work-modules"].forEach((id) => { $(id).value = ""; });
    builderSteps = [{ type: "theory", title: "", body: "" }];
    $("builder-feedback").hidden = true; renderBuilder();
  }
  function renderTeacherWorks() {
    $("teacher-lessons").replaceChildren();
    works.forEach((work) => {
      const card = element("div", undefined, "teacher-work");
      const button = element("button", "Редактировать", "btn btn-outline-primary");
      button.type = "button";
      button.onclick = () => {
        editingId = work.id;
        $("work-title").value = work.title; $("work-goal").value = work.goal; $("work-modules").value = work.modules;
        builderSteps = JSON.parse(JSON.stringify(work.steps));
        $("builder-feedback").hidden = true; renderBuilder(); $("work-title").focus();
      };
      card.append(element("strong", work.title || "Без названия"), element("span", `${work.published ? "Опубликована" : "Черновик"} · шагов: ${work.steps.length}`), button);
      $("teacher-lessons").append(card);
    });
  }
  $("new-lesson").onclick = newWork;
  $("add-lesson-step").onclick = () => {
    builderSteps.push({ type: "theory", title: "", body: "" }); renderBuilder();
    $("builder-steps").lastElementChild.querySelector("select").focus();
  };
  $("lesson-builder").onsubmit = (event) => {
    event.preventDefault();
    const publish = event.submitter?.value === "publish";
    let error = "";
    const title = $("work-title").value.trim(), goal = $("work-goal").value.trim();
    if (!title) error = "Введите название лабораторной работы.";
    else if (publish && !goal) error = "Укажите цель работы перед публикацией.";
    if (publish && !error) {
      const invalid = builderSteps.findIndex((step) => !step.title.trim() || !step.body.trim()
        || (step.type === "choice" && (step.options.length < 2 || step.options.some((option) => !option.trim())
          || !Number.isInteger(step.correct) || step.correct < 0 || step.correct >= step.options.length)));
      if (invalid !== -1) error = `Заполните шаг ${invalid + 1}. Для вопроса укажите не менее двух вариантов и номер правильного ответа.`;
    }
    $("builder-feedback").hidden = false;
    if (error) {
      $("builder-feedback").className = "notice warning mt-3"; $("builder-feedback").textContent = error; return;
    }
    const id = editingId || `work-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const work = { id, title, goal, modules: $("work-modules").value.trim(), published: publish, steps: JSON.parse(JSON.stringify(builderSteps)) };
    const index = works.findIndex((item) => item.id === id);
    if (index < 0) works.push(work); else works[index] = work;
    editingId = id;
    delete progress[id];
    renderTeacherWorks(); renderLessonList();
    const stored = save();
    $("builder-feedback").className = "notice mt-3 " + (stored ? "success" : "warning");
    $("builder-feedback").textContent = (publish ? "Работа опубликована и доступна в разделе «Лабораторная работа»." : "Черновик сохранён. Ученики его пока не видят.")
      + (stored ? "" : " Сохранение в браузере недоступно: работа останется только до закрытия страницы.");
  };
  newWork(); renderTeacherWorks(); renderLessonList();
})();
