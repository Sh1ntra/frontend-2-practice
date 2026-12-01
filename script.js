const MONTHS_NOMINATIVE = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const DAYS_OF_WEEK = [
  'Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота',
];

const WEEKDAY_SLOTS = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
const WEEKEND_SLOTS = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

const MAX_MONTHS_AHEAD = 3;

const TODAY = new Date();

const state = {
  currentMonth: TODAY.getMonth(),
  currentYear: TODAY.getFullYear(),
  selectedDay: null,
  selectedTime: null,
  slots: [],
};

function buildCalendarGrid(year, month) {
  const firstDay = new Date(year, month, 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset);
  const weeks = [];

  for (let w = 0; w < 6; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      week.push({
        day: date.getDate(),
        month: date.getMonth(),
        year: date.getFullYear(),
        isCurrentMonth: date.getMonth() === month,
      });
    }
    if (w > 3 && !week.some((cell) => cell.isCurrentMonth)) break;
    weeks.push(week);
  }
  return weeks;
}

function compareDates(date1, date2) {
  const a = new Date(date1.getFullYear(), date1.getMonth(), date1.getDate());
  const b = new Date(date2.getFullYear(), date2.getMonth(), date2.getDate());
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function isDateSelectable(day, month, year, today) {
  return compareDates(new Date(year, month, day), today) >= 0;
}

function isSameDay(a, b) {
  return Boolean(a && b) && a.day === b.day && a.month === b.month && a.year === b.year;
}

function isSlotTaken(day, month, year, time) {
  const hour = parseInt(time, 10);
  const seed = day * 31 + (month + 1) * 17 + year + hour * 7;
  return seed % 4 === 0;
}

function getSlotsForDay(day, month, year, now) {
  const weekday = new Date(year, month, day).getDay();
  const times = weekday === 0 || weekday === 6 ? WEEKEND_SLOTS : WEEKDAY_SLOTS;
  const isToday = compareDates(new Date(year, month, day), now) === 0;

  return times.map((time) => {
    const hour = parseInt(time, 10);
    const isPast = isToday && hour <= now.getHours();
    return { time, busy: isPast || isSlotTaken(day, month, year, time) };
  });
}

function formatFullDate({ day, month, year }) {
  const weekday = DAYS_OF_WEEK[new Date(year, month, day).getDay()];
  return `${weekday}, ${day} ${MONTHS_GENITIVE[month]} ${year}`;
}

function findFirstAvailableDay(today) {
  for (let i = 0; i < 60; i++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const slots = getSlotsForDay(date.getDate(), date.getMonth(), date.getFullYear(), today);
    if (slots.some((slot) => !slot.busy)) {
      return { day: date.getDate(), month: date.getMonth(), year: date.getFullYear() };
    }
  }
  return { day: today.getDate(), month: today.getMonth(), year: today.getFullYear() };
}

function monthsFromToday(month, year, today) {
  return (year - today.getFullYear()) * 12 + (month - today.getMonth());
}

const els = {
  monthTitle: document.querySelector('#calendar-title'),
  days: document.querySelector('#calendar-days'),
  prevMonth: document.querySelector('#prev-month'),
  nextMonth: document.querySelector('#next-month'),
  slotsTitle: document.querySelector('#slots-title'),
  slots: document.querySelector('#time-slots'),
  summary: document.querySelector('#summary-value'),
  nextButton: document.querySelector('#next-button'),
  form: document.querySelector('#booking-form'),
};

function renderCalendar() {
  els.monthTitle.textContent = `${MONTHS_NOMINATIVE[state.currentMonth]} ${state.currentYear}`;

  const weeks = buildCalendarGrid(state.currentYear, state.currentMonth);
  let html = '';

  weeks.forEach((week) => {
    week.forEach((cell) => {
      const selectable = cell.isCurrentMonth && isDateSelectable(cell.day, cell.month, cell.year, TODAY);
      const classes = ['day'];
      if (!cell.isCurrentMonth) classes.push('day--outside');
      if (!selectable) classes.push('day--disabled');
      if (compareDates(new Date(cell.year, cell.month, cell.day), TODAY) === 0) classes.push('day--today');
      if (selectable && isSameDay(cell, state.selectedDay)) classes.push('day--selected');

      html += `<button class="${classes.join(' ')}" type="button"
        data-day="${cell.day}" data-month="${cell.month}" data-year="${cell.year}"
        ${selectable ? '' : 'disabled'}>${cell.day}</button>`;
    });
  });

  els.days.innerHTML = html;

  els.days.querySelectorAll('.day:not(.day--disabled)').forEach((button) => {
    button.addEventListener('click', onDayClick);
  });

  const offset = monthsFromToday(state.currentMonth, state.currentYear, TODAY);
  els.prevMonth.disabled = offset <= 0;
  els.nextMonth.disabled = offset >= MAX_MONTHS_AHEAD;
}

function renderTimeSlots() {
  if (!state.selectedDay) {
    els.slotsTitle.textContent = 'Доступное время';
    els.slots.innerHTML = '<p class="slots__empty">Сначала выберите день</p>';
    return;
  }

  const { day, month } = state.selectedDay;
  els.slotsTitle.textContent = `Время на ${day} ${MONTHS_GENITIVE[month]}`;

  if (!state.slots.some((slot) => !slot.busy)) {
    els.slots.innerHTML = '<p class="slots__empty">На этот день свободного времени нет</p>';
    return;
  }

  els.slots.innerHTML = state.slots.map((slot) => {
    const classes = ['slot'];
    if (slot.busy) classes.push('slot--busy');
    if (slot.time === state.selectedTime) classes.push('slot--selected');
    return `<button class="${classes.join(' ')}" type="button" data-time="${slot.time}" ${slot.busy ? 'disabled' : ''}>
        <span class="slot__time">${slot.time}</span>
        ${slot.busy ? '<span class="slot__note">Занято</span>' : ''}
      </button>`;
  }).join('');

  els.slots.querySelectorAll('.slot:not(.slot--busy)').forEach((button) => {
    button.addEventListener('click', onTimeSlotClick);
  });
}

function updateBottomBar() {
  if (!state.selectedDay) {
    els.summary.textContent = 'Выберите дату и время';
  } else if (!state.selectedTime) {
    els.summary.textContent = `${formatFullDate(state.selectedDay)} • выберите время`;
  } else {
    els.summary.textContent = `${formatFullDate(state.selectedDay)} • ${state.selectedTime}`;
  }
  els.nextButton.disabled = !(state.selectedDay && state.selectedTime);
}

function selectDay(day, month, year) {
  state.selectedDay = { day, month, year };
  state.selectedTime = null;
  state.slots = getSlotsForDay(day, month, year, TODAY);
}

function onDayClick(event) {
  const { day, month, year } = event.currentTarget.dataset;
  selectDay(Number(day), Number(month), Number(year));
  renderCalendar();
  renderTimeSlots();
  updateBottomBar();
}

function onTimeSlotClick(event) {
  state.selectedTime = event.currentTarget.dataset.time;
  renderTimeSlots();
  updateBottomBar();
}

function changeMonth(step) {
  const date = new Date(state.currentYear, state.currentMonth + step, 1);
  state.currentMonth = date.getMonth();
  state.currentYear = date.getFullYear();
  renderCalendar();
}

function setupMonthNavigation() {
  els.prevMonth.addEventListener('click', () => changeMonth(-1));
  els.nextMonth.addEventListener('click', () => changeMonth(1));
}

function setupNextButton() {
  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!state.selectedDay || !state.selectedTime) return;
    alert(`Вы выбрали: ${formatFullDate(state.selectedDay)}, ${state.selectedTime}`);
  });
}

function init() {
  const first = findFirstAvailableDay(TODAY);
  selectDay(first.day, first.month, first.year);
  state.currentMonth = first.month;
  state.currentYear = first.year;

  renderCalendar();
  renderTimeSlots();
  updateBottomBar();
  setupMonthNavigation();
  setupNextButton();
}

document.addEventListener('DOMContentLoaded', init);
