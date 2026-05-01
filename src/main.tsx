import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SignalingProvider } from './context/SignalingContext'
import { RoomProvider } from './context/RoomContext'
import { NotificationProvider } from './context/NotificationContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotificationProvider>
      <SignalingProvider>
        <RoomProvider>
          <App />
        </RoomProvider>
      </SignalingProvider>
    </NotificationProvider>
  </StrictMode>,
)
