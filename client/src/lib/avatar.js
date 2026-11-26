// Gives each person one of three avatar colors, based on their id. It is not tied to gender or role.
export const avatarClass = (id = '') => {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 'v' + (h % 3);
};
