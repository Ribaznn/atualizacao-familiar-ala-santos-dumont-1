/**
 * Atualização Familiar — Ala Santos Dumont 1
 * Recebe os cadastros dos líderes e as respostas das famílias do site e
 * grava nesta planilha. Cada distrito ganha uma planilha própria, que é
 * compartilhada só com o líder (e assistentes) daquele distrito, depois
 * que você marca "Aprovado" e usa o menu "Liberar acesso".
 * Instalação: veja COMO-INSTALAR.md.
 */

const ABA_LIDERES = 'Líderes';
const ABA_RESPOSTAS = 'Respostas';
const NOMES_DISTRITOS = { 1: 'Centro Barra', 2: "Olhos d'Água", 3: 'Centro Aracaju', 4: 'Industrial', 5: '18 do Forte', 6: 'Japãozinho', 7: 'Porto Dantas' };

const CAB_LIDERES = ['Data do cadastro', 'Distrito', 'Nome do líder', 'E-mail', 'WhatsApp', 'Assistentes', 'E-mails dos assistentes',
  'Código do link', 'Link para as famílias', 'Aprovado', 'Acesso liberado em', 'Observação'];
const CAB_RESPOSTAS = ['Data do envio', 'Distrito', 'Líder (pelo link)', 'Código do link', 'Responsável', 'Nascimento', 'Idade', 'Estado civil', 'Telefone',
  'Cônjuge', 'Nascimento do cônjuge', 'Filhos (nome — nascimento)', 'Pessoas no lar', 'Outros moradores (nome — relação — nascimento)',
  'Deficiência / comorbidade / espectro', 'Medicações (pessoa: remédio, dosagem — uso diário)', 'Autorização'];

// ---------------- Menu ----------------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Atualização Familiar')
    .addItem('1. Preparar planilha', 'preparar')
    .addItem('2. Liberar acesso dos líderes aprovados', 'liberarAcessos')
    .addToUi();
}

function preparar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('MESTRE_ID', ss.getId());
  const l = aba_(ss, ABA_LIDERES, CAB_LIDERES);
  aba_(ss, ABA_RESPOSTAS, CAB_RESPOSTAS);
  const sobra = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (sobra && ss.getSheets().length > 2) ss.deleteSheet(sobra);
  try { SpreadsheetApp.getUi().alert('Planilha pronta. Agora faça a implantação como App da Web (veja COMO-INSTALAR.md).'); } catch (e) {}
}

// ---------------- Web ----------------
function doGet() { return json_({ ok: true, servico: 'Atualização Familiar' }); }

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (d.tipo === 'lider') salvarLider_(d);
      else if (d.tipo === 'familia') salvarFamilia_(d);
      else throw new Error('Tipo de envio desconhecido.');
    } finally { lock.releaseLock(); }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, erro: String(err && err.message || err) });
  }
}

