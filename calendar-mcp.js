const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { app, shell, safeStorage } = require('electron');

const MCP_ENDPOINT = 'https://calendarmcp.googleapis.com/mcp/v1';
const OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly'
].join(' ');

let mcpSessionId = null;
let cachedTools = null;
let rpcSeq = 1;
let activeLoginServer = null;

function getAuthFilePath() {
  return path.join(app.getPath('userData'), 'gcal-auth.json');
}

function loadAuthStore() {
  const filePath = getAuthFilePath();
  if (!fs.existsSync(filePath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    if (raw.encrypted && safeStorage.isEncryptionAvailable()) {
      const decrypted = safeStorage.decryptString(Buffer.from(raw.data, 'base64'));
      return JSON.parse(decrypted);
    }
    return raw.data || raw;
  } catch {
    return {};
  }
}

function saveAuthStore(data) {
  const filePath = getAuthFilePath();
  const payload = safeStorage.isEncryptionAvailable()
    ? {
        encrypted: true,
        data: safeStorage.encryptString(JSON.stringify(data)).toString('base64')
      }
    : { encrypted: false, data };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
}

function getStatus() {
  const store = loadAuthStore();
  return {
    connected: Boolean(store.accessToken || store.refreshToken),
    hasCredentials: Boolean(store.clientId),
    clientId: store.clientId || '',
    hasClientSecret: Boolean(store.clientSecret)
  };
}

function saveCredentials({ clientId, clientSecret }) {
  const store = loadAuthStore();
  store.clientId = (clientId || '').trim();
  if (typeof clientSecret === 'string' && clientSecret.trim() !== '') {
    store.clientSecret = clientSecret.trim();
  }
  saveAuthStore(store);
  return getStatus();
}

function logout() {
  const store = loadAuthStore();
  delete store.accessToken;
  delete store.refreshToken;
  delete store.expiryDate;
  mcpSessionId = null;
  cachedTools = null;
  saveAuthStore(store);
  return getStatus();
}

function getLocalTimezoneOffset() {
  const offsetMin = -new Date().getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function addDaysToKey(dateKey, delta) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function addOneHour(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const nextH = Math.min(23, h + 1);
  const nextM = h >= 23 ? 59 : m;
  return `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;
}

async function exchangeToken(params) {
  const res = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString()
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error_description || json.error || `토큰 발급 실패 (${res.status})`);
  }
  return json;
}

async function refreshAccessToken() {
  const store = loadAuthStore();
  if (!store.refreshToken || !store.clientId) {
    throw new Error('구글 로그인이 만료되었습니다. 설정에서 다시 연결해 주세요.');
  }
  const params = {
    grant_type: 'refresh_token',
    client_id: store.clientId,
    refresh_token: store.refreshToken
  };
  if (store.clientSecret) params.client_secret = store.clientSecret;

  const tokenData = await exchangeToken(params);
  store.accessToken = tokenData.access_token;
  store.expiryDate = Date.now() + (tokenData.expires_in || 3600) * 1000;
  if (tokenData.refresh_token) store.refreshToken = tokenData.refresh_token;
  saveAuthStore(store);
  return store.accessToken;
}

async function getValidAccessToken(forceRefresh = false) {
  const store = loadAuthStore();
  if (!store.accessToken && !store.refreshToken) {
    throw new Error('구글 캘린더가 연결되어 있지 않습니다.');
  }
  if (!forceRefresh && store.accessToken && store.expiryDate && Date.now() < store.expiryDate - 60000) {
    return store.accessToken;
  }
  return refreshAccessToken();
}

function startOAuthLogin({ clientId, clientSecret } = {}) {
  if (clientId || clientSecret) {
    saveCredentials({ clientId, clientSecret });
  }
  const store = loadAuthStore();
  if (!store.clientId) {
    return Promise.reject(new Error('Google Cloud OAuth Client ID를 먼저 입력해 주세요.'));
  }

  if (activeLoginServer) {
    try { activeLoginServer.close(); } catch {}
    activeLoginServer = null;
  }

  return new Promise((resolve, reject) => {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const oauthState = crypto.randomBytes(16).toString('hex');

    let settled = false;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (activeLoginServer) {
        try { activeLoginServer.close(); } catch {}
        activeLoginServer = null;
      }
      if (err) reject(err);
      else resolve(val);
    };

    const server = http.createServer(async (req, res) => {
      try {
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        if (urlObj.pathname !== '/oauth2callback') {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }

        const errorParam = urlObj.searchParams.get('error');
        const code = urlObj.searchParams.get('code');
        const returnedState = urlObj.searchParams.get('state');

        if (errorParam || !code || returnedState !== oauthState) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h3>인증이 취소되었거나 실패했습니다.</h3><p>이 창을 닫고 데스크메이트에서 다시 시도해 주세요.</p>');
          finish(new Error(errorParam ? `구글 인증 거부: ${errorParam}` : '인증 코드가 올바르지 않습니다.'));
          return;
        }

        const { port } = server.address();
        const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
        const params = {
          grant_type: 'authorization_code',
          code,
          client_id: store.clientId,
          redirect_uri: redirectUri,
          code_verifier: codeVerifier
        };
        if (store.clientSecret) params.client_secret = store.clientSecret;

        const tokenData = await exchangeToken(params);
        const latest = loadAuthStore();
        latest.accessToken = tokenData.access_token;
        if (tokenData.refresh_token) latest.refreshToken = tokenData.refresh_token;
        latest.expiryDate = Date.now() + (tokenData.expires_in || 3600) * 1000;
        saveAuthStore(latest);

        mcpSessionId = null;
        cachedTools = null;

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h3>데스크메이트 구글 캘린더 연결 완료!</h3><p>이 브라우저 탭을 닫으셔도 됩니다.</p>');
        finish(null, getStatus());
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<h3>토큰 교환 중 오류 발생</h3><p>${err.message}</p>`);
        finish(err);
      }
    });

    activeLoginServer = server;

    const timeoutId = setTimeout(() => {
      finish(new Error('로그인 시간이 초과되었습니다(3분). 다시 시도해 주세요.'));
    }, 180000);

    server.on('error', (err) => finish(err));
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
      const authUrl = `${OAUTH_AUTH_URL}?${new URLSearchParams({
        client_id: store.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        access_type: 'offline',
        prompt: 'consent',
        state: oauthState
      }).toString()}`;
      shell.openExternal(authUrl);
    });
  });
}

