import React, { createContext, useContext, useReducer } from 'react';

// Initial state matching the requested structure
const initialState = {
  roomId: '',
  username: '',
  isConnected: false,
  participants: [],
  error: null,
  messages: [],
  localStream: null
};

// Reducer supporting standard room / join actions
function roomReducer(state, action) {
  switch (action.type) {
    case 'JOIN_START':
      return {
        ...state,
        roomId: action.payload.roomId,
        username: action.payload.username,
        isConnected: false,
        error: null
      };
    case 'JOIN_SUCCESS':
      return {
        ...state,
        isConnected: true,
        participants: action.payload.participants || [],
        error: null
      };
    case 'JOIN_FAILURE':
      return {
        ...state,
        isConnected: false,
        error: action.payload
      };
    case 'LEAVE':
      return {
        ...initialState
      };
    case 'SET_LOCAL_STREAM':
      return {
        ...state,
        localStream: action.payload
      };
    case 'ADD_PARTICIPANT':
      // Avoid duplicate participants in the state
      if (state.participants.some(p => p.socketId === action.payload.socketId)) {
        return state;
      }
      return {
        ...state,
        participants: [...state.participants, action.payload]
      };
    case 'REMOVE_PARTICIPANT':
      return {
        ...state,
        participants: state.participants.filter(p => p.socketId !== action.payload)
      };
    case 'ADD_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, action.payload]
      };
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload
      };
    default:
      return state;
  }
}

const RoomContext = createContext(null);

export function RoomProvider({ children }) {
  const [state, dispatch] = useReducer(roomReducer, initialState);

  return (
    <RoomContext.Provider value={{ state, dispatch }}>
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom() {
  const context = useContext(RoomContext);
  if (!context) {
    throw new Error('useRoom must be used within a RoomProvider');
  }
  return context;
}

export { RoomContext };
