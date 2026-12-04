import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "../api.js";
import { connectSocket } from "../socket.js";

/**
 * All chat logic for the current assistant: the chat list, the open conversation,
 * sending messages (live over a WebSocket, or plain HTTP as a fallback), and ratings.
 *
 * Message objects in `messages` look like:
 *   { _id?, clientId?, role: "user" | "model", content, blocked?, cached?, rating?, streaming?, createdAt }
 * `clientId` exists only for messages created in this browser session; it keeps React's list keys stable
 * when a temporary message is swapped for the saved one coming back from the server.
 */
export function useChat({ domainId, defaultStyle, onAuthError }) {
  const [chats, setChats] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [style, setStyle] = useState(defaultStyle);
  const [inflightDomain, setInflightDomain] = useState(null); // which assistant is waiting for a reply
  const [error, setError] = useState("");
  const [live, setLive] = useState(false); // is the WebSocket connected?

  // Refs hold the latest values for code that runs later (socket events, slow responses).
  const domainRef = useRef(domainId); // assistant currently on screen
  const inflightRef = useRef(null); // { clientId, domain, viaSocket, resolve } of the message being answered
  const socketRef = useRef(null);
  const defaultStyleRef = useRef(defaultStyle);
  const onAuthErrorRef = useRef(onAuthError);
  defaultStyleRef.current = defaultStyle;
  onAuthErrorRef.current = onAuthError;

  const sending = inflightDomain !== null && inflightDomain === domainId;

  const refreshChats = useCallback(async (domain) => {
    try {
      const list = await api.listChats(domain);
      if (domainRef.current === domain) setChats(list);
    } catch (err) {
      if (domainRef.current === domain) setError(err.message);
    }
  }, []);

  // Ends the message that is currently waiting for a reply, successfully ({ data }) or not ({ error }).
  const settle = useCallback(
    (clientId, { data, error: failure }) => {
      const current = inflightRef.current;
      if (!current || current.clientId !== clientId) return; // a late or duplicate event: ignore

      inflightRef.current = null;
      setInflightDomain(null);

      // If the user switched assistant meanwhile, the answer is saved on the server but not shown here.
      if (domainRef.current === current.domain) {
        if (data) {
          setChatId(data.chat.id);
          setMessages((list) =>
            list.map((m) => {
              if (m.clientId === `${clientId}-u`) return { ...data.userMessage, clientId: m.clientId };
              if (m.clientId === `${clientId}-b`) return { ...data.reply, clientId: m.clientId };
              return m;
            })
          );
          refreshChats(current.domain);
        } else {
          // Remove the unsent question and the empty reply, and show why
          setMessages((list) => list.filter((m) => !m.clientId?.startsWith(clientId)));
          setError(failure);
        }
      }

      current.resolve?.(Boolean(data));
    },
    [refreshChats]
  );

  // ---- WebSocket connection (opens when the chat screen opens, closes when it closes) ----
  useEffect(() => {
    const socket = connectSocket(api.getToken());
    socketRef.current = socket;

    socket.on("connect", () => setLive(true));

    socket.on("disconnect", () => {
      setLive(false);
      const current = inflightRef.current;
      if (current?.viaSocket) settle(current.clientId, { error: "Connection lost. Please try again." });
    });

    // Could not connect. If it is because the login is no longer valid, log out; otherwise just use HTTP.
    socket.on("connect_error", (err) => {
      setLive(false);
      if (/log in|session|account/i.test(err.message)) onAuthErrorRef.current?.();
    });

    // A piece of the reply arrived: add it to the bubble that is being written.
    socket.on("chat:chunk", ({ clientId, text }) => {
      const current = inflightRef.current;
      if (!current || current.clientId !== clientId || domainRef.current !== current.domain) return;
      setMessages((list) =>
        list.map((m) => (m.clientId === `${clientId}-b` ? { ...m, content: m.content + text } : m))
      );
    });

    socket.on("chat:done", (data) => settle(data.clientId, { data }));
    socket.on("chat:error", (data) => settle(data.clientId, { error: data.error }));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [settle]);

  // ---- When the assistant changes, start fresh and load its chat list ----
  useEffect(() => {
    domainRef.current = domainId;
    setChatId(null);
    setMessages([]);
    setChats([]);
    setError("");
    setStyle(defaultStyleRef.current);
    if (domainId) refreshChats(domainId);
  }, [domainId, refreshChats]);

  const newChat = useCallback(() => {
    setChatId(null);
    setMessages([]);
    setError("");
    setStyle(defaultStyleRef.current);
  }, []);

  const selectChat = useCallback(async (id) => {
    setError("");
    try {
      const chat = await api.getChat(id);
      if (domainRef.current === chat.domain) {
        setChatId(chat._id);
        setMessages(chat.messages);
        setStyle(chat.style ?? defaultStyleRef.current);
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const removeChat = useCallback(
    async (id) => {
      if (!window.confirm("Delete this chat?")) return;
      try {
        await api.deleteChat(id);
        setChats((list) => list.filter((c) => c._id !== id));
        if (id === chatId) newChat();
      } catch (err) {
        setError(err.message);
      }
    },
    [chatId, newChat]
  );

  // Returns a promise: true when the message was answered, false when it failed
  // (so the input box knows whether to clear itself or give the text back).
  const send = useCallback(
    (text) => {
      if (inflightRef.current) {
        setError("Please wait for the current reply to finish.");
        return Promise.resolve(false);
      }

      const domain = domainRef.current;
      const clientId = crypto.randomUUID();
      const now = new Date().toISOString();
      const socket = socketRef.current;
      const viaSocket = Boolean(socket?.connected);

      setError("");
      setInflightDomain(domain);

      // Show the question right away, plus an empty reply bubble that fills up as text arrives.
      setMessages((list) => [
        ...list,
        { clientId: `${clientId}-u`, role: "user", content: text, createdAt: now },
        { clientId: `${clientId}-b`, role: "model", content: "", streaming: true, createdAt: now },
      ]);

      return new Promise((resolve) => {
        inflightRef.current = { clientId, domain, viaSocket, resolve };

        if (viaSocket) {
          socket.emit("chat:send", { clientId, domain, chatId, message: text, style });
        } else {
          api
            .sendMessage({ domain, chatId, message: text, style })
            .then((data) => settle(clientId, { data }))
            .catch((err) => settle(clientId, { error: err.message }));
        }
      });
    },
    [chatId, style, settle]
  );

  // Thumbs up / down. Clicking the same thumb again removes the rating.
  const rate = useCallback(
    async (messageId, value) => {
      const previous = messages.find((m) => m._id === messageId)?.rating ?? 0;
      const next = previous === value ? 0 : value;
      const setRating = (rating) =>
        setMessages((list) => list.map((m) => (m._id === messageId ? { ...m, rating } : m)));

      setRating(next); // update the screen immediately...
      try {
        await api.rateMessage(chatId, messageId, next);
      } catch (err) {
        setRating(previous); // ...and undo it if the server refused
        setError(err.message);
      }
    },
    [chatId, messages]
  );

  return {
    chats,
    chatId,
    messages,
    style,
    setStyle,
    sending,
    error,
    setError,
    live,
    send,
    newChat,
    selectChat,
    removeChat,
    rate,
  };
}
