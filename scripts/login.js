const supabaseClient = window.supabaseClient;

const VIEWS = {
  login: 'logincontainer',
  create: 'CreateAcccontainer',
  forgot: 'forgotPasswordContainer',
  update: 'updatePasswordContainer',
  confirm: 'confirmEmailContainer',
};

// Supabase allows one confirmation email per address each minute.
const RESEND_WAIT_SECONDS = 60;

const EMAIL_LIMIT_CODES = ['over_email_send_rate_limit', 'over_request_rate_limit'];

function showView(activeKey) {
  // Never hide everything: a browser may still hold an older copy of the page
  if (!document.getElementById(VIEWS[activeKey])) return false;

  Object.entries(VIEWS).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (el) {
      el.style.display = key === activeKey ? 'block' : 'none';
    }
  });
  return true;
}

function showLoader() {
  const loader = document.getElementById('loadingAnimation');
  if (loader) loader.classList.add('active');
}

function hideLoader() {
  const loader = document.getElementById('loadingAnimation');
  if (loader) loader.classList.remove('active');
}

function clearCreateForm() {
  const emailEl = document.getElementById('c-emailinput');
  const passEl = document.getElementById('c-passwordinput');
  const errors = document.getElementsByClassName('c-error');
  const failIcons = document.getElementsByClassName('c-failure-icon');
  const successIcons = document.getElementsByClassName('c-success-icon');
  const statusPrg = document.getElementById('alreadyPrg');
  const authError = document.getElementById('createAuthError');

  if (emailEl) emailEl.value = '';
  if (passEl) passEl.value = '';

  Array.from(errors).forEach((el) => {
    el.textContent = '';
  });
  Array.from(failIcons).forEach((icon) => {
    icon.style.display = 'none';
  });
  Array.from(successIcons).forEach((icon) => {
    icon.style.display = 'none';
  });
  if (authError) authError.textContent = '';

  if (statusPrg) {
    statusPrg.textContent = 'Already have an account?';
    statusPrg.style.color = '';
  }
}

function clearForgotForm() {
  const emailEl = document.getElementById('f-emailinput');
  const errors = document.getElementsByClassName('f-error');
  const failIcons = document.getElementsByClassName('f-failure-icon');
  const statusPrg = document.getElementById('rememberPrg');

  if (emailEl) emailEl.value = '';
  Array.from(errors).forEach((el) => {
    el.textContent = '';
  });
  Array.from(failIcons).forEach((icon) => {
    icon.style.display = 'none';
  });
  if (statusPrg) {
    statusPrg.textContent = 'Remember your password?';
    statusPrg.style.color = '';
  }
}

function clearUpdateForm() {
  const newPassEl = document.getElementById('u-passwordinput');
  const checkEmailEl = document.getElementById('checkEmail');
  const otpBoxes = document.querySelectorAll('#updatePasswordContainer .otp-box');

  otpBoxes.forEach((box) => {
    box.value = '';
  });
  if (newPassEl) newPassEl.value = '';
  if (checkEmailEl) {
    checkEmailEl.textContent = 'Enter the 6-digit code sent to your email';
    checkEmailEl.style.color = '';
  }
}

function clearLoginForm() {
  const emailEl = document.getElementById('emailinput');
  const passEl = document.getElementById('passwordinput');
  const errors = document.getElementsByClassName('error');
  const failIcons = document.getElementsByClassName('failure-icon');
  const footerPrg = document.getElementById('dontHavePrg');

  if (emailEl) emailEl.value = '';
  if (passEl) passEl.value = '';
  Array.from(errors).forEach((el) => {
    el.textContent = '';
  });
  Array.from(failIcons).forEach((icon) => {
    icon.style.display = 'none';
  });
  setLoginNotice('');
  if (footerPrg) {
    footerPrg.textContent = "Don't have an account?";
    footerPrg.style.color = '';
  }
}

// View navigation handlers (kept on window for inline onclick attributes)
function createAccout() {
  clearCreateForm();
  showView('create');
}

function switchlogIn() {
  clearCreateForm();
  clearLoginForm();
  showView('login');
}

function resetPassword() {
  clearForgotForm();
  showView('forgot');
}

function fswitchlogIn() {
  clearForgotForm();
  clearLoginForm();
  showView('login');
}

function initiatePasswordUpdate() {
  clearUpdateForm();
  showView('update');
}

function uSwitchlogIn() {
  clearUpdateForm();
  clearLoginForm();
  showView('login');
}

