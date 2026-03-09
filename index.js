

// require("dotenv").config();
// const express = require("express");
// const http = require("http");
// const { Server } = require("socket.io");
// const cors = require("cors");

// const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

// const app = express();
// app.use(cors());
// app.use(express.json());

// const server = http.createServer(app);
// const io = new Server(server, { cors: { origin: "*" } });

// // Store session paths temporarily in memory
// const sessionPaths = {};

// // --- HELPER: REVERSE GEOCODING ---
// async function getRoadName(lat, lng) {
//   try {
//     const res = await fetch(
//       `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`,
//       { headers: { 'User-Agent': 'VehicleTrackerApp/1.0' } }
//     );
//     if (res.status === 429) return "Updating...";
//     const data = await res.json();
//     return data.address?.road || data.address?.suburb || "Main Road";
//   } catch (err) {
//     return "Unknown Road";
//   }
// }

// // --- SOCKET.IO LOGIC ---
// io.on("connection", (socket) => {
//   console.log("New client connected:", socket.id);

//   // 1. JOIN SESSION
//   socket.on("join-session", ({ sessionId }) => {
//     if (!sessionId) return socket.emit("error-msg", "Session ID is required");
    
//     socket.join(sessionId);
//     console.log(`Socket ${socket.id} joined session: ${sessionId}`);
    
//     // Send existing breadcrumb path to the new viewer
//     if (sessionPaths[sessionId]) {
//       socket.emit("initial-path", sessionPaths[sessionId]);
//     }
//   });

//   // 2. SHARE LIVE LOCATION (BROADCASTER)
//   socket.on("share-live-location", async (data) => {
//     const { sessionId, position, heading } = data;
    
//     try {
//       if (!position || position.length !== 2) return;

//       // Reverse geocode the road name for the viewer
//       const road = await getRoadName(position[0], position[1]);

//       const payload = {
//         sessionId,
//         position,
//         heading: heading || 0,
//         road,
//         timestamp: new Date().toISOString()
//       };

//       // Save to path history (limited to last 100 points)
//       if (!sessionPaths[sessionId]) sessionPaths[sessionId] = [];
//       sessionPaths[sessionId].push(payload);
//       if (sessionPaths[sessionId].length > 100) sessionPaths[sessionId].shift();

//       // Broadcast to everyone in the session room
//       io.to(sessionId).emit("location-update", payload);
      
//     } catch (err) {
//       console.error("Broadcast error:", err);
//     }
//   });

//   // 3. STOP SESSION (MANUAL)
//   socket.on("stop-session", ({ sessionId }) => {
//     console.log(`Session ended by user: ${sessionId}`);
    
//     // Notify all viewers that the session is closed
//     io.to(sessionId).emit("session-closed");
    
//     // Clean up memory
//     delete sessionPaths[sessionId];
    
//     // Remove all users from the room
//     io.in(sessionId).socketsLeave(sessionId);
//   });

//   socket.on("disconnect", () => {
//     console.log("Client disconnected");
//   });
// });

// // --- ROUTING ENDPOINT (Stayed Same) ---
// app.get("/route-real", async (req, res) => {
//   try {
//     const { startLat, startLng, endLat, endLng, profile = "driving-car" } = req.query;
//     if (!startLat || !startLng || !endLat || !endLng) {
//       return res.status(400).json({ type: "VALIDATION_ERROR", message: "Missing coordinates." });
//     }

//     const API_KEY = process.env.OPENROUTESERVICE_KEY;
//     const url = `https://api.openrouteservice.org/v2/directions/${profile}?api_key=${API_KEY}&start=${startLng},${startLat}&end=${endLng},${endLat}&extra_info=avgspeed`;

//     const response = await fetch(url);
//     const data = await response.json();

//     if (data.error) return res.status(400).json({ type: "ROUTING_ERROR", message: data.error.message });

