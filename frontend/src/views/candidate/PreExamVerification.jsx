import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, LinearProgress, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as tf from '@tensorflow/tfjs';
import * as faceDetection from '@tensorflow-models/face-detection';

const streamStore = window.__examStreams = window.__examStreams || {};

export default function PreExamVerification({ onVerified }) {
  const cameraVideo = useRef(null); const screenVideo = useRef(null); const audioContext = useRef(null);
  const [checks, setChecks] = useState({ camera: false, microphone: false, speaker: false, screen: false, internet: navigator.onLine });
  const [streams, setStreams] = useState({ camera: null, microphone: null, screen: null }); const [consent, setConsent] = useState(false); const [speakerConfirmed, setSpeakerConfirmed] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const setCheck = (name, value) => setChecks((old) => ({ ...old, [name]: value }));
  const runChecks = () => {
    setBusy(true); setError('');
    (async () => {
      try {
      const live = (stream, kind) => stream?.getTracks?.().some((track) => track.kind === kind && track.readyState === 'live');
      const camera = live(streamStore.camera, 'video') ? streamStore.camera : await navigator.mediaDevices.getUserMedia({ video: true });
      const microphone = live(streamStore.microphone, 'audio') ? streamStore.microphone : await navigator.mediaDevices.getUserMedia({ audio: true });
      const screen = live(streamStore.screen, 'video') ? streamStore.screen : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      setStreams({ camera, microphone, screen }); cameraVideo.current.srcObject = camera; screenVideo.current.srcObject = screen;
      streamStore.camera = camera; streamStore.microphone = microphone; streamStore.screen = screen;
      screen.getVideoTracks()[0].addEventListener('ended', () => setCheck('screen', false));
      setCheck('microphone', microphone.getAudioTracks().some((track) => track.readyState === 'live'));
      setCheck('camera', camera.getVideoTracks().some((track) => track.readyState === 'live')); setCheck('screen', screen.getVideoTracks().some((track) => track.readyState === 'live'));
      setCheck('internet', navigator.onLine);
      window.__aiModelPromise = window.__aiModelPromise || (async () => { try { if (tf.getBackend() !== 'webgl') await tf.setBackend('webgl').catch(() => tf.setBackend('cpu')); await tf.ready(); const [objectModel, detector] = await Promise.all([cocoSsd.load(), faceDetection.createDetector(faceDetection.SupportedModels.MediaPipeFaceDetector, { runtime: 'tfjs', modelType: 'short' })]); window.__aiModels = { objectModel, detector, backend: tf.getBackend() }; return window.__aiModels; } catch (aiError) { window.__aiModels = { ...(window.__aiModels || {}), lastError: aiError.message }; return null; } })();
      } catch (err) { setError(err.message || 'Complete the required verification checks before starting.'); }
      finally { setBusy(false); }
    })();
  };
  useEffect(() => { const online = () => setCheck('internet', true); const offline = () => setCheck('internet', false); window.addEventListener('online', online); window.addEventListener('offline', offline); return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); }; }, []);
  const playSpeakerTest = async () => { try { const context = audioContext.current || new AudioContext(); audioContext.current = context; const oscillator = context.createOscillator(); const gain = context.createGain(); gain.gain.value = 0.08; oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.35); setSpeakerConfirmed(false); setCheck('speaker', false); } catch { setError('Unable to play the speaker test. Check browser audio permissions and try again.'); } };
  const mandatoryChecks = ['camera', 'microphone', 'speaker', 'screen', 'internet'];
  const effectiveChecks = { ...checks, speaker: speakerConfirmed && checks.speaker };
  const blockingChecks = mandatoryChecks.filter((key) => !effectiveChecks[key]);
  if (!consent) blockingChecks.push('consent');
  const canContinue = blockingChecks.length === 0 && !busy;
  useEffect(() => { console.debug('[PreExamVerification] continue gate', { checks, speakerConfirmed, consent, busy, blockingChecks, canContinue }); }, [checks, speakerConfirmed, consent, busy, canContinue]);
  const verifyAndStart = () => { console.debug('[PreExamVerification] continue clicked', { checks, speakerConfirmed, consent, busy, blockingChecks, canContinue }); if (!canContinue) return; streamStore.camera = streams.camera; streamStore.microphone = streams.microphone; streamStore.screen = streams.screen; const fullscreenPromise = document.documentElement.requestFullscreen?.(); fullscreenPromise?.catch?.((fullscreenError) => console.warn('[PreExamVerification] fullscreen request unavailable', fullscreenError)); onVerified({ ...checks, speaker: true, ai: false, consent: true }); };
  return <Card><CardContent><Typography variant="h4" mb={1}>Pre-exam verification</Typography><Typography color="text.secondary" mb={2}>Webcam, screen and audio may be monitored during the assessment. No continuous recording is made; only event-based evidence may be captured.</Typography>{busy && <><LinearProgress sx={{ mb: 1 }} /><Typography variant="body2" color="text.secondary" mb={2}>Requesting the required permissions…</Typography></>}{error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}<Stack direction={{ xs: 'column', md: 'row' }} spacing={2}><Box><video ref={cameraVideo} autoPlay muted playsInline width="240" /><Typography variant="caption" display="block">Webcam preview</Typography></Box><Box><video ref={screenVideo} autoPlay muted playsInline width="240" /><Typography variant="caption" display="block">Screen preview</Typography></Box></Stack><List dense>{[['camera', 'Webcam permission and live preview'], ['microphone', 'Microphone permission and availability'], ['speaker', 'Speaker playback test'], ['screen', 'Entire-screen sharing'], ['internet', 'Internet connectivity']].map(([key, label]) => { const ready = checks[key]; return <ListItem key={key}><ListItemText primary={label} secondary={ready ? 'Passed' : 'Not passed'} /><Typography color={ready ? 'success.main' : 'error.main'}>{ready ? '✓' : '!'}</Typography></ListItem>; })}</List><Stack direction="row" spacing={2} alignItems="center"><Button variant="outlined" onClick={playSpeakerTest}>Play test sound</Button><FormControlLabel control={<Checkbox checked={speakerConfirmed} onChange={(event) => { setSpeakerConfirmed(event.target.checked); setCheck('speaker', event.target.checked); }} />} label="I can hear the test sound" /></Stack><FormControlLabel control={<Checkbox checked={consent} onChange={(event) => setConsent(event.target.checked)} />} label="I consent to the required monitoring checks and event-based snapshots." /><Stack direction="row" spacing={2}><Button variant="outlined" onClick={runChecks} disabled={busy}>Run verification / Retry</Button><Button variant="contained" onClick={verifyAndStart} disabled={!canContinue}>Continue to exam</Button></Stack></CardContent></Card>;
}