// ---------------- Líder ----------------
function salvarLider_(d) {
  const dist = distrito_(d.distrito);
  if (!dist) throw new Error('Distrito inválido.');
  const nome = txt_(d.nome, 120), email = txt_(d.email, 120).toLowerCase();
  if (!nome || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Nome ou e-mail inválido.');
  const assist = (d.assistentes || []).slice(0, 10).map(a => ({ nome: txt_(a.nome, 120), email: txt_(a.email, 120).toLowerCase() })).filter(a => a.nome);
  const ss = mestre_();
  const l = aba_(ss, ABA_LIDERES, CAB_LIDERES);
  const lin = gravar_(l, [new Date(), rotDist_(dist), nome, email, txt_(d.telefone, 40),
    assist.map(a => a.nome).join('\n'), assist.map(a => a.email).filter(Boolean).join('\n'),
    txt_(d.token, 20), txt_(d.link, 300), false, '', '']);
  l.getRange(lin, CAB_LIDERES.indexOf('Aprovado') + 1).insertCheckboxes();

  const dono = Session.getEffectiveUser().getEmail();
  if (dono) MailApp.sendEmail({
    to: dono,
    subject: 'Novo líder cadastrado — Distrito ' + rotDist_(dist),
    htmlBody: '<p><b>' + h_(nome) + '</b> (' + h_(email) + ') se cadastrou como líder do <b>Distrito ' + h_(rotDist_(dist)) + '</b>.</p>' +
      (assist.length ? '<p>Assistentes: ' + assist.map(a => h_(a.nome)).join(', ') + '</p>' : '') +
      '<p>Se estiver certo, abra a planilha, marque <b>Aprovado</b> na linha dele e use o menu <b>Atualização Familiar → Liberar acesso</b>.</p>' +
      '<p><a href="' + ss.getUrl() + '">Abrir a planilha</a></p>'
  });
}

function liberarAcessos() {
  const ss = mestre_();
  const l = aba_(ss, ABA_LIDERES, CAB_LIDERES);
  const n = ultimaLinha_(l) - 1;
  if (n < 1) { SpreadsheetApp.getActive().toast('Nenhum líder cadastrado ainda.'); return; }
  const dados = l.getRange(2, 1, n, CAB_LIDERES.length).getValues();
  const c = nome => CAB_LIDERES.indexOf(nome);
  let liberados = 0; const erros = [];
  dados.forEach((r, i) => {
    if (r[c('Aprovado')] !== true || r[c('Acesso liberado em')]) return;
    const dist = Number(String(r[c('Distrito')]).slice(0, 2));
    if (!distrito_(dist)) { erros.push('Linha ' + (i + 2) + ': distrito inválido'); return; }
    const planilha = planilhaDistrito_(dist);
    const emails = [String(r[c('E-mail')])].concat(String(r[c('E-mails dos assistentes')] || '').split(/\s+/)).map(s => s.trim().toLowerCase()).filter(Boolean);
    const ok = [];
    emails.forEach(em => { try { planilha.addViewer(em); ok.push(em); } catch (e) { erros.push(em + ': ' + e.message); } });
    if (ok.length) {
      MailApp.sendEmail({
        to: ok.join(','),
        subject: 'Acesso liberado — Atualização Familiar, Distrito ' + rotDist_(dist),
        htmlBody: '<p>Olá! Seu acesso às respostas da Atualização Familiar do <b>Distrito ' + h_(rotDist_(dist)) + '</b> foi liberado.</p>' +
          '<p><a href="' + planilha.getUrl() + '">Abrir a planilha do distrito</a> (entre com este e-mail do Google).</p>' +
          '<p>Link para enviar às famílias: <a href="' + h_(r[c('Link para as famílias')]) + '">' + h_(r[c('Link para as famílias')]) + '</a></p>' +
          '<p>Estas informações são pessoais e de saúde: use somente para o cuidado das famílias e não repasse.</p>'
      });
      l.getRange(i + 2, c('Acesso liberado em') + 1).setValue(new Date());
      l.getRange(i + 2, c('Observação') + 1).setValue('Liberado para: ' + ok.join(', '));
      liberados++;
    }
  });
  const msg = liberados + ' líder(es) liberado(s).' + (erros.length ? ' Problemas: ' + erros.join(' · ') : '');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

// ---------------- Família ----------------
function salvarFamilia_(d) {
  if (!d.consentimento) throw new Error('É preciso marcar a autorização.');
  const r = d.responsavel || {};
  const nome = txt_(r.nome, 120);
  if (!nome) throw new Error('Nome do responsável em branco.');
  const dist = distrito_(d.distrito);
  const lista = (arr, f) => (arr || []).slice(0, 30).map(f).filter(Boolean).join('\n');
  const linha = [
    new Date(), dist ? rotDist_(dist) : 'A confirmar', txt_(d.liderNome, 60), txt_(d.lider, 20),
    nome, dataBR_(r.nascimento), idade_(r.nascimento), txt_(r.estadoCivil, 30), txt_(r.telefone, 40),
    d.conjuge ? txt_(d.conjuge.nome, 120) : '', d.conjuge ? dataBR_(d.conjuge.nascimento) : '',
    d.temFilhos === 'Sim' ? lista(d.filhos, f => txt_(f.nome, 120) && txt_(f.nome, 120) + ' — ' + dataBR_(f.nascimento) + (f.moraNoLar === 'Não' ? ' (não mora no lar)' : '')) : 'Não tem filhos',
    Number(d.moradores) || '',
    d.temOutros === 'Sim' ? lista(d.outros, o => txt_(o.nome, 120) && txt_(o.nome, 120) + ' — ' + txt_(o.relacao, 60) + ' — ' + dataBR_(o.nascimento)) : 'Não',
    d.temSaude === 'Sim' ? lista(d.saude, s => txt_(s.pessoa, 120) && txt_(s.pessoa, 120) + ': ' + txt_(s.condicao, 200) + ' — ' + txt_(s.detalhes, 2000)) : 'Não',
    d.temMedicacao === 'Sim' ? lista(d.medicacoes, m => txt_(m.pessoa, 120) && txt_(m.pessoa, 120) + ': ' + txt_(m.medicamento, 120) + ', ' + txt_(m.dosagem, 60) + ' — ' + txt_(m.uso, 300)) : 'Não',
    'Sim'
  ];
  const ss = mestre_();
  gravar_(aba_(ss, ABA_RESPOSTAS, CAB_RESPOSTAS), linha);
  if (!dist) return;
  const pd = planilhaDistrito_(dist);
  gravar_(pd.getSheets()[0], linha);

  // Aviso por e-mail aos líderes aprovados do distrito (sem dados pessoais no e-mail)
  const l = aba_(ss, ABA_LIDERES, CAB_LIDERES);
  const n = ultimaLinha_(l) - 1;
  if (n < 1) return;
  const c = nome => CAB_LIDERES.indexOf(nome);
  const para = l.getRange(2, 1, n, CAB_LIDERES.length).getValues()
    .filter(x => x[c('Aprovado')] === true && x[c('Acesso liberado em')] && Number(String(x[c('Distrito')]).slice(0, 2)) === dist)
    .map(x => String(x[c('E-mail')]).trim()).filter(Boolean);
  if (para.length) MailApp.sendEmail({
    to: Array.from(new Set(para)).join(','),
    subject: 'Nova atualização familiar — Distrito ' + rotDist_(dist),
    htmlBody: '<p>A família de <b>' + h_(nome.split(' ')[0]) + '</b> enviou a atualização familiar.</p><p><a href="' + pd.getUrl() + '">Abrir a planilha do distrito</a></p>'
  });
}

// ---------------- Apoio ----------------
function mestre_() {
  const id = PropertiesService.getScriptProperties().getProperty('MESTRE_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function planilhaDistrito_(dist) {
  const props = PropertiesService.getScriptProperties();
  const chave = 'DIST_' + dist;
  const id = props.getProperty(chave);
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* apagada: cria de novo */ } }
  const ss = SpreadsheetApp.create('Atualização Familiar — Distrito ' + rotDist_(dist));
  const sh = ss.getSheets()[0]; sh.setName('Respostas');
  aba_(ss, 'Respostas', CAB_RESPOSTAS);
  try {
    const pasta = DriveApp.getFileById(mestre_().getId()).getParents();
    if (pasta.hasNext()) DriveApp.getFileById(ss.getId()).moveTo(pasta.next());
  } catch (e) { /* fica na raiz do Drive */ }
  props.setProperty(chave, ss.getId());
  return ss;
}

function aba_(ss, nome, cab) {
  let sh = ss.getSheetByName(nome);
  if (!sh) sh = ss.insertSheet(nome);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setBackground('#006184').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, cab.length, 170);
  }
  return sh;
}

