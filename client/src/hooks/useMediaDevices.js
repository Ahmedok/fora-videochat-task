import { useState, useRef, useCallback } from 'react';

/**
 * Manages local media devices — camera and microphone.
 * Handles permission errors, device-not-found fallbacks, hardware-level video stop/restart,
 * and track-ended detection for mid-call device loss.
 *
 * @returns {{
 *   localStream: MediaStream | null,
 *   audioEnabled: boolean,
 *   videoEnabled: boolean,
 *   toggleAudio: () => void,
 *   toggleVideo: (peerConnections: React.MutableRefObject<Map<string, RTCPeerConnection>>) => Promise<void>,
 *   error: string | null,
 *   initMedia: () => Promise<MediaStream | null>
 * }}
 */
export default function useMediaDevices() {
  const localStreamRef = useRef(null);
  const [localStream, setLocalStream] = useState(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Attach an `onended` listener to every track so we detect mid-call device loss
   * (e.g. user unplugs webcam or headset).
   */
  const attachTrackEndedListeners = useCallback((stream) => {
    stream.getAudioTracks().forEach((track) => {
      track.onended = () => {
        setAudioEnabled(false);
      };
    });
    stream.getVideoTracks().forEach((track) => {
      track.onended = () => {
        setVideoEnabled(false);
      };
    });
  }, []);

  /**
   * Acquire user media. Falls back gracefully when only some device types are available.
   * @returns {Promise<MediaStream | null>}
   */
  const initMedia = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });

      localStreamRef.current = stream;
      setLocalStream(stream);
      setAudioEnabled(true);
      setVideoEnabled(true);
      setError(null);
      attachTrackEndedListeners(stream);
      return stream;
    } catch (err) {
      // If both were denied / not found, try partial fallbacks
      if (err.name === 'NotAllowedError') {
        setError('permission-denied');
        return null;
      }

      if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
        // Try audio-only
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          localStreamRef.current = audioStream;
          setLocalStream(audioStream);
          setAudioEnabled(true);
          setVideoEnabled(false);
          setError(null);
          attachTrackEndedListeners(audioStream);
          return audioStream;
        } catch (audioErr) {
          // Try video-only
          try {
            const videoStream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: true,
            });
            localStreamRef.current = videoStream;
            setLocalStream(videoStream);
            setAudioEnabled(false);
            setVideoEnabled(true);
            setError(null);
            attachTrackEndedListeners(videoStream);
            return videoStream;
          } catch {
            setError('no-devices');
            return null;
          }
        }
      }

      setError('no-devices');
      return null;
    }
  }, [attachTrackEndedListeners]);

  /**
   * Toggle microphone on/off (soft-mute via track.enabled — no hardware change).
   */
  const toggleAudio = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;
    setAudioEnabled(audioTrack.enabled);
  }, []);

  /**
   * Toggle camera on/off with full hardware stop.
   * When disabling: stops the video track (turns off camera light), removes it from
   * the local stream, and replaces it with null on every peer connection sender.
   * When enabling: re-acquires video via getUserMedia, adds the new track to the
   * local stream, and replaces the null sender track on every peer connection.
   *
   * @param {React.MutableRefObject<Map<string, RTCPeerConnection>>} peerConnections
   */
  const toggleVideo = useCallback(async (peerConnections) => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const currentVideoTrack = stream.getVideoTracks()[0];

    if (currentVideoTrack) {
      // --- Disable: stop hardware, remove track, notify peers ---
      currentVideoTrack.stop();
      stream.removeTrack(currentVideoTrack);

      if (peerConnections?.current) {
        peerConnections.current.forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video' || (s.track === null && s._kind === 'video'));
          // Fallback: find by matching the removed track or by kind
          const videoSender = sender || pc.getSenders().find((s) => s.track === currentVideoTrack);
          if (videoSender) {
            videoSender.replaceTrack(null);
            // Tag the sender so we can find it later when re-enabling
            videoSender._kind = 'video';
          }
        });
      }

      setVideoEnabled(false);
    } else {
      // --- Enable: re-acquire camera, add track, notify peers ---
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newVideoTrack = newStream.getVideoTracks()[0];

        stream.addTrack(newVideoTrack);

        // Listen for unexpected device loss on the new track
        newVideoTrack.onended = () => {
          setVideoEnabled(false);
        };

        if (peerConnections?.current) {
          peerConnections.current.forEach((pc) => {
            const videoSender = pc.getSenders().find((s) => s._kind === 'video' || s.track?.kind === 'video');
            if (videoSender) {
              videoSender.replaceTrack(newVideoTrack);
            }
          });
        }

        setVideoEnabled(true);
      } catch {
        setError('no-devices');
      }
    }
  }, []);

  return {
    localStream,
    localStreamRef,
    audioEnabled,
    videoEnabled,
    toggleAudio,
    toggleVideo,
    error,
    initMedia,
  };
}
