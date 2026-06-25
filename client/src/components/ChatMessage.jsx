import React from 'react';

export default function ChatMessage({ message }) {
  const { sender, text, timestamp, isSystem } = message;

  if (isSystem) {
    return (
      <div className="chat-message system">
        <span className="message-text">{text}</span>
      </div>
    );
  }

  const formattedTime = new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="chat-message">
      <div className="message-header">
        <span className="sender">{sender}</span>
        <span className="time">{formattedTime}</span>
      </div>
      <div className="message-text">{text}</div>
    </div>
  );
}
