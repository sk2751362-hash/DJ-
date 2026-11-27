import {
  captchaProvider,
  captchaSiteKey,
  supabaseAnonKey,
  supabaseUrl,
} from "./auth-config.js";

const authPages = new Set([
  "login.html",
  "signup.html",
  "forgot-password.html",
  "reset-password.html",
  "profile.html",
  "admin.html",
]);
const roleLabels = { admin: "Administrator", teacher: "Teacher", student: "Student" };
const roleValues = ["admin", "teacher", "student"];
const pageName = location.pathname.split("/").pop() || "index.html";
const isConfigured =
  /^https?:\/\//i.test(supabaseUrl) &&
  !supabaseUrl.includes("YOUR_PROJECT") &&
  typeof supabaseAnonKey === "string" &&
  supabaseAnonKey.length > 20 &&
  !supabaseAnonKey.includes("YOUR_PUBLIC");
const authLinks = document.querySelectorAll("[data-auth-link]");

function showNotice(message, className = "auth-notice") {
  const notice = document.createElement("p");
  notice.className = className;
  notice.setAttribute("role", "status");
  notice.textContent = message;
  const target = document.querySelector("[data-auth-notice]") || document.querySelector("main");
  target?.prepend(notice);
}

function safeRedirect() {
  const requested = new URLSearchParams(location.search).get("next");
  return requested === "admin.html" ? requested : "profile.html";
}

function getStatus(form) {
  return form.querySelector("[data-status]");
}

function setStatus(form, message, isError = false) {
  const status = getStatus(form);
  if (status) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  }
}

function authErrorMessage(error) {
  const code = error?.code || "";
  const message = error?.message || "";
  if (/invalid_login|invalid_credentials/i.test(code + " " + message)) {
    return "The email or password is incorrect.";
  }
  if (/weak_password|password.*(weak|short|length)/i.test(code + " " + message)) {
    return "Choose a password with at least 8 characters.";
  }
  if (/rate.?limit|too_many_requests|over_email_send_rate_limit/i.test(code + " " + message)) {
    return "Too many attempts. Please wait a while and try again.";
  }
  if (/captcha|turnstile/i.test(code + " " + message)) {
    return "The security check was rejected. Complete a fresh CAPTCHA challenge and try again.";
  }
  if (/already registered|user_already_exists/i.test(code + " " + message)) {
    return "If this address can be used, a confirmation email will be sent.";
  }
  if (/email[ _-]?not[ _-]?confirmed/i.test(code + " " + message)) {
    return "Please verify your email before signing in.";
  }
  if (/network|fetch/i.test(message)) {
    return "The authentication service could not be reached. Check your connection and try again.";
  }
  return "The request could not be completed. Please try again or contact the site administrator.";
}

function validatePassword(password) {
  return password.length >= 8 && password.length <= 72;
}

function isValidEmail(email) {
  return email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setFormBusy(form, button, busy, busyText) {
  button.disabled = busy;
  form.setAttribute("aria-busy", String(busy));
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = busyText;
  } else if (button.dataset.originalText) {
    button.textContent = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

function attachPasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.getAttribute("aria-controls"));
      if (!input) return;
      const isVisible = input.type === "text";
      input.type = isVisible ? "password" : "text";
      button.textContent = isVisible ? "Show" : "Hide";
      button.setAttribute("aria-pressed", String(!isVisible));
      button.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
    });
  });
}

