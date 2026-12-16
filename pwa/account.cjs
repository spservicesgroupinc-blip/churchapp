// Render both account pages at build time so their links and forms work on first paint.
module.exports=function account(signup){
  const title=signup?'Join MyChurchApp':'Welcome back';
  return `<div class="account-links" role="navigation" aria-label="Site navigation">
    <a href="/my-church">← Back to MyChurchApp</a>
    <a href="/">Church website</a>
  </div>
  <div class="account">
    <div class="account-photo">
      <span>Church at Garrett</span><h1>${title}</h1>
    </div>
    <div class="account-content">
      <p>${signup?'Save sermon notes, share prayer requests and follow your fellowship group.':'Sign in to see what’s happening in your church community.'}</p>
      <form data-action="${signup?'signup':'signin'}" method="post">
        <label for="account-email">Email address</label>
        <input type="email" id="account-email" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="you@example.com">
        <label for="account-password">Password</label>
        <div class="password">
          <input type="password" id="account-password" name="password" autocomplete="${signup?'new':'current'}-password" minlength="8" maxlength="128" required ${signup?'aria-describedby="password-help"':''}>
          <button type="button" data-do="reveal" aria-label="Show password" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="m3 3 18 18"/></svg>
          </button>
        </div>
        ${signup?'<small id="password-help">Use at least 8 characters and a password unique to this demo.</small>':''}
        <p role="alert"></p>
        <button class="primary" type="submit">${signup?'Create account':'Sign in'} <span aria-hidden="true">→</span></button>
      </form>
      <div class="switch">${signup?'Already have an account?':'New to MyChurchApp?'} ${signup?'<a href="/signin">Sign in</a>':'<a href="/signup">Create account</a>'}</div>
      ${signup?'':'<button class="sample" data-do="sample">Try a sample account</button>'}
    </div></div>`;
};
