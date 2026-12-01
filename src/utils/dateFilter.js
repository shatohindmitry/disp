function toMs(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return value;
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)) {
    return new Date(text.replace(' ', 'T')).getTime();
  }
  const numeric = Number(text);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = new Date(text).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

function formatMinutes(minutes) {
  if (minutes == null || !Number.isFinite(minutes)) return '—';
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded} мин`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;
}

function boundary(value, endOfDay) {
  const text = String(value).trim();

  // Дата без времени (отчёты): границы дня.
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return `${text}${endOfDay ? ' 23:59:59.999' : ' 00:00:00'}`;
  }

  // datetime-local без секунд: начало минуты / конец минуты.
  const minute = text.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/);
  if (minute) {
    return `${minute[1]} ${minute[2]}${endOfDay ? ':59.999' : ':00'}`;
  }

  // datetime-local с секундами (step="1"): граница по введённому времени.
  const second = text.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})$/);
  if (second) {
    return `${second[1]} ${second[2]}${endOfDay ? '.999' : ''}`;
  }

  return text.replace('T', ' ');
}

// requests.date хранится как epoch в миллисекундах, а changed_at — текстом.
function applyDateFilter(query, column, dateFrom, dateTo, numeric = false) {
  const convert = value => numeric
    ? new Date(boundary(value, false).replace(' ', 'T')).getTime()
    : boundary(value, false);
  const convertEnd = value => numeric
    ? new Date(boundary(value, true).replace(' ', 'T')).getTime()
    : boundary(value, true);

  if (dateFrom) query = query.where(column, '>=', convert(dateFrom));
  if (dateTo) query = query.where(column, '<=', convertEnd(dateTo));
  return query;
}

module.exports = { applyDateFilter, toMs, formatMinutes };
