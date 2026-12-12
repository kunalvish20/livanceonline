(function () {
  'use strict';

  var app = document.getElementById('app');
  if (!app) return;

  var today = new Date();
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var iso = function (date) { return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()); };
  var parse = function (value) {
    var parts = String(value || '').split('-').map(Number);
    return parts.length === 3 && parts.every(Number.isFinite) ? new Date(parts[0], parts[1] - 1, parts[2]) : null;
  };
  var shortDate = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  var longDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var monthName = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
  var activeClose = null;
  var activeWrapper = null;

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && activeClose) { event.preventDefault(); activeClose(true); }
  });
  document.addEventListener('pointerdown', function (event) {
    if (activeClose && activeWrapper && !activeWrapper.contains(event.target)) activeClose(false);
  });
  document.addEventListener('focusin', function (event) {
    if (activeClose && activeWrapper && !activeWrapper.contains(event.target)) activeClose(false);
  });

  function enhance(input) {
    if (input.dataset.adminCalendar) return;
    input.dataset.adminCalendar = 'true';
    var min = input.min || '';
    var max = input.max || '';
    var allowClear = !input.required && !!input.closest('.filters') && /^(from|to)$/.test(input.name);
    var label = input.closest('.field')?.querySelector('label')?.textContent.trim() || 'Date';
    var wrapper = document.createElement('span');
    wrapper.className = 'admin-date-control';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);
    input.type = 'hidden';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'admin-date-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', 'Choose ' + label.toLowerCase());
    trigger.innerHTML = '<span class="admin-date-value"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/><path d="M7 14h2m3 0h2m3 0h1M7 18h2m3 0h2"/></svg>';

    var popover = document.createElement('div');
    popover.className = 'admin-date-popover';
    popover.hidden = true;
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', 'Choose ' + label.toLowerCase());
    popover.innerHTML = '<div class="admin-date-heading"><button type="button" class="admin-date-nav" data-month="prev" aria-label="Previous month">‹</button><strong aria-live="polite"></strong><button type="button" class="admin-date-nav" data-month="next" aria-label="Next month">›</button></div><div class="admin-date-weekdays" aria-hidden="true"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div><div class="admin-date-days"></div><div class="admin-date-footer"><button type="button" data-action="clear">Clear</button><button type="button" data-action="today">Today</button></div>';
    wrapper.append(trigger, popover);
    var shownMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    function updateTrigger() {
      var value = parse(input.value);
      trigger.querySelector('.admin-date-value').textContent = value ? shortDate.format(value) : 'Choose a date';
      trigger.classList.toggle('is-empty', !value);
    }

    function render() {
      var year = shownMonth.getFullYear();
      var month = shownMonth.getMonth();
      var first = new Date(year, month, 1);
      var last = new Date(year, month + 1, 0);
      popover.querySelector('.admin-date-heading strong').textContent = monthName.format(first);
      popover.querySelector('[data-month="prev"]').disabled = !!min && iso(first) <= min.slice(0, 7) + '-01';
      popover.querySelector('[data-month="next"]').disabled = !!max && iso(first) >= max.slice(0, 7) + '-01';
      var grid = popover.querySelector('.admin-date-days');
      grid.replaceChildren();
      for (var blank = 0; blank < first.getDay(); blank++) {
        var spacer = document.createElement('span');
        spacer.setAttribute('aria-hidden', 'true');
        grid.appendChild(spacer);
      }
      for (var day = 1; day <= last.getDate(); day++) {
        var value = iso(new Date(year, month, day));
        var button = document.createElement('button');
        button.type = 'button';
        button.value = value;
        button.textContent = day;
        button.setAttribute('aria-label', longDate.format(parse(value)));
        if (value === iso(new Date())) button.classList.add('is-today');
        if (value === input.value) { button.classList.add('is-selected'); button.setAttribute('aria-pressed', 'true'); }
        button.disabled = (!!min && value < min) || (!!max && value > max);
        grid.appendChild(button);
      }
      popover.querySelector('[data-action="clear"]').disabled = !allowClear;
      var now = iso(new Date());
      popover.querySelector('[data-action="today"]').disabled = (!!min && now < min) || (!!max && now > max);
    }

    function close(returnFocus) {
      popover.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (activeClose === close) { activeClose = null; activeWrapper = null; }
      if (returnFocus && trigger.isConnected) trigger.focus();
    }

    function open() {
      if (activeClose && activeClose !== close) activeClose(false);
      var selected = parse(input.value) || new Date();
      shownMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
      render();
      popover.hidden = false;
      popover.classList.remove('open-above', 'is-viewport');
      popover.style.top = '';
      popover.style.left = '';
      if (window.innerWidth > 600) {
        var bounds = popover.getBoundingClientRect();
        var anchor = wrapper.getBoundingClientRect();
        if (bounds.bottom > window.innerHeight - 12) {
          if (anchor.top > bounds.height + 12) popover.classList.add('open-above');
          else {
            popover.classList.add('is-viewport');
            popover.style.left = Math.max(12, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - 12)) + 'px';
            popover.style.top = Math.max(12, (window.innerHeight - Math.min(bounds.height, window.innerHeight - 24)) / 2) + 'px';
          }
        }
      }
      trigger.setAttribute('aria-expanded', 'true');
      activeClose = close;
      activeWrapper = wrapper;
      (popover.querySelector('.is-selected:not(:disabled)') || popover.querySelector('.is-today:not(:disabled)') || popover.querySelector('.admin-date-days button:not(:disabled)'))?.focus();
    }

    function choose(value) {
      if (value && ((min && value < min) || (max && value > max))) return;
      close(true);
      input.value = value;
      updateTrigger();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    trigger.addEventListener('click', function () { popover.hidden ? open() : close(true); });
    popover.addEventListener('click', function (event) {
      var day = event.target.closest('.admin-date-days button');
      if (day && !day.disabled) { choose(day.value); return; }
      var nav = event.target.closest('[data-month]');
      if (nav && !nav.disabled) {
        shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + (nav.dataset.month === 'next' ? 1 : -1), 1);
        render();
        popover.querySelector('[data-month="' + nav.dataset.month + '"]').focus();
        return;
      }
      var action = event.target.closest('[data-action]');
      if (action && !action.disabled) choose(action.dataset.action === 'today' ? iso(new Date()) : '');
    });
    input.addEventListener('change', updateTrigger);
    updateTrigger();
  }

  function enhanceAll() { app.querySelectorAll('input[type="date"]:not([data-admin-calendar])').forEach(enhance); }
  enhanceAll();
  new MutationObserver(enhanceAll).observe(app, { childList: true, subtree: true });
})();
