const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');

// 1. Server HTTP (risponde a UptimeRobot e ai controlli di stato)
const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Locations WebSocket Server is Live\n');
});

// 2. Server WebSocket agganciato all'HTTP server
const wss = new WebSocketServer({ server });

const groups = new Map();
const clients = new Map();

wss.on('connection', (ws, req) => {
    // Estrae user_id sia da '/?user_id=...' che da '?user_id=...'
    const urlString = req.url.startsWith('/') ? req.url.slice(1) : req.url;
    const urlParams = new URLSearchParams(urlString.replace('?', ''));
    const userId = urlParams.get('user_id') || 'unknown';

    clients.set(ws, { userId: userId, groupCode: null });
    console.log(`[CONNECTED] Utente: ${userId}`);

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message.toString());
            const groupCode = data.group_code;

            if (groupCode) {
                const clientInfo = clients.get(ws);
                if (clientInfo) clientInfo.groupCode = groupCode;

                if (!groups.has(groupCode)) {
                    groups.set(groupCode, new Set());
                }
                groups.get(groupCode).add(ws);

                // Inoltra il dato a tutti gli altri membri del gruppo
                const groupMembers = groups.get(groupCode);
                groupMembers.forEach((member) => {
                    if (member !== ws && member.readyState === WebSocket.OPEN) {
                        member.send(JSON.stringify(data));
                    }
                });
            }
        } catch (err) {
            console.error('Errore parsing messaggio:', err);
        }
    });

    ws.on('close', () => {
        const clientInfo = clients.get(ws);
        if (clientInfo && clientInfo.groupCode) {
            const groupMembers = groups.get(clientInfo.groupCode);
            if (groupMembers) {
                groupMembers.delete(ws);
                if (groupMembers.size === 0) groups.delete(clientInfo.groupCode);
            }
        }
        clients.delete(ws);
        console.log(`[DISCONNECTED] Utente: ${userId}`);
    });
});

// Render assegna la porta tramite process.env.PORT (10000 di default su Render)
const PORT = process.env.PORT || 10000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`WebSocket Server attivo su porta ${PORT}`);
});
