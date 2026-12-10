'use strict';
// ══════════════════════════════════
// BACKUP / RESTORE
// ══════════════════════════════════
function exportBackup() {
  const data = JSON.stringify(D, null, 2);
  const blob = new Blob([data], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'apex-backup-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
  URL.revokeObjectURL(url);
  toast(lang==='pt'?'Backup exportado!':'Backup exported!');
}

function importBackup(event) {
  const file = event.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      Object.assign(D, parsed);
      save();
      location.reload();
    } catch(err) {
      toast(lang==='pt'?'Arquivo inválido':'Invalid file');
    }
  };
  reader.readAsText(file);
}
