/**
 * Returns local date string in YYYY-MM-DD format.
 */
function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Determines whether a check-in time is 'present' or 'late'
 * based on WORK_START_TIME (HH:MM) and LATE_GRACE_MINUTES.
 */
function computeAttendanceStatus(checkInDate = new Date()) {
  const workStart = process.env.WORK_START_TIME || '09:00';
  const graceMinutes = Number(process.env.LATE_GRACE_MINUTES || 15);

  const [hoursStr, minutesStr] = workStart.split(':');
  const startHours = Number(hoursStr);
  const startMinutes = Number(minutesStr);

  if (Number.isNaN(startHours) || Number.isNaN(startMinutes)) {
    return 'present';
  }

  const threshold = new Date(checkInDate);
  threshold.setHours(startHours, startMinutes + graceMinutes, 0, 0);

  return checkInDate > threshold ? 'late' : 'present';
}

module.exports = {
  getLocalDateString,
  computeAttendanceStatus,
};
