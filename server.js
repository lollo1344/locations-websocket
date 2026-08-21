const WebSocket = require('ws');
const http = require('http');

const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Locations WebSocket Server is running.\n');
});

const wss = new WebSocket.Server({ server });

const groups = new Map();
const clients = new Map();

wss.on('connection', (ws, req) => {
    const urlParams = new URLSearchParams(req.url.replace('/?', ''));
    const userId = urlParams.get('user_id');

    if (userId) {
        clients.set(ws, { userId: userId, groupCode: null });
        console.log(`Utente connesso: ${userId}`);
    }

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            const groupCode = data.group_code;

            if (groupCode) {
                const clientInfo = clients.get(ws);
                if (clientInfo) clientInfo.groupCode = groupCode;

                if (!groups.has(groupCode)) {
                    groups.set(groupCode, new Set());
                }
                groups.get(groupCode).add(ws);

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
        console.log('Client disconnesso.');
    });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
    console.log(`WebSocket server attivo sulla porta ${PORT}`);
});
