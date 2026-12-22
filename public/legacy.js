
    (function () {
      'use strict';

      document.body.classList.add('js-ready');

      try {
        function smoothScrollToElement(elementId) {
          var target = document.getElementById(elementId);
          if (!target) return;
          var nav = document.querySelector('.fixed-nav');
          var navH = nav ? nav.offsetHeight : 80;
          var top = target.getBoundingClientRect().top + window.pageYOffset - navH - 20;
          window.scrollTo({ top: top, behavior: 'smooth' });
        }

        document.addEventListener('click', function (e) {
          var link = e.target.closest('a[data-target], a[href^="#"]');
          if (!link || link.hasAttribute('data-demo-action')) return;
          var id = link.getAttribute('data-target') ||
                   (link.getAttribute('href') || '').replace('#', '');
          if (!id) return;
          if (document.getElementById(id)) {
            e.preventDefault();
            smoothScrollToElement(id);
          }
        });

        document.querySelectorAll('.faq-item').forEach(function (item) {
          var q = item.querySelector('.faq-question');
          if (!q) return;
          var toggle = function () {
            var isOpen = item.classList.toggle('active');
            q.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          };
          q.addEventListener('click', toggle);
          q.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          });
        });

        var revealEls = document.querySelectorAll('.reveal');
        if ('IntersectionObserver' in window) {
          var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
              }
            });
          }, { threshold: 0.12 });

          revealEls.forEach(function (el) { observer.observe(el); });

          setTimeout(function () {
            revealEls.forEach(function (el) { el.classList.add('visible'); });
          }, 1500);
        } else {
          revealEls.forEach(function (el) { el.classList.add('visible'); });
        }
      } catch (err) {
        console.error('Init error:', err);
        document.querySelectorAll('.reveal').forEach(function (el) {
          el.classList.add('visible');
        });
      }
    })();
  


    /* Все действия демоформы обрабатываются локально, без запросов к серверу. */
    (function () {
      'use strict';
      var dialog = document.getElementById('demo-notice');
      var message = document.getElementById('demo-notice-text');
      var closeButton = document.getElementById('demo-notice-close');
      var form = document.getElementById('demo-contact-form');
      var sendButton = document.getElementById('demo-send');
      var previousFocus = null;
      function showDemo(trigger, text) {
        previousFocus = trigger;
        message.textContent = text;
        if (!dialog.open) dialog.showModal();
        closeButton.focus();
      }
      document.querySelectorAll('[data-demo-action]').forEach(function (link) {
        link.addEventListener('click', function (event) {
          event.preventDefault();
          var text = link.getAttribute('data-demo-action') === 'privacy'
            ? 'Это демонстрационный сайт для портфолио. Форма не отправляет и не сохраняет введённые данные. Политика действующего сервиса здесь не размещена.'
            : 'В демо версии переход по ссылке отключен';
          showDemo(link, text);
        });
      });
      function showFormNotice(event) {
        event.preventDefault();
        showDemo(sendButton, 'В демо версии отправка заявки отключена. Данные не сохраняются и не отправляются.');
      }
      sendButton.addEventListener('click', showFormNotice);
      form.addEventListener('submit', showFormNotice);
      closeButton.addEventListener('click', function () { dialog.close(); });
      dialog.addEventListener('click', function (event) {
        var box = dialog.getBoundingClientRect();
        if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
      });
      dialog.addEventListener('close', function () {
        if (previousFocus) previousFocus.focus({ preventScroll: true });
      });
      window.addEventListener('pageshow', function () { form.reset(); });
    })();
  