import {setupInstall} from './components/install.js';
import {setupShare} from './components/share.js';
import {setupContact} from './components/contact.js';
import {setupUpdate} from './components/update.js';
const connection=document.getElementById('connection');
function showConnection(){if(connection)connection.textContent=navigator.onLine?'Con conexión':'Sin conexión · modo local';}
window.addEventListener('online',showConnection);window.addEventListener('offline',showConnection);showConnection();setupInstall();setupShare();setupContact();
void setupUpdate({beforeApply:async()=>typeof window.resonanciaBeforeUpdate==='function'&&await window.resonanciaBeforeUpdate()});
