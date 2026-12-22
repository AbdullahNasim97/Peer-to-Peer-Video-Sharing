// Stands in for react-native-webrtc: the same API, provided by the browser.
export const { RTCPeerConnection, RTCIceCandidate, RTCSessionDescription, MediaStream } = window;
export const mediaDevices = navigator.mediaDevices;
