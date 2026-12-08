const key = 'domi-learning-v1';
const labels = {mistake:'数学学习',english:'英语学习',other:'语文学习'};
const byId = id => document.getElementById(id);
const editor = byId('editor');
const form = byId('form');
const fields = form.elements;
let records = [];
let filter = 'all';
let editing;
let photo;
function notice(message) {
  byId('notice').textContent = message;
  byId('notice').hidden = !message;
}
try { records = JSON.parse(localStorage.getItem(key) || '[]').filter(valid); }
catch { notice('无法读取本机记录。可尝试导入已有备份。'); }

function valid(row) {
  return row && ['id','title','date','body','reason','practice','photo'].every(k => typeof row[k] === 'string')
    && Object.hasOwn(labels,row.type) && typeof row.mastered === 'boolean'
    && /^\d{4}-\d{2}-\d{2}$/.test(row.date)
    && (!row.photo || /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(row.photo));
}
function save(next) {
  localStorage.setItem(key,JSON.stringify(next));
  records = next;
  render();
}
function node(tag,content,className) {
  const el = document.createElement(tag);
  el.textContent = content;
  if (className) el.className = className;
  return el;
}
function button(name,action,className) {
  const el = node('button',name,className);
  el.addEventListener('click',action);
  return el;
}
function render() {
  byId('total').textContent = records.length;
  byId('review').textContent = records.filter(r => r.type === 'mistake' && !r.mastered).length;
  byId('mastered').textContent = records.filter(r => r.type === 'mistake' && r.mastered).length;
  const query = byId('search').value.trim().toLowerCase();
  const shown = records.filter(r => (filter === 'all' || r.type === filter) &&
    [r.title,r.body,r.reason,r.practice].join(' ').toLowerCase().includes(query))
    .sort((a,b) => b.date.localeCompare(a.date));
  const list = byId('list');
  list.replaceChildren();
  if (!shown.length) {
    const empty = node('div','','panel empty');
    empty.append(node('p',records.length ? '没有符合条件的记录。' : '还没有网页记录，先记下今天学到的内容吧。'));
    if (!records.length) {
      empty.append(button('添加第一条记录',() => openEditor(),'primary'));
      const original = node('a','查看已有 Word 错题本');
      original.href = 'https://chatgpt.com/library?file_id=libfile_1b58b91692788191a92c761acff0b051&account_id=personal';
      original.target = '_blank';
      original.rel = 'noopener';
      const note = node('small','');
      note.append(original);
      empty.append(note);
    }
    list.append(empty);
  }
  for (const record of shown) {
    const card = node('article','');
    const status = record.type === 'mistake' ? (record.mastered ? ' · 已掌握' : ' · 待复习') : '';
    card.append(node('div',record.date+' · '+labels[record.type]+status,'meta'),node('h3',record.title));
    if (record.body) card.append(node('p',record.body));
    if (record.reason) card.append(node('p','错因与订正：'+record.reason));
    if (record.practice) card.append(node('p','变式练习：'+record.practice));
    if (record.photo) {
      const image = node('img','');
      image.src = record.photo;
      image.alt = '题目原图';
      image.loading = 'lazy';
      card.append(image);
    }
    const actions = node('div','','actions');
    if (record.type === 'mistake') actions.append(button(record.mastered ? '改为待复习' : '标记已掌握',() => {
      try { save(records.map(r => r.id === record.id ? {...r,mastered:!r.mastered} : r)); notice('复习状态已更新。'); }
      catch { notice('保存失败，请检查浏览器存储。'); }
    }));
    actions.append(button('编辑',() => openEditor(record)),button('删除',() => {
      if (!confirm('删除这条记录？')) return;
      try { save(records.filter(r => r.id !== record.id)); notice('记录已删除。'); }
      catch { notice('删除失败，请检查浏览器存储。'); }
    }));
    card.append(actions);
    list.append(card);
  }
}
function openEditor(record) {
  editing = record;
  photo = record?.photo || '';
  form.reset();
  fields.type.value = record?.type || (filter === 'all' ? 'mistake' : filter);
  fields.date.value = record?.date || new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
  for (const field of ['title','body','reason','practice']) fields[field].value = record?.[field] || '';
  byId('remove-photo').hidden = !photo;
  byId('form-title').textContent = record ? '编辑记录' : '新增记录';
  byId('error').textContent = '';
  editor.showModal();
  fields.title.focus();
}
byId('cancel').onclick = () => editor.close();
byId('remove-photo').onclick = () => { photo = ''; fields.photo.value = ''; byId('remove-photo').hidden = true; };
form.addEventListener('submit',async event => {
  event.preventDefault();
  const submit = form.querySelector('button.primary');
  submit.disabled = true;
  try {
    const type = fields.type.value;
    const row = {id:editing?.id || crypto.randomUUID(),type,date:fields.date.value,title:fields.title.value.trim(),body:fields.body.value.trim(),
      reason:fields.reason.value.trim(),practice:fields.practice.value.trim(),
      photo,mastered:type === 'mistake' && Boolean(editing?.mastered)};
    const file = fields.photo.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) throw Error('请选择小于 2 MB 的题目图片。');
      row.photo = await new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(Error('图片读取失败，请重新选择。'));
        reader.readAsDataURL(file);
      });
    }
    if (!row.title) throw Error('请输入记录标题。');
    if (!valid(row)) throw Error('请检查日期或图片格式。');
    save(editing ? records.map(r => r.id === row.id ? row : r) : [row,...records]);
    editor.close();
    notice('记录已保存。');
  } catch(error) {
    byId('error').textContent = error.name === 'QuotaExceededError' ? '浏览器存储空间不足，可移除原图或换一张更小的图片。' : error.message;
  } finally { submit.disabled = false; }
});
document.querySelector('[data-add]').onclick = () => openEditor();
document.querySelectorAll('[data-filter]').forEach(el => el.onclick = () => {
  filter = el.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed',b === el));
  render();
});
byId('search').oninput = render;
const exportDialog = byId('export-dialog');
const downloadBackup = byId('download-backup');
const shareBackup = byId('share-backup');
const exportMessage = byId('export-message');
let backupUrl;
let backupFile;

