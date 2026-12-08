export const states = {
  missing: ['Не отправлено', 'gray'],
  submitted: ['На проверке', 'blue'],
  returned: ['На доработке', 'orange'],
  accepted: ['Принято', 'green'],
  overdue: ['Срок прошёл', 'red'],
  draft: ['Черновик', 'gray'],
  published: ['Опубликовано', 'green'],
  archived: ['В архиве', 'gray'],
};
export const roles = {
  student: 'Студент',
  teacher: 'Преподаватель',
  admin: 'Администратор',
};
export const date = (v, time = false) =>
  new Date(v).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
export const taskState = (t) => t.my_submission?.status || (t.is_overdue ? 'overdue' : 'missing');
export const initials = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('');
