// C4Hire. Every page works without this file.
// It adds the names shown under a room photo and the sorting in phone directories.

document.querySelectorAll('.scene').forEach((scene) => {
  const caption = scene.parentElement.querySelector('.caption');
  if (!caption) return;
  const hint = caption.textContent;
  const spots = scene.querySelectorAll('.spot');
  let chosen = null;

  const show = (spot) => {
    caption.textContent = spot ? spot.getAttribute('aria-label') : hint;
    caption.classList.toggle('hint', !spot);
  };

  spots.forEach((spot) => {
    spot.addEventListener('mouseenter', () => show(spot));
    spot.addEventListener('mouseleave', () => show(chosen));
    spot.addEventListener('focus', () => show(spot));
    spot.addEventListener('blur', () => show(chosen));
    if (spot.tagName === 'BUTTON') {
      spot.addEventListener('click', () => {
        chosen = chosen === spot ? null : spot;
        spots.forEach((s) => {
          if (s.tagName === 'BUTTON') s.setAttribute('aria-pressed', String(s === chosen));
        });
        show(chosen);
      });
    }
  });
});

document.querySelectorAll('table.phone').forEach((table) => {
  const body = table.tBodies[0];
  const heads = [...table.tHead.rows[0].cells];
  const compare = new Intl.Collator('en', { numeric: true }).compare;

  heads.forEach((th, column) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = th.textContent;
    th.textContent = '';
    th.append(button);
    button.addEventListener('click', () => {
      const down = th.getAttribute('aria-sort') === 'ascending';
      const key = (row) => row.cells[column].dataset.sort || row.cells[column].textContent.trim();
      const rows = [...body.rows].sort((a, b) => compare(key(a), key(b)) * (down ? -1 : 1));
      heads.forEach((h) => h.removeAttribute('aria-sort'));
      th.setAttribute('aria-sort', down ? 'descending' : 'ascending');
      body.append(...rows);
    });
  });
});
