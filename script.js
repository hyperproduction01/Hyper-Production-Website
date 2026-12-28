const root = document.documentElement;
const toggle = document.getElementById("themeToggle");
const menuToggle = document.getElementById("menuToggle");
const nav = document.querySelector(".nav");
const langToggle = document.getElementById("langToggle");

const translations = {
  en: {
    navHome: "HOME",
    navWork: "WORK",
    navPartner: "PARTNER",
    navContact: "CONTACT",
    navTheme: "AUTO",
    themeDark: "DARK",
    themeLight: "LIGHT",
    footerCopy: "© 2026 HYPER PRODUCTION. ALL RIGHTS RESERVED.",
    footerOperatedBy: "OPERATED BY AREA FEST COLLECTIVE",
    footerAddress: "Bangkok Area, Arun Pranakorn Bldg., 21st Fl. (HYPER PRODUCTION), Rama 4 Rd., Khlong Toei, Bangkok 10110",
    footerBrandTitle: "Page",
    footerServiceTitle: "SERVICES",
    footerHelpTitle: "SUPPORT",
    srvSYSTEM: "SERVICES",
    footerTerms: "Terms of Service",
    footerPrivacy: "Privacy Policy",
    authLogin: "LOGIN",
    authLogout: "LOGOUT",
  },
  th: {
    navHome: "หน้าหลัก",
    navWork: "ผลงาน",
    navPartner: "พันธมิตร",
    navContact: "ติดต่อ",
    navTheme: "อัตโนมัติ",
    themeDark: "DARK",
    themeLight: "LIGHT",
    footerCopy: "© 2026 HYPER PRODUCTION. สงวนลิขสิทธิ์ทั้งหมด",
    footerOperatedBy: "ดำเนินงานโดย AREA FEST COLLECTIVE",
    footerAddress: "โครงการ แบงค็อกแอเรีย อาคาร อรุณพระนคร ชั้น 21 (HYPER PRODUCTION) ถ. พระรามที่ 4 แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110",
    footerBrandTitle: "หน้าต่าง",
    footerServiceTitle: "บริการ",
    footerHelpTitle: "ช่วยเหลือ",
    srvSYSTEM: "บริการ",
    footerTerms: "ข้อตกลงการใช้งาน",
    footerPrivacy: "นโยบายความเป็นส่วนตัว",
    authLogin: "เข้าสู่ระบบ",
    authLogout: "ออก",
  }
};

function store(action, key, value) {
  try {
    return action === "get" ? localStorage.getItem(key) : localStorage.setItem(key, value);
  } catch {
    return null;
  }
}

function getCurrentLang() {
  return root.lang === "th" ? "th" : "en";
}

function applyTheme(theme) {
  const validTheme = theme === "light" ? "light" : "dark";
  root.dataset.theme = validTheme;
  store("set", "hyper-theme", validTheme);

  if (!toggle) return;
  const label = toggle.querySelector(".theme-label");
  const dict = translations[getCurrentLang()] || translations.en;
  if (label) {
    label.textContent = validTheme === "dark" ? dict.themeDark : dict.themeLight;
  }
}

function applyLang(lang) {
  const validLang = lang === "th" ? "th" : "en";
  const dict = translations[validLang] || translations.en;
  root.lang = validLang;
  store("set", "hyper-lang", validLang);

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });

  if (langToggle) {
    const label = langToggle.querySelector(".lang-label");
    if (label) label.textContent = validLang.toUpperCase(); // แสดง EN หรือ TH
  }

  // อัปเดตป้ายของปุ่มธีมให้ตรงกับภาษาปัจจุบันด้วย
  applyTheme(root.dataset.theme || store("get", "hyper-theme") || "dark");
  if (typeof renderAuthSlot === "function") renderAuthSlot();
}

// โหลดค่าที่บันทึกไว้
const savedTheme = store("get", "hyper-theme");
root.dataset.theme =
  savedTheme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const savedLang = store("get", "hyper-lang");
applyLang(savedLang === "th" ? "th" : "en");

// ปุ่มสลับภาษา
langToggle?.addEventListener("click", () => {
  applyLang(getCurrentLang() === "en" ? "th" : "en");
});

// ปุ่มสลับธีม
toggle?.addEventListener("click", () => {
  applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
});

// เมนูมือถือ
if (menuToggle && nav) {
  menuToggle.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach(a =>
    a.addEventListener("click", () => nav.classList.remove("open"))
  );
}

// Reveal animation
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

