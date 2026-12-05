import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../lib/api.js';

/**
 * Connects a Socket.io client and wires event handlers.
 *  - token:     JWT for team members (omit for anonymous customers)
 *  - events:    { eventName: handler } - the SET of event names must stay constant; handlers may change freely
 *  - onConnect: called on every (re)connect with the socket - customers use it to (re)join their table room
 */
export function useSocket({ token, events = {}, onConnect } = {}) {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const eventsRef = useRef(events);
  const onConnectRef = useRef(onConnect);
  const eventNames = Object.keys(events).join('|');

  eventsRef.current = events;
  onConnectRef.current = onConnect;

  useEffect(() => {
    const socket = io(SOCKET_URL, { auth: token ? { token } : {}, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      onConnectRef.current?.(socket);
    });
    socket.on('disconnect', () => setConnected(false));

    eventNames
      .split('|')
      .filter(Boolean)
      .forEach((name) => socket.on(name, (...args) => eventsRef.current[name]?.(...args)));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, eventNames]);

  return { connected, socketRef };
}