byId('export').onclick = () => {
  try {
    const backup = JSON.stringify({version:1,records},null,2);
    const blob = new Blob([backup],{type:'application/json'});
    backupUrl = URL.createObjectURL(blob);
    downloadBackup.href = backupUrl;
    backupFile = typeof File === 'function' ? new File([blob],downloadBackup.download,{type:blob.type}) : null;
    shareBackup.hidden = !(backupFile && navigator.share && navigator.canShare?.({files:[backupFile]}));
    byId('export-summary').textContent = '备份包含当前浏览器的 '+records.length+' 条记录，可通过「导入」还原。';
    exportMessage.hidden = true;
    exportDialog.showModal();
  } catch {
    if (backupUrl) URL.revokeObjectURL(backupUrl);
    notice('无法生成备份，请刷新页面后重试。');
  }
};
downloadBackup.addEventListener('click',() => {
  exportMessage.textContent = '请查看浏览器的下载列表。如果页面内无法下载，可在 Safari 中打开本站后重试。';
  exportMessage.hidden = false;
});
shareBackup.onclick = async () => {
  try { await navigator.share({files:[backupFile]}); }
  catch (error) {
    if (error.name === 'AbortError') return;
    exportMessage.textContent = '无法打开分享菜单，请使用「下载备份」。';
    exportMessage.hidden = false;
  }
};
byId('close-export').onclick = () => exportDialog.close();
exportDialog.addEventListener('close',() => {
  const completedUrl = backupUrl;
  if (!completedUrl || exportDialog.open) return;
  backupUrl = undefined;
  backupFile = null;
  downloadBackup.removeAttribute('href');
  setTimeout(() => URL.revokeObjectURL(completedUrl),30000);
});
byId('import').onclick = () => byId('backup').click();
byId('backup').onchange = async event => {
  const input = event.target;
  try {
    if (!input.files.length) return;
    const data = JSON.parse(await input.files[0].text());
    if (data.version !== 1 || !Array.isArray(data.records) || !data.records.every(valid)) throw Error();
    const merged = new Map(records.map(row => [row.id,row]));
    let added = 0;
    for (const row of data.records) if (!merged.has(row.id)) { merged.set(row.id,row); added++; }
    save([...merged.values()]);
    notice('已导入 '+added+' 条新记录。');
  } catch { notice('导入失败，请检查备份格式和浏览器剩余空间。'); }
  finally { input.value = ''; }
};
render();


const publishedStateKey = 'domi-published-fingerprints-v1';
const publishedFields = ['type','date','title','body','reason','practice','photo','mastered'];
function hashes(row) {
  const encoder = new TextEncoder();
  return Promise.all(publishedFields.map(k => crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(row[k])))
    .then(buf => Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join(''))));
}
const sharedStatus = byId('shared-sync-status');
async function refreshPublished() {
  try {
    const res = await fetch('./archive.json?fresh='+Date.now(),{cache:'no-store'});
    if (!res.ok) throw Error('Published archive not found');
    const data = await res.json();
    if (data.version !== 1 || !Array.isArray(data.records) || !data.records.every(valid) || new Set(data.records.map(r=>r.id)).size !== data.records.length) throw Error('Invalid published archive');
    let prior=null, currentStorage=null;
    try { currentStorage=localStorage.getItem(key); prior=JSON.parse(localStorage.getItem(publishedStateKey)||'null'); } catch {}
    if (currentStorage !== null && !prior) {
      const legacy=await fetch('./baseline.json');
      if (!legacy.ok) throw Error('Migration baseline unavailable');
      prior=await legacy.json();
    }
    const nextFingerprints=Object.fromEntries(await Promise.all(data.records.map(async row=>[row.id,await hashes(row)])));
    // Re-snapshot the current state after fetching so an edit during loading is not discarded.
    const current=records;
    const localFingerprints=Object.fromEntries(await Promise.all(current.map(async row=>[row.id,await hashes(row)])));
    if (current!==records) { setTimeout(refreshPublished,0); return; }
    const localMap=new Map(current.map(row=>[row.id,row]));
    const publishedMap=new Map(data.records.map(row=>[row.id,row]));
    const priorMap=new Map(Object.entries(prior||{}));
    const merged=[];
    for(const row of data.records) {
      const local=localMap.get(row.id), base=priorMap.get(row.id);
      if (!local) {
        if (!base || currentStorage === null) merged.push(row);
        continue;
      }
      if(!base) { merged.push(local); continue; }
      const result={...row}, localSig=localFingerprints[row.id];
      publishedFields.forEach((k,i)=>{ if (localSig[i]!==base[i]) result[k]=local[k]; });
      merged.push(result);
    }
    for(const local of current) {
      if(publishedMap.has(local.id)) continue;
      const base=priorMap.get(local.id), localSig=localFingerprints[local.id];
      if (!base || localSig.some((x,i)=>x!==base[i])) merged.push(local);
    }
    try {
      save(merged);
      localStorage.setItem(publishedStateKey,JSON.stringify(nextFingerprints));
    } catch {
      records=merged; render();
    }
    sharedStatus.textContent='已读取 '+data.records.length+' 道公用错题。新增、编辑和复习状态仅保存在本机。';
  } catch {
    sharedStatus.textContent='暂时无法刷新公用错题库，已保留本机记录。下次打开会重试。';
  }
}
refreshPublished();