// Cursor glow
const glow = document.querySelector(".cursor-glow");
if (glow) {
  window.addEventListener("pointermove", e => {
    glow.style.left = e.clientX + "px";
    glow.style.top = e.clientY + "px";
  });
}

// Discord OAuth2 (HttpOnly Cookie Session via Express Backend)
let currentUser = null;

function renderAuthSlot() {
  const slot = document.getElementById("authSlot");
  const heroBtn = document.getElementById("heroDiscordBtn");
  if (heroBtn) {
    heroBtn.style.display = currentUser ? "none" : "inline-flex";
  }
  if (!slot) return;

  const dict = translations[getCurrentLang()] || translations.en;
  slot.textContent = "";

  if (currentUser) {
    const wrap = document.createElement("div");
    wrap.className = "auth-user";

    if (currentUser.avatarUrl) {
      const img = document.createElement("img");
      img.className = "auth-avatar";
      img.src = currentUser.avatarUrl;
      img.alt = currentUser.name || currentUser.username || "Discord avatar";
      wrap.appendChild(img);
    }

    const name = document.createElement("span");
    name.className = "auth-name";
    name.textContent = currentUser.name || currentUser.username;
    wrap.appendChild(name);

    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "auth-logout";
    logoutBtn.textContent = dict.authLogout;
    logoutBtn.addEventListener("click", () => window.App.logout());
    wrap.appendChild(logoutBtn);

    slot.appendChild(wrap);
  } else {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "auth-btn";
    btn.textContent = dict.authLogin;
    btn.addEventListener("click", () => window.App.loginWithDiscord());
    slot.appendChild(btn);
  }
}

window.App = {
  loginWithDiscord() {
    window.location.href = "/auth/discord";
  },
  async logout() {
    try {
      await fetch("/auth/logout", {
        method: "POST",
        credentials: "same-origin"
      });
    } catch {
      // ignore network error and refresh UI
    }
    currentUser = null;
    renderAuthSlot();
  },
  getUser() {
    return currentUser;
  },
  async refreshAuth() {
    try {
      const res = await fetch("/api/me", { credentials: "same-origin" });
      if (!res.ok) throw new Error("auth check failed");
      const data = await res.json();
      currentUser = data.loggedIn ? data.user : null;
    } catch {
      currentUser = null;
    }
    renderAuthSlot();
    return currentUser;
  }
};

renderAuthSlot();
window.App.refreshAuth();const root = document.documentElement;
const toggle = document.getElementById("themeToggle");
const menuToggle = document.getElementById("menuToggle");
const nav = document.querySelector(".nav");
const langToggle = document.getElementById("langToggle");

const translations = {
  en: {
    navHome: "HOME",
    navWork: "WORK",
    navPartner: "PARTNER",
    navContact: "CONTACT",
    navTheme: "AUTO",
    themeDark: "DARK",
    themeLight: "LIGHT",
    footerCopy: "© 2026 HYPER PRODUCTION. ALL RIGHTS RESERVED.",
    footerOperatedBy: "OPERATED BY AREA FEST COLLECTIVE",
    footerAddress: "Bangkok Area, Arun Pranakorn Bldg., 21st Fl. (HYPER PRODUCTION), Rama 4 Rd., Khlong Toei, Bangkok 10110",
    footerBrandTitle: "Page",
    footerServiceTitle: "SERVICES",
    footerHelpTitle: "SUPPORT",
    srvSYSTEM: "SERVICES",
    footerTerms: "Terms of Service",
    footerPrivacy: "Privacy Policy",
    authLogin: "LOGIN",
    authLogout: "LOGOUT",
  },
  th: {
    navHome: "หน้าหลัก",
    navWork: "ผลงาน",
    navPartner: "พันธมิตร",
    navContact: "ติดต่อ",
    navTheme: "อัตโนมัติ",
    themeDark: "DARK",
    themeLight: "LIGHT",
    footerCopy: "© 2026 HYPER PRODUCTION. สงวนลิขสิทธิ์ทั้งหมด",
    footerOperatedBy: "ดำเนินงานโดย AREA FEST COLLECTIVE",
    footerAddress: "โครงการ แบงค็อกแอเรีย อาคาร อรุณพระนคร ชั้น 21 (HYPER PRODUCTION) ถ. พระรามที่ 4 แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110",
    footerBrandTitle: "หน้าต่าง",
    footerServiceTitle: "บริการ",
    footerHelpTitle: "ช่วยเหลือ",
    srvSYSTEM: "บริการ",
    footerTerms: "ข้อตกลงการใช้งาน",
    footerPrivacy: "นโยบายความเป็นส่วนตัว",
    authLogin: "เข้าสู่ระบบ",
    authLogout: "ออก",
  }
};

