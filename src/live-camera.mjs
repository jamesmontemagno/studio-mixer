const stopTracks = stream => stream?.getTracks().forEach(track => track.stop());

function cameraError(error) {
  switch (error.name) {
    case 'NotAllowedError': return 'Camera access was denied. Allow camera access in your browser and try again.';
    case 'NotFoundError': return 'No camera was found. Connect a camera and try again.';
    case 'OverconstrainedError': return 'That camera is unavailable. Choose another device.';
    case 'NotReadableError': return 'The camera could not be opened. Check whether another app is using it.';
    default: return `Could not start the camera: ${error.message}`;
  }
}

export class LiveCamera {
  constructor({ media, video, update }) {
    this.media = media;
    this.video = video;
    this.update = update;
    this.devices = [];
    this.request = 0;
  }

  async start(device = '') {
    this.stop();
    const request = this.request;
    if (!this.media?.getUserMedia) {
      this.update('Live camera requires a browser that allows camera access on this page. Try localhost or HTTPS.');
      return;
    }
    this.update('Waiting for camera access…', true);
    try {
      const stream = await this.media.getUserMedia({
        audio: false,
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: { ideal: 16 / 9 },
          ...(device ? { deviceId: { exact: device } } : {}) }
      });
      if (request !== this.request) {
        stopTracks(stream);
        return;
      }
      this.stream = stream;
      const [track] = stream.getVideoTracks();
      track.addEventListener('ended', () => {
        if (request === this.request) this.stop('Camera disconnected. Choose a camera and try again.');
      });
      this.video.srcObject = stream;
      await this.video.play();
      if (request !== this.request) return;
      this.active = true;
      this.device = track.getSettings().deviceId ?? device;
      this.update('Camera live. Video stays on this device.');
      try {
        const devices = await this.media.enumerateDevices();
        if (request !== this.request) return;
        this.devices = devices.filter(item => item.kind === 'videoinput' && item.deviceId);
        this.update('Camera live. Video stays on this device.');
      } catch {
        if (request === this.request) this.update('Camera live, but the browser could not list other cameras.');
      }
    } catch (error) {
      if (request === this.request) this.stop(cameraError(error));
    }
  }

  stop(message = 'Camera off. Start it to list available devices.') {
    this.request++;
    stopTracks(this.stream);
    this.stream = null;
    this.video.srcObject = null;
    this.active = false;
    this.update(message);
  }
}
