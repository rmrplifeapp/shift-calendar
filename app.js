const $ = (id) => document.getElementById(id);

const monthNames = [
  'Январь','Февраль','Март','Апрель',
  'Май','Июнь','Июль','Август',
  'Сентябрь','Октябрь','Ноябрь','Декабрь'
];

const labels = {
  day: 'Дневная смена',
  night: 'Ночная смена',
  off: 'Выходной'
};

const shortLabels = {
  day: 'ДЕНЬ',
  night: 'НОЧЬ',
  off: 'ОТДЫХ'
};

const today = new Date();
today.setHours(0,0,0,0);

const iso = d =>
  `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

const parse = s => {
  const [y,m,d] = s.split('-').map(Number);
  return new Date(y,m-1,d);
};

const saved = JSON.parse(
  localStorage.getItem('shiftCalendar') || '{}'
);

let anchor = saved.anchor || iso(today);
let overrides = saved.overrides || {};

let view = new Date(
  today.getFullYear(),
  today.getMonth(),
  1
);

let selected = iso(today);
let toastTimer;

$('anchorDate').value = anchor;

// Расчёт автоматического графика 3/3
function baseType(dateStr) {
  const diff = Math.round(
    (parse(dateStr) - parse(anchor)) / 86400000
  );

  const pos = ((diff % 12) + 12) % 12;

  if (pos < 3) return 'day';
  if (pos < 6) return 'off';
  if (pos < 9) return 'night';

  return 'off';
}

// Получение типа смены
function getType(dateStr) {
  return overrides[dateStr] || baseType(dateStr);
}

// Проверка ручного изменения
function isCustom(dateStr) {
  return Object.prototype.hasOwnProperty.call(
    overrides,
    dateStr
  );
}

// Сохранение данных
function save() {
  localStorage.setItem(
    'shiftCalendar',
    JSON.stringify({
      anchor,
      overrides
    })
  );
}

// Уведомление
function showToast(message) {
  const el = $('toast');

  el.textContent = message;
  el.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2100);
}

// Отрисовка календаря
function render() {
  $('monthTitle').textContent =
    `${monthNames[view.getMonth()]} ${view.getFullYear()}`;

  const first = new Date(
    view.getFullYear(),
    view.getMonth(),
    1
  );

  const days = new Date(
    view.getFullYear(),
    view.getMonth() + 1,
    0
  ).getDate();

  const offset = (first.getDay() + 6) % 7;

  const grid = $('calendarGrid');
  grid.innerHTML = '';

  for (let i = 0; i < offset; i++) {
    const blank = document.createElement('div');
    blank.className = 'day-cell empty';
    grid.appendChild(blank);
  }

  let work = 0;
  let off = 0;

  for (let n = 1; n <= days; n++) {
    const date = new Date(
      view.getFullYear(),
      view.getMonth(),
      n
    );

    const key = iso(date);
    const type = getType(key);

    if (type === 'off') {
      off++;
    } else {
      work++;
    }

    const cell = document.createElement('button');

    cell.type = 'button';

    cell.className =
      `day-cell ${type}` +
      `${key === selected ? ' selected' : ''}` +
      `${key === iso(today) ? ' today' : ''}` +
      `${isCustom(key) ? ' custom' : ''}`;

    cell.setAttribute(
      'aria-label',
      `${n}: ${labels[type]}`
    );

    const num = document.createElement('span');
    num.className = 'day-num';
    num.textContent = n;

    const tag = document.createElement('span');
    tag.className = 'day-tag';
    tag.textContent = shortLabels[type];

    cell.append(num, tag);

    cell.addEventListener('click', () => {
  selected = key;

  if (!isCustom(key)) {
    overrides[key] = 'day';
  } else if (overrides[key] === 'day') {
    overrides[key] = 'night';
  } else if (overrides[key] === 'night') {
    overrides[key] = 'off';
  } else {
    delete overrides[key];
  }

  save();
  render();
});

    grid.appendChild(cell);
  }

  $('workCount').textContent = work;
  $('offCount').textContent = off;

  updateSelected();

  const todayType = getType(iso(today));

  $('todayStatus').textContent =
    todayType === 'off'
      ? 'Отдых'
      : todayType === 'day'
        ? 'Дневная'
        : 'Ночная';

  $('todayDate').textContent =
    today.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long'
    });
}

// Информация о выбранном дне
function updateSelected() {
  const date = parse(selected);

  $('selectedDate').textContent =
    date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

  $('selectedDescription').textContent =
    `${labels[getType(selected)]}` +
    `${isCustom(selected)
      ? ' · изменено вручную'
      : ' · по графику 3/3'}`;
}

// Изменение выбранного дня
function setSelected(type) {
  overrides[selected] = type;

  save();
  render();

  showToast('День обновлён');
}

// Кнопки выбора смен
document.querySelectorAll('.shift-choice').forEach(btn => {
  btn.addEventListener('click', () => {
    setSelected(btn.dataset.type);
  });
});

// Вернуть день по исходному графику
$('resetSelected').addEventListener('click', () => {
  delete overrides[selected];

  save();
  render();

  showToast('Восстановлен исходный график');
});

// Предыдущий месяц
$('prevMonth').addEventListener('click', () => {
  view.setMonth(view.getMonth() - 1);
  render();
});

// Следующий месяц
$('nextMonth').addEventListener('click', () => {
  view.setMonth(view.getMonth() + 1);
  render();
});

// Применение нового графика
$('applySchedule').addEventListener('click', () => {
  const value = $('anchorDate').value;

  if (!value) {
    showToast('Сначала выбери дату');
    return;
  }

  anchor = value;
  overrides = {};

  save();
  render();

  showToast('График 3/3 рассчитан');
});

// Переключение темы
$('themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('light');

  localStorage.setItem(
    'shiftTheme',
    document.body.classList.contains('light')
      ? 'light'
      : 'dark'
  );
});

// Восстановление темы
if (localStorage.getItem('shiftTheme') === 'light') {
  document.body.classList.add('light');
}

// Регистрация офлайн-режима
if ('serviceWorker' in navigator &&
    location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./service-worker.js')
      .catch(error => console.log(error));
  });
}

// Первый запуск
render();