function store(action, key, value) {
  try {
    return action === "get" ? localStorage.getItem(key) : localStorage.setItem(key, value);
  } catch {
    return null;
  }
}

function getCurrentLang() {
  return root.lang === "th" ? "th" : "en";
}

function applyTheme(theme) {
  const validTheme = theme === "light" ? "light" : "dark";
  root.dataset.theme = validTheme;
  store("set", "hyper-theme", validTheme);

  if (!toggle) return;
  const label = toggle.querySelector(".theme-label");
  const dict = translations[getCurrentLang()] || translations.en;
  if (label) {
    label.textContent = validTheme === "dark" ? dict.themeDark : dict.themeLight;
  }
}

function applyLang(lang) {
  const validLang = lang === "th" ? "th" : "en";
  const dict = translations[validLang] || translations.en;
  root.lang = validLang;
  store("set", "hyper-lang", validLang);

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });

  if (langToggle) {
    const label = langToggle.querySelector(".lang-label");
    if (label) label.textContent = validLang.toUpperCase(); // แสดง EN หรือ TH
  }

  // อัปเดตป้ายของปุ่มธีมให้ตรงกับภาษาปัจจุบันด้วย
  applyTheme(root.dataset.theme || store("get", "hyper-theme") || "dark");
  if (typeof renderAuthSlot === "function") renderAuthSlot();
}

// โหลดค่าที่บันทึกไว้
const savedTheme = store("get", "hyper-theme");
root.dataset.theme =
  savedTheme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const savedLang = store("get", "hyper-lang");
applyLang(savedLang === "th" ? "th" : "en");

// ปุ่มสลับภาษา
langToggle?.addEventListener("click", () => {
  applyLang(getCurrentLang() === "en" ? "th" : "en");
});

// ปุ่มสลับธีม
toggle?.addEventListener("click", () => {
  applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
});

// เมนูมือถือ
if (menuToggle && nav) {
  menuToggle.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach(a =>
    a.addEventListener("click", () => nav.classList.remove("open"))
  );
}

// Reveal animation
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

// Cursor glow
const glow = document.querySelector(".cursor-glow");
if (glow) {
  window.addEventListener("pointermove", e => {
    glow.style.left = e.clientX + "px";
    glow.style.top = e.clientY + "px";
  });
}

// Discord OAuth2 (HttpOnly Cookie Session via Express Backend)
let currentUser = null;

function renderAuthSlot() {
  const slot = document.getElementById("authSlot");
  const heroBtn = document.getElementById("heroDiscordBtn");
  if (heroBtn) {
    heroBtn.style.display = currentUser ? "none" : "inline-flex";
  }
  if (!slot) return;

  const dict = translations[getCurrentLang()] || translations.en;
  slot.textContent = "";

  if (currentUser) {
    const wrap = document.createElement("div");
    wrap.className = "auth-user";

    if (currentUser.avatarUrl) {
      const img = document.createElement("img");
      img.className = "auth-avatar";
      img.src = currentUser.avatarUrl;
      img.alt = currentUser.name || currentUser.username || "Discord avatar";
      wrap.appendChild(img);
    }

    const name = document.createElement("span");
    name.className = "auth-name";
    name.textContent = currentUser.name || currentUser.username;
    wrap.appendChild(name);

    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "auth-logout";
    logoutBtn.textContent = dict.authLogout;
    logoutBtn.addEventListener("click", () => window.App.logout());
    wrap.appendChild(logoutBtn);

    slot.appendChild(wrap);
  } else {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "auth-btn";
    btn.textContent = dict.authLogin;
    btn.addEventListener("click", () => window.App.loginWithDiscord());
    slot.appendChild(btn);
  }
}

window.App = {
  loginWithDiscord() {
    window.location.href = "/auth/discord";
  },
  async logout() {
    try {
      await fetch("/auth/logout", {
        method: "POST",
        credentials: "same-origin"
      });
    } catch {
      // ignore network error and refresh UI
    }
    currentUser = null;
    renderAuthSlot();
  },
  getUser() {
    return currentUser;
  },
  async refreshAuth() {
    try {
      const res = await fetch("/api/me", { credentials: "same-origin" });
      if (!res.ok) throw new Error("auth check failed");
      const data = await res.json();
      currentUser = data.loggedIn ? data.user : null;
    } catch {
      currentUser = null;
    }
    renderAuthSlot();
    return currentUser;
  }
};

renderAuthSlot();
window.App.refreshAuth();
