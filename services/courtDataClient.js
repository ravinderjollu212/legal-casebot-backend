'use strict';

function createCourtDataClient({apiKey = process.env.ECOURTSINDIA_API_KEY, fetchImpl = globalThis.fetch, timeoutMs = 30000, timeoutSignal = ms => AbortSignal.timeout(ms), clock = () => new Date().toISOString()} = {}) {
  const base = 'https://webapi.ecourtsindia.com/api/partner';
  const fail = (code, message, status = null) => Object.assign(new Error(message), {code, status});
  function normalizeCnr(value) {
    if (typeof value !== 'string' || !/^[A-Z0-9]{16}$/.test(value.trim().toUpperCase())) throw fail('INVALID_CNR', 'Enter a 16-character alphanumeric CNR.');
    return value.trim().toUpperCase();
  }
  async function request(path, method = 'GET', body) {
    if (typeof apiKey !== 'string' || !apiKey.trim()) throw fail('NOT_CONFIGURED', 'Court data provider is not configured.');
    if (typeof fetchImpl !== 'function') throw fail('RUNTIME_UNSUPPORTED', 'Node.js 20 or newer is recommended.');
    let response, payload;
    try {
      response = await fetchImpl(base + path, {
        method, redirect: 'error', signal: timeoutSignal(timeoutMs),
        headers: {Authorization: 'Bearer ' + apiKey.trim(), Accept: 'application/json', ...(body === undefined ? {} : {'Content-Type': 'application/json'})},
        ...(body === undefined ? {} : {body: JSON.stringify(body)})
      });
      if (!response.ok) {
        const codes = {401:'PROVIDER_AUTH',402:'PROVIDER_CREDITS',403:'PROVIDER_FORBIDDEN',404:'NOT_INDEXED',429:'PROVIDER_RATE_LIMIT'};
        throw fail(codes[response.status] || 'PROVIDER_ERROR', 'Court data provider returned HTTP ' + response.status + '.', response.status);
      }
      payload = await response.json();
    } catch (err) {
      if (err && err.code && typeof err.status === 'number') throw err;
      throw fail('PROVIDER_UNAVAILABLE', 'Court data provider request failed or returned invalid JSON.');
    }
    if (!payload || typeof payload.data !== 'object' || payload.data === null || Array.isArray(payload.data)) throw fail('INVALID_RESPONSE', 'Court data provider returned an unexpected response.');
    return {source: 'ecourtsindia-partner', fetchedAt: clock(), data: payload.data, requestId: payload.meta?.request_id ?? null};
  }
  async function getCase(value) {
    const cnr = normalizeCnr(value);
    const result = await request('/case/' + cnr);
    const record = result.data.courtCaseData;
    if (!record || record.cnr !== cnr) throw fail('CASE_MISMATCH', 'Provider did not return the requested CNR.');
    return result;
  }
  async function requestRefresh(value) {
    const cnr = normalizeCnr(value);
    const result = await request('/case/' + cnr + '/refresh', 'POST');
    if (result.data.cnr !== cnr) throw fail('CASE_MISMATCH', 'Provider refresh did not return the requested CNR.');
    return result;
  }
  async function getRefreshStatus(value) {
    const cnr = normalizeCnr(value);
    const result = await request('/case/bulk-refresh-status', 'POST', {cnrs:[cnr]});
    if (!Array.isArray(result.data.results) || result.data.results.length !== 1 || result.data.results[0]?.cnr !== cnr) throw fail('CASE_MISMATCH', 'Provider refresh status did not match the requested CNR.');
    return result;
  }
  return {getCase, requestRefresh, getRefreshStatus};
}

module.exports = { createCourtDataClient };
