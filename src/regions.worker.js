import { regions } from './regions.js';
onmessage = e => { const { id, data, w, h } = e.data, r = regions(new Uint8ClampedArray(data), w, h); postMessage({ id, ...r }, [r.lab.buffer]); };