//     const feature = data.features[0];
//     res.json({ 
//       path: feature.geometry.coordinates.map(([lng, lat]) => [lat, lng]), 
//       distance: feature.properties.summary.distance / 1000, 
//       duration: feature.properties.summary.duration / 60, 
//       speedInfo: feature.properties.extras?.avgspeed || null,
//       type: "SUCCESS" 
//     });
//   } catch (err) {
//     res.status(500).json({ type: "SERVER_ERROR", message: "Internal server error." });
//   }
// });

// const PORT = process.env.PORT || 5000;
// server.listen(PORT, () => console.log(`🚀 Session Server running on port ${PORT}`));






require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// Store session paths temporarily in memory
const sessionPaths = {};

// --- HELPER: REVERSE GEOCODING ---
async function getRoadName(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`,
      { headers: { 'User-Agent': 'VehicleTrackerApp/1.0' } }
    );
    if (res.status === 429) return "Updating...";
    const data = await res.json();
    return data.address?.road || data.address?.suburb || "Main Road";
  } catch (err) {
    return "Unknown Road";
  }
}

// --- SOCKET.IO LOGIC ---
io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // 1. JOIN SESSION
  socket.on("join-session", ({ sessionId }) => {
    if (!sessionId) return socket.emit("error-msg", "Session ID is required");
    
    socket.join(sessionId);
    console.log(`Socket ${socket.id} joined session: ${sessionId}`);
    
    // Send existing breadcrumb path to the new viewer
    if (sessionPaths[sessionId]) {
      socket.emit("initial-path", sessionPaths[sessionId]);
    }
  });

  // 2. SHARE LIVE LOCATION (BROADCASTER)
  socket.on("share-live-location", async (data) => {
    const { sessionId, position, heading } = data;
    
    try {
      if (!position || position.length !== 2) return;

      // Reverse geocode the road name for the viewer
      const road = await getRoadName(position[0], position[1]);

      const payload = {
        sessionId,
        position,
        heading: heading || 0,
        road,
        timestamp: new Date().toISOString()
      };

      // Save to path history (limited to last 100 points)
      if (!sessionPaths[sessionId]) sessionPaths[sessionId] = [];
      sessionPaths[sessionId].push(payload);
      if (sessionPaths[sessionId].length > 100) sessionPaths[sessionId].shift();

      // Broadcast to everyone in the session room
      io.to(sessionId).emit("location-update", payload);
      
    } catch (err) {
      console.error("Broadcast error:", err);
    }
  });

  // 3. STOP SESSION (MANUAL)
  socket.on("stop-session", ({ sessionId }) => {
    console.log(`Session ended by user: ${sessionId}`);
    
    // Notify all viewers that the session is closed
    io.to(sessionId).emit("session-closed");
    
    // Clean up memory
    delete sessionPaths[sessionId];
    
    // Remove all users from the room
    io.in(sessionId).socketsLeave(sessionId);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});

// --- ROUTING ENDPOINT (Stayed Same) ---
app.get("/route-real", async (req, res) => {
  try {
    const { startLat, startLng, endLat, endLng, profile = "driving-car" } = req.query;
    if (!startLat || !startLng || !endLat || !endLng) {
      return res.status(400).json({ type: "VALIDATION_ERROR", message: "Missing coordinates." });
    }

    const API_KEY = process.env.OPENROUTESERVICE_KEY;
    const url = `https://api.openrouteservice.org/v2/directions/${profile}?api_key=${API_KEY}&start=${startLng},${startLat}&end=${endLng},${endLat}&extra_info=avgspeed`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.error) return res.status(400).json({ type: "ROUTING_ERROR", message: data.error.message });

    const feature = data.features[0];
    res.json({ 
      path: feature.geometry.coordinates.map(([lng, lat]) => [lat, lng]), 
      distance: feature.properties.summary.distance / 1000, 
      duration: feature.properties.summary.duration / 60, 
      speedInfo: feature.properties.extras?.avgspeed || null,
      type: "SUCCESS" 
    });
  } catch (err) {
    res.status(500).json({ type: "SERVER_ERROR", message: "Internal server error." });
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Session Server running on port ${PORT}`));