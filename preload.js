const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('desk',{send:(...a)=>ipcRenderer.send('desk',...a),receive:f=>ipcRenderer.on('desk',(_, ...a)=>f(...a))})