async function parseMcpBody(res, expectedId) {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text();
  if (!text.trim()) return null;

  if (contentType.includes('text/event-stream')) {
    const messages = [];
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      if (line.startsWith('data:')) {
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;
        try {
          messages.push(JSON.parse(dataStr));
        } catch {}
      }
    }
    const matched = messages.find((m) => m.id === expectedId);
    return matched || messages[messages.length - 1] || null;
  }

  return JSON.parse(text);
}

async function mcpRequest(method, params, { isNotification = false, retryAuth = true } = {}) {
  const accessToken = await getValidAccessToken(false);
  const reqId = isNotification ? undefined : rpcSeq++;
  const body = isNotification
    ? { jsonrpc: '2.0', method, ...(params ? { params } : {}) }
    : { jsonrpc: '2.0', id: reqId, method, ...(params ? { params } : {}) };

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream'
  };
  if (mcpSessionId) headers['Mcp-Session-Id'] = mcpSessionId;

  const res = await fetch(MCP_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  if (res.status === 401 && retryAuth) {
    await getValidAccessToken(true);
    return mcpRequest(method, params, { isNotification, retryAuth: false });
  }

  if (res.status === 404 && mcpSessionId && method !== 'initialize') {
    mcpSessionId = null;
    cachedTools = null;
    await ensureMcpSession();
    return mcpRequest(method, params, { isNotification, retryAuth });
  }

  const nextSession = res.headers.get('mcp-session-id');
  if (nextSession) mcpSessionId = nextSession;

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 403) {
      throw new Error(
        'MCP 접근 권한이 거부되었습니다(403). Google Calendar MCP API 활성화, OAuth 스코프 등록, AI 에이전트용 클라이언트 체크 여부를 확인해 주세요.'
      );
    }
    throw new Error(`MCP 서버 오류 (${res.status}): ${errText.slice(0, 200)}`);
  }

  if (isNotification || res.status === 202 || res.status === 204) return null;

  const parsed = await parseMcpBody(res, reqId);
  if (!parsed) return null;
  if (parsed.error) {
    throw new Error(parsed.error.message || JSON.stringify(parsed.error));
  }
  return parsed.result;
}

async function ensureMcpSession() {
  if (cachedTools) return cachedTools;

  await mcpRequest('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'deskmate', version: '1.1.0' }
  });

  try {
    await mcpRequest('notifications/initialized', undefined, { isNotification: true });
  } catch {}

  const listResult = await mcpRequest('tools/list', {});
  cachedTools = Array.isArray(listResult?.tools) ? listResult.tools : [];
  console.log(
    '[DeskMate MCP Tools]',
    cachedTools.map((t) => ({ name: t.name, keys: Object.keys(t.inputSchema?.properties || {}) }))
  );
  return cachedTools;
}

function findTool(tools, candidates) {
  for (const name of candidates) {
    const exact = tools.find((t) => t.name === name);
    if (exact) return exact;
  }
  for (const name of candidates) {
    const partial = tools.find((t) => t.name.toLowerCase().includes(name.toLowerCase()));
    if (partial) return partial;
  }
  return null;
}

