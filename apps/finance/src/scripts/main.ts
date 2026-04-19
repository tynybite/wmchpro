// ====== Navbar scroll effect ======
const nav = document.getElementById("main-nav");
if (nav) {
  window.addEventListener(
    "scroll",
    () => {
      nav.classList.toggle("scrolled", window.scrollY > 40);
    },
    { passive: true },
  );
}

// ====== Mobile menu toggle ======
const toggle = document.getElementById("mobile-toggle");
const menu = document.getElementById("mobile-menu");
if (toggle && menu) {
  toggle.addEventListener("click", () => {
    menu.classList.toggle("hidden");
  });
  menu.querySelectorAll(".mobile-nav-link").forEach((link) => {
    link.addEventListener("click", () => menu.classList.add("hidden"));
  });
}

// ====== Scroll Reveal (IntersectionObserver) ======
const revealElements = document.querySelectorAll(
  ".reveal, .reveal-scale",
);
if (revealElements.length > 0) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -50px 0px" },
  );

  revealElements.forEach((el) => observer.observe(el));
}

// ====== Apply Form → WhatsApp Redirect ======
const applyForm = document.getElementById(
  "apply-form",
) as HTMLFormElement;
if (applyForm) {
  applyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = (
      document.getElementById("apply-name") as HTMLInputElement
    ).value.trim();
    const phone = (
      document.getElementById("apply-phone") as HTMLInputElement
    ).value.trim();
    const course = (
      document.getElementById("apply-course") as HTMLSelectElement
    ).value;
    const funding = (
      document.getElementById("apply-funding") as HTMLSelectElement
    ).value;
    const info = (
      document.getElementById("apply-info") as HTMLTextAreaElement
    ).value.trim();

    if (!name || !phone || !course || !funding) return;

    let msg = `Hi, I want to apply for education funding through Wadeh Finance.%0A%0AName: ${encodeURIComponent(name)}%0APhone: ${encodeURIComponent(phone)}%0ACourse: ${encodeURIComponent(course)}%0AFunding: ${encodeURIComponent(funding)}`;
    if (info) {
      msg += `%0AAdditional Info: ${encodeURIComponent(info)}`;
    }
    window.open(`https://wa.me/919564400943?text=${msg}`, "_blank");
  });
}

// ====== Smooth scroll for anchor links ======
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", function (this: HTMLAnchorElement, e) {
    const href = this.getAttribute("href");
    if (!href || href === "#") return;
    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
});
