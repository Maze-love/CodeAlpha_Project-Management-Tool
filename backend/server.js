import http from "http";
import app from "./src/app.js";
import env from "./src/config/env.js";
import { initSocket } from "./src/sockets/socket.js";

const server = http.createServer(app);
initSocket(server);
server.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
});