function validateAuthFormsWithoutBackend() {
  const loginForm = document.querySelector("#login-form");
  loginForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = loginForm.elements.namedItem("email");
    email.value = email.value.trim();
    if (!loginForm.reportValidity()) return;
    setStatus(loginForm, "Authentication is not connected yet. Configure Supabase before signing in.", true);
  });

  const signupForm = document.querySelector("#signup-form");
  signupForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = signupForm.elements.namedItem("email");
    email.value = email.value.trim();
    if (!signupForm.reportValidity()) return;
    const name = signupForm.elements.namedItem("display_name").value.trim();
    const password = signupForm.elements.namedItem("password").value;
    const confirmation = signupForm.elements.namedItem("password_confirmation").value;
    if (!name || name.length > 80) {
      setStatus(signupForm, "Enter a name between 1 and 80 characters.", true);
    } else if (!isValidEmail(email.value)) {
      setStatus(signupForm, "Enter a valid email address.", true);
    } else if (!validatePassword(password)) {
      setStatus(signupForm, "Use a password between 8 and 72 characters.", true);
    } else if (password !== confirmation) {
      setStatus(signupForm, "The passwords do not match.", true);
    } else {
      setStatus(signupForm, "Supabase is not connected yet. No account was created.", true);
    }
  });

  const forgotForm = document.querySelector("#forgot-password-form");
  forgotForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = forgotForm.elements.namedItem("email");
    email.value = email.value.trim();
    if (!forgotForm.reportValidity()) return;
    if (!isValidEmail(email.value)) {
      setStatus(forgotForm, "Enter a valid email address.", true);
      return;
    }
    setStatus(forgotForm, "Authentication is not connected yet. No reset email was sent.", true);
  });

  const resetForm = document.querySelector("#reset-password-form");
  resetForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!resetForm.reportValidity()) return;
    const password = resetForm.elements.namedItem("password").value;
    const confirmation = resetForm.elements.namedItem("password_confirmation").value;
    if (!validatePassword(password)) {
      setStatus(resetForm, "Use a password between 8 and 72 characters.", true);
    } else if (password !== confirmation) {
      setStatus(resetForm, "The passwords do not match.", true);
    } else {
      setStatus(resetForm, "Authentication is not connected yet. No password was changed.", true);
    }
  });

  const resendButton = document.querySelector("[data-resend-verification]");
  resendButton?.addEventListener("click", () => {
    const status = document.querySelector("[data-resend-status]");
    if (status) {
      status.textContent = "Authentication is not connected yet. No verification email was sent.";
      status.classList.add("is-error");
    }
  });
}

