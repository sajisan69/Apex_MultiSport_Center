export const OPEN_HOUR = 0;
export const CLOSE_HOUR = 24;
export const MAX_HOURS = 4;

export const hourLabel = (hour) => {
  const h = hour % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${suffix}`;
};

export const todayString = () => new Date().toLocaleDateString('en-CA');