// Última linha preenchida olhando só a coluna A (caixas de seleção vazias não contam)
function ultimaLinha_(sh) {
  const n = sh.getLastRow();
  if (n < 2) return n;
  const col = sh.getRange(1, 1, n, 1).getValues();
  for (let i = col.length - 1; i >= 0; i--) if (col[i][0] !== '' && col[i][0] !== null) return i + 1;
  return 1;
}

function gravar_(sh, linha) {
  const lin = ultimaLinha_(sh) + 1;
  if (lin > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
  sh.getRange(lin, 1, 1, linha.length).setValues([linha]).setWrap(true).setVerticalAlignment('top');
  return lin;
}

// Uso único: tira as linhas vazias que ficaram entre o cabeçalho e os cadastros.
function arrumarLinhasVazias() {
  [ABA_LIDERES, ABA_RESPOSTAS].forEach(nome => {
    const sh = mestre_().getSheetByName(nome); if (!sh) return;
    const v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    let fim = -1;
    for (let i = v.length - 1; i >= 0; i--) {
      const vazia = i >= 1 && (v[i][0] === '' || v[i][0] === null);
      if (vazia && fim < 0) fim = i;
      if (!vazia && fim >= 0) { sh.deleteRows(i + 2, fim - i); fim = -1; }
    }
  });
}

function distrito_(v) { const n = Number(v); return NOMES_DISTRITOS[n] ? n : 0; }
function rotDist_(n) { return ('0' + n).slice(-2) + ' — ' + NOMES_DISTRITOS[n]; }

// Texto limpo e sem fórmulas (evita que algo digitado vire fórmula na planilha)
function txt_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max || 500);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function h_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function dataBR_(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
function idade_(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); if (!m) return '';
  const hoje = new Date(); let a = hoje.getFullYear() - m[1];
  if (hoje.getMonth() + 1 < +m[2] || (hoje.getMonth() + 1 === +m[2] && hoje.getDate() < +m[3])) a--;
  return a >= 0 && a < 130 ? a : '';
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