let turnstileScriptPromise;
async function setupCaptcha(form) {
  const widget = form?.querySelector("[data-captcha-widget]");
  const status = form?.querySelector("[data-captcha-status]");
  if (!form || !widget || !status) return { enabled: false, token: () => undefined, reset() {} };

  if (!captchaProvider || !captchaSiteKey) {
    status.textContent = "CAPTCHA is not configured. Do not rely on bot protection until the widget and Supabase CAPTCHA verification are enabled.";
    return { enabled: false, token: () => undefined, reset() {} };
  }
  if (captchaProvider !== "turnstile") {
    status.textContent = "Unsupported CAPTCHA provider. Configure Cloudflare Turnstile in auth-config.js.";
    status.classList.add("is-error");
    return { enabled: true, token: () => undefined, reset() {} };
  }

  widget.hidden = false;
  status.textContent = "Complete the security check. Supabase-side CAPTCHA verification must also be enabled.";
  if (!turnstileScriptPromise) {
    turnstileScriptPromise = new Promise((resolve, reject) => {
      if (window.turnstile) {
        resolve(window.turnstile);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = () => window.turnstile
        ? resolve(window.turnstile)
        : reject(new Error("Turnstile did not initialize."));
      script.onerror = () => reject(new Error("Turnstile could not be loaded."));
      document.head.append(script);
    });
  }

  let token;
  let widgetId;
  try {
    const turnstile = await turnstileScriptPromise;
    widgetId = turnstile.render(widget, {
      sitekey: captchaSiteKey,
      callback: (verifiedToken) => {
        token = verifiedToken;
        status.textContent = "Security check complete.";
        status.classList.remove("is-error");
      },
      "expired-callback": () => {
        token = undefined;
        status.textContent = "The security check expired. Please complete it again.";
        status.classList.add("is-error");
      },
      "error-callback": () => {
        token = undefined;
        status.textContent = "The security check could not be completed. Refresh the challenge and try again.";
        status.classList.add("is-error");
      },
    });
  } catch {
    status.textContent = "The security check could not load. Check the Turnstile site key and allowed domains.";
    status.classList.add("is-error");
  }

  return {
    enabled: true,
    token: () => token,
    reset() {
      token = undefined;
      if (widgetId !== undefined && window.turnstile) {
        window.turnstile.reset(widgetId);
      }
    },
  };
}

function safeImagePath(path) {
  return typeof path === "string" &&
    /^images\/[A-Za-z0-9 _().-]+\.(?:jpe?g|png|webp)$/i.test(path) &&
    !path.includes("..");
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

async function initialize() {
  attachPasswordToggles();
  if (!isConfigured) {
    validateAuthFormsWithoutBackend();
    const message = "Authentication is not connected yet. Configure the public Supabase URL and publishable key in auth-config.js; see AUTH_SETUP.md.";
    if (authPages.has(pageName)) showNotice(message, "auth-notice auth-notice-warning");
    authLinks.forEach((link) => {
      link.hidden = false;
      link.textContent = "Sign in";
      link.href = "login.html";
    });
    document.querySelectorAll("[data-auth-required]").forEach((section) => {
      section.hidden = true;
    });
    return;
  }

  let supabase;
  try {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.119.2");
    supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
        persistSession: true,
      },
    });
  } catch {
    showNotice("Authentication could not be initialized. Check the Supabase project URL, publishable key and network connection.");
    return;
  }

  const profileCache = new Map();
  async function loadProfile(userId) {
    if (profileCache.has(userId)) return profileCache.get(userId);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, role, created_at")
      .eq("id", userId)
      .single();
    if (error) throw error;
    profileCache.set(userId, data);
    return data;
  }

  async function updateAuthLinks(user) {
    if (!user) {
      document.querySelectorAll("[data-auth-logout]").forEach((button) => {
        button.hidden = true;
      });
      authLinks.forEach((link) => {
        link.hidden = false;
        link.textContent = "Sign in";
        link.href = "login.html";
      });
      return;
    }

    document.querySelectorAll("[data-auth-logout]").forEach((button) => {
      button.hidden = false;
    });
    authLinks.forEach((link) => {
      link.hidden = false;
      link.textContent = "My profile";
      link.href = "profile.html";
    });
    try {
      const profile = await loadProfile(user.id);
      if (profile.role === "admin") {
        document.querySelectorAll("[data-admin-link]").forEach((link) => {
          link.hidden = false;
        });
      }
    } catch {
      showNotice("Your account is signed in, but its profile could not be loaded. Refresh the page or contact an administrator.");
    }
  }

  const { data: sessionResult } = await supabase.auth.getSession();
  const signedInUser = sessionResult.session?.user ?? null;
  await updateAuthLinks(signedInUser);
  if (pageName === "login.html" && signedInUser?.email_confirmed_at) {
    location.replace("profile.html");
    return;
  }
  supabase.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      updateAuthLinks(session?.user ?? null);
    }, 0);
  });

  const formCaptcha = await setupCaptcha(
    document.querySelector("#login-form, #signup-form, #forgot-password-form")
  );

  document.querySelectorAll("[data-auth-logout]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        location.assign("login.html?signedout=1");
      } catch {
        button.disabled = false;
        showNotice("Sign out could not be completed. Check your connection and try again.");
      }
    });
  });

  if (pageName === "signup.html") {
    const form = document.querySelector("#signup-form");
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const emailInput = form.elements.namedItem("email");
      emailInput.value = emailInput.value.trim();
      if (!form.reportValidity()) return;
      const name = form.elements.namedItem("display_name").value.trim();
      const email = emailInput.value.toLowerCase();
      const password = form.elements.namedItem("password").value;
      const confirmation = form.elements.namedItem("password_confirmation").value;
      if (name.length < 1 || name.length > 80) {
        setStatus(form, "Enter a name between 1 and 80 characters.", true);
        return;
      }
      if (!isValidEmail(email)) {
        setStatus(form, "Enter a valid email address.", true);
        return;
      }
      if (!validatePassword(password)) {
        setStatus(form, "Use a password between 8 and 72 characters.", true);
        return;
      }
      if (password !== confirmation) {
        setStatus(form, "The passwords do not match.", true);
        return;
      }
      const captchaToken = formCaptcha.token();
      if (formCaptcha.enabled && !captchaToken) {
        setStatus(form, "Complete the security check before creating your account.", true);
        return;
      }
      const button = form.querySelector('[type="submit"]');
      setFormBusy(form, button, true, "Creating account…");
      setStatus(form, "Creating your account…");
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: name },
            emailRedirectTo: new URL("login.html?verified=1", location.href).href,
            ...(captchaToken ? { captchaToken } : {}),
          },
        });
        if (error) throw error;
        if (data.session) {
          if (data.user?.email_confirmed_at) {
            location.assign("profile.html");
            return;
          }
          await supabase.auth.signOut();
          setStatus(form, "Please verify your email before signing in.", true);
          location.assign("login.html?verification=required");
          return;
        }
        setStatus(form, "If this address can be used, a verification email will be sent. Follow its link to activate your Student account.");
        form.reset();
      } catch (error) {
        setStatus(form, authErrorMessage(error), true);
      } finally {
        formCaptcha.reset();
        setFormBusy(form, button, false);
      }
    });
  }

  if (pageName === "login.html") {
    const form = document.querySelector("#login-form");
    const search = new URLSearchParams(location.search);
    const authLinkError = search.get("error_code") || search.get("error") || "";
    if (/otp_expired|access_denied|expired|invalid/i.test(authLinkError)) {
      setStatus(form, "This verification link is invalid or has expired. Request a new verification email or password reset link.", true);
    } else if (search.has("verification")) {
      setStatus(form, "Please verify your email before signing in.", true);
    } else if (search.has("verified")) {
      setStatus(form, "Your email link was processed. You can now sign in.");
    } else if (search.has("signedout")) {
      setStatus(form, "You have been signed out.");
    } else if (search.has("error")) {
      setStatus(form, "Sign in is required to view that page.", true);
    }
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const emailInput = form.elements.namedItem("email");
      emailInput.value = emailInput.value.trim();
      if (!form.reportValidity()) return;
      const email = emailInput.value.toLowerCase();
      const password = form.elements.namedItem("password").value;
      if (!isValidEmail(email)) {
        setStatus(form, "Enter a valid email address.", true);
        return;
      }
      const captchaToken = formCaptcha.token();
      if (formCaptcha.enabled && !captchaToken) {
        setStatus(form, "Complete the security check before signing in.", true);
        return;
      }
      const button = form.querySelector('[type="submit"]');
      setFormBusy(form, button, true, "Signing in…");
      setStatus(form, "Signing in…");
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
          ...(captchaToken ? { options: { captchaToken } } : {}),
        });
        if (error) throw error;
        if (!data.user?.email_confirmed_at) {
          await supabase.auth.signOut();
          setStatus(form, "Please verify your email before signing in.", true);
          return;
        }
        const requested = safeRedirect();
        if (requested === "admin.html") {
          const profile = await loadProfile(data.user.id);
          location.assign(profile.role === "admin" ? requested : "profile.html");
        } else {
          location.assign(requested);
        }
      } catch (error) {
        setStatus(form, authErrorMessage(error), true);
      } finally {
        formCaptcha.reset();
        setFormBusy(form, button, false);
      }
    });

    const resendButton = document.querySelector("[data-resend-verification]");
    const resendStatus = document.querySelector("[data-resend-status]");
    resendButton?.addEventListener("click", async () => {
      const emailInput = form.elements.namedItem("email");
      const email = emailInput.value.trim().toLowerCase();
      if (!isValidEmail(email)) {
        resendStatus.textContent = "Enter a valid email address above before requesting another verification email.";
        resendStatus.classList.add("is-error");
        emailInput.focus();
        return;
      }
      const captchaToken = formCaptcha.token();
      if (formCaptcha.enabled && !captchaToken) {
        resendStatus.textContent = "Complete the security check before requesting another verification email.";
        resendStatus.classList.add("is-error");
        return;
      }
      resendButton.disabled = true;
      resendButton.textContent = "Sending…";
      resendStatus.textContent = "Requesting a verification email…";
      resendStatus.classList.remove("is-error");
      try {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email,
          options: {
            emailRedirectTo: new URL("login.html?verified=1", location.href).href,
            ...(captchaToken ? { captchaToken } : {}),
          },
        });
        if (error) throw error;
        resendStatus.textContent = "If this address has a pending verification, an email will be sent. Please verify your email before signing in.";
      } catch (error) {
        resendStatus.textContent = authErrorMessage(error);
        resendStatus.classList.add("is-error");
      } finally {
        formCaptcha.reset();
        resendButton.disabled = false;
        resendButton.textContent = "Resend Verification Email";
      }
    });
  }

  if (pageName === "forgot-password.html") {
    const form = document.querySelector("#forgot-password-form");
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const emailInput = form.elements.namedItem("email");
      emailInput.value = emailInput.value.trim();
      if (!form.reportValidity()) return;
      const email = emailInput.value.toLowerCase();
      if (!isValidEmail(email)) {
        setStatus(form, "Enter a valid email address.", true);
        return;
      }
      const captchaToken = formCaptcha.token();
      if (formCaptcha.enabled && !captchaToken) {
        setStatus(form, "Complete the security check before requesting a reset link.", true);
        return;
      }
      const button = form.querySelector('[type="submit"]');
      setFormBusy(form, button, true, "Sending…");
      setStatus(form, "Requesting a reset link…");
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: new URL("reset-password.html", location.href).href,
          ...(captchaToken ? { captchaToken } : {}),
        });
        if (error) {
          if (/rate.?limit|too_many_requests/i.test(error.code + " " + error.message)) throw error;
          if (/network|fetch/i.test(error.message)) throw error;
          setStatus(form, "A reset request could not be processed right now. Please try again later.", true);
          return;
        }
        setStatus(form, "If an account matches that address, a password reset email will be sent.");
        form.reset();
      } catch (error) {
        setStatus(form, authErrorMessage(error), true);
      } finally {
        formCaptcha.reset();
        setFormBusy(form, button, false);
      }
    });
  }

  if (pageName === "reset-password.html") {
    const form = document.querySelector("#reset-password-form");
    const { data: recoverySession } = await supabase.auth.getSession();
    if (!recoverySession.session) {
      if (form) form.hidden = true;
      const search = new URLSearchParams(location.search);
      const expired = /otp_expired|access_denied|expired|invalid/i.test(
        `${search.get("error_code") || ""} ${search.get("error") || ""} ${search.get("error_description") || ""}`
      );
      showNotice(
        expired
          ? "This password recovery link is invalid or has expired. Request a new password reset email."
          : "Open the password reset link from your email to choose a new password.",
        "auth-notice auth-notice-warning"
      );
    } else {
      form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const password = form.elements.namedItem("password").value;
        const confirmation = form.elements.namedItem("password_confirmation").value;
        if (!validatePassword(password)) {
          setStatus(form, "Use a password between 8 and 72 characters.", true);
          return;
        }
        if (password !== confirmation) {
          setStatus(form, "The passwords do not match.", true);
          return;
        }
        const button = form.querySelector('[type="submit"]');
        button.disabled = true;
        setStatus(form, "Updating your password…");
        try {
          const { error } = await supabase.auth.updateUser({ password });
          if (error) throw error;
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError) {
            setStatus(form, "Your password was changed, but your session could not be closed. Sign out and sign in again.", true);
            return;
          }
          location.assign("login.html?password=changed");
        } catch (error) {
          setStatus(form, authErrorMessage(error), true);
        } finally {
          button.disabled = false;
        }
      });
    }
  }

  if (pageName === "profile.html" || pageName === "admin.html") {
    const privateContent = document.querySelector("[data-auth-required]");
    const { data: result, error } = await supabase.auth.getSession();
    const user = result.session?.user;
    if (error || !user) {
      location.replace(`login.html?error=signin&next=${encodeURIComponent(pageName)}`);
      return;
    }
    if (!user.email_confirmed_at) {
      await supabase.auth.signOut();
      location.replace("login.html?error=signin");
      return;
    }

    let profile;
    try {
      profile = await loadProfile(user.id);
    } catch {
      showNotice("Your profile could not be loaded. Check the database migration and account profile trigger.");
      return;
    }

    if (pageName === "admin.html" && profile.role !== "admin") {
      location.replace("profile.html?error=admin");
      return;
    }
    privateContent.hidden = false;

    const profileName = document.querySelector("[data-profile-name]");
    const profileEmail = document.querySelector("[data-profile-email]");
    const profileRole = document.querySelector("[data-profile-role]");
    if (profileName) profileName.textContent = profile.display_name || "College community member";
    if (profileEmail) profileEmail.textContent = user.email || "";
    if (profileRole) profileRole.textContent = roleLabels[profile.role] || "Student";

    const profileForm = document.querySelector("#profile-form");
    if (profileForm) {
      profileForm.elements.namedItem("display_name").value = profile.display_name || "";
      profileForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!profileForm.reportValidity()) return;
        const name = profileForm.elements.namedItem("display_name").value.trim();
        if (name.length < 1 || name.length > 80) {
          setStatus(profileForm, "Enter a name between 1 and 80 characters.", true);
          return;
        }
        const button = profileForm.querySelector('[type="submit"]');
        button.disabled = true;
        setStatus(profileForm, "Saving profile…");
        try {
          const { error: updateError } = await supabase
            .from("profiles")
            .update({ display_name: name })
            .eq("id", user.id)
            .select("id")
            .single();
          if (updateError) throw updateError;
          profile.display_name = name;
          profileCache.set(user.id, profile);
          if (profileName) profileName.textContent = name;
          setStatus(profileForm, "Your profile has been updated.");
        } catch {
          setStatus(profileForm, "The profile could not be saved. Check your connection and try again.", true);
        } finally {
          button.disabled = false;
        }
      });
    }

    if (pageName === "admin.html") {
      await initializeAdmin(supabase, profile);
    }
  }

  const departmentGrid = document.querySelector("[data-department-list]");
  if (departmentGrid) await loadDepartments(supabase, departmentGrid);
  const announcementList = document.querySelector("[data-announcement-list]");
  if (announcementList) await loadAnnouncements(supabase, announcementList);

  const resetMessage = document.querySelector("#login-form");
  if (pageName === "login.html" && new URLSearchParams(location.search).has("password")) {
    setStatus(resetMessage, "Your password was changed. Sign in with the new password.");
  }

  async function loadDepartments(client, grid) {
    const { data, error } = await client
      .from("departments")
      .select("id, slug, name, description, image_path, sort_order")
      .order("sort_order")
      .order("name");
    if (error) {
      grid.replaceChildren(makeElement("p", "note", "Live departments could not be loaded. Check the database setup and try again."));
      return;
    }

    const fragment = document.createDocumentFragment();
    data.forEach((department, index) => {
      const card = makeElement("article", "department-card");
      if (department.image_path && safeImagePath(department.image_path)) {
        const image = document.createElement("img");
        image.src = encodeURI(department.image_path);
        image.alt = department.name;
        image.loading = "lazy";
        image.decoding = "async";
        card.append(image);
      }
      card.append(
        makeElement("span", "department-symbol", String(index + 1).padStart(2, "0")),
        makeElement("h3", "", department.name),
        makeElement("p", "", department.description),
      );
      fragment.append(card);
    });
    if (!data.length) fragment.append(makeElement("p", "note", "No departments are currently published."));
    grid.replaceChildren(fragment);
  }

  async function loadAnnouncements(client, list) {
    const { data, error } = await client
      .from("announcements")
      .select("id, title, body, published_at, created_at")
      .eq("published", true)
      .order("published_at", { ascending: false });
    if (error) {
      list.replaceChildren(makeElement("p", "note", "Live announcements could not be loaded. Check the database setup and try again."));
      return;
    }

    const fragment = document.createDocumentFragment();
    data.forEach((item) => {
      const article = makeElement("article", "announcement");
      article.append(
        makeElement("span", "announcement-mark", "i"),
        makeElement("div", "", ""),
      );
      const copy = article.lastElementChild;
      const date = item.published_at || item.created_at;
      if (date) {
        const time = makeElement("time", "announcement-date", new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(date)));
        time.dateTime = date;
        copy.append(time);
      }
      copy.append(makeElement("h3", "", item.title), makeElement("p", "", item.body));
      fragment.append(article);
    });
    if (!data.length) {
      const article = makeElement("article", "announcement");
      article.append(makeElement("span", "announcement-mark", "i"));
      const copy = makeElement("div", "", "");
      copy.append(
        makeElement("h3", "", "No verified announcements are currently listed"),
        makeElement("p", "", "Please confirm current information with the college before making plans."),
      );
      article.append(copy);
      fragment.append(article);
    }
    list.replaceChildren(fragment);
  }

  async function initializeAdmin(client, adminProfile) {
    const usersContainer = document.querySelector("#admin-users-list");
    const usersStatus = document.querySelector("#admin-users-status");
    const inviteForm = document.querySelector("#invite-user-form");
    const pageLabel = document.querySelector("#users-page-label");
    const previousPage = document.querySelector("#users-previous");
    const nextPage = document.querySelector("#users-next");
    let userPage = 1;
    let usersHasMore = false;

    function adminMessage(target, message, isError = false) {
      if (!target) return;
      target.textContent = message;
      target.classList.toggle("is-error", isError);
    }

    async function callUserFunction(body) {
      const { data, error } = await client.functions.invoke("admin-users", { body });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    }

    async function renderUsers() {
      adminMessage(usersStatus, "Loading accounts…");
      try {
        const result = await callUserFunction({ action: "list", page: userPage });
        usersHasMore = result.hasMore;
        usersContainer.replaceChildren();
        result.users.forEach((account) => {
          const row = makeElement("article", "admin-user-row");
          const identity = makeElement("div", "admin-user-identity", "");
          identity.append(
            makeElement("strong", "", account.displayName || account.email),
            makeElement("span", "admin-muted", account.displayName ? account.email : ""),
            makeElement("span", "admin-muted", account.verified ? "Email verified" : "Email not verified"),
          );
          const controls = makeElement("div", "admin-user-controls", "");
          const roleSelect = document.createElement("select");
          roleSelect.setAttribute("aria-label", `Role for ${account.email}`);
          roleValues.forEach((role) => {
            const option = document.createElement("option");
            option.value = role;
            option.textContent = roleLabels[role];
            option.selected = role === account.role;
            roleSelect.append(option);
          });
          if (account.id === adminProfile.id) {
            roleSelect.disabled = true;
            roleSelect.title = "Administrators cannot change their own role.";
          }
          roleSelect.addEventListener("change", async () => {
            roleSelect.disabled = true;
            adminMessage(usersStatus, "Updating account role…");
            try {
              const { error: roleError } = await client.rpc("admin_set_profile_role", {
                target_user_id: account.id,
                new_role: roleSelect.value,
              });
              if (roleError) throw roleError;
              account.role = roleSelect.value;
              adminMessage(usersStatus, "Account role updated.");
            } catch {
              roleSelect.value = account.role;
              adminMessage(usersStatus, "Role change failed. You cannot change your own role or demote the last administrator; check your connection and permissions.", true);
            } finally {
              if (account.id !== adminProfile.id) roleSelect.disabled = false;
            }
          });
          controls.append(roleSelect);
          row.append(identity, controls);
          usersContainer.append(row);
        });
        if (!result.users.length && userPage === 1) {
          usersContainer.append(makeElement("p", "note", "No user accounts were found."));
        }
        pageLabel.textContent = `Page ${userPage}`;
        previousPage.disabled = userPage <= 1;
        nextPage.disabled = !usersHasMore;
        adminMessage(usersStatus, "");
      } catch {
        adminMessage(usersStatus, "User accounts could not be loaded. Verify the admin-users Edge Function and its secrets.", true);
      }
    }

    previousPage.addEventListener("click", async () => {
      if (userPage > 1) {
        userPage -= 1;
        await renderUsers();
      }
    });
    nextPage.addEventListener("click", async () => {
      if (usersHasMore) {
        userPage += 1;
        await renderUsers();
      }
    });

    inviteForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!inviteForm.reportValidity()) return;
      const email = inviteForm.elements.namedItem("email").value.trim().toLowerCase();
      const displayName = inviteForm.elements.namedItem("display_name").value.trim();
      const button = inviteForm.querySelector('[type="submit"]');
      button.disabled = true;
      adminMessage(document.querySelector("#invite-user-status"), "Sending invitation…");
      try {
        const result = await callUserFunction({ action: "invite", email, displayName });
        adminMessage(document.querySelector("#invite-user-status"), result.message);
        inviteForm.reset();
        await renderUsers();
      } catch {
        adminMessage(document.querySelector("#invite-user-status"), "The invitation could not be sent. Verify the Edge Function, SMTP settings, and email address.", true);
      } finally {
        button.disabled = false;
      }
    });

    const departmentForm = document.querySelector("#admin-department-form");
    const departmentList = document.querySelector("#admin-departments-list");
    const departmentStatus = document.querySelector("#admin-department-status");
    const departmentImage = departmentForm.elements.namedItem("image_path");

    async function renderAdminDepartments() {
      const { data, error } = await client
        .from("departments")
        .select("id, slug, name, description, image_path, sort_order")
        .order("sort_order")
        .order("name");
      if (error) {
        adminMessage(departmentStatus, "Departments could not be loaded. Check the database migration.", true);
        return;
      }
      departmentList.replaceChildren();
      data.forEach((item) => {
        const row = makeElement("article", "admin-content-row", "");
        const details = makeElement("div", "", "");
        details.append(makeElement("strong", "", item.name), makeElement("span", "admin-muted", item.description));
        const actions = makeElement("div", "admin-row-actions", "");
        const edit = makeElement("button", "button button-secondary button-small", "Edit");
        edit.type = "button";
        edit.addEventListener("click", () => {
          departmentForm.elements.namedItem("id").value = item.id;
          departmentForm.elements.namedItem("slug").value = item.slug;
          departmentForm.elements.namedItem("name").value = item.name;
          departmentForm.elements.namedItem("description").value = item.description;
          departmentImage.value = item.image_path || "";
          departmentForm.elements.namedItem("sort_order").value = item.sort_order;
          departmentForm.querySelector('[type="submit"]').textContent = "Save department";
          departmentForm.elements.namedItem("name").focus();
        });
        const remove = makeElement("button", "button button-danger button-small", "Delete");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (!window.confirm(`Delete the ${item.name} department?`)) return;
          try {
            const { error: deleteError } = await client.from("departments").delete().eq("id", item.id);
            if (deleteError) throw deleteError;
            adminMessage(departmentStatus, "Department deleted.");
            await renderAdminDepartments();
          } catch {
            adminMessage(departmentStatus, "The department could not be deleted.", true);
          }
        });
        actions.append(edit, remove);
        row.append(details, actions);
        departmentList.append(row);
      });
      if (!data.length) departmentList.append(makeElement("p", "note", "No departments are listed."));
    }

    departmentForm.addEventListener("reset", () => {
      window.setTimeout(() => {
        departmentForm.querySelector('[type="submit"]').textContent = "Add department";
      }, 0);
    });
    departmentForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!departmentForm.reportValidity()) return;
      const id = departmentForm.elements.namedItem("id").value;
      const slug = departmentForm.elements.namedItem("slug").value.trim().toLowerCase();
      const name = departmentForm.elements.namedItem("name").value.trim();
      const description = departmentForm.elements.namedItem("description").value.trim();
      const imagePath = departmentImage.value.trim();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        adminMessage(departmentStatus, "Use lowercase letters, numbers and single hyphens for the department slug.", true);
        return;
      }
      if (imagePath && !safeImagePath(imagePath)) {
        adminMessage(departmentStatus, "Images must use a safe path such as images/lab.jpg.", true);
        return;
      }
      const values = {
        slug,
        name,
        description,
        image_path: imagePath || null,
        sort_order: Number(departmentForm.elements.namedItem("sort_order").value) || 0,
      };
      const button = departmentForm.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const query = id
          ? client.from("departments").update(values).eq("id", id)
          : client.from("departments").insert(values);
        const { error: saveError } = await query;
        if (saveError) throw saveError;
        departmentForm.reset();
        adminMessage(departmentStatus, "Department saved.");
        await renderAdminDepartments();
      } catch {
        adminMessage(departmentStatus, "The department could not be saved. Check for duplicate slugs, permissions and your connection.", true);
      } finally {
        button.disabled = false;
      }
    });

    const announcementForm = document.querySelector("#admin-announcement-form");
    const announcementListAdmin = document.querySelector("#admin-announcements-list");
    const announcementStatus = document.querySelector("#admin-announcement-status");

    async function renderAdminAnnouncements() {
      const { data, error } = await client
        .from("announcements")
        .select("id, title, body, published, updated_at")
        .order("updated_at", { ascending: false });
      if (error) {
        adminMessage(announcementStatus, "Announcements could not be loaded. Check the database migration.", true);
        return;
      }
      announcementListAdmin.replaceChildren();
      data.forEach((item) => {
        const row = makeElement("article", "admin-content-row", "");
        const details = makeElement("div", "", "");
        details.append(
          makeElement("strong", "", item.title),
          makeElement("span", "admin-muted", `${item.published ? "Published" : "Draft"} · ${item.body}`),
        );
        const actions = makeElement("div", "admin-row-actions", "");
        const edit = makeElement("button", "button button-secondary button-small", "Edit");
        edit.type = "button";
        edit.addEventListener("click", () => {
          announcementForm.elements.namedItem("id").value = item.id;
          announcementForm.elements.namedItem("title").value = item.title;
          announcementForm.elements.namedItem("body").value = item.body;
          announcementForm.elements.namedItem("published").checked = item.published;
          announcementForm.querySelector('[type="submit"]').textContent = "Save announcement";
          announcementForm.elements.namedItem("title").focus();
        });
        const remove = makeElement("button", "button button-danger button-small", "Delete");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (!window.confirm(`Delete the “${item.title}” announcement?`)) return;
          try {
            const { error: deleteError } = await client.from("announcements").delete().eq("id", item.id);
            if (deleteError) throw deleteError;
            adminMessage(announcementStatus, "Announcement deleted.");
            await Promise.all([renderAdminAnnouncements(), loadAnnouncements(client, document.querySelector("[data-announcement-list]"))]);
          } catch {
            adminMessage(announcementStatus, "The announcement could not be deleted.", true);
          }
        });
        actions.append(edit, remove);
        row.append(details, actions);
        announcementListAdmin.append(row);
      });
      if (!data.length) announcementListAdmin.append(makeElement("p", "note", "No announcements have been created."));
    }

    announcementForm.addEventListener("reset", () => {
      window.setTimeout(() => {
        announcementForm.querySelector('[type="submit"]').textContent = "Add announcement";
      }, 0);
    });
    announcementForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!announcementForm.reportValidity()) return;
      const id = announcementForm.elements.namedItem("id").value;
      const values = {
        title: announcementForm.elements.namedItem("title").value.trim(),
        body: announcementForm.elements.namedItem("body").value.trim(),
        published: announcementForm.elements.namedItem("published").checked,
      };
      const button = announcementForm.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const query = id
          ? client.from("announcements").update(values).eq("id", id)
          : client.from("announcements").insert(values);
        const { error: saveError } = await query;
        if (saveError) throw saveError;
        announcementForm.reset();
        adminMessage(announcementStatus, "Announcement saved.");
        await Promise.all([renderAdminAnnouncements(), loadAnnouncements(client, document.querySelector("[data-announcement-list]"))]);
      } catch {
        adminMessage(announcementStatus, "The announcement could not be saved. Check your permissions, title and message length.", true);
      } finally {
        button.disabled = false;
      }
    });

    await Promise.all([renderUsers(), renderAdminDepartments(), renderAdminAnnouncements()]);
  }
}

initialize().catch(() => {
  showNotice("Authentication could not be initialized. Check the public Supabase settings, database migration and network connection.");
});
