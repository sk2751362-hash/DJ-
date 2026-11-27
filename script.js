document.documentElement.classList.add("js");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#site-nav");

const closeNavigation = () => {
  if (!menuButton || !navigation) {
    return;
  }

  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open menu");
  navigation.classList.remove("is-open");
};

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Open menu" : "Close menu");
    navigation.classList.toggle("is-open", !isOpen);
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNavigation);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeNavigation();
    }
  });
}

const revealTargets = document.querySelectorAll(
  "[data-reveal], .section-heading, .highlight-card, .department-card, .update-panel, .announcement, .gallery-item, .value-card, .life-card"
);
revealTargets.forEach((element) => element.setAttribute("data-reveal", ""));

if (reducedMotion || !("IntersectionObserver" in window)) {
  revealTargets.forEach((element) => element.classList.add("is-visible"));
} else {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
  );

  revealTargets.forEach((element) => revealObserver.observe(element));
}

const counters = document.querySelectorAll("[data-counter]");
const animateCounter = (counter) => {
  if (counter.dataset.counted === "true") {
    return;
  }

  counter.dataset.counted = "true";
  const target = Number(counter.dataset.counter);
  if (!Number.isFinite(target)) {
    return;
  }

  if (reducedMotion) {
    counter.textContent = String(target);
    return;
  }

  const duration = 1100;
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    counter.textContent = String(Math.round(target * (1 - Math.pow(1 - progress, 3))));
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };

  requestAnimationFrame(step);
};

if (reducedMotion || !("IntersectionObserver" in window)) {
  counters.forEach(animateCounter);
} else {
  const counterObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.6 }
  );

  counters.forEach((counter) => counterObserver.observe(counter));
}

const historyButtons = document.querySelectorAll("#history-timeline .timeline-point");
const historyTitle = document.querySelector("#history-title");
const historyDate = document.querySelector("#history-date");
const historyDescription = document.querySelector("#history-description");
const historyImage = document.querySelector("#history-image");

historyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    historyButtons.forEach((timelineButton) => {
      timelineButton.setAttribute("aria-pressed", String(timelineButton === button));
    });

    historyTitle.textContent = button.dataset.historyTitle;
    historyDate.textContent = button.dataset.historyDate;
    historyDescription.textContent = button.dataset.historyCopy;
    historyImage.classList.add("is-switching");
    historyImage.src = button.dataset.historyImage;
    historyImage.alt = `D.J. Sindh Government Science College building, ${button.dataset.historyDate}`;
    requestAnimationFrame(() => historyImage.classList.remove("is-switching"));
  });
});

const galleryDialog = document.querySelector("#gallery-lightbox");
if (galleryDialog) {
  const lightboxImage = galleryDialog.querySelector(".lightbox-image");
  const lightboxCaption = galleryDialog.querySelector(".lightbox-caption");
  const closeButton = galleryDialog.querySelector(".lightbox-close");

  document.querySelectorAll(".gallery-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const image = trigger.querySelector("img");
      lightboxImage.src = image.currentSrc || image.src;
      lightboxImage.alt = image.alt;
      lightboxCaption.textContent = trigger.closest(".gallery-item").querySelector("figcaption").textContent;
      galleryDialog.showModal();
    });
  });

  closeButton.addEventListener("click", () => galleryDialog.close());
  galleryDialog.addEventListener("click", (event) => {
    if (event.target === galleryDialog) {
      galleryDialog.close();
    }
  });
}

const scrollTopButton = document.createElement("button");
scrollTopButton.className = "scroll-top";
scrollTopButton.type = "button";
scrollTopButton.setAttribute("aria-label", "Scroll to top");
scrollTopButton.textContent = "↑";
document.body.appendChild(scrollTopButton);

const updateScrollButton = () => {
  scrollTopButton.classList.toggle("is-visible", window.scrollY > 420);
};

scrollTopButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
});

window.addEventListener("scroll", updateScrollButton, { passive: true });
updateScrollButton();

const heroImage = document.querySelector(".hero-photo");
if (heroImage && !reducedMotion) {
  let parallaxFrame = 0;
  const updateParallax = () => {
    heroImage.style.setProperty("--parallax-offset", `${Math.min(window.scrollY * 0.045, 28)}px`);
    parallaxFrame = 0;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!parallaxFrame) {
        parallaxFrame = requestAnimationFrame(updateParallax);
      }
    },
    { passive: true }
  );
}

const contactForm = document.querySelector("#contact-form");

if (contactForm) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = document.querySelector("#form-status");
    if (status) {
      status.textContent =
        "This form is a front-end demonstration and does not send messages. Please use verified college contact details.";
    }
  });
}
