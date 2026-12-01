const Backend = (() => {
  const apiRoot = document.documentElement.dataset.apiRoot || 'api/';
  let csrfToken = '';
  const reportFailure = (message) => {
    window.dispatchEvent(new CustomEvent('lanay:connection-error', { detail: { message } }));
  };

  async function request(path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    const options = { method, credentials: 'same-origin', headers };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

    let response;
    try {
      response = await fetch(new URL(apiRoot + path, document.baseURI), options);
    } catch (error) {
      reportFailure('The API could not be reached. Check the server connection and retry.');
      throw error;
    }
    let result;
    try {
      result = await response.json();
    } catch {
      reportFailure('The server returned an invalid response.');
      throw new Error('The server returned an invalid response.');
    }
    if (!response.ok) {
      const error = new Error(result.error || 'The request could not be completed.');
      error.status = response.status;
      if (response.status >= 500) reportFailure(error.message);
      throw error;
    }
    return result;
  }

  return {
    request,
    async session() {
      try {
        const result = await request('auth/session.php');
        csrfToken = result.csrfToken || '';
        return result;
      } catch (error) {
        if (error.status !== 401) throw error;
        csrfToken = '';
        return { staff: null, csrfToken: '', error: error.message };
      }
    },
    async login(role, pin) {
      const result = await request('auth/login.php', {
        method: 'POST',
        body: { role, pin },
      });
      csrfToken = result.csrfToken || '';
      return result;
    },
    async logout() {
      await request('auth/logout.php', { method: 'POST', body: {} });
      location.replace('index.html');
    },
  };
})();