// Field validators
function validateCreateEmail() {
  const emailInput = document.getElementById('c-emailinput');
  const wrapper = emailInput?.closest('.input-wrapper');
  const errorEl = document.getElementById('c-email-error');
  const failIcon = wrapper?.querySelector('.c-failure-icon');
  const successIcon = wrapper?.querySelector('.c-success-icon');

  if (!emailInput) return false;
  const email = emailInput.value.trim();
  const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

  if (!isValid) {
    if (errorEl) errorEl.textContent = 'Enter a valid email address';
    if (failIcon) failIcon.style.display = 'block';
    if (successIcon) successIcon.style.display = 'none';
    return false;
  }

  if (errorEl) errorEl.textContent = '';
  if (failIcon) failIcon.style.display = 'none';
  if (successIcon) successIcon.style.display = 'block';
  return true;
}

function validateCreatePassword() {
  const passInput = document.getElementById('c-passwordinput');
  const wrapper = passInput?.closest('.input-wrapper');
  const errorEl = document.getElementById('c-password-error');
  const failIcon = wrapper?.querySelector('.c-failure-icon');
  const successIcon = wrapper?.querySelector('.c-success-icon');

  if (!passInput) return false;
  const password = passInput.value.trim();
  const isValid = /^\S{6,}$/.test(password);

  if (!isValid) {
    if (errorEl) errorEl.textContent = 'Password must be at least 6 characters with no spaces';
    if (failIcon) failIcon.style.display = 'block';
    if (successIcon) successIcon.style.display = 'none';
    return false;
  }

  if (errorEl) errorEl.textContent = '';
  if (failIcon) failIcon.style.display = 'none';
  if (successIcon) successIcon.style.display = 'block';
  return true;
}

function validateForgotEmail() {
  const emailInput = document.getElementById('f-emailinput');
  const errorEl = document.querySelector('#forgotPasswordContainer .f-error');
  const failIcon = document.querySelector('#forgotPasswordContainer .f-failure-icon');
  if (!emailInput) return false;

  const email = emailInput.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

  if (errorEl) errorEl.textContent = valid ? '' : 'Enter a valid email address';
  if (failIcon) failIcon.style.display = valid ? 'none' : 'block';
  return valid;
}

function validateUpdatedPassword() {
  const passInput = document.getElementById('u-passwordinput');
  const errorEl = document.querySelector('#updatePasswordContainer .f-error');
  if (!passInput) return false;

  const password = passInput.value.trim();
  const valid = /^\S{6,}$/.test(password);

  if (errorEl) {
    errorEl.textContent = valid ? '' : 'Password must be at least 6 characters with no spaces';
  }
  return valid;
}

// OTP box UX
const otpInputs = Array.from(document.querySelectorAll('.otp-box'));

otpInputs.forEach((input, index) => {
  input.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 1);
    if (e.target.value.length === 1 && index < otpInputs.length - 1) {
      otpInputs[index + 1].focus();
    }
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !e.target.value && index > 0) {
      otpInputs[index - 1].focus();
    }
  });

  input.addEventListener('paste', (e) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/[^0-9]/g, '');
    [...digits].forEach((char, offset) => {
      if (index + offset < otpInputs.length) {
        otpInputs[index + offset].value = char;
      }
    });
    const focusIdx = Math.min(index + digits.length, otpInputs.length - 1);
    if (otpInputs[focusIdx]) otpInputs[focusIdx].focus();
  });
});

function getFullOTP() {
  return otpInputs.map((box) => box.value).join('');
}

// Delegated event listeners
document.addEventListener('input', (e) => {
  if (e.target.id === 'c-emailinput') validateCreateEmail();
  if (e.target.id === 'c-passwordinput') validateCreatePassword();
  if (e.target.id === 'f-emailinput') validateForgotEmail();
  if (e.target.id === 'u-passwordinput') validateUpdatedPassword();
});

document.addEventListener('click', (e) => {
  const toggleBtn = e.target.closest('.toggle-password');
  if (toggleBtn) {
    const input = toggleBtn.closest('.input-wrapper')?.querySelector('input');
    const icon = toggleBtn.querySelector('i');
    if (input) {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      if (icon) {
        icon.classList.toggle('fa-eye', !show);
        icon.classList.toggle('fa-eye-slash', show);
      }
    }
  }
});

