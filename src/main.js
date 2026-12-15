import './style.css';
import { App } from './app.js';

const canvas = document.getElementById('view');
const ui = document.getElementById('ui');

function fail(message) {
  const el = document.createElement('div');
  el.id = 'fatal';
  el.textContent = message;
  document.body.append(el);
}

try {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('webgl2');
  window.__ocean = new App(canvas, ui);
} catch (e) {
  console.error(e);
  fail(e.message === 'webgl2'
    ? 'This ocean needs WebGL 2, which this browser or device is not providing. A current Chrome, Edge, Firefox or Safari on a computer with working graphics drivers will run it.'
    : 'The ocean could not start. Reloading the page usually fixes this; the console has the details.');
}
