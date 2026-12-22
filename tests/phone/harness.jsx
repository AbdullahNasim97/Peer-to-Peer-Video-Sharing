// Runs the phone app's real state, signaling and WebRTC code without its screens.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { NearcastProvider, useNearcast } from '../../mobile/src/context/NearcastContext';

function Probe() {
  const phone = useNearcast();
  const video = React.useRef(null);
  React.useEffect(() => {
    window.phone = phone;
    if (video.current && video.current.srcObject !== phone.remoteVideoStream) {
      video.current.srcObject = phone.remoteVideoStream;
    }
  });
  return <video ref={video} autoPlay muted playsInline />;
}

const root = document.createElement('div');
document.documentElement.append(root);
createRoot(root).render(<NearcastProvider><Probe /></NearcastProvider>);
