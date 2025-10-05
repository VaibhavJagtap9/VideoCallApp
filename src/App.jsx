import { useEffect, useRef, useState } from "react";

function App() {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pc = useRef(null);
  const ws = useRef(null);
  const [connected, setConnected] = useState(false);

  const signalingUrl = import.meta.env.VITE_SIGNALLING_SERVER_URL.replace("http", "ws");

  useEffect(() => {
    ws.current = new WebSocket(signalingUrl);

    ws.current.onopen = () => console.log("✅ Connected to signaling server");
    ws.current.onmessage = async (msg) => {
      const data = JSON.parse(msg.data);

      if (data.offer) {
        await pc.current.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await pc.current.createAnswer();
        await pc.current.setLocalDescription(answer);
        ws.current.send(JSON.stringify({ answer }));
      } else if (data.answer) {
        await pc.current.setRemoteDescription(new RTCSessionDescription(data.answer));
      } else if (data.iceCandidate) {
        try {
          await pc.current.addIceCandidate(data.iceCandidate);
        } catch (err) {
          console.error("Error adding received ICE candidate", err);
        }
      }
    };

    return () => ws.current.close();
  }, []);

  const startCall = async () => {
    pc.current = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    pc.current.onicecandidate = (event) => {
      if (event.candidate) {
        ws.current.send(JSON.stringify({ iceCandidate: event.candidate }));
      }
    };

    pc.current.ontrack = (event) => {
      remoteVideoRef.current.srcObject = event.streams[0];
    };

    const localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    localStream.getTracks().forEach((track) => pc.current.addTrack(track, localStream));
    localVideoRef.current.srcObject = localStream;

    const offer = await pc.current.createOffer();
    await pc.current.setLocalDescription(offer);
    ws.current.send(JSON.stringify({ offer }));

    setConnected(true);
  };

  const hangUp = () => {
    if (pc.current) {
      pc.current.close();
      pc.current = null;
      setConnected(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white">
      <h1 className="text-3xl font-bold mb-4">🎥 WebRTC Video Call</h1>

      <div className="flex gap-4 mb-6">
        <video ref={localVideoRef} autoPlay muted playsInline className="w-64 h-48 bg-black rounded-lg" />
        <video ref={remoteVideoRef} autoPlay playsInline className="w-64 h-48 bg-black rounded-lg" />
      </div>

      {!connected ? (
        <button
          onClick={startCall}
          className="bg-green-500 hover:bg-green-600 px-6 py-2 rounded-lg font-semibold"
        >
          Start Call
        </button>
      ) : (
        <button
          onClick={hangUp}
          className="bg-red-500 hover:bg-red-600 px-6 py-2 rounded-lg font-semibold"
        >
          Hang Up
        </button>
      )}
    </div>
  );
}

export default App;