// Email confirmation: the address stays in memory only, never in the page address or storage
let pendingEmail = '';
let resendTimer = null;

// Page the emailed link returns to. It must be listed in Supabase under Redirect URLs.
function getConfirmRedirectUrl() {
  return new URL('index.html?confirmed=1', window.location.href).href;
}

function setConfirmStatus(message, isError = false) {
  const statusEl = document.getElementById('confirmEmailStatus');
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.classList.toggle('is-error', isError);
}

function startResendWait(seconds = RESEND_WAIT_SECONDS) {
  const button = document.getElementById('resendConfirmBtn');
  if (!button) return;

  window.clearInterval(resendTimer);
  const endsAt = Date.now() + seconds * 1000;

  const update = () => {
    const left = Math.ceil((endsAt - Date.now()) / 1000);
    button.disabled = left > 0;
    button.textContent = left > 0 ? `Resend Email (${left}s)` : 'Resend Email';
    if (left <= 0) window.clearInterval(resendTimer);
  };

  update();
  if (seconds > 0) resendTimer = window.setInterval(update, 1000);
}

// justSent is false when someone signs in before confirming, so they can resend at once
function showConfirmEmail(email, justSent) {
  pendingEmail = email;

  const messageEl = document.getElementById('confirmEmailMessage');
  const addressEl = document.getElementById('confirmEmailAddress');
  if (messageEl) {
    messageEl.textContent = justSent
      ? 'Open the confirmation link we sent to:'
      : 'Please confirm your email before signing in. Use the link sent to:';
  }
  if (addressEl) addressEl.textContent = email;

  setConfirmStatus('');
  startResendWait(justSent ? RESEND_WAIT_SECONDS : 0);
  if (!showView('confirm')) {
    showView('login');
    setLoginError('Check your email for a confirmation link, then sign in.');
    return;
  }
  document.getElementById('confirmEmailTitle')?.focus();
}

function confirmSwitchlogIn() {
  window.clearInterval(resendTimer);
  pendingEmail = '';
  clearLoginForm();
  showView('login');
}

async function handleResendConfirmation() {
  if (!pendingEmail) return;

  const button = document.getElementById('resendConfirmBtn');
  if (button) button.disabled = true;
  setConfirmStatus('Sending...');

  try {
    const { error } = await supabaseClient.auth.resend({
      type: 'signup',
      email: pendingEmail,
      options: { emailRedirectTo: getConfirmRedirectUrl() },
    });
    if (error) throw error;
    setConfirmStatus('If this email still needs confirming, a new link is on its way.');
    startResendWait();
  } catch (error) {
    console.error('Resend confirmation error:', error?.code || error?.status || 'unknown');
    const isLimited = EMAIL_LIMIT_CODES.includes(error?.code);
    setConfirmStatus(
      isLimited
        ? 'Too many emails requested. Please wait a few minutes, then try again.'
        : 'We could not send the email right now. Please try again.',
      true
    );
    startResendWait(isLimited ? RESEND_WAIT_SECONDS : 0);
  }
}

function getCreateAccountError(error) {
  if (EMAIL_LIMIT_CODES.includes(error?.code)) {
    return 'Too many attempts right now. Please wait a few minutes, then try again.';
  }
  if (error?.code === 'weak_password') {
    return 'This password is too easy to guess. Please choose a stronger one.';
  }
  if (error?.code === 'email_address_invalid') {
    return 'This email address cannot be used. Please check it or use another one.';
  }
  return 'We could not create your account right now. Please try again later.';
}

async function handleCreateAccount() {
  const email = document.getElementById('c-emailinput')?.value.trim().toLowerCase() || '';
  const password = document.getElementById('c-passwordinput')?.value || '';
  const createButton = document.getElementById('createAccBtn');

  setLoginError('', 'create');
  showLoader();
  if (createButton) createButton.disabled = true;

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: getConfirmRedirectUrl() },
    });

    // Treat a registered email like a new one, so nobody can test who has an account.
    if (error && error.code !== 'user_already_exists') throw error;

    // A session here means email confirmation is switched off in Supabase.
    if (data?.session) {
      window.location.replace('home.html');
      return;
    }

    clearCreateForm();
    showConfirmEmail(email, true);
  } catch (error) {
    console.error('Create account error:', error?.code || error?.status || 'unknown');
    setLoginError(getCreateAccountError(error), 'create');
  } finally {
    hideLoader();
    if (createButton) createButton.disabled = false;
  }
}


