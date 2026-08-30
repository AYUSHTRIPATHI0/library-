const express = require('express');
const https = require('https');
const fs = require('fs');
const { Server } = require('socket.io');
const os = require('os');
const path = require('path');
const cors = require('cors');

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

function startLocalServer(onImageReceived) {
  const app = express();
  
  // Read the self-signed certificates
  const options = {
    key: fs.readFileSync(path.join(__dirname, 'key.pem')),
    cert: fs.readFileSync(path.join(__dirname, 'cert.pem'))
  };

  const server = https.createServer(options, app);
  
  // Enable CORS
  app.use(cors());

  // WebSocket Server setup
  const io = new Server(server, {
    cors: { origin: "*" }
  });

  const PORT = 3000;
  const IP = getLocalIpAddress();

  // Serve static files from the 'public' directory
  let publicPath = path.join(__dirname, '../public');
  if (publicPath.includes('app.asar')) {
    publicPath = publicPath.replace('app.asar', 'app.asar.unpacked');
  }
  app.use(express.static(publicPath));

  io.on('connection', (socket) => {
    console.log('Mobile device connected to WebSocket');
    
    socket.on('send-image', (data) => {
      console.log('Image received from mobile camera!');
      if (onImageReceived) {
        onImageReceived(data.image);
      }
    });

    socket.on('disconnect', () => {
      console.log('Mobile device disconnected');
    });
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Camera Server] Port ${PORT} already in use, reusing active server instance.`);
    } else {
      console.error('[Camera Server] Error:', err);
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mobile Camera Web Server running at https://${IP}:${PORT}`);
  });

  return { ip: IP, port: PORT, server };
}

module.exports = { startLocalServer };
