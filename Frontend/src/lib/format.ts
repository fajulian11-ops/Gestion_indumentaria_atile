const p = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;

export const todayISO = () => iso(new Date());
export const nowHHMM = () => {
  const d = new Date();
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const shiftDay = (day: string, delta: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return iso(new Date(y, m - 1, d + delta));
};
export const dayOf = (dateTime: string) => dateTime.slice(0, 10);
export const timeOf = (dateTime: string) => dateTime.slice(11, 16);
export const showDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
export const showShort = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
export const monthLabel = (ym: string) => {
  const names = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  return `${names[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
};
export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const showDate = (d: Date) => `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
export const showDateTime = (d: Date) => `${showDate(d)} ${p(d.getHours())}:${p(d.getMinutes())}`;
export const ymOf = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