document.addEventListener('submit', function (e) {
  if (e.target && e.target.id === 'createform') {
    e.preventDefault();

    const okEmail = validateCreateEmail();
    const okPass = validateCreatePassword();

    if (!(okEmail && okPass)) {
      return;
    }

    handleCreateAccount();
  }
});

function setLoginError(message, view = 'login') {
  const errorEl = document.getElementById(view === 'create' ? 'createAuthError' : 'loginAuthError');
  if (errorEl) errorEl.textContent = message;
}

function setLoginNotice(message) {
  const noticeEl = document.getElementById('loginNotice');
  if (noticeEl) noticeEl.textContent = message;
}

function validateLoginForm() {
  const emailInput = document.getElementById('emailinput');
  const passwordInput = document.getElementById('passwordinput');
  const emailError = document.getElementById('loginEmailError');
  const passwordError = document.getElementById('loginPasswordError');
  const emailFailIcon = emailInput?.closest('.input-wrapper')?.querySelector('.failure-icon');
  const passwordFailIcon = passwordInput?.closest('.input-wrapper')?.querySelector('.failure-icon');

  if (!emailInput || !passwordInput) return false;

  const email = emailInput.value.trim();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  const passwordValid = passwordInput.value.length > 0;

  if (emailError) emailError.textContent = emailValid ? '' : 'Enter a valid email address';
  if (passwordError) passwordError.textContent = passwordValid ? '' : 'Enter your password';
  if (emailFailIcon) emailFailIcon.style.display = emailValid ? 'none' : 'block';
  if (passwordFailIcon) passwordFailIcon.style.display = passwordValid ? 'none' : 'block';

  return emailValid && passwordValid;
}

async function handleLogin() {
  const email = document.getElementById('emailinput')?.value.trim().toLowerCase() || '';
  const password = document.getElementById('passwordinput')?.value || '';
  const loginButton = document.getElementById('loginBtn');

  if (!validateLoginForm()) return;

  setLoginError('');
  setLoginNotice('');
  showLoader();
  if (loginButton) loginButton.disabled = true;

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.user || !data.session) {
      throw new Error('Sign-in did not return an authenticated session.');
    }

    window.location.replace('home.html');
  } catch (error) {
    if (error?.code === 'email_not_confirmed') {
      showConfirmEmail(email, false);
      return;
    }
    console.error('Sign-in error:', error);
    setLoginError('Unable to sign in. Check your email and password, then try again.');
  } finally {
    hideLoader();
    if (loginButton) loginButton.disabled = false;
  }
}

async function startGoogleOAuth(view) {
  showLoader();
  try {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: new URL('home.html', window.location.href).href },
    });
    if (error) throw error;
  } catch (error) {
    console.error('Google sign-in error:', error);
    setLoginError('Google sign-in is unavailable right now. Please try again.', view);
    hideLoader();
  }
}

function handleGoogleSignIn() {
  return startGoogleOAuth('login');
}

function handleGoogleSignUp() {
  return startGoogleOAuth('create');
}

document.addEventListener('submit', (event) => {
  if (event.target?.id !== 'form') return;
  event.preventDefault();
  handleLogin();
});

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const googleButton = event.target.closest('#googleSignInBtn, #googleSignUpBtn');
  if (!googleButton) return;

  if (googleButton.id === 'googleSignUpBtn') {
    setLoginError('', 'create');
    handleGoogleSignUp();
  } else {
    setLoginError('');
    handleGoogleSignIn();
  }
});

document.getElementById('resendConfirmBtn')?.addEventListener('click', handleResendConfirmation);

document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const linkError = params.get('error_code') || params.get('error')
    || new URLSearchParams(window.location.hash.slice(1)).get('error_code');

  if (params.get('reason') === 'session-expired') {
    setLoginError('Your session expired or you are not signed in. Please sign in to continue.');
  } else if (linkError && params.has('confirmed')) {
    // Some email systems open links first, so the email may already be confirmed.
    setLoginError('This link has expired or was already used. Try signing in. If your email still needs confirming, we will offer you a new link.');
  } else if (params.has('confirmed')) {
    setLoginNotice('Thank you. Please sign in to continue.');
  }

  try {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error) throw error;
    if (data.user) window.location.replace('home.html');
  } catch (error) {
    console.error('Unable to check the current sign-in state:', error);
  }

  // Remove the one-time link details once Supabase has read them
  if (params.has('confirmed')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
});

