import { App } from './game/app.js';
const app = new App(window.BV_BASE || 'assets/'); window.__bv = app; app.boot().catch(e => console.error(e));
