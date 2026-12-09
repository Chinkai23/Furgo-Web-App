export function vaccinationDaysInMonth(month, year) {
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(m) || m < 1 || m > 12) return 31;
  if (m === 2) return !year || y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

export function vaccinationDateValue(day, month, year) {
  if (!day && !month && !year) return '';
  if (!day || !month || !year) return null;
  const d = Number(day), m = Number(month), y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y) || y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1 || d > vaccinationDaysInMonth(m, y)) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function vaccinationDateParts(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  return match && vaccinationDateValue(match[3], match[2], match[1]) === value
    ? { day: Number(match[3]), month: Number(match[2]), year: Number(match[1]) }
    : { day: '', month: '', year: '' };
}

export function vaccinationYearChoices(yearsBefore, yearsAfter, selectedYear = '', currentYear = new Date().getFullYear()) {
  const years = Array.from({ length: yearsBefore + yearsAfter + 1 }, (_, index) => currentYear + yearsAfter - index);
  const savedYear = Number(selectedYear);
  if (Number.isInteger(savedYear) && savedYear >= 1900 && savedYear <= 9999 && !years.includes(savedYear)) {
    years.push(savedYear);
    years.sort((a, b) => b - a);
  }
  return years;
}
