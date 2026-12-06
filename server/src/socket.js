import { Server } from 'socket.io';
import Table from './models/Table.js';
import { corsOrigin } from './config/env.js';
import { resolveUserFromToken } from './middleware/auth.js';
import { rooms } from './utils/helpers.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: corsOrigin, credentials: true },
  });

  // Optional auth: staff/kitchen/admin send a JWT; customers connect anonymously.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      socket.data.user = token ? await resolveUserFromToken(token) : null;
      next();
    } catch (err) {
      next(err);
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;

    // Authenticated team members are placed in their restaurant's rooms (derived from the verified JWT).
    if (user?.restaurantId) {
      if (user.role === 'kitchen' || user.role === 'admin') socket.join(rooms.kitchen(user.restaurantId));
      if (user.role === 'staff' || user.role === 'admin') socket.join(rooms.staff(user.restaurantId));
    }

    // Customers join their table room by proving they hold the table's QR token.
    socket.on('table:join', async (payload, ack) => {
      try {
        const qrToken = typeof payload?.qrToken === 'string' ? payload.qrToken : '';
        const table = qrToken ? await Table.findOne({ qrToken }).lean() : null;
        if (!table) return ack?.({ ok: false, message: 'Invalid table' });

        for (const room of socket.rooms) {
          if (room.startsWith('table_')) socket.leave(room);
        }
        socket.join(rooms.table(table._id, table.activeSessionId));
        ack?.({ ok: true, sessionId: table.activeSessionId });
      } catch {
        ack?.({ ok: false, message: 'Could not join table room' });
      }
    });
  });

  return io;
}

export const getIO = () => io;

const emit = (room, event, payload) => {
  if (io) io.to(room).emit(event, payload);
};

export const emitToKitchen = (restaurantId, event, payload) => emit(rooms.kitchen(restaurantId), event, payload);
export const emitToStaff = (restaurantId, event, payload) => emit(rooms.staff(restaurantId), event, payload);
/** One emit to both team rooms: sockets in both (admins) receive it only once. */
export const emitToTeam = (restaurantId, event, payload) => {
  if (io) io.to(rooms.kitchen(restaurantId)).to(rooms.staff(restaurantId)).emit(event, payload);
};
export const emitToTable = (tableId, sessionId, event, payload) => emit(rooms.table(tableId, sessionId), event, payload);

/** Broadcast a menu change to kitchen, staff and every active customer table room of the restaurant. */
export async function emitMenuUpdated(restaurantId, item) {
  if (!io) return;
  const payload = { item };
  emitToTeam(restaurantId, 'menu:updated', payload);
  const tables = await Table.find({ restaurantId }).select('_id activeSessionId').lean();
  for (const t of tables) emitToTable(t._id, t.activeSessionId, 'menu:updated', payload);
}

export function emitTableUpdated(table) {
  emitToStaff(table.restaurantId, 'table:updated', { table });
}

export function emitTableDeleted(restaurantId, tableId) {
  emitToStaff(restaurantId, 'table:deleted', { tableId: String(tableId) });
}

/** Broadcast Start/End of day status to team and all active customer table rooms. */
export async function emitDayStatusUpdated(restaurantId, payload) {
  if (!io) return;
  emitToTeam(restaurantId, 'restaurant:day_updated', payload);
  const tables = await Table.find({ restaurantId }).select('_id activeSessionId').lean();
  for (const t of tables) emitToTable(t._id, t.activeSessionId, 'restaurant:day_updated', payload);
}

/** Sends `session:cleared` to the old room then evicts every socket from it. */
export async function closeSessionRoom(tableId, sessionId) {
  if (!io) return;
  const room = rooms.table(tableId, sessionId);
  io.to(room).emit('session:cleared', { tableId: String(tableId) });
  io.in(room).socketsLeave(room);
}
