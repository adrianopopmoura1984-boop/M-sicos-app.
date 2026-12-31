// Palco Livre v7 — backup local do repertório neste aparelho.
// Lógica pura (sem DOM), testável em Node e no navegador.
//
// Cada biblioteca tem um marcador de versão (número que só cresce a cada
// alteração feita pelo usuário). O backup local guarda a biblioteca completa,
// a versão, a data/hora e a contagem de músicas.
//
// Regras ao receber a biblioteca do servidor:
// - Servidor com versão MAIOR que o backup: é alteração mais nova (ex.: música
//   excluída de propósito no outro aparelho) -> adota o servidor e atualiza
//   o backup, mesmo com menos músicas. Exclusão legítima não volta.
// - Backup com versão MAIOR que o servidor: o servidor voltou no tempo
//   (disco temporário do Render) ou a alteração local ainda não subiu ->
//   restaura o backup e envia de volta ao servidor. Se o servidor tem MENOS
//   músicas, junta também qualquer música que só exista no servidor
//   (nunca perder música). Se o backup tem menos/igual, vale o backup exato
//   (exclusão/edição local mais nova não é desfeita).
// - Versões iguais: se o backup tem mais músicas, o servidor perdeu dados
//   sem mudar a versão -> restaura. Senão adota o servidor.
// - Sem backup: adota o servidor e cria o backup.
(function (global) {
  "use strict";
  function count(lib) {
    return lib && Array.isArray(lib.songs) ? lib.songs.length : 0;
  }
  function validLib(lib) {
    return !!lib && Array.isArray(lib.songs) && Array.isArray(lib.setlists);
  }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function makeBackup(library, version, nowIso) {
    return {
      library: clone(library),
      version: Number(version) || 0,
      songCount: count(library),
      savedAt: nowIso || new Date().toISOString(),
    };
  }
  function validBackup(b) {
    return !!b && validLib(b.library) && typeof b.version === "number";
  }

  // Junta músicas/listas que só existem no servidor (proteção contra perda).
  function mergeKeepingAll(backupLib, serverLib) {
    const merged = clone(backupLib);
    const songIds = new Set(merged.songs.map((s) => s.id));
    for (const s of serverLib.songs) {
      if (!songIds.has(s.id)) { merged.songs.push(clone(s)); songIds.add(s.id); }
    }
    const listIds = new Set(merged.setlists.map((l) => l.id));
    for (const l of serverLib.setlists) {
      if (!listIds.has(l.id)) merged.setlists.push(clone(l));
    }
    // listas só apontam para músicas existentes
    for (const l of merged.setlists) {
      l.songIds = (l.songIds || []).filter((id) => songIds.has(id));
    }
    return merged;
  }

  // Decide o que fazer com a biblioteca vinda do servidor.
  // Retorna {action: "adopt"|"restore", library, version, writeBackup, reason}
  function decide(serverLib, serverMeta, backup) {
    const serverVersion = serverMeta && typeof serverMeta.version === "number"
      ? serverMeta.version : 0;
    if (!validBackup(backup)) {
      return { action: "adopt", library: serverLib, version: serverVersion,
        writeBackup: true, reason: "sem-backup" };
    }
    const backupCount = count(backup.library);
    const serverCount = count(serverLib);
    if (serverVersion > backup.version) {
      return { action: "adopt", library: serverLib, version: serverVersion,
        writeBackup: true, reason: "servidor-mais-novo" };
    }
    if (backup.version > serverVersion) {
      const library = serverCount < backupCount
        ? mergeKeepingAll(backup.library, serverLib)
        : clone(backup.library);
      return { action: "restore", library, version: backup.version,
        writeBackup: true, reason: "backup-mais-novo" };
    }
    // versões iguais
    if (backupCount > serverCount) {
      return { action: "restore",
        library: mergeKeepingAll(backup.library, serverLib),
        version: backup.version, writeBackup: true,
        reason: "servidor-perdeu-musicas" };
    }
    return { action: "adopt", library: serverLib, version: serverVersion,
      writeBackup: serverCount >= backupCount, reason: "iguais" };
  }

  const api = { count, validLib, makeBackup, validBackup, mergeKeepingAll, decide };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PalcoBackup = api;
})(typeof window !== "undefined" ? window : globalThis);