function findProp(schema, candidates) {
  const props = schema?.properties || {};
  for (const key of candidates) {
    if (Object.prototype.hasOwnProperty.call(props, key)) return key;
  }
  return null;
}

function formatSchemaHint(tool) {
  const keys = Object.keys(tool?.inputSchema?.properties || {});
  return `[도구: ${tool?.name || '?'} / 허용 필드: ${keys.join(', ') || '없음'}]`;
}

function extractPayloadFromToolResult(result, tool) {
  if (!result) return null;
  if (result.isError) {
    const msg = result.content?.map((c) => c.text).filter(Boolean).join(' ') || 'MCP 도구 실행 오류';
    throw new Error(`${msg} ${formatSchemaHint(tool)}`);
  }
  if (result.structuredContent) return result.structuredContent;
  const textChunk = (result.content || []).find((c) => c.type === 'text' && c.text)?.text;
  if (!textChunk) return null;
  try {
    return JSON.parse(textChunk);
  } catch {
    return { rawText: textChunk };
  }
}

function parseDatePart(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return { dateKey: raw, time: null, allDay: true };
    }
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      const hh = String(dt.getHours()).padStart(2, '0');
      const mm = String(dt.getMinutes()).padStart(2, '0');
      return { dateKey: `${y}-${m}-${d}`, time: `${hh}:${mm}`, allDay: false };
    }
    return null;
  }
  if (raw.date) return { dateKey: raw.date.slice(0, 10), time: null, allDay: true };
  if (raw.dateTime) return parseDatePart(raw.dateTime);
  if (raw.date_time) return parseDatePart(raw.date_time);
  return null;
}

function normalizeEvent(ev) {
  const startInfo = parseDatePart(ev.start || ev.start_time || ev.startTime);
  const endInfo = parseDatePart(ev.end || ev.end_time || ev.endTime);
  if (!startInfo) return null;

  let endDate = endInfo?.dateKey || startInfo.dateKey;
  if (startInfo.allDay && endDate > startInfo.dateKey) {
    endDate = addDaysToKey(endDate, -1);
  }

  return {
    id: ev.id || ev.event_id || ev.eventId || `g_${Math.random().toString(36).slice(2)}`,
    summary: ev.summary || ev.title || '(제목 없음)',
    startDate: startInfo.dateKey,
    endDate,
    startTime: startInfo.time,
    endTime: endInfo?.time || null,
    allDay: startInfo.allDay,
    location: ev.location || ''
  };
}

