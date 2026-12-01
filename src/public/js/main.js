document.addEventListener('DOMContentLoaded', function () {
  const alerts = document.querySelectorAll('.alert');
  alerts.forEach(function (a) {
    setTimeout(function () { a.style.display = 'none'; }, 5000);
  });

  document.querySelectorAll('[data-close-toggle]').forEach(function (button) {
    button.addEventListener('click', function () {
      const panel = document.getElementById(button.dataset.closeToggle);
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        const select = panel.querySelector('select');
        if (select) select.focus();
      }
    });
  });

  document.querySelectorAll('[data-close-cancel]').forEach(function (button) {
    button.addEventListener('click', function () {
      const panel = document.getElementById(button.dataset.closeCancel);
      if (panel) panel.hidden = true;
    });
  });

  document.querySelectorAll('form.filter-form').forEach(function (form) {
    form.querySelectorAll('input, select').forEach(function (control) {
      control.addEventListener('change', function () {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.submit();
      });
    });
  });
});
