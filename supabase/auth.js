const SUPABASE_URL = 'https://xtrttzrhfzrkndwersll.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_DStMgXNF6BSylQiif8kN_g_eYDeRXkz';

const authClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    persistSession: true,
    storage: window.sessionStorage,
  },
});

window.supabaseClient = authClient;

const authRequired = document.body?.dataset.authRequired === 'true';
let redirectingToLogin = false;

function redirectToLogin(reason) {
  if (redirectingToLogin) return;
  redirectingToLogin = true;

  const loginUrl = new URL('index.html', window.location.href);
  if (reason) loginUrl.searchParams.set('reason', reason);
  window.location.replace(loginUrl.href);
}

if (authRequired) {
  document.addEventListener('DOMContentLoaded', async () => {
    try {
      const { data, error } = await authClient.auth.getUser();
      if (error) throw error;

      if (!data.user) {
        redirectToLogin('session-expired');
        return;
      }

      document.body.hidden = false;
    } catch (error) {
      console.error('Unable to verify the current session:', error);
      redirectToLogin('session-expired');
    }
  });

  authClient.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
      try {
        window.sessionStorage.removeItem('ngi_generated_quote');
        window.sessionStorage.removeItem('ngi_motor_quote_draft');
      } catch (error) {
        console.error('Unable to clear the unconfirmed quote from this session:', error);
      }
      redirectToLogin('session-expired');
    }
  });
}

document.addEventListener('click', async (event) => {
  if (!(event.target instanceof Element)) return;
  const logoutButton = event.target.closest('#logoutBtn');
  if (!logoutButton || logoutButton.disabled) return;

  logoutButton.disabled = true;
  try {
    const { error } = await authClient.auth.signOut({ scope: 'global' });
    if (error) throw error;
    window.location.replace('index.html');
  } catch (error) {
    console.error('Sign-out error:', error);
    logoutButton.disabled = false;
    window.alert('Unable to log out right now. Please try again.');
  }
});