async function listMonthEvents(year, month) {
  const tools = await ensureMcpSession();
  const tool = findTool(tools, ['list_events', 'calendar_list_events', 'listEvents']);
  if (!tool) {
    throw new Error('MCP 서버에서 일정 조회 도구(list_events)를 찾지 못했습니다.');
  }

  const schema = tool.inputSchema || {};
  const props = schema.properties || {};
  const startDt = new Date(year, month, 1, 0, 0, 0);
  const endDt = new Date(year, month + 1, 0, 23, 59, 59);
  const lastDay = new Date(year, month + 1, 0).getDate();
  const monthStartKey = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const monthEndKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const args = {};
  const calKey = findProp(schema, ['calendar_id', 'calendarId']);
  if (calKey) args[calKey] = 'primary';

  const startKey = findProp(schema, [
    'timeMin', 'time_min', 'start_time', 'startTime', 'min_time', 'minTime', 'from', 'start'
  ]);
  const endKey = findProp(schema, [
    'timeMax', 'time_max', 'end_time', 'endTime', 'max_time', 'maxTime', 'to', 'end'
  ]);
  if (startKey) args[startKey] = startDt.toISOString();
  if (endKey) args[endKey] = endDt.toISOString();

  if (!startKey && !endKey) {
    const rangeKey = findProp(schema, ['time_range', 'timeRange', 'date_range', 'dateRange']);
    if (rangeKey && props[rangeKey]?.properties) {
      const rStart = findProp(props[rangeKey], ['start_time', 'startTime', 'time_min', 'timeMin', 'start', 'from']);
      const rEnd = findProp(props[rangeKey], ['end_time', 'endTime', 'time_max', 'timeMax', 'end', 'to']);
      if (rStart && rEnd) {
        args[rangeKey] = { [rStart]: startDt.toISOString(), [rEnd]: endDt.toISOString() };
      }
    }
  }

  const singleKey = findProp(schema, ['singleEvents', 'single_events', 'expand_recurring', 'expandRecurring']);
  if (singleKey) args[singleKey] = true;

  const orderKey = findProp(schema, ['orderBy', 'order_by']);
  if (orderKey && singleKey) args[orderKey] = 'startTime';

  const maxKey = findProp(schema, ['maxResults', 'max_results', 'page_size', 'pageSize', 'limit']);
  if (maxKey) args[maxKey] = 100;

  let result;
  try {
    result = await mcpRequest('tools/call', { name: tool.name, arguments: args });
  } catch (err) {
    throw new Error(`${err.message} ${formatSchemaHint(tool)}`);
  }

  const payload = extractPayloadFromToolResult(result, tool);
  const rawList = Array.isArray(payload)
    ? payload
    : payload?.items || payload?.events || payload?.data?.items || [];

  return rawList
    .filter((ev) => ev && ev.status !== 'cancelled')
    .map(normalizeEvent)
    .filter((ev) => ev && ev.endDate >= monthStartKey && ev.startDate <= monthEndKey)
    .sort((a, b) => {
      if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
}

async function createEvent({ summary, date, allDay, startTime, endTime, location }) {
  const tools = await ensureMcpSession();
  const tool = findTool(tools, ['create_event', 'calendar_create_event', 'createEvent']);
  if (!tool) {
    throw new Error('MCP 서버에서 일정 추가 도구(create_event)를 찾지 못했습니다.');
  }

  const schema = tool.inputSchema || {};
  const tzOffset = getLocalTimezoneOffset();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';

  const args = {};
  const calKey = findProp(schema, ['calendar_id', 'calendarId']);
  if (calKey) args[calKey] = 'primary';

  const eventWrapKey = findProp(schema, ['event', 'body', 'resource']);
  const targetSchema = eventWrapKey && schema.properties?.[eventWrapKey]?.properties
    ? schema.properties[eventWrapKey]
    : schema;
  const targetProps = targetSchema.properties || {};
  const targetObj = eventWrapKey ? (args[eventWrapKey] = {}) : args;

  const titleKey = findProp(targetSchema, ['summary', 'title']) || 'summary';
  targetObj[titleKey] = summary;

  const trimmedLoc = typeof location === 'string' ? location.trim() : '';
  if (trimmedLoc) {
    const locKey = findProp(targetSchema, ['location', 'place']);
    if (locKey) targetObj[locKey] = trimmedLoc;
  }

  const startKey = findProp(targetSchema, ['start', 'start_time', 'startTime']) || 'start';
  const endKey = findProp(targetSchema, ['end', 'end_time', 'endTime']) || 'end';
  const startIsObject = targetProps[startKey]?.type === 'object' || Boolean(targetProps[startKey]?.properties);

  if (allDay) {
    const nextDate = addDaysToKey(date, 1);
    if (startIsObject) {
      targetObj[startKey] = { date };
      targetObj[endKey] = { date: nextDate };
    } else {
      targetObj[startKey] = date;
      targetObj[endKey] = nextDate;
    }
  } else {
    const sTime = startTime || '09:00';
    const eTime = endTime && endTime > sTime ? endTime : addOneHour(sTime);
    const startIso = `${date}T${sTime}:00${tzOffset}`;
    const endIso = `${date}T${eTime}:00${tzOffset}`;
    if (startIsObject) {
      const dtKey = findProp(targetProps[startKey], ['dateTime', 'date_time']) || 'dateTime';
      const tzKey = findProp(targetProps[startKey], ['timeZone', 'time_zone']);
      targetObj[startKey] = tzKey ? { [dtKey]: startIso, [tzKey]: timeZone } : { [dtKey]: startIso };
      targetObj[endKey] = tzKey ? { [dtKey]: endIso, [tzKey]: timeZone } : { [dtKey]: endIso };
    } else {
      targetObj[startKey] = startIso;
      targetObj[endKey] = endIso;
    }
  }

  let result;
  try {
    result = await mcpRequest('tools/call', { name: tool.name, arguments: args });
  } catch (err) {
    throw new Error(`${err.message} ${formatSchemaHint(tool)}`);
  }
  return extractPayloadFromToolResult(result, tool);
}

async function deleteEvent(eventId) {
  const tools = await ensureMcpSession();
  const tool = findTool(tools, ['delete_event', 'calendar_delete_event', 'deleteEvent']);
  if (!tool) {
    throw new Error('MCP 서버에서 일정 삭제 도구(delete_event)를 찾지 못했습니다.');
  }

  const schema = tool.inputSchema || {};
  const args = {};
  const calKey = findProp(schema, ['calendar_id', 'calendarId']);
  if (calKey) args[calKey] = 'primary';

  const idKey = findProp(schema, ['event_id', 'eventId', 'id']) || 'event_id';
  args[idKey] = eventId;

  try {
    await mcpRequest('tools/call', { name: tool.name, arguments: args });
  } catch (err) {
    throw new Error(`${err.message} ${formatSchemaHint(tool)}`);
  }
  return { ok: true };
}

module.exports = {
  getStatus,
  saveCredentials,
  startOAuthLogin,
  logout,
  listMonthEvents,
  createEvent,
  deleteEvent
};