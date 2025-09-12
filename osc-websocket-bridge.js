#!/usr/bin/env node

const WebSocket = require('ws');
const osc = require('osc');

const CONFIG = {
  oscPort: 7001,
  websocketPort: 8080,
  host: 'localhost'
};

console.log('OSC to WebSocket Bridge Server');
console.log(`OSC UDP Port: ${CONFIG.oscPort}`);
console.log(`WebSocket Port: ${CONFIG.websocketPort}`);

const wss = new WebSocket.Server({ 
  port: CONFIG.websocketPort,
  host: CONFIG.host 
});

console.log(`WebSocket server started on ws://${CONFIG.host}:${CONFIG.websocketPort}`);

let connectedClients = new Set();

wss.on('connection', function connection(ws, request) {
  const clientId = `${request.socket.remoteAddress}:${request.socket.remotePort}`;
  connectedClients.add(ws);
  
  console.log(`Client connected: ${clientId}`);
  console.log(`Total clients: ${connectedClients.size}`);
  
  ws.send(JSON.stringify({
    type: 'status',
    message: 'Connected to OSC WebSocket Bridge',
    timestamp: Date.now()
  }));
  
  ws.on('close', function() {
    connectedClients.delete(ws);
    console.log(`Client disconnected: ${clientId}`);
    console.log(`Total clients: ${connectedClients.size}`);
  });
  
  ws.on('error', function(error) {
    console.error(`Client error (${clientId}):`, error.message);
    connectedClients.delete(ws);
  });
});

const oscPort = new osc.UDPPort({
  localAddress: CONFIG.host,
  localPort: CONFIG.oscPort,
  metadata: true
});

console.log(`OSC UDP port listening on ${CONFIG.host}:${CONFIG.oscPort}`);

oscPort.on('message', function(oscMsg, timeTag, info) {
  console.log(`OSC Message from ${info.address}:${info.port}`);
  console.log(`Address: ${oscMsg.address}`);
  console.log(`Args: ${JSON.stringify(oscMsg.args)}`);
  
  if (!oscMsg.address || !oscMsg.args) {
    console.warn('Invalid OSC message format, ignoring');
    return;
  }
  
  const wsMessage = {
    address: oscMsg.address,
    args: oscMsg.args.map(arg => {
      if (typeof arg === 'object' && arg.type && arg.value !== undefined) {
        return arg.value;
      }
      return arg;
    }),
    timestamp: Date.now(),
    source: 'osc'
  };
  
  const messageStr = JSON.stringify(wsMessage);
  let sentCount = 0;
  
  connectedClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(messageStr);
        sentCount++;
      } catch (error) {
        console.error('Error sending to client:', error.message);
        connectedClients.delete(client);
      }
    } else {
      connectedClients.delete(client);
    }
  });
  
  console.log(`Forwarded to ${sentCount} client(s)`);
});

oscPort.on('error', function(error) {
  console.error('OSC UDP Port Error:', error.message);
});

oscPort.on('ready', function() {
  console.log('OSC UDP port ready');
  console.log('Ready to bridge OSC messages to WebSocket clients');
});

oscPort.open();

process.on('SIGINT', function() {
  console.log('\nShutting down OSC WebSocket Bridge...');
  
  wss.close(() => {
    console.log('WebSocket server closed');
  });
  
  oscPort.close();
  console.log('OSC UDP port closed');
  
  process.exit(0);
});

process.on('uncaughtException', function(error) {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', function(reason, promise) {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
}); 