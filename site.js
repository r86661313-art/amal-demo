/* Amal — tabs, reveal, live hours, booking handoff to WhatsApp. No dependencies. */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const WA_NUMBER = "79380292322";
  const WA_BASE = `https://wa.me/${WA_NUMBER}`;

  /* ------------------------------------------------------------ header */
  const header = $("[data-header]");
  if (header) {
    const setHeader = () => header.classList.toggle("is-scrolled", window.scrollY > 14);
    window.addEventListener("scroll", setHeader, { passive: true });
    setHeader();
  }

  /* ------------------------------------------------------------- reveal */
  const revealItems = $$("[data-reveal]");
  if (revealItems.length) {
    if ("IntersectionObserver" in window && !reduced.matches) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
      );
      revealItems.forEach((item) => io.observe(item));
    } else {
      revealItems.forEach((item) => item.classList.add("is-visible"));
    }
  }

  /* --------------------------------------------------------------- tabs */
  const tablist = $('[role="tablist"]');
  if (tablist) {
    const tabs = $$('[role="tab"]', tablist);

    const showPanel = (tab, animate) => {
      const ids = (tab.getAttribute("aria-controls") || "").split(/\s+/).filter(Boolean);
      ids.forEach((id) => {
        const panel = document.getElementById(id);
        if (!panel) return;
        const wasHidden = panel.hidden;
        panel.hidden = false;
        if (wasHidden && animate && !reduced.matches) {
          panel.animate(
            [
              { opacity: 0, transform: "translateY(10px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 320, easing: "cubic-bezier(.22,.8,.24,1)" }
          );
        }
      });
    };

    const select = (tab, focus, animate = true) => {
      tabs.forEach((item) => {
        const on = item === tab;
        item.setAttribute("aria-selected", String(on));
        item.tabIndex = on ? 0 : -1;
        const ids = (item.getAttribute("aria-controls") || "").split(/\s+/).filter(Boolean);
        ids.forEach((id) => {
          const panel = document.getElementById(id);
          if (panel && !on) panel.hidden = true;
        });
      });
      showPanel(tab, animate);
      if (focus) tab.focus();

      const list = tablist.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      const behavior = reduced.matches ? "auto" : "smooth";
      if (rect.left < list.left + 8) {
        tablist.scrollBy({ left: rect.left - list.left - 8, behavior });
      } else if (rect.right > list.right - 8) {
        tablist.scrollBy({ left: rect.right - list.right + 8, behavior });
      }
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => select(tab, false));
      tab.addEventListener("keydown", (event) => {
        const index = tabs.indexOf(tab);
        let next = null;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabs.length;
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        select(tabs[next], true);
      });
    });
  }

  /* ------------------------------------------------------- opening hours */
  const openStatus = $("[data-open-status]");
  if (openStatus) {
    try {
      const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: "Europe/Moscow",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        })
          .formatToParts(new Date())
          .map((part) => [part.type, part.value])
      );
      const minutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
      const opens = 8 * 60;
      const closes = 23 * 60;
      const isOpen = minutes >= opens && minutes < closes;
      openStatus.textContent = isOpen
        ? "Сейчас открыто · до 23:00"
        : minutes < opens
          ? "Сейчас закрыто · откроемся в 08:00"
          : "Сейчас закрыто · откроемся завтра в 08:00";
      openStatus.closest(".visit__status")?.classList.toggle("is-closed", !isOpen);
    } catch {
      /* the static line stays */
    }
  }

  /* -------------------------------------------------------------- form */
  const form = $("#booking-form");
  if (form) {
    const name = $("#bf-name");
    const phone = $("#bf-phone");
    const date = $("#bf-date");
    const time = $("#bf-time");
    const guests = $("#bf-guests");
    const comment = $("#bf-comment");
    const status = $("[data-form-status]") || $(".form__status", form);
    const fallback = $("[data-fallback]", form);

    const pad = (value) => String(value).padStart(2, "0");
    const localToday = () => {
      const now = new Date();
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    };
    if (date) date.min = localToday();

    const setError = (field, message) => {
      const box = field.closest(".field");
      const error = document.getElementById(`${field.id}-error`);
      if (message) {
        if (box) box.dataset.invalid = "";
        field.setAttribute("aria-invalid", "true");
        if (error) {
          error.textContent = message;
          error.hidden = false;
        }
        return false;
      }
      if (box) delete box.dataset.invalid;
      field.removeAttribute("aria-invalid");
      if (error) {
        error.textContent = "";
        error.hidden = true;
      }
      return true;
    };

    const validate = (field) => {
      if (field === name) {
        if (name.value.trim().length < 2) return setError(name, "Напишите имя — хотя бы две буквы.");
        return setError(name, "");
      }
      if (field === phone) {
        const digits = phone.value.replace(/\D/g, "");
        if (digits.length < 10 || digits.length > 15) {
          return setError(phone, "Укажите телефон: от 10 до 15 цифр.");
        }
        return setError(phone, "");
      }
      if (field === date) {
        if (!date.value) return setError(date, "Выберите дату.");
        if (date.value < date.min) return setError(date, "Эта дата уже прошла — выберите другую.");
        return setError(date, "");
      }
      if (field === time) {
        if (!time.value) return setError(time, "Выберите время.");
        return setError(time, "");
      }
      if (field === guests) {
        if (!guests.value) return setError(guests, "Укажите число гостей.");
        return setError(guests, "");
      }
      return true;
    };

    [name, phone, date, time, guests].forEach((field) => {
      if (!field) return;
      const eventName = field.matches("select, input[type='date']") ? "change" : "input";
      field.addEventListener(eventName, () => {
        if (field.getAttribute("aria-invalid") === "true") validate(field);
      });
    });

    const prettyDate = (value) => {
      const parsed = new Date(`${value}T12:00:00`);
      if (Number.isNaN(parsed.getTime())) return value;
      return parsed
        .toLocaleDateString("ru-RU", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
        .replace(/\s*г\.$/, "");
    };

    const prettyPhone = (value) => {
      let digits = value.replace(/\D/g, "");
      if (digits.length === 11 && digits.startsWith("8")) digits = `7${digits.slice(1)}`;
      if (digits.length === 10) digits = `7${digits}`;
      return digits ? `+${digits}` : value.trim();
    };

    const guestLabel = (value) => (value === "8+" ? "больше 8" : value);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const order = [name, phone, date, time, guests];
      const invalid = order.filter((field) => field && !validate(field));

      if (invalid.length) {
        status.className = "form__status is-error";
        status.textContent =
          invalid.length === 1 ? "Проверьте выделенное поле." : "Проверьте выделенные поля.";
        if (fallback) fallback.hidden = true;
        invalid[0].focus();
        return;
      }

      const lines = [
        "Здравствуйте! Хочу забронировать столик в Amal.",
        "",
        `Имя: ${name.value.trim()}`,
        `Телефон: ${prettyPhone(phone.value)}`,
        `Дата: ${prettyDate(date.value)}`,
        `Время: ${time.value}`,
        `Гостей: ${guestLabel(guests.value)}`,
      ];
      const wish = comment?.value.trim();
      if (wish) lines.push(`Пожелание: ${wish}`);

      const url = `${WA_BASE}?text=${encodeURIComponent(lines.join("\n"))}`;

      if (fallback) {
        fallback.href = url;
        fallback.hidden = false;
      }

      status.className = "form__status";
      status.textContent = "Открываем WhatsApp…";

      const opened = window.open(url, "_blank");
      if (opened) {
        opened.opener = null;
        status.textContent =
          "WhatsApp открыт в новой вкладке. Отправьте сообщение — ресторан подтвердит бронь.";
      } else {
        status.className = "form__status is-error";
        status.textContent =
          "Браузер не открыл WhatsApp. Нажмите «Открыть WhatsApp ещё раз» или позвоните.";
      }
    });
  }

  /* ----------------------------------------------------------- quick bar */
  const quickbar = $("[data-quickbar]");
  if (quickbar) {
    const booking = $("#booking");
    let pastHero = false;
    let atBooking = false;

    const sync = () => {
      const visible = pastHero && !atBooking;
      quickbar.dataset.visible = String(visible);
      if (visible) quickbar.removeAttribute("inert");
      else quickbar.setAttribute("inert", "");
    };

    const onScroll = () => {
      pastHero = window.scrollY > Math.min(window.innerHeight * 0.55, 520);
      sync();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (booking && "IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          atBooking = entries.some((entry) => entry.isIntersecting);
          sync();
        },
        { threshold: 0.12 }
      ).observe(booking);
    }
  }

  document.documentElement.dataset.ready = "1";
})();
